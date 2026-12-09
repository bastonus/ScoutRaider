"""
Model Context Protocol (MCP) server for ScoutRaider Suite.

The server is agent-first: an assistant can bootstrap a temporary guest
workspace, create and edit documents, encode/decode messages, search the code
base, upload/extract PDFs, images, SVG and maps, manage Yjs versions, export
artefacts and query external connectors — all through one JSON-RPC surface.

Protocol notes
--------------
* JSON-RPC 2.0, MCP ``tools`` / ``resources`` / ``prompts`` capabilities.
* Transport-agnostic: the FastAPI adapter exposes Streamable HTTP + SSE and a
  stdio runner is included for desktop clients.
* Tool failures are returned as ``isError: true`` (per MCP spec); transport
  failures use JSON-RPC error codes.
"""
from __future__ import annotations

import asyncio
import base64
import csv
import hashlib
import html as html_lib
import io
import json
import math
import re
import uuid
import zipfile
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, Iterable, List, Optional

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from sqlalchemy.orm.attributes import flag_modified

from app.config import settings
from app.models.document import Document
from app.modules.catalog import module_catalog
from app.modules.export_capabilities import EXPORT_CAPABILITIES

logger = __import__("logging").getLogger("scoutraider.mcp")

MCP_VERSION = "2024-11-05"
SUPPORTED_PROTOCOL_VERSIONS = ["2024-11-05", "2025-03-26", "2025-06-18"]
SERVER_NAME = "ScoutRaider"
SERVER_VERSION = "2.0.0"

# Tools that never require persistence/authentication. They are also available
# through the legacy synchronous ``handle_request`` API used by unit tests.
PUBLIC_TOOLS = {
    "scout_get_project_summary",
    "scout_encode_text",
    "scout_decode_text",
    "scout_list_cryptographic_modules",
    "scout_get_module_settings",
    "scout_get_export_options",
    "scout_list_annexes",
    "scout_audit_safety",
    "scout_hub_query_catalog",
    "scout_hub_get_manifest",
    "scout_hub_validate_manifest",
    "scout_hub_resolve_dependencies",
    "scout_hub_generate_template",
    "scout_solve_diffraction",
    "scout_render_segment",
    "scout_ai_status",
    "scout_whoami",
    "scout_guest_start",
}

SCOPE_READ = "read"
SCOPE_WRITE = "write"
SCOPE_EXPORT = "export"
SCOPE_AI = "ai"
SCOPE_CONNECTORS = "connectors"
SCOPE_KEYS = "keys"
SCOPE_ADMIN = "admin"


def _utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ─── Tool schema helpers ─────────────────────────────────────────────────────

def _p(type_: str, description: str, **extra: Any) -> dict:
    payload = {"type": type_, "description": description}
    payload.update({key: value for key, value in extra.items() if value is not None})
    return payload


def _tool(
    name: str,
    title: str,
    description: str,
    properties: Optional[dict] = None,
    required: Optional[list[str]] = None,
    *,
    read_only: bool = False,
    destructive: bool = False,
    idempotent: bool = True,
    open_world: bool = False,
    scopes: Optional[list[str]] = None,
) -> dict:
    return {
        "name": name,
        "title": title,
        "description": description,
        "inputSchema": {
            "type": "object",
            "properties": properties or {},
            "required": required or [],
            "additionalProperties": False,
        },
        "annotations": {
            "title": title,
            "readOnlyHint": read_only,
            "destructiveHint": destructive,
            "idempotentHint": idempotent,
            "openWorldHint": open_world,
        },
        "_meta": {"scoutraider/scopes": scopes or []},
    }


PROJECT_ID = _p("string", "Identifiant UUID du projet (ou identifiant de partage).")
STATE = _p("object", "État complet AppState/editor_doc du document (JSON).")
EXPECTED_VERSION = _p("integer", "Version attendue pour le verrouillage optimiste.", minimum=1)


def _annexe_config_properties() -> dict:
    return {
        "accent_color": _p("string", "Couleur d'accent de l'annexe (défaut : couleur du document/module)."),
        "help_level": _p("string", "Niveau d'aide : schémas seuls, moitié ou complet.", enum=["schemas", "half", "all"]),
        "show_digits": _p("boolean", "Afficher la table des chiffres."),
        "show_letter_table": _p("boolean", "Afficher la table des lettres."),
        "show_explanation": _p("boolean", "Afficher l'explication."),
        "dot_radius": _p("number", "Rayon des points (schémas)."),
        "skeleton_width": _p("number", "Épaisseur du squelette (schémas)."),
        "skeleton_opacity": _p("number", "Opacité du squelette (0–1)."),
        "stroke_width": _p("number", "Épaisseur des traits (schémas)."),
        "custom_labels": _p(
            "object",
            "Libellés personnalisés {clé: texte}. Clés disponibles : title, subtitle, "
            "explanation, puis chaque clé de editable_fields renvoyée par scout_get_annexe "
            "(lettres de l'arbre, légendes, crédits, libellés de schéma).",
        ),
        "custom_colors": _p("object", "Couleurs personnalisées {clé: #hex}."),
        "book_text": _p("string", "Texte de référence pour les codes de livre."),
        "doc_color_mode": _p("string", "Mode couleur du document.", enum=["single", "by_module"]),
        "doc_accent_color": _p("string", "Couleur d'accent globale du document."),
    }


def _code_export_properties() -> dict:
    return {
        "format": _p("string", "Format de sortie.", enum=["svg", "png"]),
        "bg_color": _p("string", "Couleur de fond (ou 'transparent')."),
        "fg_color": _p("string", "Couleur du contenu."),
        "border_color": _p("string", "Couleur de bordure."),
        "border_width": _p("number", "Épaisseur de bordure (0–40).", minimum=0, maximum=40),
        "border_radius": _p("number", "Rayon des coins (0–80).", minimum=0, maximum=80),
        "aspect_preset": _p("string", "Format d'image.", enum=["auto", "1:1", "4:3", "16:9", "3:4", "3:1", "custom"]),
        "custom_width": _p("number", "Largeur personnalisée en px (80–8000).", minimum=80, maximum=8000),
        "custom_height": _p("number", "Hauteur personnalisée en px (80–8000).", minimum=80, maximum=8000),
        "fit_mode": _p("string", "Mode d'ajustement.", enum=["contain", "stretch", "natural"]),
        "align": _p("string", "Alignement horizontal.", enum=["left", "center", "right"]),
        "padding_x": _p("number", "Marge horizontale en px (0–400).", minimum=0, maximum=400),
        "padding_y": _p("number", "Marge verticale en px (0–400).", minimum=0, maximum=400),
        "item_gap": _p("number", "Espacement entre éléments (0–200).", minimum=0, maximum=200),
        "line_gap": _p("number", "Espacement entre lignes (0–200).", minimum=0, maximum=200),
        "scale": _p("number", "Échelle du contenu (0.5–4).", minimum=0.5, maximum=4),
        "wrap_width_ratio": _p("number", "Ratio de largeur de retour à la ligne (0.25–2).", minimum=0.25, maximum=2),
        "png_scale": _p("integer", "Suréchantillonnage PNG (1–4).", minimum=1, maximum=4),
        "show_labels": _p("boolean", "Afficher les libellés."),
        "width": _p("number", "Largeur finale en px (prioritaire sur custom_width)."),
        "height": _p("number", "Hauteur finale en px (prioritaire sur custom_height)."),
        "dpi": _p("integer", "Résolution cible (96 = 1×).", minimum=48, maximum=1200),
        "background": _p("string", "Fond du rendu PNG (ou 'transparent')."),
        "transparent": _p("boolean", "Fond transparent."),
    }


