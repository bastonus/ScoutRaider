"""Temporary artifact storage and multi-format extraction.

The MCP server lets an autonomous agent upload raw bytes (base64), then inspect
and re-use them: PDF text/images, raster images, sanitized SVG, GeoJSON/GPX/KML
maps, ZIP/.srproj archives, source code and plain text. Everything produced is
stored as a short-lived artifact owned by the current account or guest session.

Security notes:
* filenames are sanitized and paths are always resolved under ``TEMP_DIR``;
* ZIP entries are never written blindly (zip-slip, zip-bomb and count guards);
* SVG is parsed and sanitized (no script, event handlers or external href);
* size limits come from ``settings`` and apply before parsing.
"""
from __future__ import annotations

import base64
import binascii
import hashlib
import io
import json
import math
import mimetypes
import os
import re
import shutil
import tarfile
import tempfile
import uuid
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional
from xml.etree import ElementTree as ET

from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.integration import TempArtifact


def _utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _safe_filename(filename: str, fallback: str = "file") -> str:
    name = os.path.basename((filename or "").replace("\\", "/")).strip()
    name = re.sub(r"[\x00-\x1f<>:\"/\\|?*]+", "_", name)
    name = name.lstrip(". ") or fallback
    return name[:180]


def _human_size(size: int) -> str:
    for unit in ("o", "Ko", "Mo", "Go"):
        if size < 1024 or unit == "Go":
            return f"{size:.0f} {unit}" if unit == "o" else f"{size:.1f} {unit}"
        size /= 1024
    return f"{size} o"


def guess_mime(filename: str, default: str = "application/octet-stream") -> str:
    mime, _ = mimetypes.guess_type(filename or "")
    return mime or default


def safe_b64decode(value: str) -> bytes:
    if not value:
        return b""
    payload = value.strip()
    if payload.startswith("data:"):
        payload = payload.split(",", 1)[-1]
    try:
        return base64.b64decode(payload, validate=False)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Contenu base64 invalide.") from exc


