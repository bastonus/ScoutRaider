"""Export capability catalogue exposed to MCP agents.

Values mirror the frontend:
* ``DEFAULT_EXPORT_CONFIG`` / ``CodeExportConfig`` in ``src/logic/codeExport.ts``
* ``PAGE_FORMAT_DIMENSIONS_MM`` / ``DEFAULT_CARNET_PAGE_LAYOUT`` in
  ``src/logic/PageExportEngine.ts``
* ``ExportPipelineOptions`` in ``src/logic/ExportService.ts``
"""
from __future__ import annotations

MM_TO_PX = 96 / 25.4

CODE_EXPORT_DEFAULTS = {
    "format": "png",
    "bgColor": "#FFFFFF",
    "fgColor": "#09090B",
    "borderColor": "#E2E8F0",
    "borderWidth": 0,
    "borderRadius": 12,
    "aspectPreset": "auto",
    "customWidth": 800,
    "customHeight": 500,
    "fitMode": "contain",
    "align": "center",
    "paddingX": 32,
    "paddingY": 28,
    "itemGap": 10,
    "lineGap": 14,
    "scale": 1.4,
    "wrapWidthRatio": 1,
    "pngScale": 2,
    "showLabels": False,
}

CODE_EXPORT_OPTIONS = {
    "format": ["svg", "png"],
    "aspectPreset": ["auto", "1:1", "4:3", "16:9", "3:4", "3:1", "custom"],
    "fitMode": ["contain", "stretch", "natural"],
    "align": ["left", "center", "right"],
    "pngScale": [1, 2, 3, 4],
    "borderWidth": {"min": 0, "max": 40, "step": 1},
    "borderRadius": {"min": 0, "max": 80, "step": 1},
    "customWidth": {"min": 80, "max": 8000, "default": 800},
    "customHeight": {"min": 80, "max": 8000, "default": 500},
    "paddingX": {"min": 0, "max": 400, "default": 32},
    "paddingY": {"min": 0, "max": 400, "default": 28},
    "itemGap": {"min": 0, "max": 200, "default": 10},
    "lineGap": {"min": 0, "max": 200, "default": 14},
    "scale": {"min": 0.5, "max": 4, "step": 0.1, "default": 1.4},
    "wrapWidthRatio": {"min": 0.25, "max": 2, "step": 0.05, "default": 1},
}

ASPECT_RATIOS = {
    "auto": None,
    "1:1": 1,
    "4:3": 4 / 3,
    "16:9": 16 / 9,
    "3:4": 3 / 4,
    "3:1": 3,
    "custom": None,
}

PAGE_FORMATS = {
    "A4": {"widthMm": 210, "heightMm": 297, "label": "A4 (210 × 297 mm)"},
    "A5": {"widthMm": 148, "heightMm": 210, "label": "A5 (148 × 210 mm)"},
    "A3": {"widthMm": 297, "heightMm": 420, "label": "A3 (297 × 420 mm)"},
    "letter": {"widthMm": 215.9, "heightMm": 279.4, "label": "Letter (216 × 279 mm)"},
}

for _name, _dims in PAGE_FORMATS.items():
    _dims["widthPx"] = round(_dims["widthMm"] * MM_TO_PX, 2)
    _dims["heightPx"] = round(_dims["heightMm"] * MM_TO_PX, 2)

CARNET_PAGE_DEFAULTS = {
    "mode": "scroll",
    "format": "A4",
    "orientation": "portrait",
    "marginsMm": {"top": 18, "right": 18, "bottom": 18, "left": 18},
    "paperTheme": "paper",
    "separatePages": True,
    "pageGapPx": 24,
    "showPageNumbers": True,
    "showStageBadgesInExport": False,
    "header": {
        "enabled": False,
        "left": "{{title}}",
        "center": "",
        "right": "{{date}}",
        "fontSizePt": 8.5,
        "color": "",
        "showBorder": True,
        "showOnFirstPage": False,
    },
    "footer": {
        "enabled": True,
        "left": "",
        "center": "{{page}} / {{pages}}",
        "right": "",
        "fontSizePt": 8.5,
        "color": "",
        "showBorder": False,
        "showOnFirstPage": True,
    },
    "zoom": 1,
}

CARNET_EXPORT_OPTIONS = {
    "title": {"type": "string"},
    "subtitle": {"type": "string"},
    "version": {"enum": ["participant", "solution", "both"], "default": "participant"},
    "includeGeneralMap": {"type": "boolean", "default": False},
    "includeElevationProfile": {"type": "boolean", "default": False},
    "includeMapPagination": {"type": "boolean", "default": False},
    "includeAnnexes": {"type": "boolean", "default": True},
    "pdfEngine": {"enum": ["weasyprint", "electron", "auto"], "default": "auto"},
    "csvColumns": {"type": "array", "items": "CsvColumnKey"},
    "csvSeparator": {"type": "string", "default": ";"},
    "csvMaxPois": {"type": "integer"},
    "enrichedAddresses": {"type": "object", "description": "stage id → reverse geocoded address"},
    "pageLayout": {"type": "object", "default": CARNET_PAGE_DEFAULTS},
    "width": {"type": "number", "description": "largeur PNG/HTML en pixels"},
    "height": {"type": "number", "description": "hauteur PNG/HTML en pixels"},
    "scale": {"type": "number", "default": 1},
    "dpi": {"type": "integer", "default": 96},
    "background": {"type": "string", "default": "#FFFFFF"},
    "transparent": {"type": "boolean", "default": False},
}

