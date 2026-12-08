"""Bridge to the real frontend module implementations.

The 400+ modules are TypeScript files under ``src/modules``. Rather than
reimplementing each cipher in Python, we bundle their real default exports into
``module_runner.mjs`` (esbuild) and call it over stdin/stdout. This guarantees
MCP encoding/decoding/SVG matches the application exactly.

If Node.js is unavailable (e.g. a minimal backend image), callers fall back to
the native Python encoder/renderer subset.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any, Optional

RUNNER_PATH = Path(__file__).resolve().with_name("module_runner.mjs")
NODE_BINARY = os.getenv("SCOUTRAIDER_NODE_BINARY") or shutil.which("node") or shutil.which("nodejs")


def available() -> bool:
    return bool(NODE_BINARY and RUNNER_PATH.exists())


def run_module(
    module_id: str,
    text: str,
    options: Optional[dict] = None,
    mode: str = "encode",
    timeout: float = 20.0,
) -> Optional[dict[str, Any]]:
    """Run one frontend module; returns ``None`` when the bridge is unavailable."""
    if not available():
        return None
    request = json.dumps({
        "module_id": module_id,
        "text": text,
        "options": options or {},
        "mode": mode,
    }, ensure_ascii=False)
    try:
        completed = subprocess.run(
            [str(NODE_BINARY), str(RUNNER_PATH)],
            input=request,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if completed.returncode != 0 or not completed.stdout.strip():
        return None
    try:
        payload = json.loads(completed.stdout)
    except json.JSONDecodeError:
        return None
    return payload if isinstance(payload, dict) and payload.get("ok") else None