class ArtifactService:
    def __init__(self, root: Optional[str] = None):
        self.root = Path(root or self._default_root()).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def _default_root() -> str:
        if settings.TEMP_DIR:
            return str(Path(settings.TEMP_DIR) / "scoutraider-artifacts")
        return str(Path(tempfile.gettempdir()) / "scoutraider-artifacts")

    @property
    def max_bytes(self) -> int:
        return int(settings.ARTIFACT_MAX_SIZE_MB) * 1024 * 1024

    # ─── CRUD ────────────────────────────────────────────────────────────────

    async def save(
        self,
        db: AsyncSession,
        owner_id,
        data: bytes,
        filename: str,
        mime_type: Optional[str] = None,
        kind: str = "file",
        metadata: Optional[dict] = None,
        expires_hours: Optional[int] = None,
        commit: bool = True,
    ) -> TempArtifact:
        if data is None:
            data = b""
        if len(data) > self.max_bytes:
            raise ValueError(
                f"Fichier trop volumineux ({_human_size(len(data))}); "
                f"limite {settings.ARTIFACT_MAX_SIZE_MB} Mo."
            )
        safe_name = _safe_filename(filename)
        artifact_id = uuid.uuid4()
        owner_dir = self.root / (str(owner_id) if owner_id else "anonymous")
        owner_dir.mkdir(parents=True, exist_ok=True)
        storage_path = owner_dir / f"{artifact_id}_{safe_name}"

        with open(storage_path, "wb") as handle:
            handle.write(data)

        ttl = int(expires_hours or settings.ARTIFACT_TTL_HOURS)
        artifact = TempArtifact(
            id=artifact_id,
            owner_id=owner_id,
            kind=(kind or "file")[:32],
            filename=safe_name,
            mime_type=(mime_type or guess_mime(safe_name))[:160],
            size_bytes=len(data),
            storage_path=str(storage_path),
            content_hash=hashlib.sha256(data).hexdigest(),
            meta=metadata or {},
            expires_at=_utc_now() + timedelta(hours=max(1, ttl)),
        )
        db.add(artifact)
        await db.flush()
        if commit:
            await db.commit()
            await db.refresh(artifact)
        return artifact

    async def get(self, db: AsyncSession, artifact_id, owner_id) -> Optional[TempArtifact]:
        result = await db.execute(
            select(TempArtifact).where(
                TempArtifact.id == artifact_id,
                TempArtifact.owner_id == owner_id,
            )
        )
        artifact = result.scalar_one_or_none()
        if not artifact:
            return None
        if artifact.expires_at and artifact.expires_at < _utc_now():
            await db.delete(artifact)
            await db.commit()
            return None
        artifact.access_count = int(artifact.access_count or 0) + 1
        return artifact

    async def read_bytes(self, db: AsyncSession, artifact_id, owner_id) -> tuple[TempArtifact, bytes]:
        artifact = await self.get(db, artifact_id, owner_id)
        if not artifact:
            raise FileNotFoundError("Artefact introuvable ou expiré.")
        try:
            with open(artifact.storage_path, "rb") as handle:
                return artifact, handle.read()
        except FileNotFoundError as exc:
            raise FileNotFoundError("Fichier temporaire supprimé du disque.") from exc

    async def delete(self, db: AsyncSession, artifact_id, owner_id) -> bool:
        artifact = await self.get(db, artifact_id, owner_id)
        if not artifact:
            return False
        try:
            Path(artifact.storage_path).unlink(missing_ok=True)
        except OSError:
            pass
        await db.delete(artifact)
        await db.commit()
        return True

    async def list(
        self,
        db: AsyncSession,
        owner_id,
        limit: int = 50,
        kind: Optional[str] = None,
    ) -> list[dict]:
        query = select(TempArtifact).where(TempArtifact.owner_id == owner_id)
        if kind:
            query = query.where(TempArtifact.kind == kind)
        query = query.order_by(TempArtifact.created_at.desc()).limit(max(1, min(int(limit), 200)))
        result = await db.execute(query)
        return [self.serialize(item) for item in result.scalars().all()]

    async def cleanup(self, db: AsyncSession, owner_id=None) -> int:
        now = _utc_now()
        query = select(TempArtifact).where(
            TempArtifact.expires_at.isnot(None),
            TempArtifact.expires_at < now,
        )
        if owner_id:
            query = query.where(TempArtifact.owner_id == owner_id)
        result = await db.execute(query)
        expired = list(result.scalars().all())
        for artifact in expired:
            try:
                Path(artifact.storage_path).unlink(missing_ok=True)
            except OSError:
                pass
            await db.delete(artifact)
        await db.commit()
        return len(expired)

    def serialize(self, artifact: TempArtifact, include_download_url: bool = True) -> dict:
        payload = {
            "id": str(artifact.id),
            "kind": artifact.kind,
            "filename": artifact.filename,
            "mime_type": artifact.mime_type,
            "size_bytes": artifact.size_bytes,
            "size_human": _human_size(int(artifact.size_bytes or 0)),
            "content_hash": artifact.content_hash,
            "metadata": artifact.meta or {},
            "expires_at": artifact.expires_at.isoformat() if artifact.expires_at else None,
            "created_at": artifact.created_at.isoformat() if artifact.created_at else None,
        }
        if include_download_url:
            payload["download_path"] = f"/api/mcp/artifacts/{artifact.id}"
        return payload

    # ─── Extraction dispatcher ───────────────────────────────────────────────

    async def extract(
        self,
        db: AsyncSession,
        owner_id,
        data: bytes,
        filename: str,
        mime_type: Optional[str] = None,
        kind: Optional[str] = None,
        source_artifact_id: Optional[uuid.UUID] = None,
        max_preview_chars: int = 40_000,
    ) -> dict:
        if len(data) > self.max_bytes:
            raise ValueError(f"Fichier trop volumineux ({_human_size(len(data))}).")
        detected = (kind or self.detect_kind(filename, mime_type, data)).lower()
        mime_type = mime_type or guess_mime(filename)
        source_artifact = None
        if source_artifact_id is None:
            source_artifact = await self.save(
                db, owner_id, data, filename, mime_type, kind=detected,
                metadata={"extraction": True}, commit=False,
            )

        generated: list[dict] = []

        async def save_generated(content: bytes, name: str, mime: str, gen_kind: str, meta: Optional[dict] = None) -> dict:
            artifact = await self.save(
                db, owner_id, content, name, mime, kind=gen_kind,
                metadata=meta or {}, commit=False,
            )
            payload = self.serialize(artifact)
            generated.append(payload)
            return payload

        base = {
            "kind": detected,
            "source": self.serialize(source_artifact) if source_artifact else {"id": str(source_artifact_id)},
            "filename": _safe_filename(filename),
            "mime_type": mime_type,
            "size_bytes": len(data),
        }

        if detected == "pdf" or data[:5] == b"%PDF-":
            result = await self._extract_pdf(db, data, save_generated, max_preview_chars)
        elif detected in ("image", "raster") or data[:8].startswith(b"\x89PNG") or data[:2] == b"\xff\xd8" or data[:4] == b"GIF8" or data[:4] == b"RIFF":
            result = await self._extract_image(db, data, filename, save_generated, max_preview_chars)
        elif detected == "svg" or b"<svg" in data[:2048].lower():
            result = await self._extract_svg(db, data, filename, save_generated, max_preview_chars)
        elif detected in ("geojson", "gpx", "kml", "map"):
            result = await self._extract_map(db, data, filename, detected, save_generated, max_preview_chars)
        elif detected == "archive" or zipfile.is_zipfile(io.BytesIO(data)) or data[:2] == b"\x1f\x8b":
            result = await self._extract_archive(db, data, filename, save_generated, max_preview_chars)
        else:
            result = await self._extract_text(db, data, filename, save_generated, max_preview_chars)

        base.update(result)
        base["artifacts"] = generated
        await db.commit()
        return base

    @staticmethod
    def detect_kind(filename: str, mime_type: Optional[str], data: bytes) -> str:
        name = (filename or "").lower()
        mime = (mime_type or "").lower()
        if data[:5] == b"%PDF-" or name.endswith(".pdf") or "pdf" in mime:
            return "pdf"
        if name.endswith(".svg") or b"<svg" in data[:2048].lower():
            return "svg"
        if name.endswith((".geojson", ".gpx", ".kml", ".topojson")) or "geo+json" in mime:
            return "geojson" if name.endswith(".geojson") else (
                "gpx" if name.endswith(".gpx") else ("kml" if name.endswith(".kml") else "map")
            )
        if name.endswith((".srproj", ".zip", ".tar", ".tgz", ".gz", ".scoutproj")):
            return "archive"
        if mime.startswith("image/") or name.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".tif", ".tiff")):
            return "image"
        if mime.startswith("text/") or name.endswith((
            ".txt", ".md", ".json", ".csv", ".tsv", ".py", ".ts", ".tsx", ".js", ".mjs",
            ".css", ".html", ".xml", ".yaml", ".yml", ".toml",
        )):
            return "code" if name.endswith((".py", ".ts", ".tsx", ".js", ".mjs", ".css", ".html")) else "text"
        return "file"

    async def _extract_pdf(self, db, data: bytes, save_generated, max_preview_chars: int) -> dict:
        try:
            from pypdf import PdfReader
        except Exception as exc:  # pragma: no cover - dependency missing
            return {"error": f"pypdf indisponible: {exc}", "preview": {"type": "text", "content": ""}}

        reader = PdfReader(io.BytesIO(data))
        pages = []
        all_text = []
        image_count = 0
        for index, page in enumerate(reader.pages[:80]):
            try:
                text = page.extract_text() or ""
            except Exception:
                text = ""
            page_info = {
                "page": index + 1,
                "chars": len(text),
                "text_excerpt": text[:1500],
            }
            try:
                box = page.mediabox
                page_info["width_pt"] = float(box.width)
                page_info["height_pt"] = float(box.height)
            except Exception:
                pass
            pages.append(page_info)
            if text:
                all_text.append(f"--- Page {index + 1} ---\n{text}")

            try:
                for image in list(page.images)[:10]:
                    image_count += 1
                    if image_count > 30:
                        break
                    image_data = image.data
                    image_name = image.name or f"page{index + 1}_image{image_count}.png"
                    mime = guess_mime(image_name, "image/png")
                    await save_generated(image_data, image_name, mime, "pdf_image", {"page": index + 1})
            except Exception:
                pass

        metadata = {}
        try:
            metadata = {str(k): str(v) for k, v in (reader.metadata or {}).items()}
        except Exception:
            pass

        full_text = "\n".join(all_text)
        if full_text:
            await save_generated(
                full_text.encode("utf-8"), "extracted-text.txt", "text/plain; charset=utf-8",
                "text", {"from": "pdf"},
            )

        return {
            "page_count": len(reader.pages),
            "metadata": metadata,
            "pages": pages,
            "text": full_text[:max_preview_chars],
            "text_truncated": len(full_text) > max_preview_chars,
            "images_extracted": image_count,
            "preview": {"type": "text", "content": full_text[:max_preview_chars]},
        }

    async def _extract_image(self, db, data: bytes, filename: str, save_generated, max_preview_chars: int) -> dict:
        try:
            from PIL import Image
            Image.MAX_IMAGE_PIXELS = 80_000_000
        except Exception as exc:  # pragma: no cover
            return {"error": f"Pillow indisponible: {exc}"}

        try:
            image = Image.open(io.BytesIO(data))
            info = {
                "width": image.width,
                "height": image.height,
                "format": image.format,
                "mode": image.mode,
                "frames": getattr(image, "n_frames", 1),
                "has_alpha": image.mode in ("RGBA", "LA", "P"),
            }
            exif = {}
            try:
                raw_exif = image.getexif()
                exif = {str(k): str(v)[:500] for k, v in raw_exif.items()}
            except Exception:
                pass
            info["exif"] = exif

            thumb = image.convert("RGB")
            thumb.thumbnail((512, 512), Image.Resampling.LANCZOS)
            buffer = io.BytesIO()
            thumb.save(buffer, format="WEBP", quality=82, method=6)
            thumb_bytes = buffer.getvalue()
            await save_generated(thumb_bytes, Path(filename).stem + "-thumb.webp", "image/webp", "thumbnail", {
                "width": thumb.width, "height": thumb.height,
            })

            colors = []
            try:
                palette_img = image.convert("RGB").resize((48, 48))
                counts = palette_img.getcolors(48 * 48) or []
                counts.sort(key=lambda item: item[0], reverse=True)
                for count, rgb in counts[:8]:
                    colors.append({"hex": "#%02x%02x%02x" % rgb, "ratio": round(count / (48 * 48), 3)})
            except Exception:
                pass
            info["dominant_colors"] = colors

            data_uri = None
            if len(thumb_bytes) <= 200_000:
                data_uri = "data:image/webp;base64," + base64.b64encode(thumb_bytes).decode("ascii")
            return {
                "image": info,
                "preview": {
                    "type": "image",
                    "mime_type": "image/webp",
                    "data_uri": data_uri,
                    "content": f"Image {image.width}×{image.height} ({image.format})",
                },
            }
        except Exception as exc:
            return {"error": f"Image illisible: {exc}"}

    async def _extract_svg(self, db, data: bytes, filename: str, save_generated, max_preview_chars: int) -> dict:
        raw = data.decode("utf-8", errors="replace")
        if "<!DOCTYPE" in raw.upper() or "<!ENTITY" in raw.upper():
            return {"error": "SVG refusé : DOCTYPE/ENTITY non autorisés."}
        try:
            root = ET.fromstring(raw)
        except ET.ParseError as exc:
            return {"error": f"SVG invalide: {exc}"}

        def local(tag: str) -> str:
            return tag.rsplit("}", 1)[-1].lower()

        dangerous = {"script", "foreignobject", "iframe", "object", "embed", "audio", "video", "animate"}
        allowed_href = re.compile(r"^(#|data:)")
        removed = 0
        for parent in list(root.iter()):
            for child in list(parent):
                if local(child.tag) in dangerous:
                    parent.remove(child)
                    removed += 1
                    continue
                attrs = dict(child.attrib)
                for name in list(attrs):
                    short = name.rsplit("}", 1)[-1].lower()
                    value = str(attrs[name] or "")
                    if short.startswith("on"):
                        child.attrib.pop(name, None)
                    elif short in ("href", "src") and not allowed_href.match(value.strip()):
                        child.attrib.pop(name, None)

        texts = []
        for element in root.iter():
            if local(element.tag) == "text" and element.text:
                texts.append(element.text.strip())
        sanitized = ET.tostring(root, encoding="unicode")
        sanitized_bytes = sanitized.encode("utf-8")
        await save_generated(sanitized_bytes, Path(filename).stem + "-sanitized.svg", "image/svg+xml", "svg", {
            "removed_elements": removed,
        })

        width = root.attrib.get("width") or root.attrib.get("viewBox", "").split(" ")[2:3]
        height = root.attrib.get("height") or root.attrib.get("viewBox", "").split(" ")[3:4]
        try:
            view_box = [float(v) for v in re.split(r"[ ,]+", root.attrib.get("viewBox", "").strip()) if v]
        except Exception:
            view_box = []
        return {
            "svg": {
                "width": width[0] if isinstance(width, list) and width else width,
                "height": height[0] if isinstance(height, list) and height else height,
                "view_box": view_box,
                "element_count": sum(1 for _ in root.iter()),
                "texts": texts[:200],
                "removed_unsafe_elements": removed,
            },
            "sanitized_svg": sanitized[:max_preview_chars],
            "preview": {"type": "svg", "content": sanitized[:max_preview_chars]},
        }

    async def _extract_map(self, db, data: bytes, filename: str, kind: str, save_generated, max_preview_chars: int) -> dict:
        text = data.decode("utf-8", errors="replace")
        lines: list[list[tuple[float, float]]] = []
        points: list[dict] = []
        properties: list[dict] = []
        source_kind = kind

        def add_point(lon: float, lat: float, name: Optional[str] = None, ele: Optional[float] = None):
            if -180 <= lon <= 180 and -90 <= lat <= 90:
                item = {"lon": round(lon, 7), "lat": round(lat, 7)}
                if name:
                    item["name"] = name
                if ele is not None:
                    item["ele"] = ele
                points.append(item)

        try:
            if kind in ("geojson", "map") and text.lstrip().startswith(("{", "[")):
                source_kind = "geojson"
                geojson = json.loads(text)

                def walk_geometry(geometry: dict, props: Optional[dict] = None):
                    if not geometry:
                        return
                    geo_type = geometry.get("type")
                    coords = geometry.get("coordinates")
                    if geo_type == "Point" and coords:
                        add_point(coords[0], coords[1])
                    elif geo_type in ("MultiPoint",) and coords:
                        for point in coords:
                            add_point(point[0], point[1])
                    elif geo_type in ("LineString",) and coords:
                        lines.append([(float(p[0]), float(p[1])) for p in coords])
                    elif geo_type in ("MultiLineString", "Polygon") and coords:
                        for part in coords:
                            if part and isinstance(part[0], (list, tuple)):
                                lines.append([(float(p[0]), float(p[1])) for p in part])
                    elif geo_type in ("MultiPolygon",) and coords:
                        for polygon in coords:
                            for part in polygon:
                                lines.append([(float(p[0]), float(p[1])) for p in part])
                    if props:
                        properties.append(props)

                features = geojson.get("features") if isinstance(geojson, dict) else None
                if isinstance(features, list):
                    for feature in features[:5000]:
                        if not isinstance(feature, dict):
                            continue
                        walk_geometry(feature.get("geometry") or {}, feature.get("properties") or {})
                elif isinstance(geojson, dict) and geojson.get("type"):
                    walk_geometry(geojson, {})
            elif kind == "gpx" or "<gpx" in text[:2048].lower():
                source_kind = "gpx"
                root = ET.fromstring(text)
                for element in root.iter():
                    tag = element.tag.rsplit("}", 1)[-1].lower()
                    if tag == "trkseg":
                        segment = []
                        for point in element:
                            if point.tag.rsplit("}", 1)[-1].lower() != "trkpt":
                                continue
                            try:
                                lat = float(point.attrib.get("lat", "nan"))
                                lon = float(point.attrib.get("lon", "nan"))
                                ele = None
                                for child in point:
                                    if child.tag.rsplit("}", 1)[-1].lower() == "ele" and child.text:
                                        ele = float(child.text)
                                segment.append((lon, lat))
                                add_point(lon, lat, ele=ele)
                            except Exception:
                                continue
                        if len(segment) >= 2:
                            lines.append(segment)
                    elif tag in ("rtept", "wpt"):
                        try:
                            add_point(float(element.attrib.get("lon", "nan")), float(element.attrib.get("lat", "nan")))
                        except Exception:
                            pass
            elif kind == "kml" or "<kml" in text[:2048].lower():
                source_kind = "kml"
                root = ET.fromstring(text)
                for element in root.iter():
                    if element.tag.rsplit("}", 1)[-1].lower() != "coordinates" or not element.text:
                        continue
                    segment = []
                    for chunk in element.text.strip().split():
                        parts = chunk.split(",")
                        if len(parts) >= 2:
                            try:
                                segment.append((float(parts[0]), float(parts[1])))
                                add_point(float(parts[0]), float(parts[1]))
                            except Exception:
                                continue
                    if len(segment) >= 2:
                        lines.append(segment)
        except Exception as exc:
            return {"error": f"Carte/itinéraire illisible: {exc}", "format": source_kind}

        all_coords = [coord for line in lines for coord in line] + [(p["lon"], p["lat"]) for p in points]
        if not all_coords:
            return {"error": "Aucune coordonnée exploitable.", "format": source_kind}

        lons = [c[0] for c in all_coords]
        lats = [c[1] for c in all_coords]
        bounds = {
            "min_lon": min(lons), "min_lat": min(lats),
            "max_lon": max(lons), "max_lat": max(lats),
        }
        center = {"lon": (bounds["min_lon"] + bounds["max_lon"]) / 2, "lat": (bounds["min_lat"] + bounds["max_lat"]) / 2}

        def haversine(a, b):
            lon1, lat1, lon2, lat2 = map(math.radians, (a[0], a[1], b[0], b[1]))
            dlon, dlat = lon2 - lon1, lat2 - lat1
            h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
            return 2 * 6371000 * math.asin(min(1, math.sqrt(h)))

        distance_m = sum(haversine(line[i], line[i + 1]) for line in lines for i in range(len(line) - 1))
        svg = self._build_map_svg(lines, points, bounds, filename)
        await save_generated(svg.encode("utf-8"), Path(filename).stem + "-map.svg", "image/svg+xml", "map_svg", {
            "bounds": bounds,
        })

        return {
            "format": source_kind,
            "bounds": bounds,
            "center": center,
            "line_count": len(lines),
            "point_count": len(points),
            "distance_m": round(distance_m, 1),
            "distance_km": round(distance_m / 1000, 3),
            "points": points[:2000],
            "properties": properties[:100],
            "preview": {"type": "svg", "content": svg[:max_preview_chars]},
        }

    def _build_map_svg(self, lines, points, bounds, filename) -> str:
        width, height = 900, 620
        pad = 36
        min_lon, max_lon = bounds["min_lon"], bounds["max_lon"]
        min_lat, max_lat = bounds["min_lat"], bounds["max_lat"]
        span_lon = max(max_lon - min_lon, 1e-6)
        span_lat = max(max_lat - min_lat, 1e-6)

        def project(lon, lat):
            x = pad + (lon - min_lon) / span_lon * (width - 2 * pad)
            y = height - pad - (lat - min_lat) / span_lat * (height - 2 * pad)
            return x, y

        polylines = []
        for line in lines:
            if len(line) < 2:
                continue
            if len(line) > 1500:
                step = max(1, len(line) // 1500)
                line = line[::step] + ([line[-1]] if line[-1] != line[::step][-1] else [])
            coords = " ".join(f"{project(lon, lat)[0]:.1f},{project(lon, lat)[1]:.1f}" for lon, lat in line)
            polylines.append(f'<polyline points="{coords}" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />')
        dots = []
        for point in points[:400]:
            x, y = project(point["lon"], point["lat"])
            dots.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.5" fill="#dc2626" stroke="#fff" stroke-width="1.2" />')

        return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}">
  <rect width="100%" height="100%" fill="#f1f5f9"/>
  <g opacity="0.25" stroke="#94a3b8" stroke-width="1">{"".join(f'<line x1="{pad + i*(width-2*pad)/8:.1f}" y1="{pad}" x2="{pad + i*(width-2*pad)/8:.1f}" y2="{height-pad}" />' for i in range(9))}{"".join(f'<line x1="{pad}" y1="{pad + i*(height-2*pad)/6:.1f}" x2="{width-pad}" y2="{pad + i*(height-2*pad)/6:.1f}" />' for i in range(7))}</g>
  {''.join(polylines)}
  {''.join(dots)}
  <g transform="translate({width-52},{pad})">
    <path d="M0,24 L9,0 L18,24 L9,18 Z" fill="#0f172a"/>
    <text x="9" y="38" font-family="monospace" font-size="11" text-anchor="middle" fill="#0f172a">N</text>
  </g>
  <text x="{pad}" y="{height-12}" font-family="monospace" font-size="12" fill="#334155">{filename} — {len(lines)} tracé(s), {len(points)} point(s)</text>
