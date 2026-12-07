"""Safe source-code search & read helpers for autonomous agents.

Only a whitelist of project roots is scanned; results contain relative paths,
line numbers and small snippets so an agent can then request a precise range.
"""
from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Iterable, Optional

from app.config import settings

REPO_ROOT = Path(__file__).resolve().parents[3]
SEARCH_ROOTS = {
    "src": REPO_ROOT / "src",
    "backend": REPO_ROOT / "backend" / "app",
    "legacy": REPO_ROOT / "legacy",
    "server": REPO_ROOT / "server",
    "electron": REPO_ROOT / "electron",
    "docs": REPO_ROOT / "docs",
    "scripts": REPO_ROOT / "scripts",
}
TEXT_EXTENSIONS = {
    ".py", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".md", ".txt",
    ".css", ".scss", ".html", ".yml", ".yaml", ".toml", ".sql", ".sh", ".conf",
}
SKIP_DIRS = {
    "node_modules", ".git", "__pycache__", "dist", "dist_electron", "build",
    ".cache", ".pytest_cache", "venv", ".venv", "coverage", ".collab-data",
    "mapy.com_files", "Mapy.com_files", "capture", "inbox", "pinned",
}
MAX_FILE_BYTES = 2 * 1024 * 1024


def _iter_files(scope: str) -> Iterable[Path]:
    root = SEARCH_ROOTS.get(scope)
    if not root or not root.exists():
        return
    count = 0
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith(".")]
        for filename in filenames:
            path = Path(dirpath) / filename
            if path.suffix.lower() not in TEXT_EXTENSIONS:
                continue
            try:
                if path.stat().st_size > MAX_FILE_BYTES:
                    continue
            except OSError:
                continue
            count += 1
            if count > 8000:
                return
            yield path


def _compile(query: str, regex: bool, case_sensitive: bool):
    flags = 0 if case_sensitive else re.IGNORECASE
    pattern = query if regex else re.escape(query)
    return re.compile(pattern, flags)


def search_code(
    query: str,
    scopes: Optional[list[str]] = None,
    regex: bool = False,
    case_sensitive: bool = False,
    max_results: int = 50,
    context_lines: int = 2,
) -> dict:
    query = (query or "").strip()
    if not query:
        return {"query": query, "results": [], "count": 0, "error": "Requête vide."}
    if len(query) > 300:
        return {"query": query, "results": [], "count": 0, "error": "Requête trop longue."}

    limit = max(1, min(int(max_results), settings.CODE_SEARCH_MAX_RESULTS))
    chosen_scopes = [scope for scope in (scopes or list(SEARCH_ROOTS.keys())) if scope in SEARCH_ROOTS]
    if not chosen_scopes:
        chosen_scopes = list(SEARCH_ROOTS.keys())
    try:
        pattern = _compile(query, regex, case_sensitive)
    except re.error as exc:
        return {"query": query, "results": [], "count": 0, "error": f"Regex invalide: {exc}"}

    results = []
    files_with_matches = 0
    total_matches = 0
    for scope in chosen_scopes:
        for path in _iter_files(scope):
            try:
                text = path.read_text(encoding="utf-8", errors="replace")
            except OSError:
                continue
            lines = text.splitlines()
            file_matches = 0
            for index, line in enumerate(lines):
                if not pattern.search(line):
                    continue
                file_matches += 1
                total_matches += 1
                if len(results) >= limit:
                    break
                start = max(0, index - max(0, context_lines))
                end = min(len(lines), index + max(0, context_lines) + 1)
                results.append({
                    "path": str(path.relative_to(REPO_ROOT)),
                    "scope": scope,
                    "line": index + 1,
                    "column": (pattern.search(line).start() + 1) if pattern.search(line) else 1,
                    "snippet": "\n".join(f"{number + 1:>5} | {lines[number]}" for number in range(start, end)),
                })
                if len(results) >= limit:
                    break
            if file_matches:
                files_with_matches += 1
            if len(results) >= limit:
                break
        if len(results) >= limit:
            break

    return {
        "query": query,
        "scopes": chosen_scopes,
        "regex": regex,
        "case_sensitive": case_sensitive,
        "count": len(results),
        "total_matches_seen": total_matches,
        "files_with_matches": files_with_matches,
        "truncated": len(results) >= limit,
        "results": results,
    }


def _resolve_allowed(path: str) -> Path:
    candidate = Path(path)
    if not candidate.is_absolute():
        candidate = REPO_ROOT / candidate
    resolved = candidate.resolve()
    allowed = False
    for root in SEARCH_ROOTS.values():
        try:
            resolved.relative_to(root.resolve())
            allowed = True
            break
        except (ValueError, OSError):
            continue
    if not allowed:
        raise PermissionError("Chemin hors des répertoires autorisés.")
    if resolved.suffix.lower() not in TEXT_EXTENSIONS:
        raise PermissionError("Extension non autorisée pour la lecture de code.")
    return resolved


def read_code(path: str, start_line: int = 1, end_line: Optional[int] = None, max_lines: int = 2000) -> dict:
    resolved = _resolve_allowed(path)
    if not resolved.exists():
        raise FileNotFoundError("Fichier introuvable.")
    text = resolved.read_text(encoding="utf-8", errors="replace")
    lines = text.splitlines()
    start = max(1, min(int(start_line or 1), len(lines) or 1))
    end = int(end_line or min(len(lines), start + max_lines - 1))
    end = max(start, min(end, start + max_lines - 1, len(lines)))
    excerpt = "\n".join(f"{number + 1:>5} | {lines[number]}" for number in range(start - 1, end))
    return {
        "path": str(resolved.relative_to(REPO_ROOT)),
        "start_line": start,
        "end_line": end,
        "total_lines": len(lines),
        "content": excerpt,
    }
