"""Server-side SVG/HTML → PNG rendering through headless Chromium.

The application exports vectors as SVG and rasterises them in the browser.
The MCP must produce the same PNGs without a browser window, so we render the
SVG/HTML with the Chromium binary already used for PDF export.

Supports custom dimensions, scale (PNG scale or DPI), background colour and
transparent output.
"""
from __future__ import annotations

import html as html_lib
import os
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Optional

from app.services.pdf_generator import pdf_generator


class RasterError(RuntimeError):
    pass


_NUMBER = r"([0-9]+(?:\.[0-9]+)?)"


def parse_svg_size(svg: str) -> tuple[Optional[float], Optional[float]]:
    width = re.search(r"\bwidth=\"\s*" + _NUMBER + r"(?:px)?\s*\"", svg)
    height = re.search(r"\bheight=\"\s*" + _NUMBER + r"(?:px)?\s*\"", svg)
    if width and height:
        return float(width.group(1)), float(height.group(1))
    viewbox = re.search(
        r"\bviewBox=\"\s*[-0-9.]+\s+[-0-9.]+\s+" + _NUMBER + r"\s+" + _NUMBER + r"\s*\"",
        svg,
        re.IGNORECASE,
    )
    if viewbox:
        return float(viewbox.group(1)), float(viewbox.group(2))
    return None, None


def _chromium_command() -> str:
    binary = os.environ.get("CHROMIUM_BIN") or pdf_generator._find_chromium()
    if not binary:
        raise RasterError("Chromium introuvable sur le serveur")
    return binary


def _screenshot(
    page_html: str,
    png_path: Path,
    width: int,
    height: int,
    scale: float,
    background: str,
    transparent: bool,
    timeout: float,
) -> None:
    binary = _chromium_command()
    with tempfile.TemporaryDirectory(prefix="sr-png-") as tmp_dir:
        tmp = Path(tmp_dir)
        html_path = tmp / "render.html"
        html_path.write_text(page_html, encoding="utf-8")

        env = os.environ.copy()
        env["HOME"] = tmp_dir
        env["XDG_CONFIG_HOME"] = str(tmp / ".config")
        env["XDG_CACHE_HOME"] = str(tmp / ".cache")

        command = [
            binary,
            "--headless=new",
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-gpu",
            "--disable-dev-shm-usage",
            "--disable-extensions",
            "--disable-background-networking",
            "--hide-scrollbars",
            "--mute-audio",
            "--no-first-run",
            "--no-default-browser-check",
            "--run-all-compositor-stages-before-draw",
            "--virtual-time-budget=1500",
            f"--window-size={width},{height}",
            f"--force-device-scale-factor={max(0.25, scale)}",
            f"--screenshot={png_path}",
        ]
        if transparent:
            command.append("--default-background-color=00000000")
        elif background and background.lower() not in ("transparent", "none", "auto"):
            command.append(f"--default-background-color={background.lstrip('#')}")
        command.append(html_path.as_uri())

        try:
            result = subprocess.run(
                command,
                capture_output=True,
                text=True,
                timeout=timeout,
                env=env,
                cwd=tmp_dir,
            )
        except subprocess.TimeoutExpired as exc:
            raise RasterError(f"Chromium a dépassé le délai de {timeout:.0f}s") from exc

        if result.returncode != 0:
            detail = (result.stderr or result.stdout or "").strip()
            raise RasterError(f"Chromium a échoué : {detail[-1200:]}")
        if not png_path.exists() or png_path.stat().st_size < 100:
            raise RasterError("Chromium n'a produit aucune image PNG")


def _page_for_svg(
    svg: str,
    width: int,
    height: int,
    background: str,
    transparent: bool,
    extra_css: str = "",
) -> str:
    body_background = "transparent" if transparent else background
    return f"""<!doctype html>
<html><head><meta charset="utf-8">
<style>
  html, body {{ margin:0; padding:0; width:{width}px; height:{height}px; overflow:hidden; background:{body_background}; }}
  body > svg {{ display:block; width:{width}px; height:{height}px; }}
  {extra_css}
</style></head>
<body>{svg}</body></html>"""


def svg_to_png(
    svg: str,
    *,
    width: Optional[float] = None,
    height: Optional[float] = None,
    scale: float = 2.0,
    dpi: Optional[float] = None,
    background: str = "#FFFFFF",
    transparent: bool = False,
    extra_css: str = "",
    timeout: float = 90.0,
) -> tuple[bytes, int, int]:
    if not svg or "<svg" not in svg:
        raise RasterError("SVG vide ou invalide")
    natural_w, natural_h = parse_svg_size(svg)
    css_w = int(round(float(width or natural_w or 800)))
    css_h = int(round(float(height or natural_h or 600)))
    css_w = max(8, min(12000, css_w))
    css_h = max(8, min(12000, css_h))

    effective_scale = float(scale or 1.0)
    if dpi:
        effective_scale *= float(dpi) / 96.0
    effective_scale = max(0.25, min(8.0, effective_scale))

    page = _page_for_svg(svg, css_w, css_h, background, transparent, extra_css)
    with tempfile.TemporaryDirectory(prefix="sr-png-out-") as tmp_dir:
        png_path = Path(tmp_dir) / "image.png"
        _screenshot(page, png_path, css_w, css_h, effective_scale, background, transparent, timeout)
        data = png_path.read_bytes()
    if not data.startswith(b"\x89PNG"):
        raise RasterError("Le fichier produit n'est pas un PNG valide")
    return data, int(round(css_w * effective_scale)), int(round(css_h * effective_scale))


def html_to_png(
    html: str,
    *,
    width: int = 1200,
    height: int = 1600,
    scale: float = 1.0,
    dpi: Optional[float] = None,
    background: str = "#FFFFFF",
    transparent: bool = False,
    timeout: float = 120.0,
) -> tuple[bytes, int, int]:
    css_w = max(8, min(12000, int(width or 1200)))
    css_h = max(8, min(12000, int(height or 1600)))
    effective_scale = max(0.25, min(8.0, float(scale or 1.0)))
    if dpi:
        effective_scale *= float(dpi) / 96.0

    body_background = "transparent" if transparent else background
    prepared = html
    if "<body" in prepared:
        prepared = re.sub(
            r"<body([^>]*)>",
            lambda match: f'<body{match.group(1)} style="margin:0;padding:0;background:{body_background};">',
            prepared,
            count=1,
            flags=re.IGNORECASE,
        )
    else:
        prepared = f"<html><body style=\"margin:0;padding:0;background:{body_background};\">{html}</body></html>"

    with tempfile.TemporaryDirectory(prefix="sr-png-out-") as tmp_dir:
        png_path = Path(tmp_dir) / "page.png"
        _screenshot(prepared, png_path, css_w, css_h, effective_scale, background, transparent, timeout)
        data = png_path.read_bytes()
    if not data.startswith(b"\x89PNG"):
        raise RasterError("Le fichier produit n'est pas un PNG valide")
    return data, int(round(css_w * effective_scale)), int(round(css_h * effective_scale))
