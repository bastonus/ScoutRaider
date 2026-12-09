"""End-to-end tests for the agent-first MCP layer.

Covers guest bootstrap, project editing, blocks, Yjs versions, exports and
artifact extraction — the workflows an autonomous assistant relies on.
"""
import base64
import json

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


async def _rpc(client, token, name, arguments, req_id=1):
    response = await client.post(
        "/api/mcp",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "jsonrpc": "2.0",
            "id": req_id,
            "method": "tools/call",
            "params": {"name": name, "arguments": arguments},
        },
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert "result" in data, data
    return data["result"]


def _structured(result):
    assert result.get("isError") is False, result
    return result.get("structuredContent") or json.loads(result["content"][0]["text"])


@pytest.mark.asyncio
async def test_guest_session_and_autonomous_workflow():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        session = await client.post("/api/mcp/session", json={"label": "test-agent", "ttl_hours": 2})
        assert session.status_code == 200, session.text
        token = session.json()["access_token"]
        assert token.startswith("sr_guest_")

        who = _structured(await _rpc(client, token, "scout_whoami", {}))
        assert who["authenticated"] is True
        assert who["guest"] is True
        assert "write" in who["scopes"]

        created = _structured(await _rpc(client, token, "scout_create_project", {
            "title": "Raid agent de test",
            "template": "raid",
        }))
        project_id = created["id"]
        assert created["stats"]["blocks_count"] == 1

        added = _structured(await _rpc(client, token, "scout_add_block", {
            "project_id": project_id,
            "type": "markdown",
            "content": "## Étape 1\n\nRejoins la fontaine puis déchiffre le message.",
        }))
        block_id = added["block"]["id"]

        updated = _structured(await _rpc(client, token, "scout_update_block", {
            "project_id": project_id,
            "block_id": block_id,
            "patch": {"title": "Briefing terrain"},
        }))
        assert updated["block"]["title"] == "Briefing terrain"

        patched = _structured(await _rpc(client, token, "scout_patch_project", {
            "project_id": project_id,
            "patch": {"document_title": "Raid agent — modifié", "theme_id": "templiers"},
        }))
        assert patched["title"] == "Raid agent — modifié"

        project = _structured(await _rpc(client, token, "scout_get_project", {
            "project_id": project_id,
            "include_blocks": True,
            "include_state": True,
            "include_versions": True,
        }))
        assert project["stats"]["blocks_count"] == 2
        assert project["versions"]

        versions = _structured(await _rpc(client, token, "scout_project_versions", {
            "project_id": project_id,
        }))
        assert versions["count"] >= 3
        first_version = versions["versions"][-1]["version"]
        latest_version = versions["versions"][0]["version"]

        yjs = _structured(await _rpc(client, token, "scout_yjs_append_update", {
            "project_id": project_id,
            "yjs_update": base64.b64encode(b"fake-yjs-update").decode("ascii"),
            "label": "Sync test",
        }))
        assert yjs["kind"] == "yjs_update"

        diff = _structured(await _rpc(client, token, "scout_diff_project_versions", {
            "project_id": project_id,
            "from_version": first_version,
            "to_version": latest_version,
        }))
        assert diff["changes_count"] >= 1

        restored = _structured(await _rpc(client, token, "scout_restore_project_version", {
            "project_id": project_id,
            "version": first_version,
        }))
        assert restored["restored_from"] == first_version

        preview = _structured(await _rpc(client, token, "scout_preview_project", {
            "project_id": project_id,
            "format": "markdown",
        }))
        assert "text" in preview or "markdown" in preview

        export = _structured(await _rpc(client, token, "scout_export_project", {
            "project_id": project_id,
            "format": "json",
        }))
        artifact_id = export["artifact"]["id"]
        assert export["artifact"]["mime_type"] == "application/json"

        fetched = _structured(await _rpc(client, token, "scout_artifact_get", {
            "artifact_id": artifact_id,
            "as": "text",
        }))
        assert "Raid agent" in fetched["text"]

        html_export = _structured(await _rpc(client, token, "scout_export_project", {
            "project_id": project_id,
            "format": "html",
        }))
        assert "<html" in html_export["html_preview"]
        assert "html_preview" in html_export


