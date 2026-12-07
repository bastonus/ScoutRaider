"""Vector renderers for visual ScoutRaider modules.

The TypeScript frontend owns the rich SVG implementations. The MCP backend
needs the same output for graphical codes (maritime flags, Templar crosses),
otherwise it only returns text glyphs that depend on installed fonts.

This module is intentionally dependency-free and ports the critical visual
renderers: International Code of Signals flags and the Templar Maltese-cross
cipher. Colours of maritime flags are preserved; adaptive theming applies to
monochrome ciphers and labels.
"""
from __future__ import annotations

import itertools
from html import escape
from typing import Optional

_ICS_COUNTER = itertools.count(1)

C_BLUE = "#1D4ED8"
C_RED = "#DC2626"
C_YELLOW = "#FACC15"
C_WHITE = "#FFFFFF"
C_BLACK = "#18181B"

NATO_MAP: dict[str, str] = {
    "A": "Alpha", "B": "Bravo", "C": "Charlie", "D": "Delta", "E": "Echo",
    "F": "Foxtrot", "G": "Golf", "H": "Hotel", "I": "India", "J": "Juliett",
    "K": "Kilo", "L": "Lima", "M": "Mike", "N": "November", "O": "Oscar",
    "P": "Papa", "Q": "Quebec", "R": "Romeo", "S": "Sierra", "T": "Tango",
    "U": "Uniform", "V": "Victor", "W": "Whiskey", "X": "X-ray", "Y": "Yankee",
    "Z": "Zulu", "0": "Nadazero", "1": "Unaone", "2": "Bissotwo",
    "3": "Terrathree", "4": "Kartefour", "5": "Pantafive", "6": "Soxisix",
    "7": "Setteseven", "8": "Oktoeight", "9": "Novenine",
}


def _normalize_accents(text: str) -> str:
    import unicodedata
    normalized = unicodedata.normalize("NFKD", text or "")
    return "".join(char for char in normalized if not unicodedata.combining(char))