ANNEXE_CONFIG_DEFAULTS = {
    "accentColor": None,
    "helpLevel": "all",
    "showDigits": True,
    "showLetterTable": True,
    "showExplanation": True,
    "dotRadius": None,
    "skeletonWidth": None,
    "skeletonOpacity": None,
    "strokeWidth": None,
    "customLabels": {},
    "customColors": {},
    "bookText": None,
    "docColorMode": "single",
    "docAccentColor": None,
}

ANNEXE_CONFIG_OPTIONS = {
    "helpLevel": ["schemas", "half", "all"],
    "showDigits": {"type": "boolean", "default": True},
    "showLetterTable": {"type": "boolean", "default": True},
    "showExplanation": {"type": "boolean", "default": True},
    "accentColor": {"type": "string", "description": "couleur d'accent (défaut : module/document)"},
    "dotRadius": {"min": 0.5, "max": 20, "step": 0.1},
    "skeletonWidth": {"min": 0.5, "max": 20, "step": 0.1},
    "skeletonOpacity": {"min": 0, "max": 1, "step": 0.05},
    "strokeWidth": {"min": 0.5, "max": 20, "step": 0.1},
    "customLabels": {
        "type": "object",
        "description": (
            "libellés personnalisés {clé: texte} ; clés = title, subtitle, explanation "
            "puis chaque clé de editable_fields (lettres, légendes, crédits, libellés)"
        ),
        "keys": ["title", "subtitle", "explanation", "*(editable_fields[].key)"],
    },
    "customColors": {"type": "object", "description": "couleurs personnalisées {clé: #hex}"},
    "bookText": {"type": "string", "description": "texte de référence des codes de livre"},
    "docColorMode": ["single", "by_module"],
}

CSV_COLUMNS = [
    {"key": "step_label", "label": "étape"},
    {"key": "stage_loc", "label": "coord. étape"},
    {"key": "stage_address", "label": "adresse étape"},
    {"key": "number", "label": "nœud #"},
    {"key": "node_loc", "label": "coord. nœud"},
    {"key": "azimuth", "label": "azimut (°)"},
    {"key": "distance", "label": "segment (m)"},
    {"key": "km_leg", "label": "cumul étape (m)"},
    {"key": "km_total", "label": "cumul total (m)"},
    {"key": "module", "label": "module"},
    {"key": "text_encoded", "label": "énigme"},
    {"key": "text_solution", "label": "solution"},
    {"key": "pois_exploded", "label": "landmarks (colonnes)"},
    {"key": "pois_merged", "label": "landmarks (liste)"},
]

EXPORT_FORMATS = {
    "svg": {"kind": "vector", "transparent": True, "dimensions": "customWidth × customHeight"},
    "png": {
        "kind": "raster",
        "scales": [1, 2, 3, 4],
        "transparent": True,
        "dimensions": "width × height",
        "parameters": ["width", "height", "scale", "pngScale", "dpi", "background", "transparent", "bgColor", "fgColor"],
    },
    "pdf": {"kind": "paged", "sizes": list(PAGE_FORMATS.keys()), "margins": True, "versions": ["participant", "solution", "both"]},
    "html": {"kind": "document", "inline_assets": True, "standalone": True},
    "image": {"kind": "raster", "aliases": ["png", "jpg", "webp"], "dimensions": "width × height"},
    "csv": {"kind": "table", "columns": CSV_COLUMNS, "separator": True},
    "tsv": {"kind": "table", "columns": CSV_COLUMNS, "separator": "\\t"},
    "srdoc": {"kind": "legacy", "description": "ancien format JSON"},
    "srproj": {"kind": "archive", "description": "ZIP manifest + assets"},
    "json": {"kind": "data", "description": "état complet AppState"},
    "markdown": {"kind": "text", "description": "texte structuré du carnet"},
    "classeur": {"kind": "bundle", "description": "archive ZIP multi-documents (manifests JSON + HTML par carnet)"},
}

EXPORT_CAPABILITIES = {
    "code": {
        "defaults": CODE_EXPORT_DEFAULTS,
        "options": CODE_EXPORT_OPTIONS,
        "aspectRatios": ASPECT_RATIOS,
        "note": "Rendu d'un code/segment. Le MCP expose width/height/background/color via scout_set_segment_output et scout_render_segment.",
    },
    "annexe": {
        "defaults": {**CODE_EXPORT_DEFAULTS, **ANNEXE_CONFIG_DEFAULTS},
        "options": ANNEXE_CONFIG_OPTIONS,
        "exportDefaults": CODE_EXPORT_DEFAULTS,
        "exportOptions": CODE_EXPORT_OPTIONS,
        "aspectRatios": ASPECT_RATIOS,
        "formats": ["svg", "png"],
        "note": "Annexe d'un code (schémas, tables, explication). Même compositeur que l'application.",
    },
    "carnet": {
        "defaults": {
            "version": "participant",
            "includeGeneralMap": False,
            "includeElevationProfile": False,
            "includeMapPagination": False,
            "includeAnnexes": True,
            "pdfEngine": "auto",
            "csvSeparator": ";",
            "scale": 1,
            "dpi": 96,
            "background": "#FFFFFF",
            "transparent": False,
            "pageLayout": CARNET_PAGE_DEFAULTS,
        },
        "options": CARNET_EXPORT_OPTIONS,
    },
    "pageFormats": PAGE_FORMATS,
    "csvColumns": CSV_COLUMNS,
    "formats": EXPORT_FORMATS,
}