TOOLS_SCHEMA: list[dict] = [
    # ── Session / identity ────────────────────────────────────────────────
    _tool(
        "scout_guest_start", "Démarrer une session invité",
        "Crée un espace de travail temporaire sans compte ni email et renvoie une clé API éphémère utilisable immédiatement avec MCP. À utiliser en premier si aucune clé n'est configurée.",
        {
            "label": _p("string", "Libellé lisible de la session."),
            "ttl_hours": _p("integer", f"Durée de vie en heures (défaut 24, max 168).", minimum=1, maximum=168),
        },
        read_only=False,
    ),
    _tool(
        "scout_whoami", "Identité MCP",
        "Retourne l'identité authentifiée (compte ou invité), les scopes, la version du serveur et les limites actives.",
        {}, read_only=True,
    ),
    _tool(
        "scout_api_key_list", "Lister les clés API",
        "Liste les clés API du compte (préfixe et métadonnées uniquement, jamais le secret).",
        {}, read_only=True, scopes=[SCOPE_KEYS],
    ),
    _tool(
        "scout_api_key_create", "Créer une clé API",
        "Crée une clé API durable pour un compte. La valeur secrète n'est renvoyée qu'une seule fois.",
        {
            "name": _p("string", "Nom de la clé."),
            "scopes": _p("array", "Scopes autorisés.", items={"type": "string"}),
            "expires_in_days": _p("integer", "Validité en jours (1–3650).", minimum=1, maximum=3650),
        },
        read_only=False, scopes=[SCOPE_KEYS],
    ),
    _tool(
        "scout_api_key_revoke", "Révoquer une clé API",
        "Désactive immédiatement une clé API du compte.",
        {"key_id": _p("string", "UUID de la clé.")}, ["key_id"],
        read_only=False, destructive=True, scopes=[SCOPE_KEYS],
    ),

    # ── Projects ──────────────────────────────────────────────────────────
    _tool(
        "scout_list_projects", "Lister les documents du compte",
        "Liste tous les documents possédés et partagés du compte, avec rôle, aperçu, version et date de mise à jour. Utiliser cette liste avant toute modification.",
        {"limit": _p("integer", "Nombre maximum (1–200).", minimum=1, maximum=200)},
        read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_get_project", "Lire un document",
        "Retourne le document complet (état, blocs, versions optionnelles). Utiliser include_blocks=false pour un résumé léger.",
        {
            "project_id": PROJECT_ID,
            "include_state": _p("boolean", "Inclure l'état complet (défaut true)."),
            "include_versions": _p("boolean", "Inclure les 20 dernières versions."),
            "include_blocks": _p("boolean", "Ajouter une vue simplifiée des blocs du carnet."),
        },
        ["project_id"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_get_project_summary", "Résumé du projet actif",
        "Résumé et statistiques du projet actif (étapes, distances, dénivelé, blocs, thématique).",
        {"project_id": _p("string", "ID facultatif ; sinon le projet le plus récent.")},
        read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_create_project", "Créer un projet",
        "Crée un document ScoutRaider vide ou pré-rempli (titre, modèle, état initial).",
        {
            "title": _p("string", "Titre du document."),
            "template": _p("string", "Modèle : empty, raid, carnet.", enum=["empty", "raid", "carnet"]),
            "state": STATE,
        },
        ["title"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_update_project", "Modifier un document",
        "Remplace le titre et/ou l'état complet, avec verrouillage optimiste optionnel. Crée automatiquement une version.",
        {
            "project_id": PROJECT_ID,
            "title": _p("string", "Nouveau titre."),
            "state": STATE,
            "expected_version": EXPECTED_VERSION,
            "label": _p("string", "Libellé de la version créée."),
            "yjs_update": _p("string", "Update Yjs base64 optionnel à journaliser avec l'instantané."),
            "state_vector": _p("string", "State vector Yjs optionnel."),
        },
        ["project_id"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_patch_project", "Patch JSON d'un projet",
        "Applique une fusion profonde (JSON Merge Patch) à l'état sans envoyer tout le document. Les tableaux sont remplacés.",
        {
            "project_id": PROJECT_ID,
            "patch": _p("object", "Fragment JSON à fusionner."),
            "expected_version": EXPECTED_VERSION,
            "label": _p("string", "Libellé de version."),
        },
        ["project_id", "patch"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_delete_project", "Supprimer un projet",
        "Supprime (soft delete) un projet dont l'appelant est propriétaire.",
        {"project_id": PROJECT_ID}, ["project_id"],
        read_only=False, destructive=True, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_duplicate_project", "Dupliquer un projet",
        "Crée une copie modifiable d'un projet accessible.",
        {"project_id": PROJECT_ID, "new_title": _p("string", "Titre de la copie.")},
        ["project_id"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_search_documents", "Rechercher dans les documents",
        "Recherche plein texte dans les titres et contenus des projets accessibles.",
        {
            "query": _p("string", "Texte recherché."),
            "limit": _p("integer", "Nombre de résultats (1–100).", minimum=1, maximum=100),
            "project_id": _p("string", "Restreindre à un projet."),
        },
        ["query"], read_only=True, scopes=[SCOPE_READ],
    ),

    # ── Blocks & carnet ───────────────────────────────────────────────────
    _tool(
        "scout_list_blocks", "Lister les blocs",
        "Liste les blocs du carnet éditeur (editor_doc.blocks) et/ou les étapes historiques (carnet_steps).",
        {
            "project_id": PROJECT_ID,
            "target": _p("string", "editor_doc, carnet_steps ou both.", enum=["editor_doc", "carnet_steps", "both"]),
        },
        ["project_id"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_add_block", "Ajouter un bloc",
        "Insère un bloc markdown, chiffré ou autre dans le carnet à une position donnée.",
        {
            "project_id": PROJECT_ID,
            "type": _p("string", "Type de bloc (markdown, cipher, map_general…)."),
            "content": _p("string", "Contenu texte pour un bloc markdown."),
            "block": _p("object", "Bloc complet (id, type, champs spécifiques)."),
            "index": _p("integer", "Position d'insertion (défaut fin).", minimum=0),
            "after_block_id": _p("string", "Insérer après ce bloc."),
            "target": _p("string", "editor_doc ou carnet_steps.", enum=["editor_doc", "carnet_steps"]),
        },
        ["project_id"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_update_block", "Modifier un bloc",
        "Fusionne un patch dans un bloc identifié par son id.",
        {
            "project_id": PROJECT_ID,
            "block_id": _p("string", "Identifiant du bloc."),
            "patch": _p("object", "Champs à modifier."),
        },
        ["project_id", "block_id", "patch"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_delete_block", "Supprimer un bloc",
        "Supprime un bloc du carnet.",
        {"project_id": PROJECT_ID, "block_id": _p("string", "Identifiant du bloc.")},
        ["project_id", "block_id"], read_only=False, destructive=True, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_move_block", "Déplacer un bloc",
        "Déplace un bloc vers un nouvel index.",
        {
            "project_id": PROJECT_ID,
            "block_id": _p("string", "Identifiant du bloc."),
            "index": _p("integer", "Nouvel index.", minimum=0),
        },
        ["project_id", "block_id", "index"], read_only=False, scopes=[SCOPE_WRITE],
    ),

    # ── Itineraries, texts, POIs & final segment rendering ────────────────
    _tool(
        "scout_get_itinerary", "Lire l'itinéraire",
        "Retourne étapes, tracés, étapes du carnet, POIs, thème et options de rendu. Cœur du pilotage IA des raids.",
        {
            "project_id": PROJECT_ID,
            "include_geometry": _p("boolean", "Inclure les coordonnées GeoJSON complètes (défaut false)."),
            "include_texts": _p("boolean", "Inclure les textes solution/chiffré (défaut true)."),
        },
        ["project_id"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_set_itinerary", "Mettre à jour l'itinéraire",
        "Remplace/fusionne les étapes, tracés, carnet, POIs et thème du projet.",
        {
            "project_id": PROJECT_ID,
            "stages": _p("array", "Étapes [{id,label,coords:[lat,lon],address}]", items={"type": "object"}),
            "carnet_steps": _p("array", "Étapes du carnet (texte, code, module, POIs…)", items={"type": "object"}),
            "routes": _p("array", "Tracés GeoJSON/route.", items={"type": "object"}),
            "itineraries": _p("array", "Itinéraires complets.", items={"type": "object"}),
            "theme_id": _p("string", "Thème existant."),
            "theme_overrides": _p("object", "Surcharges de thème (couleurs, polices…)."),
            "map_defaults": _p("object", "Apparence des cartes."),
            "expected_version": EXPECTED_VERSION,
        },
        ["project_id"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_add_stage", "Ajouter une étape",
        "Ajoute un point d'itinéraire (départ, balise, arrivée) avec coordonnées et POIs.",
        {
            "project_id": PROJECT_ID,
            "label": _p("string", "Libellé (auto A, B, C… si omis)."),
            "latitude": _p("number", "Latitude."),
            "longitude": _p("number", "Longitude."),
            "address": _p("string", "Adresse ou description."),
            "index": _p("integer", "Position d'insertion.", minimum=0),
            "pois": _p("array", "POIs associés.", items={"type": "object"}),
        },
        ["project_id", "latitude", "longitude"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_update_stage", "Modifier une étape",
        "Modifie le libellé, les coordonnées, l'adresse ou les POIs d'une étape.",
        {
            "project_id": PROJECT_ID,
            "stage_id": _p("string", "ID de l'étape."),
            "patch": _p("object", "Champs à modifier."),
        },
        ["project_id", "stage_id", "patch"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_delete_stage", "Supprimer une étape",
        "Supprime une étape de l'itinéraire.",
        {"project_id": PROJECT_ID, "stage_id": _p("string", "ID de l'étape.")},
        ["project_id", "stage_id"], read_only=False, destructive=True, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_reorder_stages", "Réordonner les étapes",
        "Réordonne les étapes selon une liste d'IDs et renumérote les libellés A, B, C…",
        {
            "project_id": PROJECT_ID,
            "stage_ids": _p("array", "IDs dans le nouvel ordre.", items={"type": "string"}),
        },
        ["project_id", "stage_ids"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_set_theme", "Définir le thème",
        "Applique un thème existant ou un thème personnalisé (couleur d'accent, fond, polices).",
        {
            "project_id": PROJECT_ID,
            "theme_id": _p("string", "Thème existant."),
            "overrides": _p("object", "Surcharges {couleur, accentColor, background, fontFamily…}."),
        },
        ["project_id"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_attach_pois", "Associer des POIs",
        "Associe ou remplace les POIs d'une étape / d'un segment du carnet.",
        {
            "project_id": PROJECT_ID,
            "segment_id": _p("string", "ID de l'étape du carnet."),
            "stage_id": _p("string", "ID d'une étape d'itinéraire."),
            "pois": _p("array", "POIs [{id,name,type,lat,lon,selected}]", items={"type": "object"}),
            "merge": _p("boolean", "Fusionner au lieu de remplacer."),
        },
        ["project_id", "pois"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_upsert_carnet_step", "Créer/modifier un segment",
        "Crée ou met à jour un segment du carnet (texte solution, texte codé, module, distance, azimut, POIs, rendu final).",
        {
            "project_id": PROJECT_ID,
            "segment_id": _p("string", "ID existant ; sinon création."),
            "from_label": _p("string", "Libellé de départ."),
            "to_label": _p("string", "Libellé d'arrivée."),
            "module_id": _p("string", "Module de chiffrement."),
            "solution_text": _p("string", "Texte clair."),
            "encoded_text": _p("string", "Texte codé (calculé si omis)."),
            "distance_m": _p("number", "Distance en mètres."),
            "azimuth": _p("number", "Azimut en degrés."),
            "coords": _p("array", "Coordonnées [[lat,lon],…]", items={"type": "array"}),
            "pois": _p("array", "POIs du segment.", items={"type": "object"}),
            "output_options": _p("object", "Rendu final (couleur/adaptatif, fond transparent…)."),
            "index": _p("integer", "Position si création.", minimum=0),
        },
        ["project_id"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_review_itinerary", "Auditer l'itinéraire",
        "Analyse distances, étapes, diversité des codes, POIs, thème et règles de sécurité configurables.",
        {
            "project_id": PROJECT_ID,
            "max_total_km": _p("number", "Distance totale maximale."),
            "max_step_m": _p("number", "Longueur maximale d'un segment."),
            "max_consecutive_same_module": _p("integer", "Modules identiques consécutifs max.", minimum=1),
            "require_poi": _p("boolean", "Exiger au moins un POI par segment."),
            "required_modules": _p("array", "Modules devant apparaître.", items={"type": "string"}),
            "age_category": _p("string", "Catégorie d'âge.", enum=["louveteaux", "eclaireurs", "ainés"]),
        },
        ["project_id"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_review_text", "Vérifier un texte",
        "Contrôle longueur, lisibilité, phrases, mots requis/interdits et règles pédagogiques avant intégration.",
        {
            "text": _p("string", "Texte à vérifier."),
            "max_chars": _p("integer", "Longueur maximale."),
            "min_words": _p("integer", "Nombre minimal de mots."),
            "max_sentence_words": _p("integer", "Mots max par phrase."),
            "max_line_chars": _p("integer", "Caractères max par ligne."),
            "required_words": _p("array", "Mots obligatoires.", items={"type": "string"}),
            "forbidden_words": _p("array", "Mots interdits.", items={"type": "string"}),
            "rules": _p("array", "Règles libres à vérifier.", items={"type": "string"}),
        },
        ["text"], read_only=True,
    ),
    _tool(
        "scout_rewrite_text", "Améliorer un texte",
        "Normalise et améliore un texte (espaces, ponctuation, longueur, remplacements) et peut l'encoder immédiatement.",
        {
            "text": _p("string", "Texte source."),
            "max_chars": _p("integer", "Longueur cible."),
            "max_sentence_words": _p("integer", "Mots max par phrase."),
            "replacements": _p("object", "Dictionnaire de remplacements."),
            "must_include": _p("array", "Expressions à conserver/ajouter.", items={"type": "string"}),
            "module_id": _p("string", "Encoder avec ce module."),
            "key": _p("string", "Clé de chiffrement."),
            "output_options": _p("object", "Rendu final."),
        },
        ["text"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_set_segment_output", "Paramétrer le rendu final",
        "Définit ce que l'IA reçoit pour un segment : texte, SVG ou les deux ; couleur adaptative, thème clair/sombre ou couleur fixe ; fond transparent par défaut.",
        {
            "project_id": PROJECT_ID,
            "segment_id": _p("string", "ID du segment ou bloc."),
            "output_options": _p("object", "Options {color:'adaptive', background:'transparent', format:'svg', theme:'auto', include_solution, font_size, line_length}."),
        },
        ["project_id", "segment_id", "output_options"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_render_segment", "Rendre le segment final",
        "Produit le rendu final (SVG transparent, couleur adaptative par défaut) d'un segment existant ou d'un texte + code. Le rendu direct (module_id + text, sans projet) fonctionne sans authentification.",
        {
            "project_id": _p("string", "Projet source (avec segment_id)."),
            "segment_id": _p("string", "Segment/bloc à rendre."),
            "text": _p("string", "Texte direct si aucun segment."),
            "module_id": _p("string", "Module à appliquer."),
            "key": _p("string", "Clé éventuelle."),
            "solution_text": _p("string", "Texte solution pour la vue solution."),
            "segments": _p("array", "Segments topographiques pour Gilwell/Carte.", items={"type": "object"}),
            "output_options": _p("object", "Options de rendu."),
        }, read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_edit_segment_text", "Éditer texte + code d'un segment",
        "Met à jour le texte clair d'un segment, calcule le code, applique le thème/rendu final et renvoie un aperçu SVG.",
        {
            "project_id": PROJECT_ID,
            "segment_id": _p("string", "Segment/bloc."),
            "text": _p("string", "Nouveau texte clair."),
            "module_id": _p("string", "Module de chiffrement."),
            "key": _p("string", "Clé éventuelle."),
            "output_options": _p("object", "Rendu final."),
            "pois": _p("array", "POIs à associer.", items={"type": "object"}),
        },
        ["project_id", "segment_id", "text"], read_only=False, scopes=[SCOPE_WRITE],
    ),

    # ── Crypto & Hub ──────────────────────────────────────────────────────
    _tool(
        "scout_list_cryptographic_modules", "Lister les modules",
        "Liste tous les modules cryptographiques disponibles avec leurs capacités. Le catalogue complet vient de src/modules (400+).",
        {
            "include_settings": _p("boolean", "Inclure les paramètres réels de chaque module (volume important)."),
        }, read_only=True,
    ),
    _tool(
        "scout_get_module_settings", "Paramètres d'un code",
        "Retourne les paramètres réels du module (mêmes clés que l'interface) : style, rotation, couleurs, options SVG, etc.",
        {
            "module_id": _p("string", "ID, dossier ou alias du module (ex: vertical, codage_vertical, morse)."),
        },
        ["module_id"], read_only=True,
    ),
    _tool(
        "scout_get_export_options", "Paramètres d'export",
        "Retourne tous les réglages d'export disponibles : SVG/PNG (dimensions, fond, ratios), PDF/HTML/CSV/TSV, formats, tailles de page et classeur.",
        {}, read_only=True,
    ),
    _tool(
        "scout_export_bundle", "Exporter un classeur",
        "Exporte plusieurs documents dans une archive ZIP (classeur) avec manifestes JSON et aperçus HTML.",
        {
            "project_ids": _p("array", "IDs des documents à inclure.", items={"type": "string"}),
            "include_html": _p("boolean", "Inclure un aperçu HTML par document (défaut true)."),
        },
        ["project_ids"], read_only=False, scopes=[SCOPE_EXPORT],
    ),
    _tool(
        "scout_encode_text", "Encoder un texte",
        "Encode un texte avec un module (morse, avocat, cassis, templier, polybe, vigenere, maritime, gilwell…).",
        {
            "module_id": _p("string", "ID du module."),
            "text": _p("string", "Texte clair."),
            "key": _p("string", "Clé éventuelle (Vigenère)."),
            "options": _p("object", "Options du module."),
            "segments": _p("array", "Segments topographiques pour les modules carte/Gilwell.", items={"type": "object"}),
        },
        ["module_id", "text"], read_only=True,
    ),
    _tool(
        "scout_decode_text", "Décoder un texte",
        "Décode les modules réversibles (Morse, Vigenère, César, Polybe, Templier).",
        {
            "module_id": _p("string", "ID du module."),
            "text": _p("string", "Texte encodé."),
            "key": _p("string", "Clé éventuelle (Vigenère)."),
        },
        ["module_id", "text"], read_only=True,
    ),
    _tool(
        "scout_hub_query_catalog", "Explorer le catalogue Hub",
        "Recherche unifiée des modules, trames, cartes et thèmes.",
        {
            "resource_type": _p("string", "Type de ressource.", enum=["all", "crypto_module", "map_provider", "routing_engine", "path_provider", "raid_trame", "theme_style", "syntax_extension"]),
            "capability": _p("string", "Capacité de données.", enum=["all", "map_path", "elevation_profile", "map_overview", "panoramic_sketch", "numeric", "alphabetic", "alphanumeric", "symbolic_visual"]),
            "query": _p("string", "Recherche textuelle."),
            "include_settings": _p("boolean", "Inclure les paramètres réels des modules trouvés."),
        }, read_only=True,
    ),
    _tool(
        "scout_hub_get_manifest", "Manifeste d'une ressource",
        "Retourne le manifeste JSON v2 d'un module ou d'une ressource du Hub.",
        {"resource_id": _p("string", "ID de la ressource.")}, ["resource_id"], read_only=True,
    ),
    _tool(
        "scout_hub_validate_manifest", "Valider un manifeste",
        "Valide un manifeste Hub v2 et renvoie les erreurs/corrections pour auto-réparation.",
        {"manifest_data": _p("object", "Manifeste JSON.")}, ["manifest_data"], read_only=True,
    ),
    _tool(
        "scout_hub_resolve_dependencies", "Résoudre les dépendances",
        "Résout les modules requis par une Trame de Raid.",
        {"trame_id": _p("string", "ID de la trame."), "dependencies": _p("object", "Dépendances.")},
        ["trame_id"], read_only=True,
    ),
    _tool(
        "scout_hub_generate_template", "Générer un squelette de module",
        "Génère un module conforme Hub v2 (manifest + logique + README) prêt à être édité.",
        {
            "module_id": _p("string", "ID technique."),
            "data_capability": _p("string", "Capacité.", enum=["map_path", "elevation_profile", "map_overview", "panoramic_sketch", "numeric", "alphabetic", "alphanumeric", "symbolic_visual"]),
            "name": _p("string", "Nom lisible."),
        },
        ["module_id"], read_only=True,
    ),
    _tool(
        "scout_hub_publish", "Publier un module",
        "Empaquette et publie (ou simule) un module Hub v2 vers Garage S3.",
        {
            "manifest": _p("object", "Manifeste v2."),
            "files": _p("object", "Fichiers additionnels (nom → contenu)."),
            "dry_run": _p("boolean", "Simulation sans upload (défaut true)."),
        },
        ["manifest"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_search_code", "Rechercher dans le code",
        "Recherche du code source, des modules ou des implémentations (regex ou littéral) avec extraits et numéros de ligne.",
        {
            "query": _p("string", "Motif recherché."),
            "scopes": _p("array", "Dossiers : src, backend, legacy, server, electron, docs, scripts.", items={"type": "string"}),
            "regex": _p("boolean", "Interpréter comme regex."),
            "case_sensitive": _p("boolean", "Sensible à la casse."),
            "max_results": _p("integer", "Résultats max (1–500).", minimum=1, maximum=500),
        },
        ["query"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_read_code", "Lire un fichier de code",
        "Lit une plage de lignes d'un fichier source autorisé.",
        {
            "path": _p("string", "Chemin relatif (src/modules/morse/…)."),
            "start_line": _p("integer", "Première ligne.", minimum=1),
            "end_line": _p("integer", "Dernière ligne.", minimum=1),
        },
        ["path"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_preview_module", "Prévisualiser un module",
        "Encode un texte et stocke le rendu SVG/texte comme artefact consultable.",
        {
            "module_id": _p("string", "ID du module."),
            "text": _p("string", "Texte à encoder."),
            "key": _p("string", "Clé éventuelle."),
            "options": _p("object", "Options de rendu (showLabels, mode maritime…)."),
            "segments": _p("array", "Segments topographiques pour Gilwell/Carte.", items={"type": "object"}),
        },
        ["module_id", "text"], read_only=True,
    ),
    _tool(
        "scout_list_annexes", "Lister les annexes",
        "Liste les annexes disponibles pour chaque code (394 modules) avec leur visibilité, niveau d'aide par défaut, couleur d'accent et schéma manquant éventuel.",
        {
            "query": _p("string", "Filtrer par nom, identifiant ou capacité."),
        }, read_only=True,
    ),
    _tool(
        "scout_get_annexe", "Lire une annexe",
        "Retourne l'annexe complète d'un code : titre, explication, schémas SVG, tables (lettres/chiffres), champs éditables et couleurs — avec tous les réglages de l'interface.",
        {
            "module_id": _p("string", "ID, dossier ou alias du module."),
            "key": _p("string", "Clé du module (Vigenère, livre…)."),
            "options": _p("object", "Options d'encodage du module."),
            "include_svg": _p("boolean", "Inclure le SVG complet de l'annexe (défaut true)."),
            "artifact": _p("boolean", "Enregistrer le SVG comme artefact téléchargeable (défaut true)."),
            **_annexe_config_properties(),
        },
        ["module_id"], read_only=True,
    ),
    _tool(
        "scout_export_annexe", "Exporter une annexe",
        "Exporte l'annexe d'un code en SVG ou PNG avec les paramètres exacts de l'application : couleurs, dimensions personnalisées, ratios, marges, bordures, échelle PNG/DPI et fond transparent.",
        {
            "module_id": _p("string", "ID, dossier ou alias du module."),
            "key": _p("string", "Clé du module."),
            "options": _p("object", "Options d'encodage du module."),
            "filename": _p("string", "Nom de fichier sans extension."),
            **_annexe_config_properties(),
            **_code_export_properties(),
        },
        ["module_id"], read_only=False, scopes=[SCOPE_EXPORT],
    ),
    _tool(
        "scout_export_code", "Exporter un code",
        "Encode un texte puis exporte le rendu en SVG/PNG avec tous les réglages de la fenêtre d'export : couleurs, dimensions, ratio, ajustement, marges, bordures, échelle et transparence.",
        {
            "module_id": _p("string", "ID du module."),
            "text": _p("string", "Texte clair."),
            "key": _p("string", "Clé éventuelle."),
            "options": _p("object", "Options d'encodage du module."),
            "segments": _p("array", "Segments topographiques pour les modules carte.", items={"type": "object"}),
            "filename": _p("string", "Nom de fichier sans extension."),
            **_code_export_properties(),
        },
        ["module_id", "text"], read_only=False, scopes=[SCOPE_EXPORT],
    ),
    _tool(
        "scout_solve_diffraction", "Diffuser les modules",
        "Répartit automatiquement les modules cryptographiques sur les étapes selon un preset.",
        {
            "preset_name": _p("string", "Preset (id ou nom)."),
            "stages_count": _p("integer", "Nombre d'étapes si aucun segment fourni.", minimum=1),
            "segments": _p("array", "Segments [{distance, azimut, poi_count}]", items={"type": "object"}),
            "project_id": _p("string", "Utiliser l'itinéraire d'un projet."),
            "random_seed": _p("integer", "Graine déterministe."),
        },
        ["preset_name"], read_only=True,
    ),

    # ── Geo / connectors / AI ─────────────────────────────────────────────
    _tool(
        "scout_search_pois", "Rechercher des POIs",
        "Recherche eau potable, abris et monuments autour de coordonnées (OSM + Mérimée).",
        {
            "latitude": _p("number", "Latitude."),
            "longitude": _p("number", "Longitude."),
            "radius_meters": _p("integer", "Rayon en mètres.", minimum=100, maximum=20000),
            "categories": _p("array", "Catégories ciblées.", items={"type": "string"}),
        },
        ["latitude", "longitude"], read_only=True, open_world=True, scopes=[SCOPE_CONNECTORS],
    ),
    _tool(
        "scout_query_connector", "Interroger un connecteur",
        "Requête directe d'un connecteur (osm_overpass, merimee_heritage, weather_risk, scout_pedagogy).",
        {"connector_id": _p("string", "ID du connecteur."), "query": _p("object", "Paramètres du connecteur.")},
        ["connector_id"], read_only=True, open_world=True, scopes=[SCOPE_CONNECTORS],
    ),
    _tool(
        "scout_weather_risk", "Risque météo",
        "Prévisions et évaluation du risque de bivouac sur quelques jours.",
        {
            "latitude": _p("number", "Latitude."),
            "longitude": _p("number", "Longitude."),
            "days": _p("integer", "Jours (1–7).", minimum=1, maximum=7),
        },
        ["latitude", "longitude"], read_only=True, open_world=True, scopes=[SCOPE_CONNECTORS],
    ),
    _tool(
        "scout_compute_route", "Calculer un itinéraire",
        "Calcule distances cumulées, azimuts et statistiques depuis une liste de points GPS.",
        {
            "points": _p("array", "Points [{lat,lon}] ou [[lat,lon]].", items={"type": "object"}),
            "elevations": _p("array", "Altitudes optionnelles.", items={"type": "number"}),
        },
        ["points"], read_only=True,
    ),
    _tool(
        "scout_ai_narrative", "Générer une narration",
        "Génère une histoire de raid cohérente avec l'itinéraire (Gemini/Claude/OpenAI/Ollama, repli hors-ligne).",
        {
            "theme": _p("string", "Thème."),
            "stages": _p("array", "Étapes.", items={"type": "object"}),
            "target_tone": _p("string", "Ton.", enum=["epic", "mysterious", "scout_classic", "humorous"]),
            "scout_branch": _p("string", "Branche.", enum=["louveteaux", "eclaireurs", "ainés", "patrouille_libre"]),
            "provider": _p("string", "Fournisseur IA.", enum=["gemini", "claude", "openai", "ollama"]),
        },
        ["theme"], read_only=False, open_world=True, scopes=[SCOPE_AI],
    ),
    _tool(
        "scout_ai_riddle", "Générer une énigme",
        "Génère une énigme liée à un POI et à un module de chiffrement.",
        {
            "poi_name": _p("string", "Nom du lieu."),
            "poi_type": _p("string", "Type de lieu."),
            "historical_hint": _p("string", "Indice historique."),
            "target_module": _p("string", "Module cible."),
            "difficulty": _p("string", "Difficulté.", enum=["easy", "medium", "hard"]),
            "provider": _p("string", "Fournisseur IA.", enum=["gemini", "claude", "openai", "ollama"]),
        },
        ["poi_name"], read_only=False, open_world=True, scopes=[SCOPE_AI],
    ),
    _tool(
        "scout_audit_safety", "Auditer la sécurité",
        "Audite distance, dénivelé, météo et catégorie d'âge (moteur déterministe hors-ligne).",
        {
            "total_distance_km": _p("number", "Distance totale."),
            "total_elevation_gain_m": _p("number", "Dénivelé positif."),
            "age_category": _p("string", "Catégorie d'âge.", enum=["louveteaux", "eclaireurs", "ainés"]),
            "stages": _p("array", "Étapes détaillées.", items={"type": "object"}),
            "season_or_weather": _p("string", "Saison/météo."),
        },
        ["total_distance_km"], read_only=True,
    ),
    _tool(
        "scout_ai_status", "État des fournisseurs IA",
        "Détecte Ollama local et les providers cloud configurés.",
        {}, read_only=True, open_world=True,
    ),

    # ── Versions Yjs ──────────────────────────────────────────────────────
    _tool(
        "scout_project_versions", "Historique des versions",
        "Liste les instantanés JSON et updates Yjs d'un projet.",
        {
            "project_id": PROJECT_ID,
            "limit": _p("integer", "Nombre (1–500).", minimum=1, maximum=500),
            "include_updates": _p("boolean", "Inclure les updates Yjs base64."),
        },
        ["project_id"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_create_project_version", "Créer une version",
        "Crée un instantané manuel, avec update Yjs optionnel.",
        {
            "project_id": PROJECT_ID,
            "label": _p("string", "Libellé."),
            "state": STATE,
            "yjs_update": _p("string", "Update Yjs base64."),
            "state_vector": _p("string", "State vector."),
        },
        ["project_id"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_restore_project_version", "Restaurer une version",
        "Restaure un instantané JSON et crée une nouvelle version de restauration.",
        {"project_id": PROJECT_ID, "version": _p("integer", "Numéro de version.", minimum=1)},
        ["project_id", "version"], read_only=False, destructive=True, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_diff_project_versions", "Comparer deux versions",
        "Diff JSON lisible entre deux versions.",
        {
            "project_id": PROJECT_ID,
            "from_version": _p("integer", "Version source.", minimum=1),
            "to_version": _p("integer", "Version destination.", minimum=1),
        },
        ["project_id", "from_version", "to_version"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_yjs_append_update", "Ajouter un update Yjs",
        "Journalise un update Yjs binaire (base64) dans l'historique du document.",
        {
            "project_id": PROJECT_ID,
            "yjs_update": _p("string", "Update Yjs base64."),
            "state_vector": _p("string", "State vector."),
            "state": STATE,
            "label": _p("string", "Libellé."),
        },
        ["project_id", "yjs_update"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_yjs_get_updates", "Lire les updates Yjs",
        "Retourne les updates Yjs à rejouer côté client pour reconstruire l'état.",
        {
            "project_id": PROJECT_ID,
            "limit": _p("integer", "Nombre (1–2000).", minimum=1, maximum=2000),
        },
        ["project_id"], read_only=True, scopes=[SCOPE_READ],
    ),

    # ── Artifacts, extraction & export ────────────────────────────────────
    _tool(
        "scout_artifact_put", "Créer un fichier temporaire",
        "Stocke un fichier temporaire depuis du texte ou du base64 et renvoie son identifiant.",
        {
            "filename": _p("string", "Nom du fichier."),
            "mime_type": _p("string", "Type MIME."),
            "kind": _p("string", "Catégorie libre (upload, export, code…)."),
            "text": _p("string", "Contenu texte."),
            "content_base64": _p("string", "Contenu binaire base64."),
            "expires_hours": _p("integer", "Durée de vie (1–720).", minimum=1, maximum=720),
        },
        ["filename"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_artifact_list", "Lister les fichiers temporaires",
        "Liste les artefacts de la session avec taille, type et expiration.",
        {"limit": _p("integer", "Nombre (1–200).", minimum=1, maximum=200), "kind": _p("string", "Filtrer par type.")},
        read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_artifact_get", "Lire un fichier temporaire",
        "Retourne les métadonnées et, pour les fichiers texte, le contenu.",
        {
            "artifact_id": _p("string", "UUID de l'artefact."),
            "as": _p("string", "text, base64 ou metadata.", enum=["text", "base64", "metadata"]),
        },
        ["artifact_id"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_artifact_delete", "Supprimer un fichier temporaire",
        "Supprime définitivement un artefact.",
        {"artifact_id": _p("string", "UUID de l'artefact.")}, ["artifact_id"],
        read_only=False, destructive=True, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_artifact_cleanup", "Nettoyer les fichiers expirés",
        "Supprime les artefacts expirés de la session.",
        {}, read_only=False, destructive=True, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_extract_content", "Extraire un contenu",
        "Extrait texte, images et métadonnées d'un PDF, image, SVG, carte GeoJSON/GPX/KML, archive .srproj/ZIP ou source. Accepte un artefact existant ou du base64.",
        {
            "artifact_id": _p("string", "Artefact source existant."),
            "asset_id": _p("string", "Asset S3 d'un document (avec project_id)."),
            "project_id": _p("string", "Projet contenant l'asset."),
            "filename": _p("string", "Nom du fichier si base64."),
            "mime_type": _p("string", "Type MIME."),
            "content_base64": _p("string", "Contenu binaire base64."),
            "text": _p("string", "Contenu texte brut."),
            "kind": _p("string", "Forcer le type : pdf, image, svg, geojson, gpx, kml, archive, code, text."),
        }, read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_export_project", "Exporter un projet",
        "Exporte en PDF, HTML, PNG/image, CSV, TSV, .srproj, JSON ou Markdown. Retourne un artefact téléchargeable.",
        {
            "project_id": PROJECT_ID,
            "format": _p("string", "Format.", enum=["pdf", "html", "png", "image", "csv", "tsv", "srproj", "json", "markdown"]),
            "version": _p("string", "Version du carnet.", enum=["participant", "solution", "both"]),
            "include_assets": _p("boolean", "Inclure les assets dans .srproj."),
            "page_format": _p("string", "Taille de page PDF.", enum=["A4", "A5", "A3", "letter"]),
            "orientation": _p("string", "Orientation.", enum=["portrait", "landscape"]),
            "margins": _p("object", "Marges PDF {top,bottom,left,right}."),
            "width": _p("number", "Largeur cible (HTML/PNG)."),
            "height": _p("number", "Hauteur cible (HTML/PNG)."),
            "scale": _p("number", "Échelle du rendu PNG (0.25–8).", minimum=0.25, maximum=8),
            "dpi": _p("integer", "Résolution PNG (96 = 1×).", minimum=48, maximum=1200),
            "separator": _p("string", "Séparateur CSV/TSV (défaut ; ou tabulation)."),
            "background": _p("string", "Couleur de fond."),
            "transparent": _p("boolean", "Fond transparent si possible."),
        },
        ["project_id"], read_only=False, scopes=[SCOPE_EXPORT],
    ),
    _tool(
        "scout_export_pdf", "Exporter en PDF",
        "Raccourci d'export PDF paginé (participant/solution/les deux) avec taille de page, orientation, marges et fond.",
        {
            "project_id": PROJECT_ID,
            "version": _p("string", "Version du carnet.", enum=["participant", "solution", "both"]),
            "page_format": _p("string", "Taille de page.", enum=["A4", "A5", "A3", "letter"]),
            "orientation": _p("string", "Orientation.", enum=["portrait", "landscape"]),
            "margins": _p("object", "Marges {top,bottom,left,right}."),
            "background": _p("string", "Couleur de fond."),
        },
        ["project_id"], read_only=False, scopes=[SCOPE_EXPORT],
    ),
    _tool(
        "scout_preview_project", "Prévisualiser un projet",
        "Retourne un aperçu texte, Markdown ou HTML paginé du document.",
        {
            "project_id": PROJECT_ID,
            "format": _p("string", "Format.", enum=["text", "markdown", "html", "summary"]),
            "max_chars": _p("integer", "Troncature (1000–120000).", minimum=1000, maximum=120000),
        },
        ["project_id"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_list_assets", "Lister les assets",
        "Liste les images et polices d'un document.",
        {"project_id": PROJECT_ID}, ["project_id"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_upload_asset", "Uploader un asset",
        "Téléverse une image/police vers Garage S3, avec repli automatique en artefact temporaire si S3 est indisponible.",
        {
            "project_id": PROJECT_ID,
            "filename": _p("string", "Nom du fichier."),
            "content_base64": _p("string", "Contenu base64."),
            "mime_type": _p("string", "Type MIME."),
        },
        ["project_id", "filename", "content_base64"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_delete_asset", "Supprimer un asset",
        "Supprime un asset S3 et sa métadonnée.",
        {"project_id": PROJECT_ID, "asset_id": _p("string", "Identifiant d'asset.")},
        ["project_id", "asset_id"], read_only=False, destructive=True, scopes=[SCOPE_WRITE],
    ),

    # ── Sharing ───────────────────────────────────────────────────────────
    _tool(
        "scout_get_sharing", "Voir le partage",
        "Détails des collaborateurs, lien public et demandes d'accès.",
        {"project_id": PROJECT_ID}, ["project_id"], read_only=True, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_set_public_access", "Configurer l'accès public",
        "Active/désactive le lien public et choisit lecteur/éditeur (propriétaire uniquement).",
        {
            "project_id": PROJECT_ID,
            "is_public": _p("boolean", "Activer le lien public."),
            "public_role": _p("string", "Rôle public.", enum=["viewer", "editor"]),
        },
        ["project_id", "is_public"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_invite_collaborator", "Inviter un collaborateur",
        "Ajoute un utilisateur par pseudo ou email (propriétaire uniquement).",
        {
            "project_id": PROJECT_ID,
            "username_or_email": _p("string", "Pseudo ou email."),
            "role": _p("string", "Rôle.", enum=["viewer", "editor"]),
        },
        ["project_id", "username_or_email"], read_only=False, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_remove_collaborator", "Retirer un collaborateur",
        "Retire l'accès d'un utilisateur (propriétaire uniquement).",
        {"project_id": PROJECT_ID, "user_id": _p("string", "UUID utilisateur.")},
        ["project_id", "user_id"], read_only=False, destructive=True, scopes=[SCOPE_WRITE],
    ),
    _tool(
        "scout_request_access", "Demander l'accès",
        "Envoie une demande d'accès au propriétaire d'un document restreint.",
        {
            "project_id": PROJECT_ID,
            "message": _p("string", "Message."),
            "requester_name": _p("string", "Nom affiché."),
            "requester_email": _p("string", "Email."),
        },
        ["project_id"], read_only=False, scopes=[SCOPE_READ],
    ),
    _tool(
        "scout_respond_access_request", "Répondre à une demande",
        "Accepte ou refuse une demande d'accès (propriétaire uniquement).",
        {
            "project_id": PROJECT_ID,
            "request_id": _p("string", "UUID de la demande."),
            "action": _p("string", "approve ou reject.", enum=["approve", "reject"]),
            "role": _p("string", "Rôle accordé.", enum=["viewer", "editor"]),
        },
        ["project_id", "request_id", "action"], read_only=False, scopes=[SCOPE_WRITE],
    ),
]

TOOL_BY_NAME = {tool["name"]: tool for tool in TOOLS_SCHEMA}

RESOURCES_SCHEMA = [
    {
        "uri": "scoutraider://catalog/presets",
        "name": "Catalogue des presets pédagogiques",
        "description": "Presets de difficulté et contraintes de modules.",
        "mimeType": "application/json",
    },    {
        "uri": "scoutraider://catalog/modules",
        "name": "Catalogue des modules",
        "description": "Documentation technique des modules de chiffrement et topographie.",
        "mimeType": "application/json",
    },
    {
        "uri": "scoutraider://catalog/export-options",
        "name": "Paramètres d'export",
        "description": "Format SVG/PNG/PDF/HTML/CSV/classeur, tailles de page, dimensions et options.",
        "mimeType": "application/json",
    },
    {
        "uri": "scoutraider://catalog/connectors",
        "name": "Connecteurs externes",
        "description": "OSM, Base Mérimée, météo et pédagogie scoute.",
        "mimeType": "application/json",
    },
    {
        "uri": "scoutraider://projects",
        "name": "Projets de l'utilisateur",
        "description": "Liste dynamique des documents accessibles.",
        "mimeType": "application/json",
    },
    {
        "uri": "scoutraider://artifacts",
        "name": "Artefacts temporaires",
        "description": "Fichiers produits par la session MCP.",
        "mimeType": "application/json",
    },
    {
        "uri": "scoutraider://schema/tools",
        "name": "Schéma des outils MCP",
        "description": "Liste complète des outils et de leurs paramètres.",
        "mimeType": "application/json",
    },
]

RESOURCE_TEMPLATES_SCHEMA = [
    {
        "uriTemplate": "scoutraider://modules/{moduleId}/settings",
        "name": "Paramètres d'un module",
        "description": "Paramètres exacts du code (mêmes clés que l'interface) et capacités de rendu.",
        "mimeType": "application/json",
    },
    {
        "uriTemplate": "scoutraider://projects/{projectId}",
        "name": "Projet ScoutRaider",
        "description": "Document complet, blocs et statistiques d'un projet accessible.",
        "mimeType": "application/json",
    },
    {
        "uriTemplate": "scoutraider://projects/{projectId}/versions",
        "name": "Versions d'un projet",
        "description": "Instantanés JSON et journal d'updates Yjs.",
        "mimeType": "application/json",
    },
]

PROMPTS_SCHEMA = [
    {
        "name": "scout_create_raid_storyline",
        "description": "Scénariser un raid complet avec une thématique historique ou imaginaire.",
        "arguments": [
            {"name": "theme", "description": "Thème du raid.", "required": True},
            {"name": "target_age", "description": "Louveteaux, Éclaireurs ou Routiers.", "required": False},
        ],
    },
    {
        "name": "scout_build_autonomous_raid",
        "description": "Workflow autonome : créer un projet, générer les étapes, coder les messages, vérifier la sécurité et exporter.",
        "arguments": [
            {"name": "brief", "description": "Cahier des charges du raid.", "required": True},
            {"name": "distance_km", "description": "Distance cible.", "required": False},
        ],
    },
    {
        "name": "scout_fix_module",
        "description": "Diagnostiquer et corriger un module du Hub à partir de son manifeste et de la recherche de code.",
        "arguments": [
            {"name": "module_id", "description": "ID du module.", "required": True},
            {"name": "bug", "description": "Symptôme observé.", "required": False},
        ],
    },
    {
        "name": "scout_extract_and_summarize",
        "description": "Extraire un PDF/image/carte et en faire un résumé pédagogique intégrable au carnet.",
        "arguments": [
            {"name": "artifact_id", "description": "Artefact source.", "required": True},
        ],
    },
]


@dataclass
class MCPContext:
    """Per-request identity & database handles."""

    db: Optional[AsyncSession] = None
    user: Any = None
    scopes: set[str] = field(default_factory=set)
    is_guest: bool = False
    api_key_id: Optional[str] = None
    auth_type: str = "anonymous"
    request_id: Optional[str] = None
    base_url: Optional[str] = None

    @property
    def authenticated(self) -> bool:
        return self.user is not None

    def has_scope(self, scope: str) -> bool:
        if not self.authenticated:
            return False
        return "*" in self.scopes or scope in self.scopes


class ToolError(Exception):
    """Expected tool failure (returned as MCP isError content)."""

    def __init__(self, message: str, code: str = "tool_error"):
        super().__init__(message)
        self.code = code


def _json_default(value: Any) -> Any:
    if isinstance(value, (uuid.UUID, datetime)):
        return str(value)
    if isinstance(value, bytes):
        return base64.b64encode(value).decode("ascii")
    return str(value)


def _bounded_text(value: Any, limit: int) -> str:
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, indent=2, default=_json_default)
    if len(text) > limit:
        return text[:limit] + f"\n… tronqué ({len(text) - limit} caractères omis)"
    return text


def _tool_result(data: Any, text: Optional[str] = None, *, limit: int = 120_000) -> dict:
    payload_text = _bounded_text(text if text is not None else data, limit)
    result = {
        "content": [{"type": "text", "text": payload_text}],
        "isError": False,
    }
    if isinstance(data, dict):
        result["structuredContent"] = data
    return result


def _tool_error(message: str, code: str = "tool_error", **extra: Any) -> dict:
    payload = {"error": code, "message": message, **extra}
    return {
        "content": [{"type": "text", "text": json.dumps(payload, ensure_ascii=False, indent=2)}],
        "isError": True,
        "structuredContent": payload,
    }


def _is_uuid(value: Any) -> Optional[uuid.UUID]:
    try:
        return uuid.UUID(str(value))
    except (ValueError, TypeError, AttributeError):
        return None


def _uuid_or_namespace(value: Any) -> uuid.UUID:
    parsed = _is_uuid(value)
    if parsed:
        return parsed
    return uuid.uuid5(uuid.NAMESPACE_DNS, str(value))


def _deep_merge(base: dict, patch: dict) -> dict:
    result = dict(base or {})
    for key, value in (patch or {}).items():
        if isinstance(value, dict) and isinstance(result.get(key), dict):
            result[key] = _deep_merge(result[key], value)
        else:
            result[key] = value
    return result


def _default_state(title: str) -> dict:
    return {
        "version": "5.0.0",
        "document_title": title,
        "active_mode": "textual",
        "routes": [],
        "active_route_id": None,
        "route_chain": [],
        "itineraries": [],
        "active_itinerary_id": "",
        "annotation_layers": [],
        "point_annotations": [],
        "area_annotations": [],
        "draw_annotations": [],
        "text_annotations": [],
        "stages": [],
        "geojson_data": None,
        "polygonalization_settings": {},
        "polygonal_steps": [],
        "polygonal_legs": {},
        "pending_azimut_legs": [],
        "distribution_mode": "auto",
        "active_preset_id": "",
        "custom_assignments": {},
        "custom_languages": {},
        "active_ign_layer": "",
        "theme_id": "",
        "theme_overrides": {},
        "carnet_steps": [],
        "carnet_view": "participant",
        "enabled_annexes": [],
        "export_queue": [],
        "map_defaults": {},
        "editor_doc": {
            "title": title,
            "blocks": [],
        },
        "settings": {},
    }


def _editor_doc(state: dict, create: bool = True) -> Optional[dict]:
    editor = state.get("editor_doc")
    if isinstance(editor, dict):
        if not isinstance(editor.get("blocks"), list):
            editor["blocks"] = []
        return editor
    if create:
        state["editor_doc"] = {"title": state.get("document_title") or "Document", "blocks": []}
        return state["editor_doc"]
    return None


def _reindex(blocks: list[dict]) -> None:
    for index, block in enumerate(blocks):
        block["order"] = index


def _find_block(state: dict, block_id: str) -> tuple[Optional[list], Optional[dict], Optional[str]]:
    editor = _editor_doc(state, create=False)
    if editor:
        for block in editor.get("blocks", []):
            if str(block.get("id")) == str(block_id):
                return editor["blocks"], block, "editor_doc"
    steps = state.get("carnet_steps")
    if isinstance(steps, list):
        for step in steps:
            if str(step.get("id")) == str(block_id):
                return steps, step, "carnet_steps"
    return None, None, None


def _merge_patch(target: dict, patch: dict) -> dict:
    """RFC 7386 style merge patch. None removes a key."""
    result = dict(target or {})
    for key, value in (patch or {}).items():
        if value is None:
            result.pop(key, None)
        elif isinstance(value, dict) and isinstance(result.get(key), dict):
            result[key] = _merge_patch(result[key], value)
        else:
            result[key] = value
    return result


def _plain_text(value: Any) -> str:
    if not isinstance(value, str):
        return ""
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", value)).strip()


def _blocks_summary(state: dict) -> list[dict]:
    summary = []
    editor = _editor_doc(state, create=False)
    for index, block in enumerate((editor or {}).get("blocks", [])[:500]):
        if not isinstance(block, dict):
            continue
        summary.append({
            "id": block.get("id"),
            "type": block.get("type"),
            "title": block.get("title"),
            "order": block.get("order", index),
            "chars": len(str(block.get("content") or block.get("clearText") or "")),
        })
    return summary


def _document_text(state: dict, max_chars: int = 60_000) -> str:
    parts: list[str] = []
    editor = _editor_doc(state, create=False)
    for block in (editor or {}).get("blocks", []):
        if not isinstance(block, dict):
            continue
        title = block.get("title")
        content = block.get("content") or block.get("clearText") or ""
        if title:
            parts.append(f"## {title}")
        if content:
            parts.append(_plain_text(content) if block.get("type") == "markdown" else str(content))
    for step in state.get("carnet_steps", []) or []:
        if not isinstance(step, dict):
            continue
        text = step.get("solutionText") or step.get("encodedText") or ""
        if text:
            parts.append(_plain_text(text) if "<" in str(text) else str(text))
    return "\n\n".join(part for part in parts if part)[:max_chars]


def _markdown_to_html(text: str) -> str:
    """Very small, dependency-free renderer for carnet markdown blocks."""
    escaped = html_lib.escape(text or "")
    lines = escaped.split("\n")
    out: list[str] = []
    paragraph: list[str] = []
    list_open = False

    def flush_paragraph() -> None:
        if paragraph:
            out.append("<p>" + "<br/>".join(paragraph) + "</p>")
            paragraph.clear()

    for line in lines:
        stripped = line.strip()
        if not stripped:
            flush_paragraph()
            if list_open:
                out.append("</ul>")
                list_open = False
            continue
        heading = re.match(r"^(#{1,6})\s+(.*)$", stripped)
        if heading:
            flush_paragraph()
            level = len(heading.group(1))
            out.append(f"<h{level}>{heading.group(2)}</h{level}>")
            continue
        if stripped.startswith(("- ", "* ")):
            flush_paragraph()
            if not list_open:
                out.append("<ul>")
                list_open = True
            out.append(f"<li>{stripped[2:]}</li>")
            continue
        if list_open:
            out.append("</ul>")
            list_open = False
        paragraph.append(stripped)
    flush_paragraph()
    if list_open:
        out.append("</ul>")
    rendered = "\n".join(out)
    rendered = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", rendered)
    rendered = re.sub(r"\*(.+?)\*", r"<em>\1</em>", rendered)
    rendered = re.sub(r"`(.+?)`", r"<code>\1</code>", rendered)
    return rendered or "<p></p>"


def build_project_export_html(document, version_mode: str = "participant") -> str:
    """Build a printable HTML carnet from AppState (editor_doc) or DocumentV2."""
    state = document.json_data or {}
    # Legacy DocumentV2 documents can reuse the rich existing exporter.
    if state.get("blocks") and not state.get("editor_doc"):
        try:
            from app.api.export import build_export_html
            return build_export_html(document, version_mode)
        except Exception:
            pass

    def render_view(mode: str) -> str:
        parts: list[str] = []
        editor = _editor_doc(state, create=False) or {}
        for block in editor.get("blocks", []):
            if not isinstance(block, dict) or block.get("isHidden"):
                continue
            block_type = str(block.get("type") or "markdown")
            title = block.get("title")
            if title:
                parts.append(f"<h2>{html_lib.escape(str(title))}</h2>")
            if block_type == "markdown":
                parts.append(_markdown_to_html(str(block.get("content") or "")))
            elif block_type == "cipher":
                if mode == "solution":
                    text = block.get("clearText") or block.get("solutionText") or ""
                else:
                    text = block.get("encodedText") or block.get("clearText") or ""
                parts.append(f'<pre class="cipher">{html_lib.escape(str(text))}</pre>')
            elif block_type in ("map_general", "map_overview", "elevation"):
                parts.append(f'<div class="placeholder">[{html_lib.escape(block_type)}] {html_lib.escape(str(title or ""))}</div>')
            else:
                text = block.get("content") or block.get("clearText") or ""
                if text:
                    parts.append(_markdown_to_html(str(text)))
        if not parts:
            for step in state.get("carnet_steps", []) or []:
                if not isinstance(step, dict) or step.get("isHidden"):
                    continue
                text = (step.get("solutionText") if mode == "solution" else step.get("encodedText")) or step.get("solutionText") or ""
                label = " → ".join(filter(None, [str(step.get("fromLabel") or ""), str(step.get("toLabel") or "")]))
                if label:
                    parts.append(f"<h3>{html_lib.escape(label)}</h3>")
                parts.append(_markdown_to_html(str(text)))
        return "\n".join(parts) or "<p>Document vide.</p>"

    title = html_lib.escape(str(document.title or state.get("document_title") or "Carnet"))
    views = [("participant", "Participant"), ("solution", "Solution")] if version_mode == "both" else [(version_mode, "Participant" if version_mode == "participant" else "Solution")]
    body_parts = []
    for index, (mode, label) in enumerate(views):
        body_parts.append(f'<section class="view"><div class="view-label">{label}</div>{render_view(mode)}</section>')
        if index == 0 and len(views) > 1:
            body_parts.append('<div class="page-break"></div>')

    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>{title}</title>
<style>
@page {{ size: A4; margin: 18mm 16mm 18mm 16mm; }}
* {{ box-sizing: border-box; }}
body {{ font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #111827; font-size: 11.5pt; line-height: 1.55; margin: 0; }}
h1, h2, h3 {{ line-height: 1.25; color: #0f172a; }}
h1 {{ font-size: 26pt; margin: 0 0 18px; }}
h2 {{ font-size: 16pt; margin: 20px 0 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }}
h3 {{ font-size: 13pt; margin: 16px 0 6px; }}
p {{ margin: 0 0 9px; }}
pre {{ background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; white-space: pre-wrap; overflow-wrap: anywhere; }}
pre.cipher {{ font-family: ui-monospace, "Courier New", monospace; font-size: 11pt; letter-spacing: .04em; }}
.placeholder {{ border: 1px dashed #94a3b8; border-radius: 6px; padding: 14px; margin: 10px 0; color: #475569; }}
.view-label {{ text-transform: uppercase; letter-spacing: .12em; font-size: 9pt; color: #64748b; margin-bottom: 8px; }}
.page-break {{ page-break-after: always; }}
ul {{ margin: 0 0 9px 20px; padding: 0; }}
code {{ background: #f1f5f9; padding: 1px 4px; border-radius: 4px; font-family: ui-monospace, monospace; }}
</style>
</head>
<body>
<h1>{title}</h1>
{''.join(body_parts)}
</body>
</html>"""


def _state_stats(state: dict) -> dict:
    editor = _editor_doc(state, create=False) or {}
    blocks = [b for b in editor.get("blocks", []) if isinstance(b, dict)]
    steps = [s for s in state.get("carnet_steps", []) if isinstance(s, dict)]
    routes = state.get("routes") or []
    stages = state.get("stages") or []
    distance = 0.0
    elevation = 0.0
    for step in steps:
        try:
            distance += float(step.get("distanceM") or 0)
        except (TypeError, ValueError):
            pass
    for itin in state.get("itineraries") or []:
        if isinstance(itin, dict):
            for step in itin.get("carnet_steps") or []:
                try:
                    distance += float(step.get("distanceM") or 0)
                except (TypeError, ValueError):
                    pass
    for stage in stages:
        if isinstance(stage, dict):
            try:
                elevation += float(stage.get("elevationGain") or stage.get("ele_gain") or 0)
            except (TypeError, ValueError):
                pass
    by_type: dict[str, int] = {}
    for block in blocks:
        by_type[str(block.get("type") or "unknown")] = by_type.get(str(block.get("type") or "unknown"), 0) + 1
    return {
        "title": state.get("document_title") or "Document sans titre",
        "theme": state.get("theme_id") or state.get("active_preset_id") or None,
        "stages_count": len(stages),
        "routes_count": len(routes),
        "carnet_steps_count": len(steps),
        "blocks_count": len(blocks),
        "block_types": by_type,
        "total_distance_km": round(distance / 1000, 3),
        "elevation_gain_m": round(elevation, 1),
    }


def _decode_text(module_id: str, text: str, key: Optional[str] = None) -> str:
    from app.modules.sandbox import encode_vigenere, encode_caesar, normalize_text, MORSE_TABLE

    mid = (module_id or "").lower().strip()
    if mid in ("morse", "morse_fractionne"):
        reverse = {value: key_ for key_, value in MORSE_TABLE.items()}
        words = []
        for word in text.replace("/", " / ").split():
            if word == "/":
                words.append(" ")
            else:
                words.append(reverse.get(word, "?"))
        return "".join(words).replace("  ", " ").strip()
    if mid == "vigenere":
        return encode_vigenere(text, key=key or "MOUSTACHE", decode=True)
    if mid == "avocat":
        return encode_caesar(text, shift=-10)
    if mid == "cassis":
        return encode_caesar(text, shift=-21)
    if mid == "templier":
        from app.modules.sandbox import TEMPLAR_SYMBOLS
        reverse = {value: key_ for key_, value in TEMPLAR_SYMBOLS.items()}
        return "".join(reverse.get(char, char) for char in text)
    if mid == "polybe":
        chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
        out = []
        for token in text.split():
            if len(token) == 2 and token.isdigit():
                index = (int(token[0]) - 1) * 6 + (int(token[1]) - 1)
                out.append(chars[index] if 0 <= index < len(chars) else "?")
            elif token == "/":
                out.append(" ")
            else:
                out.append(token)
        return "".join(out)
    if mid in ("codage_vertical", "vertical"):
        return text
    raise ToolError(f"Le module '{module_id}' n'est pas réversible.", "not_reversible")


DEFAULT_OUTPUT_OPTIONS = {
    "color": "adaptive",
    "background": "transparent",
    "format": "svg",
    "theme": "auto",
    "font_size": 18,
    "font_family": "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    "line_length": 44,
    "padding": 24,
    "include_solution": False,
    "view": "participant",
    "preserve_colors": False,
    "width": None,
    "height": None,
    "dpi": 96,
}


def _normalize_output_options(options: Optional[dict]) -> dict:
    resolved = dict(DEFAULT_OUTPUT_OPTIONS)
    for key, value in (options or {}).items():
        if value is not None:
            resolved[key] = value
    color = str(resolved.get("color") or "adaptive")
    resolved["color"] = color
    background = str(resolved.get("background") or "transparent")
    resolved["background"] = background
    resolved["format"] = str(resolved.get("format") or "svg").lower()
    resolved["theme"] = str(resolved.get("theme") or "auto").lower()
    try:
        resolved["font_size"] = max(8, min(int(resolved.get("font_size") or 18), 120))
    except (TypeError, ValueError):
        resolved["font_size"] = 18
    try:
        resolved["line_length"] = max(12, min(int(resolved.get("line_length") or 44), 200))
    except (TypeError, ValueError):
        resolved["line_length"] = 44
    try:
        resolved["padding"] = max(0, min(int(resolved.get("padding") or 24), 200))
    except (TypeError, ValueError):
        resolved["padding"] = 24
    return resolved


def _wrap_final_text(text: str, line_length: int = 44) -> list[str]:
    lines: list[str] = []
    for raw_line in (text or "").replace("\r\n", "\n").split("\n"):
        if len(raw_line) <= line_length:
            lines.append(raw_line)
            continue
        words = raw_line.split(" ")
        current = ""
        for word in words:
            if not current:
                current = word
            elif len(current) + 1 + len(word) <= line_length:
                current += " " + word
            else:
                lines.append(current)
                current = word
        if current:
            lines.append(current)
    return lines or [""]


def _svg_color_and_style(options: dict) -> tuple[str, str]:
    color = str(options.get("color") or "adaptive").strip()
    theme = str(options.get("theme") or "auto").lower()
    if color.startswith("#") and re.fullmatch(r"#[0-9a-fA-F]{3,8}", color):
        return color, f"color:{color};background:transparent"
    if color.lower() in ("dark", "light"):
        theme = color.lower()
        color = "adaptive"
    if theme == "dark":
        return "#f8fafc", "color:#f8fafc;background:transparent"
    if theme == "light":
        return "#0f172a", "color:#0f172a;background:transparent"
    # Adaptive: inherit the hosting theme when embedded, fall back to
    # system light/dark preference when the SVG is opened standalone.
    return "currentColor", "color:#0f172a;background:transparent"


def _adapt_svg(svg: str, options: dict) -> str:
    svg = (svg or "").strip()
    if not svg:
        return svg
    color, style = _svg_color_and_style(options)
    background = str(options.get("background") or "transparent")
    is_transparent = background.lower() in ("transparent", "none", "auto")

    # Remove common full-frame white backgrounds when transparency is requested.
    if is_transparent:
        svg = re.sub(
            r'<rect\b(?=[^>]*fill="(?:#fff|#ffffff|white|#FFF|#FFFFFF)")[^>]*(?:width="100%"|height="100%")[^>]*/?>',
            "",
            svg,
            count=2,
            flags=re.IGNORECASE,
        )
        svg = re.sub(
            r'<rect\b(?=[^>]*width="100%")[^>]*fill="(?:#fff|#ffffff|white)"[^>]*/?>',
            "",
            svg,
            count=2,
            flags=re.IGNORECASE,
        )

    # Let adaptive mode drive monochrome strokes/fills through currentColor.
    preserve_colors = bool(options.get("preserve_colors"))
    if not preserve_colors and (str(options.get("color") or "").lower() in ("adaptive", "auto", "currentcolor") or color in ("currentColor", "#0f172a", "#f8fafc")):
        svg = re.sub(
            r'(fill|stroke)="(?:#000000|#000|black|#111827|#0f172a|#1e293b|#334155|#ffffff|#fff|white)"',
            lambda match: f'{match.group(1)}="currentColor"',
            svg,
            flags=re.IGNORECASE,
        )

    style_rule = (
        "<style>"
        f"svg{{color:{'#0f172a' if color == 'currentColor' else color};}}"
        "svg text,svg path,svg line,svg polyline,svg polygon,svg circle,svg rect,svg ellipse{vector-effect:non-scaling-stroke;}"
        "@media (prefers-color-scheme: dark){svg{color:#f8fafc;}}"
        "</style>"
    )
    color_attr = "" if color == "currentColor" else f' color="{color}"'
    if re.search(r"<svg\b[^>]*\bstyle=", svg, flags=re.IGNORECASE):
        svg = re.sub(r"<svg\b", f"<svg{color_attr}", svg, count=1, flags=re.IGNORECASE)
    else:
        svg = re.sub(
            r"<svg\b",
            f'<svg{color_attr} style="{style}"',
            svg,
            count=1,
            flags=re.IGNORECASE,
        )
    svg = re.sub(r"(<svg\b[^>]*>)", r"\1" + style_rule, svg, count=1, flags=re.IGNORECASE)

    try:
        if options.get("width"):
            svg = re.sub(r'(<svg\b[^>]*?)\bwidth="[^"]*"', rf'\1width="{int(float(options["width"]))}"', svg, count=1, flags=re.IGNORECASE)
        if options.get("height"):
            svg = re.sub(r'(<svg\b[^>]*?)\bheight="[^"]*"', rf'\1height="{int(float(options["height"]))}"', svg, count=1, flags=re.IGNORECASE)
    except (TypeError, ValueError):
        pass

    if not is_transparent:
        svg = re.sub(
            r"(<svg\b[^>]*>)",
            r'\1<rect width="100%" height="100%" fill="' + html_lib.escape(background) + '"/>',
            svg,
            count=1,
            flags=re.IGNORECASE,
        )
    return svg


def _render_map_from_segments(segments: Optional[list[dict]], options: dict) -> Optional[str]:
    if not segments:
        return None
    coords: list[tuple[float, float]] = []
    for segment in segments:
        if not isinstance(segment, dict):
            continue
        raw = segment.get("coords") or segment.get("points") or []
        if isinstance(raw, dict):
            raw = raw.get("coordinates") or []
        for point in raw:
            if isinstance(point, (list, tuple)) and len(point) >= 2:
                try:
                    lat, lon = float(point[0]), float(point[1])
                    if -90 <= lat <= 90 and -180 <= lon <= 180:
                        coords.append((lat, lon))
                except (TypeError, ValueError):
                    continue
    if len(coords) < 2:
        return None
    try:
        from app.api.export import generate_static_map_svg
        lats = [point[0] for point in coords]
        lons = [point[1] for point in coords]
        center = (sum(lats) / len(lats), sum(lons) / len(lons))
        span = max(max(lats) - min(lats), max(lons) - min(lons), 1e-4)
        zoom = max(8.0, min(16.0, math.log2(360.0 / span) - 1.0))
        width = int(options.get("width") or 720)
        height = int(options.get("height") or 480)
        svg, _scale = generate_static_map_svg(
            coords, center, zoom, width, height,
            show_route=True, show_endpoints=True,
        )
        return _adapt_svg(svg, {**options, "preserve_colors": True})
    except Exception:
        return None


def _render_final_svg(
    text: str,
    module_id: Optional[str] = None,
    options: Optional[dict] = None,
    segments: Optional[list[dict]] = None,
    solution_text: Optional[str] = None,
) -> dict:
    """Render a segment/code as a final SVG with adaptive color by default."""
    opts = _normalize_output_options(options)
    view = str(opts.get("view") or "participant").lower()
    plain_text = text or ""
    if view == "solution" and solution_text:
        plain_text = solution_text

    encoded_text = plain_text
    svg_content = None
    module = _canonical_module_id(module_id or "").lower().strip()
    if module == "codage_vertical":
        module = "codage_vertical"
    if module and module not in ("text", "texte", "raw", "plain"):
        bridged = None
        try:
            from app.modules.frontend_bridge import run_module
            bridged = run_module(module, plain_text, opts, mode="svg")
        except Exception:
            bridged = None
        if bridged:
            encoded_text = bridged.get("encoded_text") or plain_text
            if bridged.get("svg_content"):
                svg_content = str(bridged["svg_content"])
                opts["preserve_colors"] = True
        if not svg_content and not bridged:
            try:
                from app.modules.visual_renderers import render_visual_svg
                visual_svg = render_visual_svg(module, plain_text, opts)
            except Exception:
                visual_svg = None
            if not visual_svg and module in ("carte_simple", "carte", "carte_ign"):
                visual_svg = _render_map_from_segments(segments, opts)
            if visual_svg:
                svg_content = visual_svg
                opts["preserve_colors"] = True
                try:
                    from app.modules.sandbox import execute_builtin_transform
                    output = execute_builtin_transform(module, plain_text, segments or [], {})
                    payload = output.model_dump() if hasattr(output, "model_dump") else dict(output)
                    encoded_text = payload.get("encoded_text") or plain_text
                except Exception:
                    encoded_text = plain_text
            else:
                try:
                    from app.modules.sandbox import execute_builtin_transform
                    output = execute_builtin_transform(module, plain_text, segments or [], {})
                    payload = output.model_dump() if hasattr(output, "model_dump") else dict(output)
                    encoded_text = payload.get("encoded_text") or plain_text
                    svg_content = payload.get("svg_content")
                except Exception:
                    encoded_text = plain_text
                    svg_content = None

    if opts.get("format") == "text":
        return {
            "svg": None,
            "text": encoded_text,
            "module_id": module or "texte_clair",
            "output_options": opts,
            "width": None,
            "height": None,
        }

    if svg_content:
        svg = _adapt_svg(str(svg_content), opts)
        return {
            "svg": svg,
            "text": encoded_text,
            "module_id": module or "texte_clair",
            "output_options": opts,
            "width": None,
            "height": None,
        }

    # Generic final segment: monospace text on a transparent canvas.
    font_size = int(opts["font_size"])
    padding = int(opts["padding"])
    line_height = round(font_size * 1.5, 1)
    char_width = font_size * 0.62
    lines = _wrap_final_text(encoded_text, int(opts["line_length"]))
    width = max(240, int(max(len(line) for line in lines) * char_width + padding * 2))
    height = max(100, int(len(lines) * line_height + padding * 2))
    out_width = int(float(opts["width"])) if opts.get("width") else width
    out_height = int(float(opts["height"])) if opts.get("height") else height
    color, style = _svg_color_and_style(opts)
    background = str(opts.get("background") or "transparent")
    is_transparent = background.lower() in ("transparent", "none", "auto")
    background_rect = "" if is_transparent else (
        f'<rect width="100%" height="100%" fill="{html_lib.escape(background)}"/>'
    )
    tspans = "".join(
        f'<tspan x="{padding}" dy="{0 if index == 0 else line_height}">{html_lib.escape(line)}</tspan>'
        for index, line in enumerate(lines)
    )
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{out_width}" height="{out_height}" color="{color}" style="{style}">
<style>@media (prefers-color-scheme: dark){{svg{{color:#f8fafc;}}}}</style>
{background_rect}
<text x="{padding}" y="{padding + font_size}" font-family="{html_lib.escape(str(opts['font_family']))}" font-size="{font_size}" fill="currentColor" xml:space="preserve">{tspans}</text>
</svg>'''
    return {
        "svg": svg,
        "text": encoded_text,
        "module_id": module or "texte_clair",
        "output_options": opts,
        "width": out_width,
        "height": out_height,
    }


def _canonical_module_id(identifier: str) -> str:
    info = module_catalog.get(identifier)
    return str(info.get("id") if info else identifier or "").strip().lower()


BACKEND_NATIVE_MODULES = {
    "texte_clair", "morse", "vigenere", "polybe", "avocat", "cassis",
    "templier", "maritime", "gilwell", "carte_simple", "carte", "carte_ign",
    "drapeaux", "codage_vertical", "vertical",
}


def _module_renderer_available(module_id: str) -> bool:
    return (module_id or "").lower() in BACKEND_NATIVE_MODULES


def _encode_text_for_module(module_id: str, text: str, key: Optional[str] = None, segments: Optional[list[dict]] = None) -> str:
    from app.modules.sandbox import execute_builtin_transform
    module = _canonical_module_id(module_id or "texte_clair") or "texte_clair"
    options = {"vigenere_key": key} if key else {}
    try:
        from app.modules.frontend_bridge import run_module
        bridged = run_module(module, text, options, mode="encode")
        if bridged and bridged.get("encoded_text"):
            return str(bridged["encoded_text"])
    except Exception:
        pass
    try:
        output = execute_builtin_transform(module, text, segments or [], options)
        payload = output.model_dump() if hasattr(output, "model_dump") else dict(output)
        return payload.get("encoded_text") or text
    except Exception:
        return text


def _stage_label(index: int) -> str:
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    if index < 26:
        return alphabet[index]
    return f"{alphabet[(index // 26) - 1]}{alphabet[index % 26]}"


def _text_metrics(text: str) -> dict:
    clean = re.sub(r"\s+", " ", text or "").strip()
    words = re.findall(r"[\wÀ-ÖØ-öø-ÿ'-]+", clean)
    sentences = [s for s in re.split(r"[.!?…]+", clean) if s.strip()]
    average = round(len(words) / len(sentences), 1) if sentences else (len(words) or 0)
    syllables = sum(max(1, len(re.findall(r"[aeiouyàâäéèêëîïôöùûüÿœæ]+", word.lower()))) for word in words)
    ease = 206.835 - 1.015 * (len(words) / max(1, len(sentences))) - 84.6 * (syllables / max(1, len(words)))
    return {
        "characters": len(text or ""),
        "words": len(words),
        "sentences": len(sentences),
        "lines": (text or "").count("\n") + 1,
        "average_words_per_sentence": average,
        "reading_ease": round(max(0, min(100, ease)), 1),
    }


def _review_text_rules(text: str, rules: Optional[dict] = None) -> dict:
    rules = rules or {}
    metrics = _text_metrics(text)
    issues: list[dict] = []
    suggestions: list[str] = []

    def issue(severity: str, code: str, message: str) -> None:
        issues.append({"severity": severity, "code": code, "message": message})

    max_chars = rules.get("max_chars")
    if max_chars and metrics["characters"] > int(max_chars):
        issue("warning", "too_long", f"{metrics['characters']} caractères pour une cible de {max_chars}.")
        suggestions.append("Raccourcis le texte ou augmente la limite.")
    min_words = rules.get("min_words")
    if min_words and metrics["words"] < int(min_words):
        issue("warning", "too_short", f"{metrics['words']} mots pour un minimum de {min_words}.")
    max_sentence = rules.get("max_sentence_words")
    if max_sentence:
        for index, sentence in enumerate([s for s in re.split(r"[.!?…]+", text or "") if s.strip()]):
            count = len(re.findall(r"[\wÀ-ÖØ-öø-ÿ'-]+", sentence))
            if count > int(max_sentence):
                issue("info", "long_sentence", f"Phrase {index + 1} : {count} mots.")
    max_line = rules.get("max_line_chars")
    if max_line:
        long_lines = [i + 1 for i, line in enumerate((text or "").split("\n")) if len(line) > int(max_line)]
        if long_lines:
            issue("info", "long_line", f"Lignes trop longues : {long_lines[:10]}.")
    lower = (text or "").lower()
    for word in rules.get("required_words") or []:
        if str(word).lower() not in lower:
            issue("error", "missing_word", f"Mot requis absent : « {word} ».")
    for word in rules.get("forbidden_words") or []:
        if str(word).lower() in lower:
            issue("error", "forbidden_word", f"Mot interdit présent : « {word} ».")
    if metrics["average_words_per_sentence"] > 24:
        issue("info", "readability", "Phrases longues : vise 15–20 mots par phrase.")
    for custom_rule in rules.get("rules") or []:
        suggestions.append(str(custom_rule))

    return {
        "text": text,
        "metrics": metrics,
        "issues": issues,
        "suggestions": suggestions,
        "ok": not any(item["severity"] == "error" for item in issues),
    }


def _rewrite_text(text: str, *, max_chars: Optional[int] = None, max_sentence_words: Optional[int] = None,
                  replacements: Optional[dict] = None, must_include: Optional[list[str]] = None) -> tuple[str, list[str]]:
    original = text or ""
    changes: list[str] = []
    result = original.replace("\r\n", "\n").replace("\r", "\n")
    for key, value in (replacements or {}).items():
        if key in result:
            result = result.replace(str(key), str(value))
            changes.append(f"remplacement « {key} » → « {value} »")
    normalized = re.sub(r"[ \t]+", " ", result)
    normalized = re.sub(r" +([,.;:!?…])", r"\1", normalized)
    normalized = re.sub(r"([,.;:!?…])(?=[^\s\n])", r"\1 ", normalized)
    normalized = re.sub(r"\n{3,}", "\n\n", normalized).strip()
    if normalized != result:
        changes.append("espaces et ponctuation normalisés")
    result = normalized

    # Capitalise sentence starts.
    def capitalize(match: re.Match) -> str:
        return match.group(1) + match.group(2).upper()

    capitalized = re.sub(r"(^|[.!?…]\s+)([a-zà-öø-ÿ])", capitalize, result)
    if capitalized != result:
        changes.append("majuscules de début de phrase")
        result = capitalized

    if max_chars and len(result) > int(max_chars):
        cut = int(max_chars)
        candidate = result[:cut]
        boundary = max(candidate.rfind("."), candidate.rfind("!"), candidate.rfind("?"), candidate.rfind(" "))
        result = (candidate[:boundary] if boundary > 20 else candidate).strip()
        changes.append(f"tronqué à {len(result)} caractères")

    for expression in must_include or []:
        if str(expression).lower() not in result.lower():
            changes.append(f"expression à réintégrer : « {expression} »")

    if max_sentence_words:
        long_sentences = [
            sentence.strip()
            for sentence in re.split(r"(?<=[.!?…])\s+", result)
            if len(re.findall(r"[\wÀ-ÖØ-öø-ÿ'-]+", sentence)) > int(max_sentence_words)
        ]
        if long_sentences:
            changes.append(f"{len(long_sentences)} phrase(s) dépassent {max_sentence_words} mots (à reformuler)")

    return result, changes


def _haversine_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    lon1, lat1, lon2, lat2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    dlon, dlat = lon2 - lon1, lat2 - lat1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * 6_371_000 * math.asin(min(1, math.sqrt(h)))


def _bearing_deg(a: tuple[float, float], b: tuple[float, float]) -> float:
    lon1, lat1, lon2, lat2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    dlon = lon2 - lon1
    x = math.sin(dlon) * math.cos(lat2)
    y = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(dlon)
    return (math.degrees(math.atan2(x, y)) + 360) % 360


class ScoutRaiderMCPServer:
    """Core MCP JSON-RPC dispatcher."""

    def __init__(self, module_registry=None, ai_service=None):
        self.module_registry = module_registry
        self.ai_service = ai_service

    # ─── Public sync API (backwards-compatible) ────────────────────────────

    def handle_request(self, request: Dict[str, Any]) -> Dict[str, Any]:
        """Synchronous handler used by stdio and legacy tests."""
        try:
            return asyncio.run(self.handle_request_async(request, None))
        except RuntimeError:
            # Already inside an event loop: only stateless methods are safe.
            return self._handle_sync_fallback(request)

    def _handle_sync_fallback(self, request: Dict[str, Any]) -> Dict[str, Any]:
        req_id = request.get("id")
        method = request.get("method", "")
        try:
            if method == "initialize":
                return self._response(req_id, self._initialize_result(request.get("params") or {}))
            if method == "tools/list":
                return self._response(req_id, {"tools": TOOLS_SCHEMA})
            if method == "resources/list":
                return self._response(req_id, {"resources": RESOURCES_SCHEMA})
            if method == "resources/templates/list":
                return self._response(req_id, {"resourceTemplates": RESOURCE_TEMPLATES_SCHEMA})
            if method == "prompts/list":
                return self._response(req_id, {"prompts": PROMPTS_SCHEMA})
            if method == "ping":
                return self._response(req_id, {})
            if method == "tools/call":
                name = (request.get("params") or {}).get("name")
                args = (request.get("params") or {}).get("arguments") or {}
                if name not in PUBLIC_TOOLS:
                    return self._response(req_id, _tool_error(
                        "Cette opération nécessite une authentification (compte ou session invitée).",
                        "auth_required",
                    ))
                return self._response(req_id, self._execute_public_tool(name, args))
            if method in ("notifications/initialized", "notifications/cancelled"):
                return {"jsonrpc": "2.0"}
            return self._error(req_id, -32601, f"Méthode inconnue: {method}")
        except Exception as exc:
            logger.exception("MCP sync fallback error")
            return self._error(req_id, -32603, f"Erreur interne: {exc}")

    # ─── Async JSON-RPC entry point ────────────────────────────────────────

    async def handle_request_async(
        self, request: Dict[str, Any], context: Optional[MCPContext] = None
    ) -> Optional[Dict[str, Any]]:
        if not isinstance(request, dict):
            return self._error(None, -32600, "Requête JSON-RPC invalide.")
        req_id = request.get("id")
        method = request.get("method", "")
        params = request.get("params") or {}

        try:
            if method == "initialize":
                return self._response(req_id, self._initialize_result(params, context))
            if method == "ping":
                return self._response(req_id, {})
            if method == "tools/list":
                return self._response(req_id, {"tools": TOOLS_SCHEMA})
            if method == "tools/call":
                name = params.get("name")
                arguments = params.get("arguments") or {}
                if not name or name not in TOOL_BY_NAME:
                    return self._response(req_id, _tool_error(f"Outil inconnu: {name}", "unknown_tool"))
                result = await self._execute_tool_async(name, arguments, context)
                return self._response(req_id, result)
            if method == "resources/list":
                return self._response(req_id, {"resources": RESOURCES_SCHEMA})
            if method == "resources/templates/list":
                return self._response(req_id, {"resourceTemplates": RESOURCE_TEMPLATES_SCHEMA})
            if method == "resources/read":
                uri = params.get("uri") or ""
                content = await self._read_resource(uri, context)
                return self._response(req_id, {"contents": [content]})
            if method == "prompts/list":
                return self._response(req_id, {"prompts": PROMPTS_SCHEMA})
            if method == "prompts/get":
                return self._response(req_id, self._get_prompt(params.get("name"), params.get("arguments") or {}))
            if method in ("notifications/initialized", "notifications/cancelled", "notifications/roots/list_changed"):
                return None
            if method == "logging/setLevel":
                return self._response(req_id, {})
            if method == "completion/complete":
                return self._response(req_id, {"completion": {"values": [], "total": 0, "hasMore": False}})
            return self._error(req_id, -32601, f"Méthode inconnue: {method}")
        except ToolError as exc:
            return self._response(req_id, _tool_error(str(exc), exc.code))
        except Exception as exc:  # pragma: no cover - defensive
            logger.exception("MCP request failed")
            return self._error(req_id, -32603, f"Erreur interne: {exc}")

    def _initialize_result(self, params: dict, context: Optional[MCPContext] = None) -> dict:
        requested = params.get("protocolVersion")
        protocol = requested if requested in SUPPORTED_PROTOCOL_VERSIONS else MCP_VERSION
        base = (context.base_url if context and context.base_url else "").rstrip("/")
        icon_url = f"{base}{settings.API_PREFIX}/mcp/icon.svg" if base else f"{settings.API_PREFIX}/mcp/icon.svg"
        return {
            "protocolVersion": protocol,
            "serverInfo": {
                "name": SERVER_NAME,
                "version": SERVER_VERSION,
                "icons": [
                    {"src": icon_url, "mimeType": "image/svg+xml", "sizes": ["any"]},
                ],
            },
            "capabilities": {
                "tools": {"listChanged": False},
                "resources": {"subscribe": False, "listChanged": False},
                "prompts": {"listChanged": False},
                "logging": {},
                "completions": {},
            },
            "instructions": (
                "ScoutRaider MCP expose l'application complète. Sans clé, appelez "
                "scout_guest_start pour créer un espace temporaire, puis utilisez "
                "le jeton renvoyé en Authorization: Bearer. Workflow autonome : "
                "scout_list_projects → scout_get_project → scout_add_block → "
                "scout_preview_project → scout_export_project. Les fichiers "
                "(PDF/images/SVG/cartes/archives) passent par scout_extract_content."
            ),
        }

    # ─── Execution dispatch ────────────────────────────────────────────────

    def _execute_tool(self, name: str, args: Dict[str, Any], ctx: Optional[MCPContext] = None):
        """Legacy synchronous API returning raw Python payloads.

        Kept for internal tests and simple Python integrations. The MCP HTTP
        transport uses ``_execute_tool_async`` and receives MCP tool results.
        """
        if name in PUBLIC_TOOLS:
            return self._execute_public_raw(name, args)
        raise ValueError(
            "Cette opération nécessite une authentification et le transport "
            "asynchrone (HTTP MCP)."
        )

    def _unwrap(self, result: dict) -> Any:
        if isinstance(result, dict) and "structuredContent" in result:
            return result["structuredContent"]
        return result

    def _execute_public_raw(self, name: str, args: dict) -> Any:
        if name == "scout_get_project_summary":
            return self._demo_summary()
        if name == "scout_list_cryptographic_modules":
            return self._unwrap(self._tool_list_modules(args)).get("modules")
        if name == "scout_get_module_settings":
            return self._unwrap(self._tool_module_settings(args))
        if name == "scout_get_export_options":
            return EXPORT_CAPABILITIES
        if name == "scout_list_annexes":
            return self._unwrap(self._tool_list_annexes(args))
        if name == "scout_encode_text":
            return self._unwrap(self._tool_encode(args))
        if name == "scout_decode_text":
            return self._unwrap(self._tool_decode(args))
        if name == "scout_audit_safety":
            return self._audit_safety_sync(args)
        if name == "scout_hub_query_catalog":
            return self._unwrap(self._tool_hub_query(args)).get("resources", [])
        if name == "scout_hub_get_manifest":
            return self._unwrap(self._tool_hub_manifest(args))
        if name == "scout_hub_validate_manifest":
            from app.modules.registry import ModuleRegistry
            return ModuleRegistry.validate_manifest_payload(args.get("manifest_data") or {})
        if name == "scout_hub_resolve_dependencies":
            return self._unwrap(self._tool_hub_dependencies(args))
        if name == "scout_hub_generate_template":
            return self._unwrap(self._tool_hub_template(args))
        if name == "scout_solve_diffraction":
            return {"status": "requires_async_engine", "message": "Transport HTTP requis."}
        if name == "scout_render_segment":
            if args.get("project_id") or args.get("segment_id"):
                raise ValueError("Le rendu d'un segment existant nécessite le transport HTTP authentifié.")
            rendered = _render_final_svg(
                str(args.get("text") or ""),
                args.get("module_id") or "texte_clair",
                args.get("output_options") or {},
                segments=args.get("segments") or [],
                solution_text=args.get("solution_text"),
            )
            return rendered
        if name == "scout_ai_status":
            return {
                "offline_mode_ready": True,
                "ollama": {"available": False, "endpoint": "http://localhost:11434", "models": []},
                "gemini": {"configured": False},
                "claude": {"configured": False},
                "openai": {"configured": False},
            }
        if name == "scout_whoami":
            return self._unwrap(self._tool_whoami(None))
        if name == "scout_guest_start":
            raise ValueError("La création de session invitée nécessite le transport HTTP MCP.")
        raise ValueError(f"Unknown tool: {name}")

    async def _execute_tool_async(self, name: str, args: Dict[str, Any], ctx: Optional[MCPContext]) -> dict:
        try:
            if name == "scout_guest_start":
                return await self._tool_guest_start(args, ctx)
            if name == "scout_whoami":
                return self._tool_whoami(ctx)
            if name == "scout_api_key_list":
                self._require(ctx, SCOPE_KEYS, "La gestion des clés API nécessite une clé disposant du scope 'keys'.")
                return await self._tool_api_key_list(ctx)
            if name == "scout_api_key_create":
                self._require(ctx, SCOPE_KEYS, "La création de clé API nécessite le scope 'keys'.")
                return await self._tool_api_key_create(args, ctx)
            if name == "scout_api_key_revoke":
                self._require(ctx, SCOPE_KEYS, "La révocation de clé API nécessite le scope 'keys'.")
                return await self._tool_api_key_revoke(args, ctx)

            # Projects
            if name == "scout_list_projects":
                self._require(ctx, SCOPE_READ)
                return await self._tool_list_projects(args, ctx)
            if name == "scout_get_project":
                self._require(ctx, SCOPE_READ)
                return await self._tool_get_project(args, ctx)
            if name == "scout_get_project_summary":
                return await self._tool_project_summary(args, ctx)
            if name == "scout_create_project":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_create_project(args, ctx)
            if name == "scout_update_project":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_update_project(args, ctx)
            if name == "scout_patch_project":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_patch_project(args, ctx)
            if name == "scout_delete_project":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_delete_project(args, ctx)
            if name == "scout_duplicate_project":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_duplicate_project(args, ctx)
            if name == "scout_search_documents":
                self._require(ctx, SCOPE_READ)
                return await self._tool_search_documents(args, ctx)

            # Blocks
            if name == "scout_list_blocks":
                self._require(ctx, SCOPE_READ)
                return await self._tool_list_blocks(args, ctx)
            if name == "scout_add_block":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_add_block(args, ctx)
            if name == "scout_update_block":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_update_block(args, ctx)
            if name == "scout_delete_block":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_delete_block(args, ctx)
            if name == "scout_move_block":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_move_block(args, ctx)

            # Itineraries, texts, POIs & final rendering
            if name == "scout_get_itinerary":
                self._require(ctx, SCOPE_READ)
                return await self._tool_get_itinerary(args, ctx)
            if name == "scout_set_itinerary":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_set_itinerary(args, ctx)
            if name == "scout_add_stage":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_add_stage(args, ctx)
            if name == "scout_update_stage":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_update_stage(args, ctx)
            if name == "scout_delete_stage":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_delete_stage(args, ctx)
            if name == "scout_reorder_stages":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_reorder_stages(args, ctx)
            if name == "scout_set_theme":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_set_theme(args, ctx)
            if name == "scout_attach_pois":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_attach_pois(args, ctx)
            if name == "scout_upsert_carnet_step":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_upsert_carnet_step(args, ctx)
            if name == "scout_review_itinerary":
                self._require(ctx, SCOPE_READ)
                return await self._tool_review_itinerary(args, ctx)
            if name == "scout_review_text":
                self._require(ctx, SCOPE_READ)
                return await self._tool_review_text(args)
            if name == "scout_rewrite_text":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_rewrite_text(args, ctx)
            if name == "scout_set_segment_output":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_set_segment_output(args, ctx)
            if name == "scout_render_segment":
                if (not ctx or not ctx.user) and (args.get("project_id") or args.get("segment_id")):
                    raise ToolError(
                        "Le rendu d'un segment existant nécessite une authentification. "
                        "Pour un rendu direct sans compte, fournissez uniquement module_id + text.",
                        "auth_required",
                    )
                return await self._tool_render_segment(args, ctx)
            if name == "scout_edit_segment_text":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_edit_segment_text(args, ctx)

            # Crypto / Hub / code
            if name == "scout_list_cryptographic_modules":
                return self._tool_list_modules(args)
            if name == "scout_get_module_settings":
                return self._tool_module_settings(args)
            if name == "scout_get_export_options":
                return _tool_result(EXPORT_CAPABILITIES)
            if name == "scout_export_bundle":
                self._require(ctx, SCOPE_EXPORT)
                return await self._tool_export_bundle(args, ctx)
            if name == "scout_encode_text":
                return self._tool_encode(args)
            if name == "scout_decode_text":
                return self._tool_decode(args)
            if name == "scout_hub_query_catalog":
                return self._tool_hub_query(args)
            if name == "scout_hub_get_manifest":
                return self._tool_hub_manifest(args)
            if name == "scout_hub_validate_manifest":
                from app.modules.registry import ModuleRegistry
                return _tool_result(ModuleRegistry.validate_manifest_payload(args.get("manifest_data") or {}))
            if name == "scout_hub_resolve_dependencies":
                return self._tool_hub_dependencies(args)
            if name == "scout_hub_generate_template":
                return self._tool_hub_template(args)
            if name == "scout_hub_publish":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_hub_publish(args, ctx)
            if name == "scout_search_code":
                self._require(ctx, SCOPE_READ)
                return await self._tool_search_code(args)
            if name == "scout_read_code":
                self._require(ctx, SCOPE_READ)
                return await self._tool_read_code(args)
            if name == "scout_preview_module":
                self._require(ctx, SCOPE_READ)
                return await self._tool_preview_module(args, ctx)
            if name == "scout_list_annexes":
                return self._tool_list_annexes(args)
            if name == "scout_get_annexe":
                return await self._tool_get_annexe(args, ctx)
            if name == "scout_export_annexe":
                return await self._tool_export_annexe(args, ctx)
            if name == "scout_export_code":
                return await self._tool_export_code(args, ctx)
            if name == "scout_solve_diffraction":
                return await self._tool_solve_diffraction(args, ctx)

            # Geo / AI / connectors
            if name == "scout_search_pois":
                return await self._tool_search_pois(args)
            if name == "scout_query_connector":
                self._require(ctx, SCOPE_CONNECTORS)
                return await self._tool_query_connector(args)
            if name == "scout_weather_risk":
                self._require(ctx, SCOPE_CONNECTORS)
                return await self._tool_weather(args)
            if name == "scout_compute_route":
                return self._tool_compute_route(args)
            if name == "scout_ai_narrative":
                self._require(ctx, SCOPE_AI)
                return await self._tool_ai_narrative(args)
            if name == "scout_ai_riddle":
                self._require(ctx, SCOPE_AI)
                return await self._tool_ai_riddle(args)
            if name == "scout_audit_safety":
                return await self._tool_audit_safety(args)
            if name == "scout_ai_status":
                return await self._tool_ai_status()

            # Versions
            if name == "scout_project_versions":
                self._require(ctx, SCOPE_READ)
                return await self._tool_versions(args, ctx)
            if name == "scout_create_project_version":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_create_version(args, ctx)
            if name == "scout_restore_project_version":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_restore_version(args, ctx)
            if name == "scout_diff_project_versions":
                self._require(ctx, SCOPE_READ)
                return await self._tool_diff_versions(args, ctx)
            if name == "scout_yjs_append_update":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_yjs_append(args, ctx)
            if name == "scout_yjs_get_updates":
                self._require(ctx, SCOPE_READ)
                return await self._tool_yjs_get(args, ctx)

            # Artifacts / extraction / export
            if name == "scout_artifact_put":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_artifact_put(args, ctx)
            if name == "scout_artifact_list":
                self._require(ctx, SCOPE_READ)
                return await self._tool_artifact_list(args, ctx)
            if name == "scout_artifact_get":
                self._require(ctx, SCOPE_READ)
                return await self._tool_artifact_get(args, ctx)
            if name == "scout_artifact_delete":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_artifact_delete(args, ctx)
            if name == "scout_artifact_cleanup":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_artifact_cleanup(args, ctx)
            if name == "scout_extract_content":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_extract(args, ctx)
            if name == "scout_export_project":
                self._require(ctx, SCOPE_EXPORT)
                return await self._tool_export(args, ctx)
            if name == "scout_export_pdf":
                self._require(ctx, SCOPE_EXPORT)
                return await self._tool_export({**args, "format": "pdf"}, ctx)
            if name == "scout_preview_project":
                self._require(ctx, SCOPE_READ)
                return await self._tool_preview_project(args, ctx)
            if name == "scout_list_assets":
                self._require(ctx, SCOPE_READ)
                return await self._tool_list_assets(args, ctx)
            if name == "scout_upload_asset":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_upload_asset(args, ctx)
            if name == "scout_delete_asset":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_delete_asset(args, ctx)

            # Sharing
            if name == "scout_get_sharing":
                self._require(ctx, SCOPE_READ)
                return await self._tool_get_sharing(args, ctx)
            if name == "scout_set_public_access":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_set_public(args, ctx)
            if name == "scout_invite_collaborator":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_invite(args, ctx)
            if name == "scout_remove_collaborator":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_remove_collaborator(args, ctx)
            if name == "scout_request_access":
                self._require(ctx, SCOPE_READ)
                return await self._tool_request_access(args, ctx)
            if name == "scout_respond_access_request":
                self._require(ctx, SCOPE_WRITE)
                return await self._tool_respond_access(args, ctx)

            return _tool_error(f"Outil inconnu: {name}", "unknown_tool")
        except ToolError as exc:
            return _tool_error(str(exc), exc.code)
        except PermissionError as exc:
            return _tool_error(str(exc), "forbidden")
        except (ValueError, FileNotFoundError) as exc:
            return _tool_error(str(exc), "invalid_request")
        except Exception as exc:  # pragma: no cover - defensive
            logger.exception("MCP tool %s failed", name)
            return _tool_error(f"Erreur interne: {exc}", "internal_error")

    def _require(self, ctx: Optional[MCPContext], scope: str, message: Optional[str] = None) -> None:
        if not ctx or not ctx.user:
            raise ToolError(
                message or "Authentification requise. Appelez scout_guest_start pour une session temporaire.",
                "auth_required",
            )
        if scope and not ctx.has_scope(scope):
            raise ToolError(
                message or f"Scope '{scope}' requis pour cette opération.",
                "insufficient_scope",
            )

    # ─── Public-tool sync implementations ─────────────────────────────────

    def _execute_public_tool(self, name: str, args: dict) -> dict:
        # Response objects are already MCP tool results (dict with content).
        if name == "scout_get_project_summary":
            return _tool_result(self._demo_summary())
        if name == "scout_encode_text":
            return self._tool_encode(args)
        if name == "scout_decode_text":
            return self._tool_decode(args)
        if name == "scout_list_cryptographic_modules":
            return self._tool_list_modules()
        if name == "scout_audit_safety":
            return _tool_result(self._audit_safety_sync(args))
        if name == "scout_hub_query_catalog":
            return self._tool_hub_query(args)
        if name == "scout_hub_get_manifest":
            return self._tool_hub_manifest(args)
        if name == "scout_hub_validate_manifest":
            from app.modules.registry import ModuleRegistry
            return _tool_result(ModuleRegistry.validate_manifest_payload(args.get("manifest_data") or {}))
        if name == "scout_hub_resolve_dependencies":
            return self._tool_hub_dependencies(args)
        if name == "scout_hub_generate_template":
            return self._tool_hub_template(args)
        if name == "scout_solve_diffraction":
            return _tool_result({"status": "requires_async_engine", "message": "Utilisez l'endpoint HTTP MCP pour le solveur complet."})
        if name == "scout_ai_status":
            return _tool_result({
                "offline_mode_ready": True,
                "ollama": {"available": False, "endpoint": "http://localhost:11434", "models": []},
                "gemini": {"configured": False},
                "claude": {"configured": False},
                "openai": {"configured": False},
            })
        if name == "scout_whoami":
            return self._tool_whoami(None)
        if name == "scout_guest_start":
            return _tool_error("La création de session invitée nécessite le transport HTTP MCP.", "async_required")
        return _tool_error(f"Outil inconnu: {name}", "unknown_tool")

    # ─── Identity / keys ───────────────────────────────────────────────────

    async def _tool_guest_start(self, args: dict, ctx: Optional[MCPContext]) -> dict:
        if not ctx or not ctx.db:
            raise ToolError("Base de données indisponible pour créer une session invitée.", "unavailable")
        from app.services.api_keys import create_guest_session
        user, key, raw, expires_at = await create_guest_session(
            ctx.db,
            ttl_hours=args.get("ttl_hours"),
            label=args.get("label"),
        )
        payload = {
            "guest": True,
            "access_token": raw,
            "token": raw,
            "api_key": raw,
            "token_type": "bearer",
            "user": {"id": str(user.id), "username": user.username, "email": user.email},
            "scopes": key.scope_list,
            "expires_at": expires_at.isoformat(),
            "usage": {"header": "Authorization", "value_prefix": "Bearer "},
            "next_steps": [
                "Réutilisez ce jeton pour tous les appels MCP.",
                "Appelez scout_create_project pour démarrer un carnet.",
                "Exportez avant expiration : les documents invités sont temporaires.",
            ],
        }
        return _tool_result(payload)

    def _tool_whoami(self, ctx: Optional[MCPContext]) -> dict:
        if not ctx or not ctx.user:
            payload = {
                "authenticated": False,
                "guest": False,
                "auth_type": "anonymous",
                "scopes": [],
                "server": {"name": SERVER_NAME, "version": SERVER_VERSION, "mcp_version": MCP_VERSION},
                "tools_count": len(TOOLS_SCHEMA),
                "limits": {
                    "artifact_max_mb": settings.ARTIFACT_MAX_SIZE_MB,
                    "artifact_ttl_hours": settings.ARTIFACT_TTL_HOURS,
                    "guest_ttl_hours": settings.MCP_GUEST_TTL_HOURS,
                },
                "hint": "Appelez scout_guest_start (sans clé) ou créez une clé API dans votre compte.",
            }
            return _tool_result(payload)
        user = ctx.user
        return _tool_result({
            "authenticated": True,
            "guest": bool(ctx.is_guest),
            "auth_type": ctx.auth_type,
            "user": {
                "id": str(user.id),
                "username": user.username,
                "email": user.email,
                "email_verified": bool(user.email_verified),
            },
            "scopes": sorted(ctx.scopes),
            "api_key_id": ctx.api_key_id,
            "server": {"name": SERVER_NAME, "version": SERVER_VERSION, "mcp_version": MCP_VERSION},
            "tools_count": len(TOOLS_SCHEMA),
        })

    async def _tool_api_key_list(self, ctx: MCPContext) -> dict:
        from app.services.api_keys import list_api_keys, serialize_api_key
        keys = await list_api_keys(ctx.db, ctx.user.id, include_guest=True)
        return _tool_result({"count": len(keys), "keys": [serialize_api_key(key) for key in keys]})

    async def _tool_api_key_create(self, args: dict, ctx: MCPContext) -> dict:
        if ctx.is_guest:
            raise ToolError("Un invité ne peut pas créer de clé permanente.", "guest_forbidden")
        from app.services.api_keys import create_api_key, serialize_api_key
        key, raw = await create_api_key(
            ctx.db,
            ctx.user,
            name=args.get("name") or "Clé MCP",
            scopes=args.get("scopes"),
            expires_in_days=args.get("expires_in_days") or 365,
        )
        payload = serialize_api_key(key)
        payload["key"] = raw
        payload["warning"] = "Copiez cette clé : elle ne sera plus jamais affichée."
        return _tool_result(payload)

    async def _tool_api_key_revoke(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.api_keys import revoke_api_key
        key_id = _is_uuid(args.get("key_id"))
        if not key_id:
            raise ToolError("key_id invalide.", "invalid_request")
        ok = await revoke_api_key(ctx.db, ctx.user.id, key_id)
        if not ok:
            raise ToolError("Clé introuvable.", "not_found")
        return _tool_result({"revoked": True, "key_id": str(key_id)})

    # ─── Document access helpers ───────────────────────────────────────────

    async def _role_for(self, db: AsyncSession, document, user) -> Optional[str]:
        if user and document.owner_id == user.id:
            return "owner"
        if not user:
            return None
        from app.models.document import DocumentShare, ShareLink
        share = (
            await db.execute(
                select(DocumentShare.role).where(
                    DocumentShare.document_id == document.id,
                    DocumentShare.user_id == user.id,
                )
            )
        ).scalar_one_or_none()
        if share:
            return "editor" if str(share).lower() in ("editor", "edit", "write") else "viewer"
        link = (
            await db.execute(
                select(ShareLink).where(
                    ShareLink.document_id == document.id,
                    ShareLink.is_revoked == False,  # noqa: E712
                ).limit(1)
            )
        ).scalar_one_or_none()
        if link:
            return "editor" if str(link.permissions).lower() in ("editor", "edit", "write") else "viewer"
        return None

    async def _get_document(
        self, ctx: MCPContext, project_id: str, write: bool = False, with_assets: bool = False
    ) -> tuple[Any, str]:
        if not ctx or not ctx.db:
            raise ToolError("Base de données indisponible.", "unavailable")
        query = select(Document).where(
            Document.id == _uuid_or_namespace(project_id),
            Document.is_deleted == False,  # noqa: E712
        )
        if with_assets:
            query = query.options(selectinload(Document.assets))
        document = (await ctx.db.execute(query)).scalar_one_or_none()
        if not document:
            raise ToolError("Projet introuvable.", "not_found")
        role = await self._role_for(ctx.db, document, ctx.user)
        if not role:
            raise ToolError("Accès refusé à ce projet.", "forbidden")
        if write and role == "viewer":
            raise ToolError("Droits d'édition requis.", "forbidden")
        return document, role

    async def _persist(
        self,
        ctx: MCPContext,
        document,
        *,
        state: Optional[dict] = None,
        title: Optional[str] = None,
        kind: str = "mcp",
        label: Optional[str] = None,
        yjs_update: Optional[str] = None,
        state_vector: Optional[str] = None,
        expected_version: Optional[int] = None,
        commit: bool = True,
    ):
        from app.services.yjs_versions import record_version

        if expected_version is not None and int(document.version) != int(expected_version):
            raise ToolError(
                f"Conflit de version : document v{document.version}, attendu v{expected_version}.",
                "version_conflict",
            )
        if state is not None:
            document.json_data = state
            flag_modified(document, "json_data")
            state_title = state.get("document_title") if isinstance(state, dict) else None
            if state_title and not title:
                title = str(state_title)
        if title:
            document.title = title[:255]
            if isinstance(document.json_data, dict):
                document.json_data["document_title"] = document.title
        document.version = int(document.version or 0) + 1
        document.updated_at = _utc_now()
        await ctx.db.flush()
        version = await record_version(
            ctx.db,
            document,
            document.json_data,
            created_by=ctx.user.id if ctx.user else None,
            kind=kind,
            label=label,
            yjs_update=yjs_update,
            state_vector=state_vector,
            dedupe=False,
            commit=False,
        )
        if commit:
            await ctx.db.commit()
            await ctx.db.refresh(document)
        return version

    def _project_payload(self, document, role: str) -> dict:
        return {
            "id": str(document.id),
            "title": document.title,
            "role": role,
            "is_owner": role == "owner",
            "owner_id": str(document.owner_id),
            "version": document.version,
            "created_at": document.created_at.isoformat() if document.created_at else None,
            "updated_at": document.updated_at.isoformat() if document.updated_at else None,
            "stats": _state_stats(document.json_data or {}),
        }

    # ─── Projects ──────────────────────────────────────────────────────────

    async def _tool_list_projects(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import DocumentShare
        limit = max(1, min(int(args.get("limit") or 50), 200))
        owned = (
            await ctx.db.execute(
                select(Document)
                .where(Document.owner_id == ctx.user.id, Document.is_deleted == False)  # noqa: E712
                .order_by(Document.updated_at.desc())
                .limit(limit)
            )
        ).scalars().all()
        shared_rows = (
            await ctx.db.execute(
                select(Document, DocumentShare.role)
                .join(DocumentShare, DocumentShare.document_id == Document.id)
                .where(DocumentShare.user_id == ctx.user.id, Document.is_deleted == False)  # noqa: E712
                .order_by(Document.updated_at.desc())
                .limit(limit)
            )
        ).all()
        items = [self._project_payload(doc, "owner") for doc in owned]
        seen = {str(doc.id) for doc in owned}
        for doc, role in shared_rows:
            if str(doc.id) in seen:
                continue
            items.append(self._project_payload(doc, "editor" if str(role).lower() in ("editor", "edit", "write") else "viewer"))
        items.sort(key=lambda item: item.get("updated_at") or "", reverse=True)
        return _tool_result({"count": len(items), "projects": items})

    async def _tool_get_project(self, args: dict, ctx: MCPContext) -> dict:
        document, role = await self._get_document(ctx, args["project_id"])
        payload = self._project_payload(document, role)
        include_state = args.get("include_state", True)
        payload["state"] = document.json_data if include_state else None
        if args.get("include_blocks"):
            payload["blocks"] = _blocks_summary(document.json_data or {})
        if args.get("include_versions"):
            from app.services.yjs_versions import list_versions
            payload["versions"] = await list_versions(ctx.db, document.id, limit=20)
        return _tool_result(payload)

    def _demo_summary(self) -> dict:
        return {
            "status": "ready",
            "app": "ScoutRaider Suite",
            "authenticated": False,
            "active_project": {
                "title": "Raid des 3 Vallées (démo)",
                "stages_count": 5,
                "total_distance_km": 14.8,
                "elevation_gain_m": 320,
                "theme": "Exploration & Piste",
            },
            "hint": "Authentifiez-vous ou appelez scout_guest_start pour accéder à vos documents réels.",
        }

    async def _tool_project_summary(self, args: dict, ctx: Optional[MCPContext]) -> dict:
        if not ctx or not ctx.user:
            return _tool_result(self._demo_summary())
        project_id = args.get("project_id")
        if project_id:
            document, role = await self._get_document(ctx, project_id)
        else:
            document = (
                await ctx.db.execute(
                    select(Document)
                    .where(Document.owner_id == ctx.user.id, Document.is_deleted == False)  # noqa: E712
                    .order_by(Document.updated_at.desc())
                    .limit(1)
                )
            ).scalar_one_or_none()
            if not document:
                return _tool_result({
                    "status": "empty",
                    "authenticated": True,
                    "message": "Aucun projet. Appelez scout_create_project.",
                })
            role = "owner"
        payload = self._project_payload(document, role)
        payload["status"] = "ready"
        payload["preview"] = _document_text(document.json_data or {}, 800)
        return _tool_result(payload)

    async def _tool_create_project(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import Document

        title = (args.get("title") or "Document sans titre").strip()[:255]
        state = args.get("state")
        if state is None:
            state = _default_state(title)
            template = (args.get("template") or "empty").lower()
            if template in ("raid", "carnet"):
                block_id = f"blk_{uuid.uuid4().hex[:10]}"
                state["editor_doc"]["blocks"] = [{
                    "id": block_id,
                    "type": "markdown",
                    "title": "Briefing",
                    "content": "## Briefing\n\nDécrivez ici le thème, les équipes et les consignes de sécurité.",
                    "order": 0,
                }]
        document = Document(
            id=uuid.uuid4(),
            owner_id=ctx.user.id,
            title=title,
            schema_version="2.0",
            json_data=state,
            page_layout=(state.get("pageLayout") if isinstance(state, dict) else {}) or {},
            version=1,
            created_at=_utc_now(),
            updated_at=_utc_now(),
        )
        ctx.db.add(document)
        await ctx.db.flush()
        from app.services.yjs_versions import record_version
        await record_version(
            ctx.db, document, state, created_by=ctx.user.id, kind="mcp",
            label="Création MCP", dedupe=False, commit=False,
        )
        await ctx.db.commit()
        await ctx.db.refresh(document)
        payload = self._project_payload(document, "owner")
        payload["state"] = state
        payload["message"] = "Projet créé. Utilisez scout_add_block pour le compléter."
        return _tool_result(payload)

    async def _tool_update_project(self, args: dict, ctx: MCPContext) -> dict:
        document, role = await self._get_document(ctx, args["project_id"], write=True)
        version = await self._persist(
            ctx,
            document,
            state=args.get("state"),
            title=args.get("title"),
            kind="mcp",
            label=args.get("label") or "Mise à jour MCP",
            yjs_update=args.get("yjs_update"),
            state_vector=args.get("state_vector"),
            expected_version=args.get("expected_version"),
        )
        payload = self._project_payload(document, role)
        payload["recorded_version"] = version.version if version else None
        return _tool_result(payload)

    async def _tool_patch_project(self, args: dict, ctx: MCPContext) -> dict:
        document, role = await self._get_document(ctx, args["project_id"], write=True)
        state = _merge_patch(document.json_data or {}, args.get("patch") or {})
        version = await self._persist(
            ctx, document, state=state, kind="mcp",
            label=args.get("label") or "Patch JSON MCP",
            expected_version=args.get("expected_version"),
        )
        payload = self._project_payload(document, role)
        payload["recorded_version"] = version.version if version else None
        return _tool_result(payload)

    async def _tool_delete_project(self, args: dict, ctx: MCPContext) -> dict:
        document, role = await self._get_document(ctx, args["project_id"], write=True)
        if role != "owner":
            raise ToolError("Seul le propriétaire peut supprimer ce projet.", "forbidden")
        document.is_deleted = True
        document.deleted_at = _utc_now()
        await ctx.db.commit()
        return _tool_result({"deleted": True, "project_id": str(document.id)})

    async def _tool_duplicate_project(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import Document

        source, _ = await self._get_document(ctx, args["project_id"])
        new_doc = Document(
            id=uuid.uuid4(),
            owner_id=ctx.user.id,
            title=(args.get("new_title") or f"{source.title} (Copie)")[:255],
            schema_version=source.schema_version,
            json_data=json.loads(json.dumps(source.json_data or {})),
            page_layout=json.loads(json.dumps(source.page_layout or {})),
            version=1,
            created_at=_utc_now(),
            updated_at=_utc_now(),
        )
        ctx.db.add(new_doc)
        await ctx.db.flush()
        from app.services.yjs_versions import record_version
        await record_version(
            ctx.db, new_doc, new_doc.json_data, created_by=ctx.user.id,
            kind="mcp", label="Duplication MCP", dedupe=False, commit=False,
        )
        await ctx.db.commit()
        await ctx.db.refresh(new_doc)
        return _tool_result(self._project_payload(new_doc, "owner"))

    async def _tool_search_documents(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import Document, DocumentShare

        query_text = (args.get("query") or "").strip().lower()
        if not query_text:
            raise ToolError("Requête vide.", "invalid_request")
        limit = max(1, min(int(args.get("limit") or 20), 100))
        docs = (
            await ctx.db.execute(
                select(Document)
                .where(Document.owner_id == ctx.user.id, Document.is_deleted == False)  # noqa: E712
                .order_by(Document.updated_at.desc())
                .limit(200)
            )
        ).scalars().all()
        shared = (
            await ctx.db.execute(
                select(Document)
                .join(DocumentShare, DocumentShare.document_id == Document.id)
                .where(DocumentShare.user_id == ctx.user.id, Document.is_deleted == False)  # noqa: E712
                .limit(200)
            )
        ).scalars().all()
        seen = set()
        results = []
        for document in list(docs) + list(shared):
            if str(document.id) in seen or (args.get("project_id") and str(document.id) != str(_uuid_or_namespace(args["project_id"]))):
                continue
            seen.add(str(document.id))
            title_match = query_text in (document.title or "").lower()
            text = _document_text(document.json_data or {}, 200_000)
            index = text.lower().find(query_text)
            if not title_match and index < 0:
                continue
            excerpt = ""
            if index >= 0:
                start = max(0, index - 120)
                excerpt = text[start:index + 240].replace("\n", " ").strip()
            results.append({
                "project_id": str(document.id),
                "title": document.title,
                "updated_at": document.updated_at.isoformat() if document.updated_at else None,
                "title_match": title_match,
                "excerpt": excerpt,
            })
            if len(results) >= limit:
                break
        return _tool_result({"query": query_text, "count": len(results), "results": results})

    # ─── Blocks ────────────────────────────────────────────────────────────

    async def _tool_list_blocks(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"])
        state = document.json_data or {}
        target = args.get("target") or "both"
        payload = {"project_id": str(document.id)}
        if target in ("editor_doc", "both"):
            payload["editor_doc"] = _blocks_summary(state)
        if target in ("carnet_steps", "both"):
            payload["carnet_steps"] = [
                {
                    "id": step.get("id"),
                    "fromLabel": step.get("fromLabel"),
                    "toLabel": step.get("toLabel"),
                    "moduleId": step.get("moduleId"),
                    "distanceM": step.get("distanceM"),
                    "isManual": step.get("isManual"),
                }
                for step in state.get("carnet_steps", []) if isinstance(step, dict)
            ]
        return _tool_result(payload)

    async def _tool_add_block(self, args: dict, ctx: MCPContext) -> dict:
        document, role = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        target = (args.get("target") or "editor_doc").lower()
        index = args.get("index")

        if target == "carnet_steps":
            steps = state.get("carnet_steps")
            if not isinstance(steps, list):
                steps = []
                state["carnet_steps"] = steps
            step = dict(args.get("block") or {})
            step.setdefault("id", f"step_{uuid.uuid4().hex[:10]}")
            if "content" in args and "solutionText" not in step:
                step["solutionText"] = args.get("content") or ""
            step.setdefault("solutionText", "")
            step.setdefault("encodedText", "")
            step.setdefault("fromLabel", "")
            step.setdefault("toLabel", "")
            step.setdefault("moduleId", "texte_clair")
            step.setdefault("distanceM", 0)
            step.setdefault("azimuth", 0)
            step.setdefault("coords", [])
            step.setdefault("warnings", [])
            step.setdefault("isManual", True)
            steps.append(step)
            if isinstance(index, int):
                steps.insert(max(0, min(index, len(steps) - 1)), steps.pop())
            container, block = steps, step
        else:
            editor = _editor_doc(state, create=True)
            blocks = editor["blocks"]
            block = dict(args.get("block") or {})
            if args.get("type"):
                block["type"] = args["type"]
            block.setdefault("id", f"blk_{uuid.uuid4().hex[:10]}")
            block.setdefault("type", "markdown")
            if args.get("content") is not None and "content" not in block:
                block["content"] = args.get("content")
            blocks.append(block)
            if isinstance(index, int):
                blocks.insert(max(0, min(index, len(blocks) - 1)), blocks.pop())
            elif args.get("after_block_id"):
                after_id = str(args["after_block_id"])
                position = next((i for i, item in enumerate(blocks) if str(item.get("id")) == after_id), len(blocks) - 1)
                blocks.insert(min(position + 1, len(blocks) - 1), blocks.pop())
            _reindex(blocks)
            container = blocks

        version = await self._persist(
            ctx, document, state=state, kind="mcp",
            label=f"Ajout bloc {block.get('id')}",
        )
        return _tool_result({
            "project_id": str(document.id),
            "block": block,
            "count": len(container),
            "recorded_version": version.version if version else None,
        })

    async def _tool_update_block(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        container, block, where = _find_block(state, str(args["block_id"]))
        if block is None:
            raise ToolError("Bloc introuvable.", "not_found")
        block.update(args.get("patch") or {})
        if where == "editor_doc":
            _reindex(container)
        version = await self._persist(
            ctx, document, state=state, kind="mcp",
            label=f"Modification bloc {args['block_id']}",
        )
        return _tool_result({
            "project_id": str(document.id),
            "where": where,
            "block": block,
            "recorded_version": version.version if version else None,
        })

    async def _tool_delete_block(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        container, block, where = _find_block(state, str(args["block_id"]))
        if block is None:
            raise ToolError("Bloc introuvable.", "not_found")
        container.remove(block)
        if where == "editor_doc":
            _reindex(container)
        version = await self._persist(
            ctx, document, state=state, kind="mcp",
            label=f"Suppression bloc {args['block_id']}",
        )
        return _tool_result({
            "deleted": True,
            "project_id": str(document.id),
            "where": where,
            "remaining": len(container),
            "recorded_version": version.version if version else None,
        })

    async def _tool_move_block(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        container, block, where = _find_block(state, str(args["block_id"]))
        if block is None:
            raise ToolError("Bloc introuvable.", "not_found")
        container.remove(block)
        target = max(0, min(int(args.get("index") or 0), len(container)))
        container.insert(target, block)
        if where == "editor_doc":
            _reindex(container)
        version = await self._persist(
            ctx, document, state=state, kind="mcp",
            label=f"Déplacement bloc {args['block_id']}",
        )
        return _tool_result({
            "moved": True,
            "project_id": str(document.id),
            "where": where,
            "index": target,
            "recorded_version": version.version if version else None,
        })

    # ─── Itineraries, texts, POIs & final segment rendering ────────────────

    @staticmethod
    def _find_stage(state: dict, stage_id: str) -> tuple[Optional[list], Optional[dict]]:
        stages = state.get("stages")
        if not isinstance(stages, list):
            return None, None
        for stage in stages:
            if str(stage.get("id")) == str(stage_id):
                return stages, stage
        return stages, None

    async def _save_render_artifact(self, ctx: MCPContext, rendered: dict, base_name: str) -> Optional[dict]:
        from app.services.artifacts import artifact_service
        try:
            if rendered.get("svg"):
                artifact = await artifact_service.save(
                    ctx.db, ctx.user.id, rendered["svg"].encode("utf-8"),
                    f"{base_name}.svg", "image/svg+xml", kind="segment_render",
                    metadata={"module_id": rendered.get("module_id"), "output_options": rendered.get("output_options")},
                )
            else:
                artifact = await artifact_service.save(
                    ctx.db, ctx.user.id, str(rendered.get("text") or "").encode("utf-8"),
                    f"{base_name}.txt", "text/plain; charset=utf-8", kind="segment_render",
                    metadata={"module_id": rendered.get("module_id"), "output_options": rendered.get("output_options")},
                )
            return artifact_service.serialize(artifact)
        except Exception:
            return None

    async def _tool_get_itinerary(self, args: dict, ctx: MCPContext) -> dict:
        document, role = await self._get_document(ctx, args["project_id"])
        state = document.json_data or {}
        include_geometry = bool(args.get("include_geometry"))
        include_texts = args.get("include_texts", True) is not False

        stages = []
        for stage in state.get("stages", []) or []:
            if not isinstance(stage, dict):
                continue
            item = {
                "id": stage.get("id"),
                "label": stage.get("label"),
                "coords": stage.get("coords"),
                "address": stage.get("address"),
                "pois": stage.get("pois") or [],
            }
            stages.append(item)

        routes = []
        for route in state.get("routes", []) or []:
            if not isinstance(route, dict):
                continue
            if include_geometry:
                routes.append(route)
            else:
                routes.append({
                    "id": route.get("id"),
                    "name": route.get("name") or route.get("label"),
                    "distance_m": route.get("distance_m") or route.get("distance"),
                    "feature_count": len(route.get("features") or []) if isinstance(route.get("features"), list) else None,
                })

        steps = []
        for step in state.get("carnet_steps", []) or []:
            if not isinstance(step, dict):
                continue
            item = {
                "id": step.get("id"),
                "fromLabel": step.get("fromLabel"),
                "toLabel": step.get("toLabel"),
                "moduleId": step.get("moduleId"),
                "distanceM": step.get("distanceM"),
                "azimuth": step.get("azimuth"),
                "isManual": step.get("isManual"),
                "isHidden": step.get("isHidden"),
                "pois": step.get("pois") or state.get("segment_pois", {}).get(str(step.get("id")), []),
                "outputOptions": _normalize_output_options(step.get("outputOptions")),
            }
            if include_geometry:
                item["coords"] = step.get("coords") or []
            if include_texts:
                item["solutionText"] = step.get("solutionText")
                item["encodedText"] = step.get("encodedText")
            steps.append(item)

        return _tool_result({
            "project_id": str(document.id),
            "title": document.title,
            "role": role,
            "version": document.version,
            "stats": _state_stats(state),
            "stages": stages,
            "routes": routes,
            "carnet_steps": steps,
            "theme": {
                "theme_id": state.get("theme_id"),
                "theme_overrides": state.get("theme_overrides") or {},
                "active_preset_id": state.get("active_preset_id"),
            },
            "map_defaults": state.get("map_defaults") or {},
            "segment_pois": state.get("segment_pois") or {},
            "default_output_options": DEFAULT_OUTPUT_OPTIONS,
        })

    async def _tool_set_itinerary(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        for key in ("stages", "carnet_steps", "routes", "itineraries"):
            if key in args and isinstance(args[key], list):
                state[key] = args[key]
        if "theme_id" in args and args["theme_id"] is not None:
            state["theme_id"] = str(args["theme_id"])
        if isinstance(args.get("theme_overrides"), dict):
            state["theme_overrides"] = _merge_patch(state.get("theme_overrides") or {}, args["theme_overrides"])
        if isinstance(args.get("map_defaults"), dict):
            state["map_defaults"] = _merge_patch(state.get("map_defaults") or {}, args["map_defaults"])
        version = await self._persist(
            ctx, document, state=state, kind="mcp", label="Mise à jour itinéraire",
            expected_version=args.get("expected_version"),
        )
        return _tool_result({
            "project_id": str(document.id),
            "stats": _state_stats(state),
            "recorded_version": version.version if version else None,
        })

    async def _tool_add_stage(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        stages = state.get("stages")
        if not isinstance(stages, list):
            stages = []
            state["stages"] = stages
        index = int(args.get("index") if args.get("index") is not None else len(stages))
        index = max(0, min(index, len(stages)))
        stage = {
            "id": f"stage_{uuid.uuid4().hex[:10]}",
            "label": args.get("label") or _stage_label(index),
            "coords": [float(args["latitude"]), float(args["longitude"])],
        }
        if args.get("address"):
            stage["address"] = str(args["address"])
        pois = args.get("pois")
        if isinstance(pois, list):
            stage["pois"] = pois
            state.setdefault("segment_pois", {})[stage["id"]] = pois
        stages.insert(index, stage)
        version = await self._persist(
            ctx, document, state=state, kind="mcp", label=f"Ajout étape {stage['label']}",
        )
        return _tool_result({
            "project_id": str(document.id),
            "stage": stage,
            "stages_count": len(stages),
            "recorded_version": version.version if version else None,
        })

    async def _tool_update_stage(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        _, stage = self._find_stage(state, str(args["stage_id"]))
        if stage is None:
            raise ToolError("Étape introuvable.", "not_found")
        patch = args.get("patch") or {}
        for key in ("label", "coords", "address", "pois"):
            if key in patch:
                stage[key] = patch[key]
        if "pois" in patch and isinstance(patch["pois"], list):
            state.setdefault("segment_pois", {})[str(stage["id"])] = patch["pois"]
        version = await self._persist(
            ctx, document, state=state, kind="mcp", label=f"Modification étape {stage.get('label')}",
        )
        return _tool_result({"project_id": str(document.id), "stage": stage, "recorded_version": version.version if version else None})

    async def _tool_delete_stage(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        stages, stage = self._find_stage(state, str(args["stage_id"]))
        if stage is None or stages is None:
            raise ToolError("Étape introuvable.", "not_found")
        stages.remove(stage)
        state.get("segment_pois", {}).pop(str(stage.get("id")), None)
        for position, candidate in enumerate(stages):
            candidate["label"] = _stage_label(position)
        version = await self._persist(ctx, document, state=state, kind="mcp", label="Suppression étape")
        return _tool_result({"deleted": True, "stages_count": len(stages), "recorded_version": version.version if version else None})

    async def _tool_reorder_stages(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        stages = state.get("stages")
        if not isinstance(stages, list):
            raise ToolError("Aucune étape d'itinéraire.", "not_found")
        by_id = {str(stage.get("id")): stage for stage in stages}
        ordered = [by_id[str(stage_id)] for stage_id in args.get("stage_ids") or [] if str(stage_id) in by_id]
        ordered.extend(stage for stage in stages if stage not in ordered)
        for position, stage in enumerate(ordered):
            stage["label"] = _stage_label(position)
        state["stages"] = ordered
        version = await self._persist(ctx, document, state=state, kind="mcp", label="Réordonnancement étapes")
        return _tool_result({"project_id": str(document.id), "stages": ordered, "recorded_version": version.version if version else None})

    async def _tool_set_theme(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        if args.get("theme_id") is not None:
            state["theme_id"] = str(args["theme_id"])
        if isinstance(args.get("overrides"), dict):
            state["theme_overrides"] = _merge_patch(state.get("theme_overrides") or {}, args["overrides"])
        version = await self._persist(ctx, document, state=state, kind="mcp", label="Application du thème")
        return _tool_result({
            "project_id": str(document.id),
            "theme_id": state.get("theme_id"),
            "theme_overrides": state.get("theme_overrides") or {},
            "recorded_version": version.version if version else None,
        })

    async def _tool_attach_pois(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        pois = args.get("pois") or []
        if not isinstance(pois, list):
            raise ToolError("pois doit être une liste.", "invalid_request")
        merge = bool(args.get("merge"))
        target_id = args.get("segment_id") or args.get("stage_id")
        if not target_id:
            raise ToolError("segment_id ou stage_id requis.", "invalid_request")

        container, block, where = _find_block(state, str(target_id))
        if block is not None:
            existing = block.get("pois") or []
            block["pois"] = (existing + pois) if merge else pois
        else:
            _, stage = self._find_stage(state, str(target_id))
            if stage is None:
                raise ToolError("Segment ou étape introuvable.", "not_found")
            existing = stage.get("pois") or []
            stage["pois"] = (existing + pois) if merge else pois
        state.setdefault("segment_pois", {})[str(target_id)] = (
            (state.get("segment_pois", {}).get(str(target_id), []) + pois) if merge else pois
        )
        version = await self._persist(ctx, document, state=state, kind="mcp", label="Association POIs")
        return _tool_result({
            "project_id": str(document.id),
            "target_id": str(target_id),
            "where": where or "stage",
            "pois": state["segment_pois"][str(target_id)],
            "recorded_version": version.version if version else None,
        })

    async def _tool_upsert_carnet_step(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        steps = state.get("carnet_steps")
        if not isinstance(steps, list):
            steps = []
            state["carnet_steps"] = steps

        segment_id = args.get("segment_id")
        step = next((item for item in steps if str(item.get("id")) == str(segment_id)), None) if segment_id else None
        created = step is None
        if step is None:
            step = {
                "id": segment_id or f"step_{uuid.uuid4().hex[:10]}",
                "fromLabel": "", "toLabel": "", "moduleId": "texte_clair",
                "distanceM": 0, "azimuth": 0, "coords": [], "warnings": [],
                "solutionText": "", "encodedText": "", "isManual": True,
            }
            steps.append(step)

        for key, target in (
            ("from_label", "fromLabel"), ("to_label", "toLabel"), ("module_id", "moduleId"),
            ("solution_text", "solutionText"), ("encoded_text", "encodedText"),
            ("distance_m", "distanceM"), ("azimuth", "azimuth"), ("coords", "coords"),
        ):
            if key in args and args[key] is not None:
                step[target] = args[key]
        if isinstance(args.get("pois"), list):
            step["pois"] = args["pois"]
            state.setdefault("segment_pois", {})[str(step["id"])] = args["pois"]
        output_options = _normalize_output_options(args.get("output_options") or step.get("outputOptions"))
        step["outputOptions"] = output_options

        if args.get("solution_text") and not args.get("encoded_text"):
            step["encodedText"] = _encode_text_for_module(
                step.get("moduleId") or "texte_clair", step.get("solutionText") or "",
                args.get("key"), step.get("coords") or [],
            )
        if created and args.get("index") is not None:
            steps.remove(step)
            steps.insert(max(0, min(int(args["index"]), len(steps))), step)

        version = await self._persist(
            ctx, document, state=state, kind="mcp",
            label=f"{'Création' if created else 'Mise à jour'} segment {step['id']}",
        )
        return _tool_result({
            "project_id": str(document.id),
            "created": created,
            "segment": step,
            "recorded_version": version.version if version else None,
        })

    async def _tool_review_itinerary(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"])
        state = document.json_data or {}
        stats = _state_stats(state)
        steps = [step for step in state.get("carnet_steps", []) or [] if isinstance(step, dict) and not step.get("isHidden")]
        warnings: list[dict] = []
        suggestions: list[str] = []

        total_km = float(stats.get("total_distance_km") or 0)
        max_total = float(args.get("max_total_km") or {"louveteaux": 10, "eclaireurs": 15, "ainés": 25}.get(args.get("age_category") or "eclaireurs", 15))
        if total_km > max_total:
            warnings.append({"severity": "warning", "code": "distance", "message": f"{total_km} km pour un maximum recommandé de {max_total} km."})
            suggestions.append("Réduire la distance ou ajouter une étape de repos.")
        max_step = float(args.get("max_step_m") or 0)
        if max_step:
            long_steps = [step for step in steps if float(step.get("distanceM") or 0) > max_step]
            if long_steps:
                warnings.append({"severity": "warning", "code": "long_step", "message": f"{len(long_steps)} segment(s) dépassent {max_step} m."})
        modules = [str(step.get("moduleId") or "texte_clair") for step in steps]
        consecutive = 1
        max_consecutive = 1
        for index in range(1, len(modules)):
            consecutive = consecutive + 1 if modules[index] == modules[index - 1] else 1
            max_consecutive = max(max_consecutive, consecutive)
        allowed_consecutive = int(args.get("max_consecutive_same_module") or 2)
        if max_consecutive > allowed_consecutive:
            warnings.append({"severity": "info", "code": "module_repetition", "message": f"Jusqu'à {max_consecutive} modules identiques consécutifs."})
        if len(set(modules)) < min(3, len(modules)):
            suggestions.append("Diversifier les codes (Morse, Polybe, Templier, Vigenère…).")
        if args.get("require_poi"):
            missing = [step.get("id") for step in steps if not (step.get("pois") or state.get("segment_pois", {}).get(str(step.get("id"))))]
            if missing:
                warnings.append({"severity": "warning", "code": "missing_poi", "message": f"{len(missing)} segment(s) sans POI.", "segments": missing})
        for required in args.get("required_modules") or []:
            if str(required) not in modules:
                warnings.append({"severity": "warning", "code": "missing_module", "message": f"Module requis absent : {required}."})
        if not state.get("theme_id") and not state.get("theme_overrides"):
            suggestions.append("Choisir un thème (ou un thème personnalisé) pour l'export.")
        if not steps:
            warnings.append({"severity": "warning", "code": "empty", "message": "Le carnet ne contient aucun segment."})

        return _tool_result({
            "project_id": str(document.id),
            "stats": stats,
            "steps_count": len(steps),
            "modules": modules,
            "module_diversity": len(set(modules)),
            "max_consecutive_same_module": max_consecutive,
            "theme": {"theme_id": state.get("theme_id"), "overrides": state.get("theme_overrides") or {}},
            "warnings": warnings,
            "suggestions": suggestions,
            "status": "needs_attention" if any(item["severity"] in ("error", "warning") for item in warnings) else "ready",
        })

    async def _tool_review_text(self, args: dict) -> dict:
        return _tool_result(_review_text_rules(str(args.get("text") or ""), args))

    async def _tool_rewrite_text(self, args: dict, ctx: MCPContext) -> dict:
        source = str(args.get("text") or "")
        rewritten, changes = _rewrite_text(
            source,
            max_chars=args.get("max_chars"),
            max_sentence_words=args.get("max_sentence_words"),
            replacements=args.get("replacements") or {},
            must_include=args.get("must_include") or [],
        )
        module_id = args.get("module_id") or "texte_clair"
        encoded = _encode_text_for_module(module_id, rewritten, args.get("key"))
        rendered = _render_final_svg(
            rewritten, module_id, args.get("output_options"),
            solution_text=rewritten,
        )
        rendered["text"] = encoded
        artifact = await self._save_render_artifact(ctx, rendered, f"texte-{module_id}")
        return _tool_result({
            "original": source,
            "text": rewritten,
            "changes": changes,
            "review_before": _review_text_rules(source, args),
            "review_after": _review_text_rules(rewritten, args),
            "module_id": module_id,
            "encoded_text": encoded,
            "output_options": rendered["output_options"],
            "svg": (rendered.get("svg") or "")[:40_000],
            "svg_truncated": bool(rendered.get("svg") and len(rendered["svg"]) > 40_000),
            "artifact": artifact,
        })

    async def _tool_set_segment_output(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        container, block, where = _find_block(state, str(args["segment_id"]))
        if block is None:
            _, stage = self._find_stage(state, str(args["segment_id"]))
            if stage is None:
                raise ToolError("Segment introuvable.", "not_found")
            block = stage
        options = _normalize_output_options({**(block.get("outputOptions") or {}), **(args.get("output_options") or {})})
        block["outputOptions"] = options
        version = await self._persist(
            ctx, document, state=state, kind="mcp",
            label=f"Options de rendu {args['segment_id']}",
        )
        return _tool_result({
            "project_id": str(document.id),
            "segment_id": str(args["segment_id"]),
            "where": where or "stage",
            "output_options": options,
            "effective_defaults": {"color": "adaptive", "background": "transparent", "format": "svg", "theme": "auto"},
            "recorded_version": version.version if version else None,
        })

    async def _tool_render_segment(self, args: dict, ctx: Optional[MCPContext]) -> dict:
        module_id = (args.get("module_id") or "").lower().strip()
        text = str(args.get("text") or "")
        solution_text = args.get("solution_text")
        options = args.get("output_options") or {}
        segment_id = args.get("segment_id")
        project_id = args.get("project_id")
        source = "direct"
        segments = args.get("segments") or []

        if project_id and segment_id:
            document, _ = await self._get_document(ctx, project_id)
            state = document.json_data or {}
            _, block, where = _find_block(state, str(segment_id))
            if block is None:
                _, block = self._find_stage(state, str(segment_id))
                where = "stage"
            if block is None:
                raise ToolError("Segment introuvable.", "not_found")
            source = where or "segment"
            options = {**(block.get("outputOptions") or {}), **options}
            module_id = module_id or str(block.get("moduleId") or block.get("type") or "texte_clair")
            if not text:
                text = str(block.get("solutionText") or block.get("clearText") or block.get("content") or "")
            solution_text = solution_text or block.get("solutionText")
            if not segments and block.get("coords"):
                segments = [{"coords": block.get("coords")}]
        if not text:
            raise ToolError("text ou segment_id requis.", "invalid_request")

        rendered = _render_final_svg(
            text, module_id or "texte_clair", options,
            segments=segments,
            solution_text=solution_text,
        )
        artifact = (
            await self._save_render_artifact(ctx, rendered, f"segment-{segment_id or 'direct'}")
            if ctx is not None and ctx.user is not None else None
        )
        svg = rendered.get("svg") or ""
        return _tool_result({
            "project_id": project_id,
            "segment_id": segment_id,
            "source": source,
            "module_id": rendered["module_id"],
            "text": rendered["text"],
            "output_options": rendered["output_options"],
            "width": rendered.get("width"),
            "height": rendered.get("height"),
            "svg": svg[:60_000],
            "svg_truncated": len(svg) > 60_000,
            "artifact": artifact,
            "defaults": {"color": "adaptive", "background": "transparent", "format": "svg", "theme": "auto"},
        })

    async def _tool_edit_segment_text(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = document.json_data or {}
        container, block, where = _find_block(state, str(args["segment_id"]))
        if block is None:
            raise ToolError("Segment introuvable.", "not_found")
        text = str(args.get("text") or "")
        module_id = (args.get("module_id") or block.get("moduleId") or "texte_clair").lower().strip()
        encoded = _encode_text_for_module(module_id, text, args.get("key"), block.get("coords") or [])
        options = _normalize_output_options({**(block.get("outputOptions") or {}), **(args.get("output_options") or {})})

        if where == "carnet_steps":
            block["solutionText"] = text
            block["encodedText"] = encoded
            block["moduleId"] = module_id
        elif block.get("type") == "cipher":
            block["clearText"] = text
            block["encodedText"] = encoded
            block["moduleId"] = module_id
        elif block.get("type") == "markdown":
            block["content"] = text
        block["outputOptions"] = options
        if isinstance(args.get("pois"), list):
            block["pois"] = args["pois"]
            state.setdefault("segment_pois", {})[str(args["segment_id"])] = args["pois"]

        version = await self._persist(
            ctx, document, state=state, kind="mcp",
            label=f"Édition texte + code {args['segment_id']}",
        )
        rendered = _render_final_svg(text, module_id, options, segments=[{"coords": block.get("coords") or []}], solution_text=text)
        artifact = await self._save_render_artifact(ctx, rendered, f"segment-{args['segment_id']}")
        return _tool_result({
            "project_id": str(document.id),
            "segment_id": str(args["segment_id"]),
            "where": where,
            "module_id": module_id,
            "text": text,
            "encoded_text": encoded,
            "output_options": options,
            "svg": (rendered.get("svg") or "")[:60_000],
            "artifact": artifact,
            "recorded_version": version.version if version else None,
        })

    # ─── Crypto / Hub / code ───────────────────────────────────────────────

    def _tool_list_modules(self, args: Optional[dict] = None) -> dict:
        args = args or {}
        include_settings = bool(args.get("include_settings"))
        modules = module_catalog.list()
        public = [module_catalog.public(module, include_settings=include_settings) for module in modules]
        return _tool_result({
            "count": len(public),
            "source": "src/modules manifests + legacy",
            "settings_included": include_settings,
            "modules": public,
            "hint": "scout_get_module_settings(module_id) retourne tous les paramètres réels d'un code. scout_hub_query_catalog(query='vertical') le retrouve par alias.",
        })

    def _tool_encode(self, args: dict) -> dict:
        from app.modules.sandbox import execute_builtin_transform

        module_id = _canonical_module_id((args.get("module_id") or "texte_clair").lower().strip()) or "texte_clair"
        text = str(args.get("text") or "")
        catalog_info = module_catalog.get(module_id)
        options = dict(args.get("options") or {})
        if args.get("key") and "vigenere_key" not in options:
            options["vigenere_key"] = args["key"]
        segments = args.get("segments") or []
        bridged = None
        try:
            from app.modules.frontend_bridge import run_module
            bridged = run_module(module_id, text, options, mode="svg")
        except Exception:
            bridged = None
        if bridged:
            payload = {
                "module_id": module_id,
                "encoded_text": bridged.get("encoded_text") or text,
                "svg_content": bridged.get("svg_content"),
                "render_type": "svg" if bridged.get("svg_content") else "text",
                "graphic": bool(bridged.get("svg_content")),
                "plain": text,
            }
        else:
            output = execute_builtin_transform(module_id, text, segments, options)
            payload = output.model_dump() if hasattr(output, "model_dump") else dict(output)
            try:
                from app.modules.visual_renderers import render_visual_svg
                visual_svg = render_visual_svg(module_id, text, options)
            except Exception:
                visual_svg = None
            if visual_svg:
                payload["svg_content"] = visual_svg
                payload["render_type"] = "svg"
                payload["graphic"] = True
        payload["module"] = module_id
        payload["modele_demande"] = args.get("module_id")
        payload["plain"] = text
        payload["renderer_available"] = _module_renderer_available(module_id)
        if catalog_info:
            payload["module_info"] = module_catalog.public(catalog_info)
        if not _module_renderer_available(module_id):
            payload["warning"] = (
                "Ce module existe bien dans le catalogue ScoutRaider (src/modules) "
                "mais son renderer vectoriel n'est pas encore porté côté backend MCP. "
                "Utilise scout_hub_get_manifest pour obtenir ses paramètres."
            )
        return _tool_result(payload, text=payload.get("encoded_text") or text)

    def _tool_decode(self, args: dict) -> dict:
        module_id = _canonical_module_id((args.get("module_id") or "").lower().strip())
        text = str(args.get("text") or "")
        decoded = None
        try:
            from app.modules.frontend_bridge import run_module
            bridged = run_module(module_id, text, {"key": args.get("key")} if args.get("key") else {}, mode="decode")
            if bridged:
                decoded = bridged.get("encoded_text")
        except Exception:
            decoded = None
        if decoded is None:
            decoded = _decode_text(module_id, text, args.get("key"))
        return _tool_result({
            "module": module_id,
            "encoded": text,
            "decoded": decoded,
        }, text=decoded)

    def _modules_for_hub(self) -> list[Any]:
        if self.module_registry:
            return self.module_registry.list_all()
        from app.modules.registry import module_registry
        return module_registry.list_all()

    def _tool_module_settings(self, args: dict) -> dict:
        identifier = str(args.get("module_id") or "").strip()
        module = module_catalog.get(identifier)
        if not module:
            raise ToolError(f"Module introuvable dans le catalogue : {identifier}", "not_found")
        payload = module_catalog.public(module, include_settings=True)
        payload["canonical_id"] = module.get("id")
        payload["folder"] = module.get("folder")
        payload["renderer_available"] = _module_renderer_available(str(module.get("id")))
        payload["supported_inputs"] = module.get("supported_inputs") or ["raw_text"]
        payload["render_type"] = module.get("render_type")
        return _tool_result(payload)

    # ── Annexes / code exports (frontend registry + composer) ─────────────
    @staticmethod
    def _annexe_config_from_args(args: dict) -> dict:
        mapping = {
            "accent_color": "accentColor",
            "help_level": "helpLevel",
            "show_digits": "showDigits",
            "show_letter_table": "showLetterTable",
            "show_explanation": "showExplanation",
            "dot_radius": "dotRadius",
            "skeleton_width": "skeletonWidth",
            "skeleton_opacity": "skeletonOpacity",
            "stroke_width": "strokeWidth",
            "custom_labels": "customLabels",
            "custom_colors": "customColors",
            "book_text": "bookText",
        }
        config = {
            camel: args[snake]
            for snake, camel in mapping.items()
            if args.get(snake) is not None
        }
        color_mode = args.get("doc_color_mode")
        accent = args.get("doc_accent_color")
        if color_mode is not None or accent is not None:
            prefs = {}
            if color_mode is not None:
                prefs["mode"] = color_mode
            if accent is not None:
                prefs["accentColor"] = accent
            config["_docColorPrefs"] = prefs
        return config

    @staticmethod
    def _export_config_from_args(args: dict) -> dict:
        mapping = {
            "bg_color": "bgColor",
            "fg_color": "fgColor",
            "border_color": "borderColor",
            "border_width": "borderWidth",
            "border_radius": "borderRadius",
            "aspect_preset": "aspectPreset",
            "custom_width": "customWidth",
            "custom_height": "customHeight",
            "fit_mode": "fitMode",
            "align": "align",
            "padding_x": "paddingX",
            "padding_y": "paddingY",
            "item_gap": "itemGap",
            "line_gap": "lineGap",
            "scale": "scale",
            "wrap_width_ratio": "wrapWidthRatio",
            "png_scale": "pngScale",
            "show_labels": "showLabels",
        }
        config = {
            camel: args[snake]
            for snake, camel in mapping.items()
            if args.get(snake) is not None
        }
        width = args.get("width")
        height = args.get("height")
        if width is not None:
            config["customWidth"] = width
        if height is not None:
            config["customHeight"] = height
        if (width is not None or height is not None) and "aspectPreset" not in config:
            config["aspectPreset"] = "custom"
        fmt = str(args.get("format") or "png").lower()
        if fmt in ("jpg", "jpeg", "webp"):
            fmt = "png"
        config["format"] = "svg" if fmt == "svg" else "png"
        if config["format"] == "svg":
            wants_transparent = bool(args.get("transparent")) or str(
                args.get("background") or args.get("bg_color") or ""
            ).lower() in ("transparent", "none", "auto")
            if wants_transparent and "bgColor" not in config:
                config["bgColor"] = "transparent"
        return config

    @staticmethod
    def _raster_options(args: dict, config: dict) -> dict:
        background = args.get("background")
        if background is None:
            background = config.get("bgColor") or "#FFFFFF"
        transparent = bool(args.get("transparent")) or str(background).lower() in (
            "transparent", "none", "auto", "",
        )
        return {
            "scale": float(config.get("pngScale") or 2),
            "dpi": args.get("dpi"),
            "background": "#FFFFFF" if transparent else str(background),
            "transparent": transparent,
        }

    def _tool_list_annexes(self, args: dict) -> dict:
        from app.modules import annexe_bridge

        payload = annexe_bridge.list_annexes()
        if not payload:
            raise ToolError(
                "Les annexes ne sont pas disponibles (Node.js ou bundle manquant).",
                "annexe_unavailable",
            )
        query = str(args.get("query") or "").strip().lower()
        modules = payload.get("modules") or []
        if query:
            modules = [
                item for item in modules
                if query in str(item.get("module_id", "")).lower()
                or query in str(item.get("name", "")).lower()
                or query in str(item.get("capability", "")).lower()
            ]
        result = dict(payload)
        result["modules"] = modules
        result["count"] = len(modules)
        return _tool_result(result)

    async def _tool_get_annexe(self, args: dict, ctx: Optional[MCPContext]) -> dict:
        from app.modules import annexe_bridge
        from app.services.artifacts import artifact_service

        module_id = _canonical_module_id(str(args.get("module_id") or "").lower().strip())
        if not module_id:
            raise ToolError("module_id requis.", "invalid_request")
        annexe_config = self._annexe_config_from_args(args)
        doc_color_prefs = annexe_config.pop("_docColorPrefs", {}) if "_docColorPrefs" in annexe_config else {}
        module_options = dict(args.get("options") or {})
        if args.get("key"):
            module_options.setdefault("vigenere_key", args["key"])
        payload = annexe_bridge.get_annexe(
            module_id,
            module_options=module_options,
            annexe_config=annexe_config,
            doc_color_prefs=doc_color_prefs,
            mode="definition",
        )
        if not payload:
            raise ToolError("Annexe indisponible (Node.js ou bundle manquant).", "annexe_unavailable")
        if not payload.get("ok"):
            raise ToolError(
                f"Pas d'annexe pour « {module_id} ».",
                payload.get("error") or "no_annexe",
                module_id=module_id,
                policy=payload.get("policy"),
                missing_graphic_annexe=payload.get("missing_graphic_annexe"),
            )
        result = {
            "module_id": payload.get("module_id", module_id),
            "accent_color": payload.get("accent_color"),
            "definition": payload.get("definition"),
            "editable_fields": (payload.get("definition") or {}).get("editableFields") or [],
            "custom_labels_hint": (
                "Tous les textes de l'annexe sont remplaçables via custom_labels={clé: texte}. "
                "Les clés sont celles de editable_fields : title, subtitle, explanation, "
                "puis les clés propres à l'annexe (lettres, légendes, crédits, libellés)."
            ),
        }
        include_svg = args.get("include_svg", True) is not False
        svg = payload.get("content_svg")
        if include_svg:
            result["svg"] = svg
        if svg and args.get("artifact", True) is not False and ctx is not None and ctx.user is not None:
            artifact = await artifact_service.save(
                ctx.db, ctx.user.id, svg.encode("utf-8"),
                f"annexe-{module_id}.svg", "image/svg+xml", kind="annexe",
            )
            result["artifact"] = artifact_service.serialize(artifact)
        return _tool_result(result)

    async def _tool_export_annexe(self, args: dict, ctx: Optional[MCPContext]) -> dict:
        from app.modules import annexe_bridge
        from app.services.artifacts import artifact_service
        from app.services import svg_raster

        module_id = _canonical_module_id(str(args.get("module_id") or "").lower().strip())
        if not module_id:
            raise ToolError("module_id requis.", "invalid_request")
        annexe_config = self._annexe_config_from_args(args)
        doc_color_prefs = annexe_config.pop("_docColorPrefs", {}) if "_docColorPrefs" in annexe_config else {}
        module_options = dict(args.get("options") or {})
        if args.get("key"):
            module_options.setdefault("vigenere_key", args["key"])
        export_config = self._export_config_from_args(args)
        payload = annexe_bridge.get_annexe(
            module_id,
            module_options=module_options,
            annexe_config=annexe_config,
            doc_color_prefs=doc_color_prefs,
            export_config=export_config,
            mode="export",
        )
        if not payload:
            raise ToolError("Annexe indisponible (Node.js ou bundle manquant).", "annexe_unavailable")
        if not payload.get("ok"):
            raise ToolError(
                f"Pas d'annexe pour « {module_id} ».",
                payload.get("error") or "no_annexe",
                module_id=module_id,
                policy=payload.get("policy"),
            )
        export = payload.get("export") or {}
        composed_svg = export.get("svg") or payload.get("content_svg")
        if not composed_svg:
            raise ToolError("Le compositeur n'a produit aucun SVG.", "export_failed")
        base = re.sub(r"[^\w.-]+", "_", str(args.get("filename") or f"annexe-{module_id}"))[:80]
        result = {
            "module_id": module_id,
            "format": export_config["format"],
            "export_config": export.get("config") or export_config,
            "accent_color": payload.get("accent_color"),
            "definition": payload.get("definition"),
            "editable_fields": (payload.get("definition") or {}).get("editableFields") or [],
            "custom_labels_hint": (
                "Tous les textes de l'annexe sont remplaçables via custom_labels={clé: texte}. "
                "Les clés sont celles de editable_fields : title, subtitle, explanation, "
                "puis les clés propres à l'annexe (lettres, légendes, crédits, libellés)."
            ),
        }
        if export_config["format"] == "svg":
            data = composed_svg.encode("utf-8")
            result["svg"] = composed_svg
            result["width"] = export.get("width")
            result["height"] = export.get("height")
            if ctx is not None and ctx.user is not None:
                artifact = await artifact_service.save(
                    ctx.db, ctx.user.id, data, f"{base}.svg", "image/svg+xml",
                    kind="export", metadata={"module_id": module_id, "format": "svg"},
                )
                result["artifact"] = artifact_service.serialize(artifact)
        else:
            raster = self._raster_options(args, export_config)
            try:
                data, px_w, px_h = svg_raster.svg_to_png(
                    composed_svg,
                    width=export.get("width"),
                    height=export.get("height"),
                    scale=raster["scale"],
                    dpi=raster["dpi"],
                    background=raster["background"],
                    transparent=raster["transparent"],
                )
            except svg_raster.RasterError as exc:
                raise ToolError(f"Échec du rendu PNG : {exc}", "export_failed")
            result["width"] = px_w
            result["height"] = px_h
            result["transparent"] = raster["transparent"]
            if ctx is not None and ctx.user is not None:
                artifact = await artifact_service.save(
                    ctx.db, ctx.user.id, data, f"{base}.png", "image/png",
                    kind="export", metadata={"module_id": module_id, "format": "png"},
                )
                result["artifact"] = artifact_service.serialize(artifact)
            else:
                result["image_base64"] = base64.b64encode(data).decode("ascii")
                result["mime_type"] = "image/png"
        return _tool_result(result)

    async def _tool_export_code(self, args: dict, ctx: Optional[MCPContext]) -> dict:
        from app.modules import annexe_bridge
        from app.services.artifacts import artifact_service
        from app.services import svg_raster

        module_id = _canonical_module_id(str(args.get("module_id") or "").lower().strip())
        if not module_id:
            raise ToolError("module_id requis.", "invalid_request")
        text = str(args.get("text") or "")
        options = dict(args.get("options") or {})
        if args.get("key"):
            options.setdefault("vigenere_key", args["key"])
        segments = args.get("segments") or []
        rendered = _render_final_svg(text, module_id, options, segments)
        svg = rendered.get("svg")
        export_config = self._export_config_from_args(args)
        compose_payload = None
        if svg:
            compose_payload = annexe_bridge.compose_export(
                svg,
                export_config=export_config,
                title=str(args.get("filename") or module_id),
                filename_base=str(args.get("filename") or f"code-{module_id}"),
            )
        if not compose_payload or not compose_payload.get("ok"):
            if export_config["format"] == "svg" and svg:
                composed_svg = svg
                export = {"svg": svg, "width": rendered.get("width"), "height": rendered.get("height")}
            else:
                raise ToolError("Impossible de composer l'export du code.", "export_failed")
        else:
            export = compose_payload.get("export") or {}
            composed_svg = export.get("svg") or svg
        base = re.sub(r"[^\w.-]+", "_", str(args.get("filename") or f"code-{module_id}"))[:80]
        result = {
            "module_id": module_id,
            "encoded_text": rendered.get("text"),
            "format": export_config["format"],
            "export_config": export.get("config") or export_config,
        }
        if export_config["format"] == "svg":
            data = composed_svg.encode("utf-8")
            result["svg"] = composed_svg
            result["width"] = export.get("width")
            result["height"] = export.get("height")
            if ctx is not None and ctx.user is not None:
                artifact = await artifact_service.save(
                    ctx.db, ctx.user.id, data, f"{base}.svg", "image/svg+xml",
                    kind="export", metadata={"module_id": module_id, "format": "svg"},
                )
                result["artifact"] = artifact_service.serialize(artifact)
        else:
            raster = self._raster_options(args, export_config)
            try:
                data, px_w, px_h = svg_raster.svg_to_png(
                    composed_svg,
                    width=export.get("width"),
                    height=export.get("height"),
                    scale=raster["scale"],
                    dpi=raster["dpi"],
                    background=raster["background"],
                    transparent=raster["transparent"],
                )
            except svg_raster.RasterError as exc:
                raise ToolError(f"Échec du rendu PNG : {exc}", "export_failed")
            result["width"] = px_w
            result["height"] = px_h
            result["transparent"] = raster["transparent"]
            if ctx is not None and ctx.user is not None:
                artifact = await artifact_service.save(
                    ctx.db, ctx.user.id, data, f"{base}.png", "image/png",
                    kind="export", metadata={"module_id": module_id, "format": "png"},
                )
                result["artifact"] = artifact_service.serialize(artifact)
            else:
                result["image_base64"] = base64.b64encode(data).decode("ascii")
                result["mime_type"] = "image/png"
        return _tool_result(result)

    async def _tool_export_bundle(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.artifacts import artifact_service

        project_ids = args.get("project_ids") or []
        if not isinstance(project_ids, list) or not project_ids:
            raise ToolError("project_ids doit être une liste non vide.", "invalid_request")
        include_html = args.get("include_html", True) is not False
        buffer = io.BytesIO()
        included: list[dict] = []
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
            for project_id in project_ids[:200]:
                document, role = await self._get_document(ctx, str(project_id))
                safe_title = re.sub(r"[^\w.-]+", "_", document.title or "document")[:80]
                base = f"{safe_title}-{document.id}"
                archive.writestr(
                    f"{base}/manifest.json",
                    json.dumps(document.json_data or {}, ensure_ascii=False, indent=2),
                )
                if include_html:
                    archive.writestr(
                        f"{base}/document.html",
                        build_project_export_html(document, "both"),
                    )
                included.append({
                    "project_id": str(document.id),
                    "title": document.title,
                    "role": role,
                    "version": document.version,
                })
            archive.writestr(
                "classeur.json",
                json.dumps({
                    "generated_at": _utc_now().isoformat(),
                    "documents": included,
                    "format": "scoutraider-classeur/1",
                }, ensure_ascii=False, indent=2),
            )
        data = buffer.getvalue()
        artifact = await artifact_service.save(
            ctx.db, ctx.user.id, data,
            f"classeur-{_utc_now().strftime('%Y%m%d-%H%M')}.zip",
            "application/zip", kind="export",
            metadata={"documents": [item["project_id"] for item in included], "kind": "classeur"},
        )
        payload = artifact_service.serialize(artifact)
        payload.update({
            "documents_count": len(included),
            "documents": included,
            "classeur_manifest": "classeur.json",
        })
        return _tool_result(payload)

    def _tool_hub_query(self, args: dict) -> dict:
        resource_type = (args.get("resource_type") or "all").lower()
        capability = (args.get("capability") or "all").lower()
        query = args.get("query") or ""
        include_settings = bool(args.get("include_settings"))
        matched = module_catalog.search(
            query=query,
            capability=capability,
            resource_type=resource_type if resource_type != "all" else None,
            limit=1000,
        )
        resources = [module_catalog.public(module, include_settings=include_settings) for module in matched]
        if resource_type in ("all", "raid_trame"):
            resources.extend([
                {"id": "trame_premiere_classe", "name": "Trame Raid 1re Classe", "resource_type": "raid_trame", "target": "eclaireurs"},
                {"id": "trame_seconde_classe", "name": "Trame Raid 2de Classe", "resource_type": "raid_trame", "target": "eclaireurs"},
                {"id": "trame_exploration_promesse", "name": "Trame Exploration & Promesse", "resource_type": "raid_trame", "target": "louveteaux"},
            ])
        return _tool_result({
            "count": len(resources),
            "catalog_size": len(module_catalog.list()),
            "query": query,
            "settings_included": include_settings,
            "resources": resources,
            "hint": "Les identifiants acceptent le dossier (ex: vertical) ou l'id manifeste (ex: codage_vertical).",
        })

    def _tool_hub_manifest(self, args: dict) -> dict:
        identifier = str(args.get("resource_id") or "").strip()
        module = module_catalog.get(identifier)
        if module:
            payload = module_catalog.public(module, include_settings=True)
            payload["manifest"] = module.get("raw") or {}
            payload["manifest"]["settings"] = module.get("settings") or []
            payload["canonical_id"] = module.get("id")
            payload["folder"] = module.get("folder")
            return _tool_result(payload)
        if self.module_registry:
            meta = self.module_registry.get(identifier)
            if meta:
                return _tool_result(meta.model_dump())
        from app.modules.registry import module_registry
        meta = module_registry.get(identifier)
        if meta:
            return _tool_result(meta.model_dump())
        return _tool_result({
            "id": identifier,
            "schema_version": "2.0",
            "resource_type": "crypto_module",
            "name": identifier.replace("_", " ").title(),
            "description": f"Module {identifier} introuvable dans le catalogue.",
            "found": False,
        })

    def _tool_hub_dependencies(self, args: dict) -> dict:
        from app.modules.schema import TrameDependencies
        trame_id = args.get("trame_id") or "trame"
        raw = args.get("dependencies") or {}
        dependencies = None
        if raw:
            dependencies = TrameDependencies(**raw)
        if self.module_registry:
            return _tool_result(self.module_registry.resolve_trame_dependencies(trame_id, dependencies))
        from app.modules.registry import module_registry
        return _tool_result(module_registry.resolve_trame_dependencies(trame_id, dependencies))

    def _tool_hub_template(self, args: dict) -> dict:
        module_id = (args.get("module_id") or "mon_module").lower().strip()
        capability = args.get("data_capability") or "alphabetic"
        name = args.get("name") or module_id.replace("_", " ").title()
        payload = {
            "module_id": module_id,
            "files": {
                "manifest.json": {
                    "schema_version": "2.0",
                    "id": module_id,
                    "name": name,
                    "version": "1.0.0",
                    "resource_type": "crypto_module",
                    "data_capability": capability,
                    "entrypoint": "logic/index.ts",
                },
                "logic/index.ts": f"// {name} ({capability})\nexport function transform(input: string): {{ encoded_text: string }} {{\n  return {{ encoded_text: `[{module_id.upper()}] ${{input}}` }};\n}}\n",
                "README.md": f"# {name}\n\nModule Hub v2 généré pour ScoutRaider.",
            },
        }
        # Compatibilité avec les agents/tests qui lisent encore les fichiers à la racine.
        payload.update(payload["files"])
        return _tool_result(payload)

    async def _tool_hub_publish(self, args: dict, ctx: MCPContext) -> dict:
        import hashlib

        from app.modules.schema import HubResourceMetadata
        if ctx.is_guest:
            raise ToolError("Un compte est requis pour publier un module sur le Hub.", "guest_forbidden")
        manifest = args.get("manifest")
        if not isinstance(manifest, dict):
            raise ToolError("Champ 'manifest' obligatoire.", "invalid_request")
        try:
            meta = HubResourceMetadata.model_validate(manifest)
        except Exception as exc:
            raise ToolError(f"Manifeste invalide: {exc}", "invalid_manifest")
        files = args.get("files") or {}
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("manifest.json", meta.model_dump_json(indent=2))
            if files:
                for path, content in files.items():
                    if isinstance(content, (str, bytes)):
                        archive.writestr(str(path), content)
            else:
                archive.writestr(meta.entrypoint or "logic/index.ts", f"export function transform(text: string) {{ return {{ encoded_text: text }}; }}\n")
                archive.writestr("README.md", f"# {meta.name}\n\n{meta.description}")
        data = buffer.getvalue()
        digest = hashlib.sha256(data).hexdigest()
        package = {
            "module_id": meta.id,
            "version": meta.version,
            "sha256": digest,
            "size_bytes": len(data),
            "dry_run": args.get("dry_run", True) is not False,
        }
        if args.get("dry_run", True) is False:
            from app.services.s3_client import garage_client
            url = await garage_client.upload_module_package(
                module_id=meta.id, version=meta.version, data=data,
                metadata={"module_id": meta.id, "version": meta.version, "sha256": digest},
            )
            package["url"] = url
        return _tool_result(package)

    async def _tool_search_code(self, args: dict) -> dict:
        from app.services.code_search import search_code
        result = await asyncio.to_thread(
            search_code,
            args.get("query") or "",
            args.get("scopes"),
            bool(args.get("regex")),
            bool(args.get("case_sensitive")),
            int(args.get("max_results") or 50),
            2,
        )
        return _tool_result(result)

    async def _tool_read_code(self, args: dict) -> dict:
        from app.services.code_search import read_code
        result = await asyncio.to_thread(
            read_code,
            args.get("path") or "",
            int(args.get("start_line") or 1),
            args.get("end_line"),
        )
        return _tool_result(result, text=result.get("content"))

    async def _tool_preview_module(self, args: dict, ctx: MCPContext) -> dict:
        from app.modules.sandbox import execute_builtin_transform
        from app.services.artifacts import artifact_service

        module_id = _canonical_module_id((args.get("module_id") or "texte_clair").lower().strip()) or "texte_clair"
        text = str(args.get("text") or "")
        catalog_info = module_catalog.get(module_id)
        options = {"vigenere_key": args["key"]} if args.get("key") else {}
        options.update(args.get("options") or {})
        segments = args.get("segments") or []
        bridged = None
        try:
            from app.modules.frontend_bridge import run_module
            bridged = run_module(module_id, text, options, mode="svg")
        except Exception:
            bridged = None
        if bridged:
            payload = {
                "module_id": module_id,
                "encoded_text": bridged.get("encoded_text") or text,
                "svg_content": bridged.get("svg_content"),
                "render_type": "svg" if bridged.get("svg_content") else "text",
                "graphic": bool(bridged.get("svg_content")),
            }
        else:
            output = execute_builtin_transform(module_id, text, segments, options)
            payload = output.model_dump() if hasattr(output, "model_dump") else dict(output)
            try:
                from app.modules.visual_renderers import render_visual_svg
                visual_svg = render_visual_svg(module_id, text, options)
            except Exception:
                visual_svg = None
            if not visual_svg and module_id in ("carte_simple", "carte", "carte_ign"):
                visual_svg = _render_map_from_segments(segments, _normalize_output_options(options))
            if visual_svg:
                payload["svg_content"] = visual_svg
                payload["render_type"] = "svg"
                payload["graphic"] = True
        payload["module"] = module_id
        payload["modele_demande"] = args.get("module_id")
        payload["renderer_available"] = _module_renderer_available(module_id)
        if catalog_info:
            payload["module_info"] = module_catalog.public(catalog_info)
        if not _module_renderer_available(module_id):
            payload["warning"] = (
                "Module présent dans le catalogue mais renderer backend non porté. "
                "Consulter scout_hub_get_manifest pour ses paramètres."
            )
        artifacts = []
        if payload.get("svg_content"):
            artifact = await artifact_service.save(
                ctx.db, ctx.user.id, payload["svg_content"].encode("utf-8"),
                f"{module_id}-preview.svg", "image/svg+xml", kind="module_preview",
            )
            artifacts.append(artifact_service.serialize(artifact))
        elif payload.get("encoded_text"):
            artifact = await artifact_service.save(
                ctx.db, ctx.user.id, str(payload["encoded_text"]).encode("utf-8"),
                f"{module_id}-preview.txt", "text/plain; charset=utf-8", kind="module_preview",
            )
            artifacts.append(artifact_service.serialize(artifact))
        payload["artifacts"] = artifacts
        return _tool_result(payload)

    async def _tool_solve_diffraction(self, args: dict, ctx: Optional[MCPContext]) -> dict:
        from app.diffraction.models import ItinerarySegment, PresetConfig
        from app.diffraction.presets import BUILTIN_PRESETS
        from app.diffraction.solver import DiffractionSolver

        segments_raw = args.get("segments")
        if not segments_raw and args.get("project_id") and ctx and ctx.user:
            document, _ = await self._get_document(ctx, args["project_id"])
            state = document.json_data or {}
            segments_raw = [
                {
                    "distance": step.get("distanceM") or 0,
                    "azimut": step.get("azimuth") or 0,
                    "coords": step.get("coords") or [],
                }
                for step in state.get("carnet_steps", []) if isinstance(step, dict)
            ]
        if not segments_raw:
            count = max(1, int(args.get("stages_count") or 4))
            segments_raw = [
                {"distance": 1200, "azimut": (index * 47) % 360, "poi_count": 1 if index % 2 == 0 else 0}
                for index in range(count)
            ]
        segments = [ItinerarySegment(index=index, **item) for index, item in enumerate(segments_raw[:500])]

        preset_key = args.get("preset_name") or "seconde_classe_1"
        preset = BUILTIN_PRESETS.get(preset_key)
        if not preset:
            for candidate in BUILTIN_PRESETS.values():
                if preset_key.lower() in candidate.name.lower() or preset_key.lower() == candidate.id:
                    preset = candidate
                    break
        if not preset:
            preset = PresetConfig(
                id="custom", name=str(preset_key),
                weights={"texte_clair": 60, "morse": 20, "polybe": 20},
            )

        modules = {}
        for module in self._modules_for_hub():
            try:
                modules[module.id] = module
            except Exception:
                continue
        if not modules:
            modules = {}
            from app.modules.schema import ModuleMetadata, ModuleCategory
            for mapping in (
                ("texte_clair", "Texte clair", ModuleCategory.EXPLICIT_MESSAGE),
                ("morse", "Morse", ModuleCategory.CRYPTED_MESSAGE),
                ("polybe", "Polybe", ModuleCategory.GRID),
            ):
                modules[mapping[0]] = ModuleMetadata(
                    id=mapping[0], name=mapping[1], description=f"Module {mapping[1]}",
                    category=mapping[2],
                )
        result = DiffractionSolver(modules).solve(
            segments, preset, random_seed=args.get("random_seed")
        )
        return _tool_result(result.model_dump())

    # ─── Geo / AI / connectors ─────────────────────────────────────────────

    async def _tool_search_pois(self, args: dict) -> dict:
        from app.connectors.registry import connector_registry
        latitude = float(args.get("latitude"))
        longitude = float(args.get("longitude"))
        radius = int(args.get("radius_meters") or 2000)
        try:
            pois = await connector_registry.search_pois(
                lat=latitude, lon=longitude, radius_m=radius,
                categories=args.get("categories"),
            )
        except Exception as exc:
            return _tool_result({
                "latitude": latitude,
                "longitude": longitude,
                "radius_meters": radius,
                "pois": [],
                "count": 0,
                "warning": f"Connecteurs indisponibles: {exc}",
            })
        return _tool_result({
            "latitude": latitude,
            "longitude": longitude,
            "radius_meters": radius,
            "pois": pois,
            "count": len(pois),
        })

    async def _tool_query_connector(self, args: dict) -> dict:
        from app.connectors.registry import connector_registry
        connector = connector_registry.get(args.get("connector_id"))
        if not connector:
            raise ToolError("Connecteur introuvable.", "not_found")
        return _tool_result(await connector.fetch(args.get("query") or {}))

    async def _tool_weather(self, args: dict) -> dict:
        from app.connectors.registry import connector_registry
        connector = connector_registry.get("weather_risk")
        if not connector:
            raise ToolError("Connecteur météo indisponible.", "unavailable")
        return _tool_result(await connector.fetch({
            "lat": args.get("latitude"),
            "lon": args.get("longitude"),
            "days": args.get("days") or 3,
        }))

    def _tool_compute_route(self, args: dict) -> dict:
        raw_points = args.get("points") or []
        points: list[tuple[float, float]] = []
        for point in raw_points:
            if isinstance(point, dict):
                try:
                    points.append((float(point.get("lon", point.get("lng"))), float(point.get("lat"))))
                except (TypeError, ValueError):
                    continue
            elif isinstance(point, (list, tuple)) and len(point) >= 2:
                try:
                    points.append((float(point[1]), float(point[0])))
                except (TypeError, ValueError):
                    continue
        if len(points) < 2:
            raise ToolError("Au moins deux points valides sont requis.", "invalid_request")
        elevations = args.get("elevations") or []
        segments = []
        total = 0.0
        gain = 0.0
        loss = 0.0
        for index in range(len(points) - 1):
            distance = _haversine_m(points[index], points[index + 1])
            total += distance
            elevation = None
            if index < len(elevations) - 1:
                try:
                    delta = float(elevations[index + 1]) - float(elevations[index])
                    elevation = round(delta, 1)
                    if delta > 0:
                        gain += delta
                    else:
                        loss += abs(delta)
                except (TypeError, ValueError):
                    pass
            segments.append({
                "index": index,
                "from": {"lon": points[index][0], "lat": points[index][1]},
                "to": {"lon": points[index + 1][0], "lat": points[index + 1][1]},
                "distance_m": round(distance, 1),
                "azimuth_deg": round(_bearing_deg(points[index], points[index + 1]), 1),
                "elevation_delta_m": elevation,
            })
        return _tool_result({
            "points_count": len(points),
            "total_distance_m": round(total, 1),
            "total_distance_km": round(total / 1000, 3),
            "elevation_gain_m": round(gain, 1),
            "elevation_loss_m": round(loss, 1),
            "segments": segments,
        })

    def _ai_config(self, provider: Optional[str]):
        from app.ai.models import AIProviderConfig
        if not provider:
            return None
        return AIProviderConfig(provider=provider)

    async def _tool_ai_narrative(self, args: dict) -> dict:
        from app.ai.models import GenerateNarrativeRequest
        from app.ai.service import ai_service

        request = GenerateNarrativeRequest(
            theme=args.get("theme") or "Exploration scoute",
            stages=args.get("stages") or [],
            target_tone=args.get("target_tone") or "epic",
            scout_branch=args.get("scout_branch") or "eclaireurs",
            config=self._ai_config(args.get("provider")),
        )
        response = await ai_service.generate_narrative(request)
        return _tool_result(response.model_dump())

    async def _tool_ai_riddle(self, args: dict) -> dict:
        from app.ai.models import GenerateRiddleRequest
        from app.ai.service import ai_service

        request = GenerateRiddleRequest(
            poi_name=args.get("poi_name") or "Lieu remarquable",
            poi_type=args.get("poi_type"),
            historical_hint=args.get("historical_hint"),
            target_module=args.get("target_module") or "morse",
            difficulty=args.get("difficulty") or "medium",
            config=self._ai_config(args.get("provider")),
        )
        response = await ai_service.generate_riddle(request)
        return _tool_result(response.model_dump())

    async def _tool_audit_safety(self, args: dict) -> dict:
        from app.ai.models import SafetyAuditRequest
        from app.ai.service import ai_service

        request = SafetyAuditRequest(
            stages=args.get("stages") or [],
            total_distance_km=float(args.get("total_distance_km") or 0),
            total_elevation_gain_m=float(args.get("total_elevation_gain_m") or 0),
            age_category=args.get("age_category") or "eclaireurs",
            season_or_weather=args.get("season_or_weather") or "printemps_sec",
        )
        response = await ai_service.audit_safety(request)
        payload = response.model_dump()
        payload.update({
            "total_distance_km": request.total_distance_km,
            "total_elevation_gain_m": request.total_elevation_gain_m or 0,
            "age_category": request.age_category,
        })
        return _tool_result(payload)

    def _audit_safety_sync(self, args: dict) -> dict:
        distance = float(args.get("total_distance_km") or 0)
        elevation = float(args.get("total_elevation_gain_m") or 0)
        age = args.get("age_category") or "eclaireurs"
        maximum = {"louveteaux": 10, "eclaireurs": 15, "ainés": 25}.get(age, 15)
        warnings = []
        rating = "safe"
        if distance > maximum:
            rating = "challenging"
            warnings.append("Distance supérieure au seuil recommandé pour cette tranche d'âge.")
        if elevation > 600:
            rating = "challenging"
            warnings.append("Dénivelé significatif : prévoir des pauses.")
        return {
            "status": rating,
            "global_rating": rating,
            "total_distance_km": distance,
            "total_elevation_gain_m": elevation,
            "age_category": age,
            "max_recommended_km": maximum,
            "warnings": warnings,
            "summary": f"Itinéraire de {distance:.1f} km, dénivelé +{elevation:.0f} m.",
            "water_points_advice": "Prévoir 1,5 à 2 L d'eau par personne et repérer les points d'eau.",
            "emergency_contacts_needed": ["112", "15"],
        }

    async def _tool_ai_status(self) -> dict:
        from app.ai.service import ai_service
        return _tool_result(await ai_service.check_provider_status())

    # ─── Versions ──────────────────────────────────────────────────────────

    async def _tool_versions(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.yjs_versions import list_versions
        document, _ = await self._get_document(ctx, args["project_id"])
        versions = await list_versions(
            ctx.db, document.id,
            limit=int(args.get("limit") or 50),
            include_updates=bool(args.get("include_updates")),
        )
        return _tool_result({
            "project_id": str(document.id),
            "current_version": document.version,
            "count": len(versions),
            "versions": versions,
        })

    async def _tool_create_version(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.yjs_versions import record_version
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        state = args.get("state")
        if state is None and not args.get("yjs_update"):
            state = document.json_data
        version = await record_version(
            ctx.db, document, state, created_by=ctx.user.id,
            kind="manual", label=args.get("label") or "Version manuelle MCP",
            yjs_update=args.get("yjs_update"), state_vector=args.get("state_vector"),
            dedupe=False, commit=True,
        )
        return _tool_result({
            "id": str(version.id),
            "version": version.version,
            "kind": version.kind,
            "label": version.label,
            "content_hash": version.content_hash,
        })

    async def _tool_restore_version(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.yjs_versions import restore_version
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        restored = await restore_version(ctx.db, document, int(args["version"]), created_by=ctx.user.id)
        return _tool_result({
            "restored_from": int(args["version"]),
            "new_version": restored.version,
            "project_id": str(document.id),
            "title": document.title,
        })

    async def _tool_diff_versions(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.yjs_versions import diff_versions
        document, _ = await self._get_document(ctx, args["project_id"])
        return _tool_result(await diff_versions(
            ctx.db, document.id, int(args["from_version"]), int(args["to_version"])
        ))

    async def _tool_yjs_append(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.yjs_versions import append_yjs_update
        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        version = await append_yjs_update(
            ctx.db, document, args["yjs_update"],
            state=args.get("state"), state_vector=args.get("state_vector"),
            created_by=ctx.user.id, label=args.get("label"),
        )
        return _tool_result({
            "id": str(version.id),
            "version": version.version,
            "kind": version.kind,
            "content_hash": version.content_hash,
        })

    async def _tool_yjs_get(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.yjs_versions import list_yjs_updates
        document, _ = await self._get_document(ctx, args["project_id"])
        return _tool_result(await list_yjs_updates(
            ctx.db, document.id, limit=int(args.get("limit") or 200)
        ))

    # ─── Artifacts / extraction / export ───────────────────────────────────

    async def _tool_artifact_put(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.artifacts import artifact_service, safe_b64decode
        if args.get("content_base64"):
            content = safe_b64decode(args["content_base64"])
        elif args.get("text") is not None:
            content = str(args["text"]).encode("utf-8")
        else:
            raise ToolError("Fournir 'text' ou 'content_base64'.", "invalid_request")
        artifact = await artifact_service.save(
            ctx.db, ctx.user.id, content,
            args.get("filename") or "artifact.txt",
            args.get("mime_type"), kind=args.get("kind") or "file",
            expires_hours=args.get("expires_hours"),
        )
        payload = artifact_service.serialize(artifact)
        if len(content) <= 100_000:
            try:
                payload["text"] = content.decode("utf-8")
            except UnicodeDecodeError:
                pass
        return _tool_result(payload)

    async def _tool_artifact_list(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.artifacts import artifact_service
        items = await artifact_service.list(
            ctx.db, ctx.user.id, limit=int(args.get("limit") or 50), kind=args.get("kind")
        )
        return _tool_result({"count": len(items), "artifacts": items})

    async def _tool_artifact_get(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.artifacts import artifact_service
        artifact_id = _is_uuid(args.get("artifact_id"))
        if not artifact_id:
            raise ToolError("artifact_id invalide.", "invalid_request")
        artifact = await artifact_service.get(ctx.db, artifact_id, ctx.user.id)
        if not artifact:
            raise ToolError("Artefact introuvable ou expiré.", "not_found")
        payload = artifact_service.serialize(artifact)
        mode = args.get("as") or "metadata"
        if mode in ("text", "base64"):
            _, content = await artifact_service.read_bytes(ctx.db, artifact_id, ctx.user.id)
            if mode == "base64":
                payload["content_base64"] = base64.b64encode(content).decode("ascii")
            else:
                try:
                    payload["text"] = content.decode("utf-8")
                except UnicodeDecodeError:
                    payload["error"] = "Contenu binaire : utilisez as='base64'."
        return _tool_result(payload)

    async def _tool_artifact_delete(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.artifacts import artifact_service
        artifact_id = _is_uuid(args.get("artifact_id"))
        if not artifact_id:
            raise ToolError("artifact_id invalide.", "invalid_request")
        deleted = await artifact_service.delete(ctx.db, artifact_id, ctx.user.id)
        if not deleted:
            raise ToolError("Artefact introuvable.", "not_found")
        return _tool_result({"deleted": True, "artifact_id": str(artifact_id)})

    async def _tool_artifact_cleanup(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.artifacts import artifact_service
        removed = await artifact_service.cleanup(ctx.db, owner_id=ctx.user.id)
        return _tool_result({"removed": removed})

    async def _tool_extract(self, args: dict, ctx: MCPContext) -> dict:
        from app.services.artifacts import artifact_service, safe_b64decode

        source_id = None
        if args.get("asset_id") and args.get("project_id"):
            from app.models.document import Asset
            from app.services.s3_client import garage_client
            document, _ = await self._get_document(ctx, args["project_id"])
            asset = (
                await ctx.db.execute(
                    select(Asset).where(
                        Asset.document_id == document.id,
                        Asset.asset_id == args["asset_id"],
                    )
                )
            ).scalar_one_or_none()
            if not asset:
                raise ToolError("Asset introuvable.", "not_found")
            try:
                content = await garage_client.download_asset(asset.asset_id, asset.asset_type)
            except Exception as exc:
                raise ToolError(f"Asset S3 indisponible: {exc}", "unavailable")
            filename = args.get("filename") or asset.filename
            mime_type = args.get("mime_type") or asset.mime_type
        elif args.get("artifact_id"):
            source_id = _is_uuid(args["artifact_id"])
            if not source_id:
                raise ToolError("artifact_id invalide.", "invalid_request")
            artifact, content = await artifact_service.read_bytes(ctx.db, source_id, ctx.user.id)
            filename = args.get("filename") or artifact.filename
            mime_type = args.get("mime_type") or artifact.mime_type
        elif args.get("content_base64"):
            content = safe_b64decode(args["content_base64"])
            filename = args.get("filename") or "input.bin"
            mime_type = args.get("mime_type")
        elif args.get("text") is not None:
            content = str(args["text"]).encode("utf-8")
            filename = args.get("filename") or "input.txt"
            mime_type = args.get("mime_type") or "text/plain; charset=utf-8"
        else:
            raise ToolError("Fournir 'artifact_id', 'content_base64' ou 'text'.", "invalid_request")

        result = await artifact_service.extract(
            ctx.db, ctx.user.id, content, filename, mime_type,
            kind=args.get("kind"), source_artifact_id=source_id,
        )
        return _tool_result(result)

    async def _tool_export(self, args: dict, ctx: MCPContext) -> dict:
        import asyncio as _asyncio

        from app.services.archive import archive_service
        from app.services.artifacts import artifact_service
        from app.services.pdf_generator import pdf_generator

        document, _ = await self._get_document(ctx, args["project_id"], with_assets=True)
        fmt = (args.get("format") or "pdf").lower()
        version_mode = args.get("version") or "participant"
        filename_base = re.sub(r"[^\w.-]+", "_", document.title or "document")[:80]
        artifacts = []

        async def save(data: bytes, name: str, mime: str) -> dict:
            artifact = await artifact_service.save(
                ctx.db, ctx.user.id, data, name, mime, kind="export",
                metadata={"project_id": str(document.id), "format": fmt},
            )
            payload = artifact_service.serialize(artifact)
            artifacts.append(payload)
            return payload

        payload: dict[str, Any] = {"project_id": str(document.id), "format": fmt}
        page_layout = dict(document.page_layout or {})
        if args.get("page_format"):
            page_layout["format"] = str(args["page_format"])
        if args.get("orientation"):
            page_layout["orientation"] = str(args["orientation"])
        if isinstance(args.get("margins"), dict):
            page_layout["margins"] = {**(page_layout.get("margins") or {}), **args["margins"]}
        payload["page_layout"] = page_layout
        if fmt == "pdf":
            html = build_project_export_html(document, version_mode)
            try:
                pdf_bytes = await _asyncio.to_thread(
                    pdf_generator.generate_pdf,
                    html,
                    "",
                    page_layout.get("format", "A4"),
                    page_layout.get("margins"),
                    "",
                )
            except Exception as exc:
                raise ToolError(f"Échec de génération PDF: {exc}", "export_failed")
            payload["artifact"] = await save(pdf_bytes, f"{filename_base}.pdf", "application/pdf")
        elif fmt == "html":
            html = build_project_export_html(document, version_mode)
            background = args.get("background")
            if background:
                html = html.replace("<body>", f'<body style="background:{html_lib.escape(str(background))}">')
            payload["artifact"] = await save(html.encode("utf-8"), f"{filename_base}.html", "text/html; charset=utf-8")
            payload["html_preview"] = html[:20_000]
        elif fmt == "srproj":
            manifest = json.loads(json.dumps(document.json_data or {}))
            manifest["id"] = str(document.id)
            manifest["title"] = document.title
            assets: dict[str, bytes] = {}
            if args.get("include_assets", True):
                from app.services.s3_client import garage_client
                for asset in document.assets or []:
                    try:
                        assets[asset.asset_id] = await garage_client.download_asset(asset.asset_id, asset.asset_type)
                    except Exception:
                        continue
            data = archive_service.create_srproj(manifest, assets)
            payload["artifact"] = await save(data, f"{filename_base}.srproj", "application/zip")
            payload["assets_included"] = len(assets)
        elif fmt == "json":
            data = json.dumps(document.json_data or {}, ensure_ascii=False, indent=2).encode("utf-8")
            payload["artifact"] = await save(data, f"{filename_base}.json", "application/json")
        elif fmt in ("markdown", "md"):
            text = _document_text(document.json_data or {}, 500_000)
            payload["artifact"] = await save(text.encode("utf-8"), f"{filename_base}.md", "text/markdown; charset=utf-8")
            payload["markdown"] = text[:20_000]
        elif fmt in ("png", "image", "jpg", "jpeg", "webp"):
            from app.services import svg_raster
            html = build_project_export_html(document, version_mode)
            width = int(float(args.get("width") or 1200))
            height = int(float(args.get("height") or 1600))
            if fmt in ("png", "image"):
                width = max(8, min(12000, width))
                height = max(8, min(12000, height))
                transparent = bool(args.get("transparent"))
                background = str(args.get("background") or "#FFFFFF")
                if background.lower() in ("transparent", "none", "auto"):
                    transparent = True
                try:
                    data, px_w, px_h = svg_raster.html_to_png(
                        html,
                        width=width,
                        height=height,
                        scale=float(args.get("scale") or 1.0),
                        dpi=args.get("dpi"),
                        background="#FFFFFF" if transparent else background,
                        transparent=transparent,
                    )
                except svg_raster.RasterError as exc:
                    raise ToolError(f"Échec du rendu PNG : {exc}", "export_failed")
                payload["artifact"] = await save(data, f"{filename_base}.png", "image/png")
                payload["width"] = px_w
                payload["height"] = px_h
                payload["transparent"] = transparent
            else:
                raise ToolError("Format image non supporté sur ce serveur (utiliser png).", "invalid_request")
        elif fmt in ("csv", "tsv"):
            separator = args.get("separator")
            if separator is None:
                separator = "\t" if fmt == "tsv" else ";"
            buffer = io.StringIO()
            writer = csv.writer(buffer, delimiter=str(separator)[:1] or ("\t" if fmt == "tsv" else ";"))
            writer.writerow(["order", "type", "title", "content"])
            state = document.json_data or {}
            editor = _editor_doc(state, create=False) or {}
            for index, block in enumerate(editor.get("blocks", []) or []):
                if not isinstance(block, dict):
                    continue
                writer.writerow([
                    block.get("order", index),
                    block.get("type") or "",
                    block.get("title") or "",
                    str(block.get("content") or block.get("clearText") or ""),
                ])
            for index, step in enumerate(state.get("carnet_steps", []) or []):
                if not isinstance(step, dict):
                    continue
                writer.writerow([
                    index,
                    "carnet_step",
                    step.get("label") or step.get("title") or "",
                    str(step.get("solutionText") or step.get("encodedText") or ""),
                ])
            data = buffer.getvalue().encode("utf-8-sig")
            mime = "text/tab-separated-values; charset=utf-8" if fmt == "tsv" else "text/csv; charset=utf-8"
            payload["artifact"] = await save(data, f"{filename_base}.{fmt}", mime)
            payload["separator"] = separator
        else:
            raise ToolError("Format d'export non supporté.", "invalid_request")
        payload["artifacts"] = artifacts
        return _tool_result(payload)

    async def _tool_preview_project(self, args: dict, ctx: MCPContext) -> dict:
        document, _ = await self._get_document(ctx, args["project_id"])
        fmt = (args.get("format") or "summary").lower()
        max_chars = max(1000, min(int(args.get("max_chars") or 20_000), 120_000))
        state = document.json_data or {}
        payload: dict[str, Any] = {
            "project_id": str(document.id),
            "title": document.title,
            "format": fmt,
            "stats": _state_stats(state),
        }
        if fmt == "summary":
            payload["text"] = _document_text(state, max_chars)
        elif fmt == "text":
            payload["text"] = _document_text(state, max_chars)
        elif fmt == "markdown":
            payload["markdown"] = _document_text(state, max_chars)
        elif fmt == "html":
            html = build_project_export_html(document, "participant")
            payload["html"] = html[:max_chars]
            payload["truncated"] = len(html) > max_chars
        payload["blocks"] = _blocks_summary(state)
        return _tool_result(payload)

    async def _tool_list_assets(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import Asset
        document, _ = await self._get_document(ctx, args["project_id"])
        assets = (
            await ctx.db.execute(select(Asset).where(Asset.document_id == document.id))
        ).scalars().all()
        return _tool_result({
            "project_id": str(document.id),
            "count": len(assets),
            "assets": [
                {
                    "asset_id": asset.asset_id,
                    "filename": asset.filename,
                    "mime_type": asset.mime_type,
                    "size_bytes": asset.size_bytes,
                    "asset_type": asset.asset_type,
                    "width": asset.width,
                    "height": asset.height,
                    "url": f"/api/assets/{asset.asset_id}",
                }
                for asset in assets
            ],
        })

    async def _tool_upload_asset(self, args: dict, ctx: MCPContext) -> dict:
        import uuid as _uuid

        from app.models.document import Asset
        from app.services.artifacts import artifact_service, safe_b64decode
        from app.services.image_processor import optimize_image, validate_image
        from app.services.s3_client import garage_client

        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        try:
            content = safe_b64decode(args["content_base64"])
        except ValueError as exc:
            raise ToolError(str(exc), "invalid_request")
        if len(content) > settings.ARTIFACT_MAX_SIZE_MB * 1024 * 1024:
            raise ToolError("Fichier trop volumineux.", "invalid_request")
        filename = args.get("filename") or "upload.bin"
        mime_type = args.get("mime_type") or "application/octet-stream"
        asset_type = "font" if mime_type.startswith("font/") or filename.lower().endswith((".woff2", ".ttf", ".otf")) else "image"
        width = height = None
        if asset_type == "image":
            if not validate_image(content):
                raise ToolError("Format d'image non supporté.", "invalid_request")
            content, mime_type, width, height = optimize_image(content, mime_type)
        asset_id = f"{asset_type}_{_uuid.uuid4().hex[:16]}"
        try:
            url = await garage_client.upload_asset(
                asset_id=asset_id, data=content, mime_type=mime_type,
                asset_type=asset_type,
                metadata={"document_id": str(document.id), "uploaded_by": str(ctx.user.id)},
            )
            asset = Asset(
                document_id=document.id,
                asset_id=asset_id,
                filename=filename,
                mime_type=mime_type,
                size_bytes=len(content),
                width=width,
                height=height,
                asset_type=asset_type,
                archive_path=f"assets/{asset_type}s/{asset_id}",
            )
            ctx.db.add(asset)
            await ctx.db.commit()
            return _tool_result({
                "stored": "s3",
                "asset_id": asset_id,
                "url": url,
                "mime_type": mime_type,
                "size": len(content),
                "width": width,
                "height": height,
            })
        except Exception as exc:
            artifact = await artifact_service.save(
                ctx.db, ctx.user.id, content, filename, mime_type, kind="asset_fallback",
                metadata={"project_id": str(document.id), "s3_error": str(exc)},
            )
            return _tool_result({
                "stored": "artifact",
                "warning": f"Garage S3 indisponible ({exc}); le fichier reste disponible temporairement.",
                "artifact": artifact_service.serialize(artifact),
                "mime_type": mime_type,
                "size": len(content),
            })

    async def _tool_delete_asset(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import Asset
        from app.services.s3_client import garage_client

        document, _ = await self._get_document(ctx, args["project_id"], write=True)
        asset = (
            await ctx.db.execute(
                select(Asset).where(Asset.document_id == document.id, Asset.asset_id == args["asset_id"])
            )
        ).scalar_one_or_none()
        if not asset:
            raise ToolError("Asset introuvable.", "not_found")
        try:
            await garage_client.delete_asset(asset.asset_id, asset.asset_type)
        except Exception:
            pass
        await ctx.db.delete(asset)
        await ctx.db.commit()
        return _tool_result({"deleted": True, "asset_id": args["asset_id"]})

    # ─── Sharing ───────────────────────────────────────────────────────────

    async def _tool_get_sharing(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import DocumentAccessRequest, DocumentShare, ShareLink, User

        document, role = await self._get_document(ctx, args["project_id"])
        active_link = (
            await ctx.db.execute(
                select(ShareLink).where(
                    ShareLink.document_id == document.id,
                    ShareLink.is_revoked == False,  # noqa: E712
                ).limit(1)
            )
        ).scalar_one_or_none()
        collaborator_rows = (
            await ctx.db.execute(
                select(DocumentShare, User)
                .join(User, User.id == DocumentShare.user_id)
                .where(DocumentShare.document_id == document.id)
            )
        ).all()
        requests = []
        if role == "owner":
            requests = (
                await ctx.db.execute(
                    select(DocumentAccessRequest).where(
                        DocumentAccessRequest.document_id == document.id,
                        DocumentAccessRequest.status == "pending",
                    )
                )
            ).scalars().all()
        return _tool_result({
            "project_id": str(document.id),
            "title": document.title,
            "is_public": bool(active_link),
            "share_token": active_link.token if active_link else None,
            "public_role": ("editor" if str(active_link.permissions).lower() in ("editor", "edit") else "viewer") if active_link else "viewer",
            "collaborators": [
                {
                    "user_id": str(user.id),
                    "username": user.username,
                    "email": user.email,
                    "role": "editor" if str(share.role).lower() in ("editor", "edit") else "viewer",
                }
                for share, user in collaborator_rows
            ],
            "access_requests": [
                {
                    "id": str(request.id),
                    "requester_name": request.requester_name,
                    "requester_email": request.requester_email,
                    "message": request.message,
                    "status": request.status,
                    "created_at": request.created_at.isoformat() if request.created_at else None,
                }
                for request in requests
            ],
        })

    async def _tool_set_public(self, args: dict, ctx: MCPContext) -> dict:
        import secrets

        from app.models.document import ShareLink

        document, role = await self._get_document(ctx, args["project_id"], write=True)
        if role != "owner":
            raise ToolError("Seul le propriétaire peut modifier l'accès public.", "forbidden")
        links = (
            await ctx.db.execute(
                select(ShareLink).where(ShareLink.document_id == document.id, ShareLink.is_revoked == False)  # noqa: E712
            )
        ).scalars().all()
        active = links[0] if links else None
        public_role = "editor" if (args.get("public_role") == "editor") else "viewer"
        if args.get("is_public"):
            if active:
                active.permissions = public_role
            else:
                active = ShareLink(
                    document_id=document.id,
                    creator_id=ctx.user.id,
                    token=f"doc_{secrets.token_urlsafe(16)}",
                    permissions=public_role,
                    is_revoked=False,
                )
                ctx.db.add(active)
            token = active.token
        else:
            for link in links:
                link.is_revoked = True
            token = None
        await ctx.db.commit()
        return _tool_result({
            "project_id": str(document.id),
            "is_public": bool(args.get("is_public")),
            "public_role": public_role,
            "share_token": token,
        })

    async def _tool_invite(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import DocumentShare
        from app.models.user import User
        from app.services.auth import get_user_by_email, get_user_by_username

        document, role = await self._get_document(ctx, args["project_id"], write=True)
        if role != "owner":
            raise ToolError("Seul le propriétaire peut inviter des collaborateurs.", "forbidden")
        if ctx.is_guest:
            raise ToolError("Créez un compte pour inviter des collaborateurs.", "guest_forbidden")
        identifier = (args.get("username_or_email") or "").strip()
        if not identifier:
            raise ToolError("Pseudo ou email requis.", "invalid_request")
        target = await get_user_by_username(ctx.db, identifier) or await get_user_by_email(ctx.db, identifier)
        if not target:
            raise ToolError("Utilisateur introuvable.", "not_found")
        if target.id == ctx.user.id:
            raise ToolError("Vous êtes déjà propriétaire.", "invalid_request")
        wanted_role = "editor" if args.get("role") == "editor" else "viewer"
        share = (
            await ctx.db.execute(
                select(DocumentShare).where(
                    DocumentShare.document_id == document.id,
                    DocumentShare.user_id == target.id,
                )
            )
        ).scalar_one_or_none()
        if share:
            share.role = wanted_role
        else:
            ctx.db.add(DocumentShare(document_id=document.id, user_id=target.id, role=wanted_role))
        await ctx.db.commit()
        return _tool_result({
            "success": True,
            "user_id": str(target.id),
            "username": target.username,
            "role": wanted_role,
        })

    async def _tool_remove_collaborator(self, args: dict, ctx: MCPContext) -> dict:
        from sqlalchemy import delete as sql_delete

        from app.models.document import DocumentShare

        document, role = await self._get_document(ctx, args["project_id"], write=True)
        if role != "owner":
            raise ToolError("Seul le propriétaire peut retirer un collaborateur.", "forbidden")
        if ctx.is_guest:
            raise ToolError("Créez un compte pour gérer des collaborateurs.", "guest_forbidden")
        user_id = _is_uuid(args.get("user_id"))
        if not user_id:
            raise ToolError("user_id invalide.", "invalid_request")
        await ctx.db.execute(
            sql_delete(DocumentShare).where(
                DocumentShare.document_id == document.id,
                DocumentShare.user_id == user_id,
            )
        )
        await ctx.db.commit()
        return _tool_result({"removed": True, "user_id": str(user_id)})

    async def _tool_request_access(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import DocumentAccessRequest

        # Unlike normal reads, a requester has *no* access yet: load directly.
        document = (
            await ctx.db.execute(
                select(Document).where(
                    Document.id == _uuid_or_namespace(args["project_id"]),
                    Document.is_deleted == False,  # noqa: E712
                )
            )
        ).scalar_one_or_none()
        if not document:
            raise ToolError("Document introuvable.", "not_found")
        role = await self._role_for(ctx.db, document, ctx.user)
        if role:
            return _tool_result({"already_has_access": True, "role": role})
        request = DocumentAccessRequest(
            document_id=document.id,
            requester_user_id=ctx.user.id,
            requester_name=args.get("requester_name") or ctx.user.username,
            requester_email=args.get("requester_email") or ctx.user.email,
            message=args.get("message"),
            status="pending",
        )
        ctx.db.add(request)
        await ctx.db.commit()
        return _tool_result({"success": True, "request_id": str(request.id)})

    async def _tool_respond_access(self, args: dict, ctx: MCPContext) -> dict:
        from app.models.document import DocumentAccessRequest, DocumentShare

        document, role = await self._get_document(ctx, args["project_id"], write=True)
        if role != "owner":
            raise ToolError("Seul le propriétaire peut répondre aux demandes.", "forbidden")
        request_id = _is_uuid(args.get("request_id"))
        if not request_id:
            raise ToolError("request_id invalide.", "invalid_request")
        request = (
            await ctx.db.execute(
                select(DocumentAccessRequest).where(
                    DocumentAccessRequest.id == request_id,
                    DocumentAccessRequest.document_id == document.id,
                )
            )
        ).scalar_one_or_none()
        if not request:
            raise ToolError("Demande introuvable.", "not_found")
        action = (args.get("action") or "").lower()
        if action not in ("approve", "reject"):
            raise ToolError("Action invalide.", "invalid_request")
        if action == "approve":
            request.status = "approved"
            if request.requester_user_id:
                wanted_role = "editor" if args.get("role") == "editor" else "viewer"
                existing = (
                    await ctx.db.execute(
                        select(DocumentShare).where(
                            DocumentShare.document_id == document.id,
                            DocumentShare.user_id == request.requester_user_id,
                        )
                    )
                ).scalar_one_or_none()
                if existing:
                    existing.role = wanted_role
                else:
                    ctx.db.add(DocumentShare(
                        document_id=document.id,
                        user_id=request.requester_user_id,
                        role=wanted_role,
                    ))
        else:
            request.status = "rejected"
        await ctx.db.commit()
        return _tool_result({"request_id": str(request.id), "status": request.status})

    # ─── Resources & prompts ───────────────────────────────────────────────

    async def _read_resource(self, uri: str, ctx: Optional[MCPContext]) -> dict:
        content: Any
        mime = "application/json"
        if uri == "scoutraider://catalog/presets":
            content = self._presets()
        elif uri == "scoutraider://catalog/modules":
            content = [module_catalog.public(module) for module in module_catalog.list()]
        elif uri == "scoutraider://catalog/export-options":
            content = EXPORT_CAPABILITIES
        elif uri == "scoutraider://catalog/connectors":
            from app.connectors.registry import connector_registry
            content = [
                {
                    "id": connector.id,
                    "name": connector.name,
                    "description": connector.description,
                }
                for connector in connector_registry.list_all()
            ]
        elif uri == "scoutraider://schema/tools":
            content = {"tools": TOOLS_SCHEMA, "resources": RESOURCES_SCHEMA, "prompts": PROMPTS_SCHEMA}
        elif uri == "scoutraider://projects":
            if not ctx or not ctx.user:
                raise ToolError("Authentification requise pour lire les projets.", "auth_required")
            result = await self._tool_list_projects({"limit": 100}, ctx)
            content = result.get("structuredContent", {})
        elif uri == "scoutraider://artifacts":
            if not ctx or not ctx.user:
                raise ToolError("Authentification requise pour lire les artefacts.", "auth_required")
            from app.services.artifacts import artifact_service
            content = await artifact_service.list(ctx.db, ctx.user.id, limit=100)
        elif uri.startswith("scoutraider://modules/"):
            parts = uri.replace("scoutraider://modules/", "").strip("/").split("/")
            module_id = parts[0]
            result = self._tool_module_settings({"module_id": module_id})
            content = result.get("structuredContent", {})
        elif uri.startswith("scoutraider://projects/"):
            if not ctx or not ctx.user:
                raise ToolError("Authentification requise.", "auth_required")
            parts = uri.replace("scoutraider://projects/", "").strip("/").split("/")
            project_id = parts[0]
            if len(parts) > 1 and parts[1] == "versions":
                result = await self._tool_versions({"project_id": project_id, "limit": 50}, ctx)
                content = result.get("structuredContent", {})
            else:
                result = await self._tool_get_project(
                    {"project_id": project_id, "include_blocks": True, "include_state": True}, ctx
                )
                content = result.get("structuredContent", {})
        else:
            raise ToolError(f"URI de ressource inconnue: {uri}", "not_found")

        if isinstance(content, str):
            text = content
            mime = "text/markdown"
        else:
            text = json.dumps(content, ensure_ascii=False, indent=2, default=_json_default)
        return {"uri": uri, "mimeType": mime, "text": text}

    @staticmethod
    def _presets() -> list[dict]:
        from app.diffraction.presets import BUILTIN_PRESETS
        return [
            {
                "id": preset.id,
                "name": preset.name,
                "description": preset.description,
                "weights": preset.weights,
                "overrides": preset.overrides,
            }
            for preset in BUILTIN_PRESETS.values()
        ]

    def _get_prompt(self, name: str, args: dict) -> dict:
        if name == "scout_create_raid_storyline":
            theme = args.get("theme") or "Exploration scoute"
            age = args.get("target_age") or "Éclaireurs (12-17 ans)"
            text = (
                f"Conçois un raid scout immersif sur le thème « {theme} » pour {age}. "
                "Utilise scout_create_project, scout_add_block, scout_encode_text et "
                "scout_audit_safety. Vérifie chaque étape (distance, azimut, sécurité) "
                "et termine par scout_export_project en PDF."
            )
        elif name == "scout_build_autonomous_raid":
            brief = args.get("brief") or "Raid de 15 km pour éclaireurs"
            distance = args.get("distance_km") or 15
            text = (
                f"Construis de bout en bout un raid : {brief} (~{distance} km). "
                "1) scout_create_project. 2) Ajoute les étapes et les messages. "
                "3) Encode avec plusieurs modules. 4) scout_audit_safety. "
                "5) scout_preview_project puis scout_export_project. "
                "Travaille par petites modifications et vérifie les versions Yjs."
            )
        elif name == "scout_fix_module":
            module_id = args.get("module_id") or "morse"
            bug = args.get("bug") or "résultat inattendu"
            text = (
                f"Diagnostique le module « {module_id} » ({bug}). "
                f"Utilise scout_hub_get_manifest('{module_id}'), scout_search_code('{module_id}'), "
                "scout_read_code pour lire l'implémentation, puis propose un patch minimal. "
                "Valide avec scout_hub_validate_manifest et scout_encode_text."
            )
        elif name == "scout_extract_and_summarize":
            artifact_id = args.get("artifact_id") or "<artifact_id>"
            text = (
                f"Extrais l'artefact {artifact_id} avec scout_extract_content, "
                "résume les informations utiles (texte, images, coordonnées, distances), "
                "puis intègre-les dans le carnet via scout_add_block."
            )
        else:
            raise ToolError(f"Prompt inconnu: {name}", "not_found")
        return {
            "description": name.replace("_", " "),
            "messages": [{"role": "user", "content": {"type": "text", "text": text}}],
        }

    # ─── JSON-RPC helpers ──────────────────────────────────────────────────

    @staticmethod
    def _response(req_id: Any, result: Any) -> Dict[str, Any]:
        return {"jsonrpc": "2.0", "id": req_id, "result": result}

    @staticmethod
    def _error(req_id: Any, code: int, message: str, data: Any = None) -> Dict[str, Any]:
        error = {"code": code, "message": message}
        if data is not None:
            error["data"] = data
        return {"jsonrpc": "2.0", "id": req_id, "error": error}


def run_stdio_server() -> None:
    """Run the MCP server over stdio (Claude Desktop, Cursor, local agents).

    The stdio transport exposes stateless/public tools only unless the host
    injects a database-backed MCPContext; full document editing is available
    through the HTTP transport with an API key or guest session.
    """
    import sys

    server = ScoutRaiderMCPServer()
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            request = json.loads(line)
            response = server.handle_request(request)
            if response is not None:
                sys.stdout.write(json.dumps(response, ensure_ascii=False) + "\n")
                sys.stdout.flush()
        except Exception as exc:
            error = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": str(exc)}}
            sys.stdout.write(json.dumps(error, ensure_ascii=False) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    run_stdio_server()