def _render_single_ics_flag_inner(ch: str, ox: float, oy: float) -> str:
    w, h = 32, 22
    clip_id = f"ics_{ch}_{int(ox)}_{int(oy)}_{next(_ICS_COUNTER)}"
    is_swallowtail = ch in ("A", "B")
    is_pennant = ch.isdigit()

    outline_path = (
        f"M0,0 L{w},0 L{w - 7},{h / 2} L{w},{h} L0,{h} Z" if is_swallowtail
        else f"M0,0 L{w},6 L{w},{h - 6} L0,{h} Z" if is_pennant
        else f"M0,0 L{w},0 L{w},{h} L0,{h} Z"
    )

    body = ""
    if ch == "A":
        body = f'<rect x="0" y="0" width="{w/2}" height="{h}" fill="{C_WHITE}"/><rect x="{w/2}" y="0" width="{w/2}" height="{h}" fill="{C_BLUE}"/>'
    elif ch == "B":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_RED}"/>'
    elif ch == "C":
        body = "".join(
            f'<rect x="0" y="{(index * h) / 5}" width="{w}" height="{h/5 + 0.3}" fill="{color}"/>'
            for index, color in enumerate([C_BLUE, C_WHITE, C_RED, C_WHITE, C_BLUE])
        )
    elif ch == "D":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_YELLOW}"/><rect x="0" y="{h*0.25}" width="{w}" height="{h*0.5}" fill="{C_BLUE}"/>'
    elif ch == "E":
        body = f'<rect x="0" y="0" width="{w}" height="{h/2}" fill="{C_BLUE}"/><rect x="0" y="{h/2}" width="{w}" height="{h/2}" fill="{C_RED}"/>'
    elif ch == "F":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_WHITE}"/><polygon points="{w/2},0 {w},{h/2} {w/2},{h} 0,{h/2}" fill="{C_RED}"/>'
    elif ch == "G":
        body = "".join(
            f'<rect x="{(index * w) / 6}" y="0" width="{w/6 + 0.3}" height="{h}" fill="{C_YELLOW if index % 2 == 0 else C_BLUE}"/>'
            for index in range(6)
        )
    elif ch == "H":
        body = f'<rect x="0" y="0" width="{w/2}" height="{h}" fill="{C_WHITE}"/><rect x="{w/2}" y="0" width="{w/2}" height="{h}" fill="{C_RED}"/>'
    elif ch == "I":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_YELLOW}"/><circle cx="{w/2}" cy="{h/2}" r="5.5" fill="{C_BLACK}"/>'
    elif ch == "J":
        body = "".join(
            f'<rect x="0" y="{(index * h) / 3}" width="{w}" height="{h/3 + 0.3}" fill="{color}"/>'
            for index, color in enumerate([C_BLUE, C_WHITE, C_BLUE])
        )
    elif ch == "K":
        body = f'<rect x="0" y="0" width="{w/2}" height="{h}" fill="{C_YELLOW}"/><rect x="{w/2}" y="0" width="{w/2}" height="{h}" fill="{C_BLUE}"/>'
    elif ch == "L":
        body = (
            f'<rect x="0" y="0" width="{w/2}" height="{h/2}" fill="{C_YELLOW}"/>'
            f'<rect x="{w/2}" y="0" width="{w/2}" height="{h/2}" fill="{C_BLACK}"/>'
            f'<rect x="0" y="{h/2}" width="{w/2}" height="{h/2}" fill="{C_BLACK}"/>'
            f'<rect x="{w/2}" y="{h/2}" width="{w/2}" height="{h/2}" fill="{C_YELLOW}"/>'
        )
    elif ch == "M":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_BLUE}"/><path d="M0,0 L{w},{h} M{w},0 L0,{h}" stroke="{C_WHITE}" stroke-width="4.5"/>'
    elif ch == "N":
        body = "".join(
            f'<rect x="{(col * w) / 4}" y="{(row * h) / 4}" width="{w/4 + 0.3}" height="{h/4 + 0.3}" fill="{C_BLUE if (row + col) % 2 == 0 else C_WHITE}"/>'
            for row in range(4) for col in range(4)
        )
    elif ch == "O":
        body = f'<polygon points="0,0 {w},0 {w},{h}" fill="{C_RED}"/><polygon points="0,0 {w},{h} 0,{h}" fill="{C_YELLOW}"/>'
    elif ch == "P":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_BLUE}"/><rect x="{w*0.28}" y="{h*0.25}" width="{w*0.44}" height="{h*0.5}" fill="{C_WHITE}"/>'
    elif ch == "Q":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_YELLOW}"/>'
    elif ch == "R":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_RED}"/><rect x="{w*0.4}" y="0" width="{w*0.2}" height="{h}" fill="{C_YELLOW}"/><rect x="0" y="{h*0.38}" width="{w}" height="{h*0.24}" fill="{C_YELLOW}"/>'
    elif ch == "S":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_WHITE}"/><rect x="{w*0.28}" y="{h*0.25}" width="{w*0.44}" height="{h*0.5}" fill="{C_BLUE}"/>'
    elif ch == "T":
        body = "".join(
            f'<rect x="{(index * w) / 3}" y="0" width="{w/3 + 0.3}" height="{h}" fill="{color}"/>'
            for index, color in enumerate([C_RED, C_WHITE, C_BLUE])
        )
    elif ch == "U":
        body = f'<rect x="0" y="0" width="{w/2}" height="{h/2}" fill="{C_RED}"/><rect x="{w/2}" y="0" width="{w/2}" height="{h/2}" fill="{C_WHITE}"/><rect x="0" y="{h/2}" width="{w/2}" height="{h/2}" fill="{C_WHITE}"/><rect x="{w/2}" y="{h/2}" width="{w/2}" height="{h/2}" fill="{C_RED}"/>'
    elif ch == "V":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_WHITE}"/><path d="M0,0 L{w},{h} M{w},0 L0,{h}" stroke="{C_RED}" stroke-width="4.5"/>'
    elif ch == "W":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_BLUE}"/><rect x="5" y="4" width="{w-10}" height="{h-8}" fill="{C_WHITE}"/><rect x="10" y="7.5" width="{w-20}" height="{h-15}" fill="{C_RED}"/>'
    elif ch == "X":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_WHITE}"/><rect x="{w*0.4}" y="0" width="{w*0.2}" height="{h}" fill="{C_BLUE}"/><rect x="0" y="{h*0.38}" width="{w}" height="{h*0.24}" fill="{C_BLUE}"/>'
    elif ch == "Y":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_YELLOW}"/>' + "".join(
            f'<polygon points="{x},0 {x+6},0 {x-8},{h} {x-14},{h}" fill="{C_RED}"/>' for x in (-16, -4, 8, 20, 32)
        )
    elif ch == "Z":
        body = (
            f'<polygon points="0,0 {w},0 {w/2},{h/2}" fill="{C_YELLOW}"/>'
            f'<polygon points="{w},0 {w},{h} {w/2},{h/2}" fill="{C_BLUE}"/>'
            f'<polygon points="0,{h} {w},{h} {w/2},{h/2}" fill="{C_RED}"/>'
            f'<polygon points="0,0 0,{h} {w/2},{h/2}" fill="{C_BLACK}"/>'
        )
    elif ch == "0":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_YELLOW}"/><rect x="{w*0.32}" y="0" width="{w*0.36}" height="{h}" fill="{C_RED}"/>'
    elif ch == "1":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_WHITE}"/><circle cx="10" cy="{h/2}" r="4.8" fill="{C_RED}"/>'
    elif ch == "2":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_BLUE}"/><circle cx="10" cy="{h/2}" r="4.8" fill="{C_WHITE}"/>'
    elif ch == "3":
        body = "".join(
            f'<rect x="{(index * w) / 3}" y="0" width="{w/3 + 0.3}" height="{h}" fill="{color}"/>'
            for index, color in enumerate([C_RED, C_WHITE, C_BLUE])
        )
    elif ch == "4":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_RED}"/><rect x="9" y="0" width="5" height="{h}" fill="{C_WHITE}"/><rect x="0" y="{h*0.38}" width="{w}" height="{h*0.24}" fill="{C_WHITE}"/>'
    elif ch == "5":
        body = f'<rect x="0" y="0" width="{w/2}" height="{h}" fill="{C_YELLOW}"/><rect x="{w/2}" y="0" width="{w/2}" height="{h}" fill="{C_BLUE}"/>'
    elif ch == "6":
        body = f'<rect x="0" y="0" width="{w}" height="{h/2}" fill="{C_BLACK}"/><rect x="0" y="{h/2}" width="{w}" height="{h/2}" fill="{C_WHITE}"/>'
    elif ch == "7":
        body = f'<rect x="0" y="0" width="{w}" height="{h/2}" fill="{C_YELLOW}"/><rect x="0" y="{h/2}" width="{w}" height="{h/2}" fill="{C_RED}"/>'
    elif ch == "8":
        body = f'<rect x="0" y="0" width="{w}" height="{h}" fill="{C_WHITE}"/><rect x="9" y="0" width="5" height="{h}" fill="{C_RED}"/><rect x="0" y="{h*0.38}" width="{w}" height="{h*0.24}" fill="{C_RED}"/>'
    elif ch == "9":
        body = f'<rect x="0" y="0" width="{w/2}" height="{h/2}" fill="{C_WHITE}"/><rect x="{w/2}" y="0" width="{w/2}" height="{h/2}" fill="{C_BLACK}"/><rect x="0" y="{h/2}" width="{w/2}" height="{h/2}" fill="{C_RED}"/><rect x="{w/2}" y="{h/2}" width="{w/2}" height="{h/2}" fill="{C_YELLOW}"/>'
    else:
        return ""

    return f'''
    <g transform="translate({ox}, {oy})">
      <defs><clipPath id="{clip_id}"><path d="{outline_path}"/></clipPath></defs>
      <g clip-path="url(#{clip_id})">{body}</g>
      <path d="{outline_path}" fill="none" stroke="rgba(128,128,128,0.55)" stroke-width="1"/>
    </g>
    '''