</svg>'''

    async def _extract_archive(self, db, data: bytes, filename: str, save_generated, max_preview_chars: int) -> dict:
        if not zipfile.is_zipfile(io.BytesIO(data)):
            return {"error": "Archive non supportée (ZIP/SRPROJ attendu).", "preview": {"type": "text", "content": ""}}

        entries = []
        text_files = []
        total_uncompressed = 0
        images = 0
        manifest = None
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            infos = archive.infolist()
            if len(infos) > max(settings.ARTIFACT_MAX_FILES, 200):
                raise ValueError(f"Archive trop de fichiers ({len(infos)}).")
            for info in infos[: settings.ARTIFACT_MAX_FILES]:
                total_uncompressed += info.file_size
                if total_uncompressed > self.max_bytes:
                    raise ValueError("Archive décompressée trop volumineuse (protection zip-bomb).")
                safe_name = info.filename.replace("\\", "/")
                if safe_name.startswith("/") or ".." in Path(safe_name).parts:
                    continue
                entries.append({
                    "name": safe_name,
                    "size": info.file_size,
                    "compressed": info.compress_size,
                    "is_dir": info.is_dir(),
                })
                if info.is_dir() or info.file_size > 8 * 1024 * 1024:
                    continue
                if safe_name == "manifest.json":
                    try:
                        manifest = json.loads(archive.read(info).decode("utf-8", errors="replace"))
                    except Exception:
                        manifest = None
                lowered = safe_name.lower()
                if lowered.endswith((".txt", ".md", ".json", ".csv", ".gpx", ".geojson", ".kml", ".svg")):
                    if len(text_files) < 40:
                        try:
                            content = archive.read(info).decode("utf-8", errors="replace")
                        except Exception:
                            content = ""
                        text_files.append({"name": safe_name, "content": content[:6000]})
                elif lowered.endswith((".png", ".jpg", ".jpeg", ".webp")):
                    if images < 20:
                        images += 1
                        try:
                            content = archive.read(info)
                            await save_generated(content, Path(safe_name).name, guess_mime(safe_name), "archive_image", {"archive_entry": safe_name})
                        except Exception:
                            pass

        index_payload = {
            "archive": _safe_filename(filename),
            "entries": entries,
            "manifest": manifest,
            "text_files": text_files,
        }
        await save_generated(
            json.dumps(index_payload, ensure_ascii=False, indent=2).encode("utf-8"),
            Path(filename).stem + "-index.json", "application/json", "archive_index",
        )

        summary = {
            "entry_count": len(entries),
            "uncompressed_bytes": total_uncompressed,
            "images_extracted": images,
            "is_srproj": isinstance(manifest, dict) and manifest.get("schemaVersion") == "2.0",
            "manifest_title": manifest.get("title") if isinstance(manifest, dict) else None,
            "entries_sample": entries[:100],
            "text_files": text_files[:10],
            "preview": {
                "type": "text",
                "content": json.dumps(
                    {"is_srproj": isinstance(manifest, dict), "entry_count": len(entries), "entries": entries[:60]},
                    ensure_ascii=False, indent=2,
                )[:max_preview_chars],
            },
        }
        return summary

    async def _extract_text(self, db, data: bytes, filename: str, save_generated, max_preview_chars: int) -> dict:
        try:
            text = data.decode("utf-8")
        except UnicodeDecodeError:
            try:
                text = data.decode("latin-1")
            except Exception:
                return {"error": "Contenu binaire non pris en charge.", "preview": {"type": "text", "content": ""}}

        lowered = filename.lower()
        language = {
            ".py": "python", ".ts": "typescript", ".tsx": "tsx", ".js": "javascript",
            ".mjs": "javascript", ".json": "json", ".md": "markdown", ".css": "css",
            ".html": "html", ".xml": "xml", ".yml": "yaml", ".yaml": "yaml", ".toml": "toml",
        }.get(Path(lowered).suffix, "text")

        outline = []
        if language in ("python", "typescript", "tsx", "javascript"):
            pattern = re.compile(
                r"^\s*(?:async\s+)?(?:def|class|function|export\s+function|export\s+class|const)\s+([A-Za-z_$][\w$]*)",
                re.MULTILINE,
            )
            for match in pattern.finditer(text):
                line_no = text.count("\n", 0, match.start()) + 1
                outline.append({"name": match.group(1), "line": line_no})
                if len(outline) >= 120:
                    break

        return {
            "language": language,
            "lines": text.count("\n") + 1,
            "characters": len(text),
            "outline": outline,
            "sha256": hashlib.sha256(data).hexdigest(),
            "text": text[:max_preview_chars],
            "text_truncated": len(text) > max_preview_chars,
            "preview": {"type": "text" if language == "text" else "markdown", "content": text[:max_preview_chars]},
        }


artifact_service = ArtifactService()
