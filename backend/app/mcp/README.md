# mcp

## Overview
Model Context Protocol (MCP) server exposing the complete ScoutRaider application
to AI agents: projects, carnet blocks, cipher modules, Hub manifests, code search,
Yjs versions, exports, temporary artifacts, PDF/image/SVG/map extraction,
connectors, sharing, account API keys and temporary guest sessions.

## Interface
- `[server.py] class ScoutRaiderMCPServer`
- `[server.py]   ScoutRaiderMCPServer.handle_request()` — legacy sync handler
- `[server.py]   ScoutRaiderMCPServer.handle_request_async()` — full async handler
- `[server.py] def run_stdio_server()`
- `[../api/mcp.py] POST /api/mcp` — Streamable HTTP + SSE transport
- `[../api/mcp.py] POST /api/mcp/session` — guest workspace without account
- `[../api/mcp.py] GET /api/mcp/info` — client configuration

## Tool families
- Session & keys: `scout_guest_start`, `scout_whoami`, `scout_api_key_*`
- Projects: `scout_list_projects`, `scout_get_project`, `scout_create_project`,
  `scout_update_project`, `scout_patch_project`, `scout_duplicate_project`,
  `scout_delete_project`, `scout_search_documents`
- Blocks: `scout_list_blocks`, `scout_add_block`, `scout_update_block`,
  `scout_delete_block`, `scout_move_block`
- Codes & Hub: `scout_encode_text`, `scout_decode_text`, `scout_hub_*`,
  `scout_search_code`, `scout_read_code`, `scout_solve_diffraction`
- Geo & AI: `scout_search_pois`, `scout_weather_risk`, `scout_compute_route`,
  `scout_ai_narrative`, `scout_ai_riddle`, `scout_audit_safety`
- Yjs: `scout_project_versions`, `scout_diff_project_versions`,
  `scout_restore_project_version`, `scout_yjs_*`
- Files: `scout_artifact_*`, `scout_extract_content`, `scout_export_project`
- Sharing: `scout_get_sharing`, `scout_set_public_access`, `scout_invite_collaborator`

## Invariants
- Anonymous `initialize` / `tools/list` / public code tools are allowed.
- Any write requires an authenticated account or guest API key.
- Tool execution errors use MCP `isError: true`; transport errors use JSON-RPC.
- Temporary artifacts are owner-scoped, TTL-expired and size-bounded.

## Verification
- Run: `pytest app/tests/test_ai_and_mcp.py app/tests/test_ai_mcp_connectors.py app/tests/test_mcp_autonomy.py -v`