def render_maritime_svg(text: str, options: Optional[dict] = None) -> str:
    options = options or {}
    clean = _normalize_accents(text or "").upper()
    clean = "".join(char for char in clean if char.isalnum() or char in " \n")
    lines = clean.split("\n")
    flag_w, gap_x, word_gap = 32, 6, 16
    show_labels = bool(options.get("show_labels") or options.get("showSvgLabels"))
    row_h = 40 if show_labels else 28
    label_color = options.get("label_color") or "currentColor"
    max_w = 60
    elements: list[str] = []

    for row_index, line in enumerate(lines):
        oy = 4 + row_index * row_h
        cursor_x = 4
        for word_index, word in enumerate(line.strip().split()):
            if not word:
                continue
            if word_index > 0:
                cursor_x += word_gap
            for char in word:
                if char in NATO_MAP:
                    elements.append(_render_single_ics_flag_inner(char, cursor_x, oy))
                    if show_labels:
                        elements.append(
                            f'<text x="{cursor_x + flag_w / 2}" y="{oy + 33}" text-anchor="middle" '
                            f'font-size="10" font-family="ui-monospace, monospace" fill="{label_color}" opacity="0.78">{escape(char)}</text>'
                        )
                    cursor_x += flag_w + gap_x
        max_w = max(max_w, cursor_x)

    height = max(32, len(lines) * row_h + 6)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{max_w + 4}" height="{height}" '
        f'viewBox="0 0 {max_w + 4} {height}">{"".join(elements)}</svg>'
    )


# ─── Templier (Maltese cross cipher) ────────────────────────────────────────