@pytest.mark.asyncio
async def test_mcp_extraction_svg_text_and_map():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        session = await client.post("/api/mcp/session", json={"ttl_hours": 1})
        token = session.json()["access_token"]

        svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60"><script>alert(1)</script><text x="5" y="20">Bonjour</text></svg>'
        extracted = _structured(await _rpc(client, token, "scout_extract_content", {
            "filename": "test.svg",
            "content_base64": base64.b64encode(svg.encode()).decode(),
            "kind": "svg",
        }))
        assert extracted["kind"] == "svg"
        assert extracted["svg"]["texts"] == ["Bonjour"]
        assert "<script" not in extracted["sanitized_svg"]
        assert extracted["artifacts"]

        geojson = {
            "type": "LineString",
            "coordinates": [[2.35, 48.85], [2.36, 48.86], [2.37, 48.865]],
        }
        route = _structured(await _rpc(client, token, "scout_extract_content", {
            "filename": "trace.geojson",
            "content_base64": base64.b64encode(json.dumps(geojson).encode()).decode(),
        }))
        assert route["kind"] == "geojson"
        assert route["line_count"] == 1
        assert route["distance_m"] > 0
        assert any(a["kind"] == "map_svg" for a in route["artifacts"])

        text = _structured(await _rpc(client, token, "scout_extract_content", {
            "filename": "sample.py",
            "text": "def hello():\n    return 'world'\n",
        }))
        assert text["language"] == "python"
        assert text["outline"][0]["name"] == "hello"


@pytest.mark.asyncio
async def test_api_key_scope_and_code_search():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Register + login a real account (no email verification required for auth).
        username = "mcp_tester"
        password = "StrongPass1"
        register = await client.post("/api/auth/register", json={
            "username": username,
            "email": "mcp_tester@example.com",
            "password": password,
        })
        assert register.status_code in (201, 400), register.text
        login = await client.post("/api/auth/login", json={"username": username, "password": password})
        assert login.status_code == 200, login.text
        jwt = login.json()["access_token"]

        created_key = await client.post(
            "/api/api-keys",
            headers={"Authorization": f"Bearer {jwt}"},
            json={"name": "Test agent", "scopes": ["read", "write", "export"], "expires_in_days": 1},
        )
        assert created_key.status_code == 201, created_key.text
        key = created_key.json()["key"]
        assert key.startswith("sr_live_")

        who = _structured(await _rpc(client, key, "scout_whoami", {}))
        assert who["auth_type"] == "api_key"
        assert "keys" not in who["scopes"]

        denied = await _rpc(client, key, "scout_api_key_create", {"name": "forbidden"})
        assert denied["isError"] is True

        search = _structured(await _rpc(client, key, "scout_search_code", {
            "query": "execute_builtin_transform",
            "scopes": ["backend"],
            "max_results": 5,
        }))
        assert search["count"] >= 1
        assert search["results"][0]["path"].startswith("backend/")

        read = _structured(await _rpc(client, key, "scout_read_code", {
            "path": "backend/app/modules/sandbox.py",
            "start_line": 1,
            "end_line": 5,
        }))
        assert "content" in read


