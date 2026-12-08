"""Authoritative module catalog for the MCP layer.

The frontend ships ~400 modules under ``src/modules/*/manifest.json`` while the
legacy Python registry only contains a dozen. Agents must see the whole library,
search it by name/keyword/alias, and resolve identifiers such as ``vertical``
(folder) to the canonical manifest id ``codage_vertical``.
"""
from __future__ import annotations

import json
import re
import threading
from pathlib import Path
from typing import Any, Optional

REPO_ROOT = Path(__file__).resolve().parents[3]
FRONTEND_MODULES_DIR = REPO_ROOT / "src" / "modules"
LEGACY_MODULES_DIR = REPO_ROOT / "legacy" / "modules"
SETTINGS_FILE = Path(__file__).resolve().with_name("module_settings.generated.json")
MANIFEST_INDEX_FILE = Path(__file__).resolve().with_name("module_catalog.generated.json")


def _normalize(value: Any) -> str:
    text = str(value or "").lower()
    text = re.sub(r"[\u0300-\u036f]", "", text)
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def _slug(value: str) -> str:
    return re.sub(r"[^a-z0-9_]+", "_", str(value or "").lower()).strip("_")


class ModuleCatalog:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._modules: dict[str, dict] = {}
        self._aliases: dict[str, str] = {}
        self._loaded = False

    def _add(self, module: dict) -> None:
        canonical = module["id"]
        self._modules[canonical] = module
        for alias in {
            canonical,
            module.get("folder"),
            module.get("name"),
            module.get("short_desc"),
            module.get("label"),
            *module.get("keywords", []),
            *module.get("aliases", []),
        }:
            if not alias:
                continue
            key = _normalize(alias)
            if key:
                self._aliases.setdefault(key, canonical)
            folder_key = _slug(alias)
            if folder_key:
                self._aliases.setdefault(folder_key, canonical)

    def load(self, force: bool = False) -> None:
        with self._lock:
            if self._loaded and not force:
                return
            modules: dict[str, dict] = {}

            settings_map: dict[str, list] = {}
            if SETTINGS_FILE.exists():
                try:
                    settings_map = json.loads(SETTINGS_FILE.read_text(encoding="utf-8")).get("modules", {})
                except Exception:
                    settings_map = {}

            def register(manifest: dict, folder: str, source: str, base_dir: Path) -> None:
                canonical = str(manifest.get("id") or folder).strip() or folder
                description = manifest.get("description") or manifest.get("shortDesc") or ""
                settings = manifest.get("settings") or settings_map.get(folder) or []
                module = {
                    "id": canonical,
                    "folder": folder,
                    "name": manifest.get("name") or canonical.replace("_", " ").title(),
                    "label": manifest.get("label") or manifest.get("name") or canonical,
                    "short_desc": manifest.get("shortDesc") or "",
                    "version": manifest.get("version") or "1.0.0",
                    "description": description,
                    "category": str(manifest.get("category") or "crypted_message"),
                    "resource_type": str(manifest.get("resource_type") or "crypto_module"),
                    "data_capability": manifest.get("data_capability") or manifest.get("capability") or "alphabetic",
                    "render_type": str(manifest.get("render_type") or "text").lower(),
                    "keywords": [str(item) for item in manifest.get("keywords", [])],
                    "aliases": [str(item) for item in manifest.get("aliases", [])],
                    "author": manifest.get("author") or "ScoutRaider",
                    "source": source,
                    "path": str((base_dir / folder / "manifest.json").relative_to(REPO_ROOT)) if source == "frontend" else str(base_dir / folder),
                    "supported_inputs": manifest.get("supported_inputs") or ["raw_text"],
                    "supports_decode": bool(manifest.get("supportsDecode")),
                    "has_custom_font": bool(manifest.get("hasCustomFont") or manifest.get("fontFaces")),
                    "accent_color": manifest.get("accentColor"),
                    "settings": settings,
                    "settings_keys": [str(item.get("key")) for item in settings if isinstance(item, dict) and item.get("key")],
                    "raw": manifest,
                }
                previous = modules.get(canonical)
                # Frontend manifests are richer; prefer them over legacy duplicates.
                if not previous or source == "frontend":
                    modules[canonical] = module

            if FRONTEND_MODULES_DIR.exists():
                for manifest_path in sorted(FRONTEND_MODULES_DIR.glob("*/manifest.json")):
                    try:
                        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
                    except Exception:
                        continue
                    register(manifest, manifest_path.parent.name, "frontend", FRONTEND_MODULES_DIR)
            elif MANIFEST_INDEX_FILE.exists():
                # Production images only copy ``backend/app``; use the generated
                # manifest index so the 400+ module catalog stays available.
                try:
                    index = json.loads(MANIFEST_INDEX_FILE.read_text(encoding="utf-8"))
                    for entry in index.get("modules", []):
                        manifest = entry.get("manifest") or {}
                        folder = entry.get("folder") or manifest.get("id") or "module"
                        register(manifest, folder, "generated", REPO_ROOT)
                except Exception:
                    pass

            if LEGACY_MODULES_DIR.exists():
                for manifest_path in sorted(LEGACY_MODULES_DIR.glob("*/manifest.json")):
                    try:
                        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
                    except Exception:
                        manifest = {"id": manifest_path.parent.name, "name": manifest_path.parent.name}
                    register(manifest, manifest_path.parent.name, "legacy", LEGACY_MODULES_DIR)
                for folder in sorted(LEGACY_MODULES_DIR.iterdir()):
                    if folder.is_dir() and not (folder / "manifest.json").exists() and folder.name not in modules:
                        register(
                            {"id": folder.name, "name": folder.name.replace("_", " ").title()},
                            folder.name, "legacy", LEGACY_MODULES_DIR,
                        )

            self._modules = modules
            self._aliases = {}
            for module in modules.values():
                self._add(module)
            self._loaded = True

    def list(self) -> list[dict]:
        self.load()
        return sorted(
            self._modules.values(),
            key=lambda item: (str(item.get("name") or "").lower(), item.get("id") or ""),
        )

    def get(self, identifier: str) -> Optional[dict]:
        self.load()
        key = _normalize(identifier)
        if not key:
            return None
        # Exact folder/id always wins over keyword aliases (e.g. "vigenere"
        # must not resolve to "chiffre_autoclave" because of a keyword).
        slug = _slug(identifier)
        for module in self._modules.values():
            if key == _normalize(module.get("id")) or key == _normalize(module.get("folder")) or slug == _slug(module.get("folder")):
                return module
        canonical = self._aliases.get(key) or self._aliases.get(slug)
        if not canonical:
            # Fuzzy fallback: exact keyword/id contained in the query.
            for module in self._modules.values():
                if key in _normalize(module.get("name")) or key in _normalize(module.get("folder")):
                    return module
        return self._modules.get(canonical) if canonical else None

    def search(
        self,
        query: str = "",
        capability: Optional[str] = None,
        resource_type: Optional[str] = None,
        limit: int = 200,
    ) -> list[dict]:
        self.load()
        needle = _normalize(query)
        capability = (capability or "").lower()
        resource_type = (resource_type or "").lower()
        results = []
        for module in self._modules.values():
            if capability and capability != "all" and str(module.get("data_capability")).lower() != capability:
                continue
            if resource_type and resource_type != "all" and str(module.get("resource_type")).lower() != resource_type:
                continue
            if needle:
                haystack = " ".join(
                    _normalize(part)
                    for part in (
                        module.get("id"), module.get("folder"), module.get("name"),
                        module.get("label"), module.get("short_desc"), module.get("description"),
                        " ".join(module.get("keywords", [])), " ".join(module.get("aliases", [])),
                    )
                )
                if needle not in haystack:
                    continue
            results.append(module)
        results.sort(key=lambda item: (str(item.get("name") or "").lower(), item.get("id") or ""))
        return results[:max(1, min(int(limit or 200), 1000))]

    def public(self, module: dict, include_settings: bool = False) -> dict:
        payload = {
            "id": module.get("id"),
            "folder": module.get("folder"),
            "name": module.get("name"),
            "label": module.get("label"),
            "version": module.get("version"),
            "resource_type": module.get("resource_type"),
            "data_capability": module.get("data_capability"),
            "render_type": module.get("render_type"),
            "category": module.get("category"),
            "description": module.get("description"),
            "short_desc": module.get("short_desc"),
            "keywords": module.get("keywords", []),
            "aliases": sorted({module.get("id"), module.get("folder"), *module.get("keywords", [])}),
            "supports_decode": module.get("supports_decode"),
            "has_custom_font": module.get("has_custom_font"),
            "accent_color": module.get("accent_color"),
            "source": module.get("source"),
            "path": module.get("path"),
            "settings_count": len(module.get("settings") or []),
            "settings_keys": module.get("settings_keys") or [],
        }
        if include_settings:
            payload["settings"] = module.get("settings") or []
        return payload


module_catalog = ModuleCatalog()