TEMPLAR_SVG_MAP: dict[str, dict] = {
    "A": {"path": "M5,5 L14,23 L23,5"},
    "B": {"path": "M23,5 L5,14 L23,23"},
    "C": {"path": "M5,23 L14,5 L23,23"},
    "D": {"path": "M5,5 L23,14 L5,23"},
    "E": {"path": "M5,5 L23,14 L5,23 Z"},
    "F": {"path": "M23,5 L5,14 L23,23 Z"},
    "G": {"path": "M14,5 L23,23 L5,23 Z"},
    "H": {"path": "M5,5 L23,5 L14,23 Z"},
    "I": {"path": "M12,4 L19,10 L12,24 L5,10 Z"},
    "J": {"path": "M12,4 L19,10 L12,24 L5,10 Z"},
    "K": {"path": "M4,14 L18,6 L24,14 L18,22 Z"},
    "L": {"path": "M12,4 L19,18 L12,24 L5,18 Z"},
    "M": {"path": "M4,14 L10,6 L24,14 L10,22 Z"},
    "N": {"path": "M4,4 L24,24 M24,4 L4,24"},
    "O": {"path": "M5,5 L14,23 L23,5", "dot": (14, 10)},
    "P": {"path": "M23,5 L5,14 L23,23", "dot": (18, 14)},
    "Q": {"path": "M5,23 L14,5 L23,23", "dot": (14, 18)},
    "R": {"path": "M5,5 L23,14 L5,23", "dot": (10, 14)},
    "S": {"path": "M5,5 L23,5 L14,23 Z", "dot": (14, 11)},
    "T": {"path": "M23,5 L5,14 L23,23 Z", "dot": (17, 14)},
    "U": {"path": "M5,5 L23,14 L5,23 Z", "dot": (11, 14)},
    "V": {"path": "M14,5 L23,23 L5,23 Z", "dot": (14, 17)},
    "W": {"path": "M12,4 L19,18 L12,24 L5,18 Z", "dot": (12, 16)},
    "X": {"path": "M12,4 L19,10 L12,24 L5,10 Z", "dot": (12, 12)},
    "Y": {"path": "M4,14 L18,6 L24,14 L18,22 Z", "dot": (16, 14)},
    "Z": {"path": "M4,14 L10,6 L24,14 L10,22 Z", "dot": (12, 14)},
}


def _render_templar_glyph(defn: dict, stroke: str) -> str:
    dot = defn.get("dot")
    dot_svg = f'<circle cx="{dot[0]}" cy="{dot[1]}" r="2.2" fill="{stroke}"/>' if dot else ""
    return (
        f'<path d="{defn["path"]}" fill="none" stroke="{stroke}" stroke-width="2.1" '
        f'stroke-linecap="round" stroke-linejoin="round"/>{dot_svg}'
    )


def render_templier_svg(text: str, options: Optional[dict] = None) -> str:
    options = options or {}
    clean = _normalize_accents(text or "").upper()
    clean = "".join(char for char in clean if char.isalnum() or char in " \n")
    stroke = options.get("stroke_color") or options.get("strokeColor") or "currentColor"
    show_labels = bool(options.get("show_labels") or options.get("showSvgLabels"))
    lines = clean.split("\n")
    cell_w, row_h = 30, 42 if show_labels else 30
    max_w = 60
    parts: list[str] = []

    for row_index, line in enumerate(lines):
        oy = 4 + row_index * row_h
        cursor_x = 4
        for word_index, word in enumerate(line.strip().split()):
            if not word:
                continue
            if word_index > 0:
                cursor_x += 14
            for char in word:
                defn = TEMPLAR_SVG_MAP.get(char)
                if defn:
                    parts.append(
                        f'<g transform="translate({cursor_x}, {oy})">{_render_templar_glyph(defn, stroke)}</g>'
                    )
                else:
                    # Digits and unsupported characters stay as real text, clearly separated.
                    parts.append(
                        f'<text x="{cursor_x + 12}" y="{oy + 19}" text-anchor="middle" font-size="14" '
                        f'font-weight="600" font-family="ui-sans-serif, system-ui, sans-serif" fill="{stroke}">{escape(char)}</text>'
                    )
                if show_labels:
                    parts.append(
                        f'<text x="{cursor_x + cell_w / 2 - 1}" y="{oy + 35}" text-anchor="middle" font-size="10" '
                        f'font-family="ui-sans-serif, system-ui, sans-serif" fill="{stroke}" opacity="0.72">{escape(char)}</text>'
                    )
                cursor_x += cell_w
        max_w = max(max_w, cursor_x)

    height = max(36, len(lines) * row_h + 6)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{max_w + 4}" height="{height}" '
        f'viewBox="0 0 {max_w + 4} {height}">{"".join(parts)}</svg>'
    )


def render_visual_svg(module_id: str, text: str, options: Optional[dict] = None) -> Optional[str]:
    module = (module_id or "").lower().strip()
    if module == "maritime":
        return render_maritime_svg(text, options)
    if module == "templier":
        return render_templier_svg(text, options)
    return None


VISUAL_MODULES = {"maritime", "templier"}