@pytest.mark.asyncio
async def test_itinerary_text_and_final_segment_rendering():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        session = await client.post("/api/mcp/session", json={"ttl_hours": 1})
        token = session.json()["access_token"]
        created = _structured(await _rpc(client, token, "scout_create_project", {"title": "Raid itinéraire"}))
        project_id = created["id"]

        stage = _structured(await _rpc(client, token, "scout_add_stage", {
            "project_id": project_id,
            "label": "Départ",
            "latitude": 48.85,
            "longitude": 2.35,
            "address": "Place du village",
            "pois": [{"id": "poi1", "name": "Fontaine", "type": "drinking_water", "lat": 48.851, "lon": 2.351, "selected": True}],
        }))
        assert stage["stage"]["label"] == "Départ"

        theme = _structured(await _rpc(client, token, "scout_set_theme", {
            "project_id": project_id,
            "theme_id": "templiers",
            "overrides": {"accentColor": "#b45309", "background": "transparent"},
        }))
        assert theme["theme_overrides"]["accentColor"] == "#b45309"

        step = _structured(await _rpc(client, token, "scout_upsert_carnet_step", {
            "project_id": project_id,
            "segment_id": "seg_1",
            "from_label": "Départ",
            "to_label": "Chapelle",
            "module_id": "morse",
            "solution_text": "Suivez la piste jusqu'à la chapelle.",
            "distance_m": 640,
            "azimuth": 92,
            "pois": [{"id": "poi2", "name": "Chapelle", "type": "historic", "lat": 48.86, "lon": 2.36, "selected": True}],
        }))
        assert step["segment"]["encodedText"]
        assert step["segment"]["outputOptions"]["color"] == "adaptive"
        assert step["segment"]["outputOptions"]["background"] == "transparent"

        itinerary = _structured(await _rpc(client, token, "scout_get_itinerary", {
            "project_id": project_id,
            "include_texts": True,
        }))
        assert itinerary["stages"]
        assert itinerary["carnet_steps"][0]["moduleId"] == "morse"
        assert itinerary["carnet_steps"][0]["pois"]

        review = _structured(await _rpc(client, token, "scout_review_itinerary", {
            "project_id": project_id,
            "max_total_km": 10,
            "require_poi": True,
            "required_modules": ["morse"],
        }))
        assert review["steps_count"] == 1
        assert "morse" in review["modules"]

        text_review = _structured(await _rpc(client, token, "scout_review_text", {
            "text": "Suivez la piste jusqu'à la chapelle.",
            "max_chars": 200,
            "max_sentence_words": 20,
        }))
        assert text_review["metrics"]["words"] > 3
        assert text_review["ok"] is True

        rewritten = _structured(await _rpc(client, token, "scout_rewrite_text", {
            "text": "suivez   la piste ,jusqu'à la chapelle",
            "max_chars": 200,
            "module_id": "morse",
        }))
        assert rewritten["text"].startswith("Suivez")
        assert rewritten["encoded_text"]
        assert rewritten["output_options"]["color"] == "adaptive"
        assert rewritten["output_options"]["background"] == "transparent"
        assert "background:transparent" in rewritten["svg"]

        custom_output = _structured(await _rpc(client, token, "scout_set_segment_output", {
            "project_id": project_id,
            "segment_id": "seg_1",
            "output_options": {"color": "#2563eb", "background": "transparent", "format": "svg"},
        }))
        assert custom_output["output_options"]["color"] == "#2563eb"
        assert custom_output["effective_defaults"]["background"] == "transparent"

        rendered = _structured(await _rpc(client, token, "scout_render_segment", {
            "project_id": project_id,
            "segment_id": "seg_1",
        }))
        assert rendered["output_options"]["color"] == "#2563eb"
        assert rendered["artifact"]["mime_type"] == "image/svg+xml"
        assert "color:#2563eb" in rendered["svg"]
        assert "background:transparent" in rendered["svg"]

        edited = _structured(await _rpc(client, token, "scout_edit_segment_text", {
            "project_id": project_id,
            "segment_id": "seg_1",
            "text": "Avancez de 30 pas vers le vieux chêne.",
            "module_id": "polybe",
            "output_options": {"color": "adaptive", "background": "transparent"},
        }))
        assert edited["module_id"] == "polybe"
        assert edited["encoded_text"]
        assert edited["artifact"]["mime_type"] == "image/svg+xml"


@pytest.mark.asyncio
async def test_visual_codes_render_real_svg_and_brief_lists_documents():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        session = await client.post("/api/mcp/session", json={"ttl_hours": 2})
        token = session.json()["access_token"]

        maritime = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "maritime",
            "text": "ST",
            "options": {"showLabels": True},
        }))
        svg = maritime.get("svg_content") or ""
        assert maritime["render_type"] == "svg"
        assert svg.startswith("<svg")
        assert "<rect" in svg
        assert "#DC2626" in svg or "#1D4ED8" in svg
        assert "Sierra" not in svg

        templier = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "templier",
            "text": "ABC",
        }))
        tsvg = templier.get("svg_content") or ""
        assert templier["render_type"] == "svg"
        assert "<path" in tsvg
        assert "コ" not in tsvg

        vertical = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "vertical",
            "text": "STATE",
            "options": {"verticalStyle": "courbes"},
        }))
        vsvg = vertical.get("svg_content") or ""
        assert vertical["module"] == "codage_vertical"
        assert vertical["renderer_available"] is True
        assert vsvg.startswith("<svg")
        assert "<path" in vsvg
        assert "STATE" not in vsvg

        catalog = _structured(await _rpc(client, token, "scout_hub_query_catalog", {
            "query": "vertical",
            "include_settings": True,
        }))
        assert catalog["count"] >= 1
        assert catalog["catalog_size"] > 390
        vertical_entry = next(item for item in catalog["resources"] if item["id"] == "codage_vertical")
        assert any(setting["key"] == "verticalStyle" for setting in vertical_entry["settings"])

        module_settings = _structured(await _rpc(client, token, "scout_get_module_settings", {
            "module_id": "vertical",
        }))
        assert module_settings["canonical_id"] == "codage_vertical"
        assert module_settings["settings_count"] > 5

        export_options = _structured(await _rpc(client, token, "scout_get_export_options", {}))
        assert "svg" in export_options["formats"]
        assert "pdf" in export_options["formats"]
        assert "classeur" in export_options["formats"]
        assert "A4" in export_options["pageFormats"]
        assert export_options["code"]["defaults"]["customWidth"] == 800


@pytest.mark.asyncio
async def test_frontend_bridge_encodes_all_common_codes():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        session = await client.post("/api/mcp/session", json={"ttl_hours": 1})
        token = session.json()["access_token"]

        vigenere = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "vigenere", "text": "BONJOUR", "key": "CLE",
        }))
        assert vigenere["encoded_text"] not in ("BONJOUR", "")
        assert vigenere["encoded_text"] == "DZRLZYT"

        adfgvx = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "adfgvx", "text": "BONJOUR", "options": {"key": "RAID"},
        }))
        assert adfgvx["encoded_text"] not in ("BONJOUR", "")
        assert set(adfgvx["encoded_text"].replace(" ", "")) <= set("ADFGVX")

        bacon = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "bacon", "text": "BONJOUR",
        }))
        assert bacon["encoded_text"].startswith("AAAAB")

        t9 = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "telephone_t9", "text": "BONJOUR",
        }))
        assert t9["encoded_text"] == "22 666 66 5 666 88 777"

        atbash = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "atbash", "text": "BONJOUR",
        }))
        assert atbash["encoded_text"] == "YLMQLFI"

        otp = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "one_time_pad", "text": "BONJOUR", "options": {"key": "XMCKLZYXW"},
        }))
        assert otp["encoded_text"] == "YAPTZTP"

        semaphore = _structured(await _rpc(client, token, "scout_encode_text", {
            "module_id": "semaphore", "text": "ABC",
        }))
        assert semaphore["render_type"] == "svg"
        assert semaphore["svg_content"].startswith("<svg")

        decoded = _structured(await _rpc(client, token, "scout_decode_text", {
            "module_id": "vigenere", "text": "DZRLZYT", "key": "CLE",
        }))
        assert decoded["decoded"] == "BONJOUR"


        project = _structured(await _rpc(client, token, "scout_create_project", {
            "title": "Document lisible par IA",
        }))

        link_response = await client.post(
            "/api/mcp/connect-link",
            headers={"Authorization": f"Bearer {token}"},
            json={"ttl_hours": 1},
        )
        assert link_response.status_code == 200, link_response.text
        link = link_response.json()
        assert link["brief_url"].startswith("http://test/api/mcp/brief?token=")

        brief = await client.get(link["brief_url"].replace("http://test", ""))
        assert brief.status_code == 200, brief.text
        data = brief.json()
        assert data["identity"]["authenticated"] is True
        assert data["documents_count"] >= 1
        assert any(doc["id"] == project["id"] for doc in data["documents"])
        assert "scout_list_projects" in data["instructions"]["workflow"][0]
        assert data["tools"]["count"] > 30


@pytest.mark.asyncio
async def test_mcp_sse_and_info_endpoints():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        info = await client.get("/api/mcp/info")
        assert info.status_code == 200
        assert info.json()["capabilities"]["tools"] > 30
        assert "claude_desktop" in info.json()["clients"]

        tools = await client.post("/api/mcp", json={
            "jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}
        })
        names = [tool["name"] for tool in tools.json()["result"]["tools"]]
        for expected in (
            "scout_guest_start", "scout_create_project", "scout_add_block",
            "scout_extract_content", "scout_export_project", "scout_yjs_append_update",
            "scout_search_code", "scout_api_key_create",
        ):
            assert expected in names

        sse = await client.post(
            "/api/mcp",
            headers={"Accept": "text/event-stream"},
            json={"jsonrpc": "2.0", "id": 9, "method": "ping", "params": {}},
        )
        assert sse.status_code == 200
        assert "text/event-stream" in sse.headers["content-type"]
        assert "event: message" in sse.text


@pytest.mark.asyncio
async def test_claude_connector_link_and_deferred_connection_status():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        link_response = await client.post("/api/mcp/connect-link", json={"ttl_hours": 2})
        assert link_response.status_code == 200, link_response.text
        link = link_response.json()
        assert "?token=sr_guest_" in link["server_url"]
        assert link["claude"]["server_url_field"] == link["server_url"]

        status_before = await client.get(f"/api/mcp/connection-status?key_id={link['key_id']}")
        assert status_before.status_code == 200
        assert status_before.json()["connected"] is False
        assert status_before.json()["status"] == "waiting"

        # Claude connects by POSTing to the Server URL (token in query string).
        init = await client.post(
            link["server_url"].replace("http://test", ""),
            json={"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}},
        )
        assert init.status_code == 200
        assert init.json()["result"]["serverInfo"]["name"] == "ScoutRaider"

        status_after = await client.get(f"/api/mcp/connection-status?key_id={link['key_id']}")
        assert status_after.status_code == 200
        assert status_after.json()["connected"] is True
        assert status_after.json()["status"] == "connected"
        assert status_after.json()["last_used_at"]


@pytest.mark.asyncio
async def test_annexe_list_definition_and_exports():
    import shutil

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        session = await client.post("/api/mcp/session", json={"label": "annexe-agent", "ttl_hours": 2})
        assert session.status_code == 200, session.text
        token = session.json()["access_token"]

        listing = _structured(await _rpc(client, token, "scout_list_annexes", {}))
        assert listing["count"] >= 390
        ids = {item["module_id"] for item in listing["modules"]}
        assert "morse" in ids and "polybe" in ids
        assert "texte_clair" in listing["non_annexe_modules"]

        definition = _structured(await _rpc(client, token, "scout_get_annexe", {
            "module_id": "morse",
            "help_level": "all",
            "show_digits": True,
            "show_letter_table": True,
        }))
        assert definition["definition"]["pairs"], definition["definition"].keys()
        assert definition["definition"]["digitsPairs"]
        assert "<svg" in definition["svg"]
        assert definition["artifact"]["mime_type"] == "image/svg+xml"

        editable = {field["key"]: field for field in definition["editable_fields"]}
        for key in (
            "title", "subtitle", "explanation",
            "morse_start", "morse_credit",
            "morse_legend_dot", "morse_legend_dash",
            "H", "S",
        ):
            assert key in editable, (key, sorted(editable))
        assert editable["title"]["defaultValue"]

        custom = _structured(await _rpc(client, token, "scout_get_annexe", {
            "module_id": "morse",
            "custom_labels": {
                "title": "Titre perso",
                "subtitle": "Sous-titre perso",
                "explanation": "Explication perso",
                "morse_start": "GO",
                "morse_credit": "Crédit perso",
                "morse_legend_dot": "Point nouveau",
                "morse_legend_dash": "Trait nouveau",
                "H": "Aa",
            },
        }, req_id=8))
        assert custom["definition"]["title"] == "Titre perso"
        assert custom["definition"]["subtitle"] == "Sous-titre perso"
        assert custom["definition"]["explanation"] == "Explication perso"
        for text in ("GO", "Crédit perso", "Point nouveau", "Trait nouveau", "Aa"):
            assert text in custom["svg"], text

        svg_export = _structured(await _rpc(client, token, "scout_export_annexe", {
            "module_id": "morse",
            "format": "svg",
            "aspect_preset": "custom",
            "custom_width": 900,
            "custom_height": 700,
            "accent_color": "#1D4ED8",
            "bg_color": "#FFFDF7",
            "border_color": "#1D4ED8",
            "border_width": 4,
            "border_radius": 18,
            "show_digits": True,
            "show_letter_table": True,
        }))
        assert svg_export["width"] == 900
        assert svg_export["height"] == 700
        assert "#1D4ED8" in svg_export["svg"]
        assert svg_export["artifact"]["mime_type"] == "image/svg+xml"

        code_export = _structured(await _rpc(client, token, "scout_export_code", {
            "module_id": "morse",
            "text": "SOS",
            "format": "svg",
            "aspect_preset": "custom",
            "custom_width": 500,
            "custom_height": 320,
            "fg_color": "#B91C1C",
        }, req_id=2))
        assert code_export["encoded_text"]
        assert "<svg" in code_export["svg"]
        assert code_export["width"] == 500
        assert code_export["height"] == 320

        if shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome"):
            png_export = _structured(await _rpc(client, token, "scout_export_annexe", {
                "module_id": "morse",
                "format": "png",
                "width": 420,
                "height": 300,
                "png_scale": 1,
                "background": "transparent",
                "transparent": True,
            }))
            assert png_export["artifact"]["mime_type"] == "image/png"
            assert png_export["width"] == 420
            assert png_export["height"] == 300
            assert png_export["transparent"] is True
            download = await client.get(
                png_export["artifact"]["download_path"],
                headers={"Authorization": f"Bearer {token}"},
            )
            assert download.status_code == 200, download.text
            assert download.content.startswith(b"\x89PNG")


@pytest.mark.asyncio
async def test_public_annexe_and_code_exports_without_auth():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        annexe = await client.post("/api/mcp", json={
            "jsonrpc": "2.0",
            "id": 11,
            "method": "tools/call",
            "params": {
                "name": "scout_export_annexe",
                "arguments": {
                    "module_id": "morse",
                    "accent_color": "#1D4ED8",
                    "fg_color": "#1D4ED8",
                    "doc_accent_color": "#1D4ED8",
                    "doc_color_mode": "single",
                    "transparent": True,
                    "format": "svg",
                    "show_letter_table": True,
                    "show_digits": True,
                    "filename": "annexe_morse_bleu",
                },
            },
        })
        assert annexe.status_code == 200, annexe.text
        result = annexe.json()["result"]
        assert result.get("isError") is False, result
        payload = result.get("structuredContent") or json.loads(result["content"][0]["text"])
        assert payload["module_id"] == "morse"
        assert payload["format"] == "svg"
        assert "<svg" in payload["svg"]
        assert "#1D4ED8" in payload["svg"]
        assert payload["definition"]["pairs"]

        code = await client.post("/api/mcp", json={
            "jsonrpc": "2.0",
            "id": 12,
            "method": "tools/call",
            "params": {
                "name": "scout_export_code",
                "arguments": {
                    "module_id": "morse",
                    "text": "SOS",
                    "format": "svg",
                    "fg_color": "#1D4ED8",
                },
            },
        })
        code_result = code.json()["result"]
        assert code_result.get("isError") is False, code_result
        code_payload = code_result.get("structuredContent") or json.loads(code_result["content"][0]["text"])
        assert code_payload["encoded_text"]
        assert "#1D4ED8" in code_payload["svg"]
        assert code_payload.get("artifact") is None


@pytest.mark.asyncio
async def test_public_segment_render_without_auth():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post("/api/mcp", json={
            "jsonrpc": "2.0",
            "id": 7,
            "method": "tools/call",
            "params": {
                "name": "scout_render_segment",
                "arguments": {
                    "module_id": "morse",
                    "text": "ABCDEF 012345",
                    "output_options": {
                        "color": "#1D4ED8",
                        "background": "transparent",
                        "format": "svg",
                        "theme": "light",
                        "include_solution": True,
                    },
                },
            },
        })
        assert response.status_code == 200, response.text
        result = response.json()["result"]
        assert result.get("isError") is False, result
        payload = result.get("structuredContent") or json.loads(result["content"][0]["text"])
        assert payload["module_id"] == "morse"
        assert payload["output_options"]["color"] == "#1D4ED8"
        assert "<svg" in payload["svg"]
        assert payload.get("artifact") is None

        protected = await client.post("/api/mcp", json={
            "jsonrpc": "2.0",
            "id": 8,
            "method": "tools/call",
            "params": {
                "name": "scout_render_segment",
                "arguments": {
                    "project_id": "00000000-0000-0000-0000-000000000000",
                    "segment_id": "block-1",
                },
            },
        })
        guarded = protected.json()["result"]
        assert guarded.get("isError") is True
        assert guarded["structuredContent"]["error"] == "auth_required"


@pytest.mark.asyncio
async def test_project_png_and_csv_exports():
    import shutil

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        session = await client.post("/api/mcp/session", json={"label": "export-agent", "ttl_hours": 2})
        assert session.status_code == 200, session.text
        token = session.json()["access_token"]

        created = _structured(await _rpc(client, token, "scout_create_project", {
            "title": "Export tableur",
            "template": "raid",
        }))
        project_id = created["id"]

        csv_export = _structured(await _rpc(client, token, "scout_export_project", {
            "project_id": project_id,
            "format": "csv",
            "separator": ",",
        }, req_id=3))
        assert csv_export["artifact"]["mime_type"].startswith("text/csv")
        assert csv_export["artifact"]["filename"].endswith(".csv")

        tsv_export = _structured(await _rpc(client, token, "scout_export_project", {
            "project_id": project_id,
            "format": "tsv",
        }, req_id=4))
        assert tsv_export["artifact"]["filename"].endswith(".tsv")

        if shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome"):
            png_export = _structured(await _rpc(client, token, "scout_export_project", {
                "project_id": project_id,
                "format": "png",
                "width": 640,
                "height": 480,
                "scale": 1,
            }, req_id=5))
            assert png_export["artifact"]["mime_type"] == "image/png"
            assert png_export["width"] == 640
            assert png_export["height"] == 480

