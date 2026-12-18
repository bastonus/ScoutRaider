/**
 * projectPreview.ts — Aperçu texte et structuré des documents .srdoc.
 *
 * Le résumé renvoyé par l'API peut déjà contenir `preview_text`. Quand il manque
 * (ancien cache, projet jamais réouvert, réponse API incomplète), on régénère
 * l'aperçu depuis le vrai contenu du document et on le conserve dans le compte
 * local de l'utilisateur (localStorage, par utilisateur).
 *
 * L'aperçu structuré garde les vrais blocs du carnet : extraits de texte,
 * codes (module + texte clair + clé éventuelle) et repères de carte, afin que
 * les cartes de documents affichent un rendu visuel fidèle au contenu.
 */

import type { CloudProjectSummary } from './CloudAuthService';

export const CARNET_TEMPLATE_TITLES = [
  'Le secret du Vieux Chêne',
  'Le coffre de l’Anse des Mouettes',
  'Le mot de passe du bivouac',
] as const;

/** Ajoute un unique suffixe « (copie) », sans jamais le dupliquer. */
export function withCopySuffix(title: string): string {
  const clean = (title || '').trim();
  if (!clean) return clean;
  const base = clean.replace(/(?:\s*\(copie\))+\s*$/i, '').trim() || clean;
  return `${base} (copie)`;
}

/** Titre affiché d'un carnet : les copies de modèles/duplications sont explicites. */
export function getCarnetDisplayTitle(title: string): string {
  const clean = (title || '').trim();
  if (!clean) return clean;
  if (CARNET_TEMPLATE_TITLES.some((t) => t.toLowerCase() === clean.toLowerCase())) {
    return withCopySuffix(clean);
  }
  const copyDe = clean.match(/^Copie de\s+(.+)$/i);
  if (copyDe) return withCopySuffix(copyDe[1]);
  return clean;
}

const STORAGE_PREFIX = 'sr:project-previews:';
const PREVIEW_LIMIT = 420;
const CODE_SAMPLE_LIMIT = 120;
const MAX_CODES = 10;
const MAX_TEXT_BLOCKS = 12;

export interface ProjectPreviewCode {
  moduleId: string;
  sampleText: string;
  vigenereKey?: string;
}

export interface ProjectPreviewMap {
  title?: string;
  center?: [number, number];
  routeCoords?: [number, number][];
  scaleName?: string;
}

export interface ProjectPreviewData {
  /** Texte lisible de repli (aussi utilisé quand seul `preview_text` existe). */
  text: string;
  textBlocks?: string[];
  codes: ProjectPreviewCode[];
  map?: ProjectPreviewMap | null;
  maps?: ProjectPreviewMap[];
  /** Vrai si l'aperçu vient du contenu réel (pas seulement du texte serveur). */
  structured?: boolean;
}

export interface PreviewCacheEntry {
  text: string;
  updatedAt: string;
  preview?: ProjectPreviewData;
}

type PreviewCacheMap = Record<string, PreviewCacheEntry>;

const CIPHER_MODULE_IDS = new Set([
  'morse',
  'vigenere',
  'polybe',
  'templier',
  'sceau_templiers',
  'maritime',
  'avocat',
  'cassis',
  'pigpen',
  'drapeaux',
  'semaphore',
  'dancing_men',
  'bacon',
  'cesar_rot13',
  'cesar_numerique',
  'atbash',
  'playfair',
  'binaire',
  'tap_code',
  'base32_base64',
]);

const MAP_MODULE_IDS = new Set([
  'carte_ign',
  'carte_simple',
  'drapeaux',
  'carte_zone_impression',
  'carte_itineraire_complet',
]);

function storageKey(accountKey: string): string {
  return `${STORAGE_PREFIX}${accountKey || 'guest'}`;
}

function readCache(accountKey: string): PreviewCacheMap {
  try {
    const raw = localStorage.getItem(storageKey(accountKey));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCache(accountKey: string, cache: PreviewCacheMap): void {
  try {
    localStorage.setItem(storageKey(accountKey), JSON.stringify(cache));
  } catch {
    // Quota dépassé ou stockage indisponible : l'aperçu reste utilisable en mémoire.
  }
}

function normalizeCode(value: any): ProjectPreviewCode | null {
  if (!value || typeof value !== 'object') return null;
  const moduleId = String(value.moduleId || '').trim();
  const sampleText = stripMarkup(value.sampleText).slice(0, CODE_SAMPLE_LIMIT);
  if (!moduleId || !sampleText) return null;
  const code: ProjectPreviewCode = { moduleId, sampleText };
  if (typeof value.vigenereKey === 'string' && value.vigenereKey.trim()) {
    code.vigenereKey = value.vigenereKey.trim();
  }
  return code;
}

function normalizeMap(value: any): ProjectPreviewMap | null {
  if (!value || typeof value !== 'object') return null;
  const title = typeof value.title === 'string' && value.title.trim() ? value.title.trim() : undefined;
  const scaleName = typeof value.scaleName === 'string' && value.scaleName.trim() ? value.scaleName.trim() : undefined;
  let center: [number, number] | undefined;
  if (Array.isArray(value.center) && value.center.length >= 2) {
    const lat = Number(value.center[0]);
    const lon = Number(value.center[1]);
    if (Number.isFinite(lat) && Number.isFinite(lon)) center = [lat, lon];
  }
  const routeCoords = Array.isArray(value.routeCoords)
    ? value.routeCoords
        .filter((p: any) => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))
        .slice(0, 60)
        .map((p: any) => [Number(p[0]), Number(p[1])] as [number, number])
    : [];
  if (!title && !scaleName && !center && routeCoords.length < 2) return null;
  return {
    ...(title ? { title } : {}),
    ...(scaleName ? { scaleName } : {}),
    ...(center ? { center } : {}),
    ...(routeCoords.length >= 2 ? { routeCoords } : {}),
  };
}

function normalizePreviewData(value: Partial<ProjectPreviewData> | null | undefined, fallbackText = ''): ProjectPreviewData {
  const textBlocks = Array.isArray(value?.textBlocks)
    ? value!.textBlocks.map((t) => stripMarkup(t)).filter(Boolean).slice(0, MAX_TEXT_BLOCKS)
    : [];
  const text = stripMarkup(value?.text || '').slice(0, PREVIEW_LIMIT) || fallbackText.slice(0, PREVIEW_LIMIT);
  const codes = Array.isArray(value?.codes)
    ? value!.codes.map(normalizeCode).filter(Boolean).slice(0, MAX_CODES) as ProjectPreviewCode[]
    : [];
  const maps = Array.isArray(value?.maps)
    ? value!.maps.map(normalizeMap).filter(Boolean).slice(0, 4) as ProjectPreviewMap[]
    : [];
  const singleMap = normalizeMap(value?.map);
  const allMaps = singleMap && !maps.length ? [singleMap] : maps.length ? maps : singleMap ? [singleMap] : [];
  return {
    text,
    ...(textBlocks.length ? { textBlocks } : {}),
    codes,
    map: allMaps[0] ?? null,
    ...(allMaps.length ? { maps: allMaps } : {}),
    structured: Boolean(value?.structured),
  };
}

export function getCachedProjectPreviewData(
  accountKey: string,
  project: Pick<CloudProjectSummary, 'id' | 'updated_at'>,
): ProjectPreviewData | null {
  const entry = readCache(accountKey)[project.id];
  if (!entry || (!entry.text && !entry.preview)) return null;
  if (entry.updatedAt !== project.updated_at) return null;
  if (entry.preview) {
    const normalized = normalizePreviewData(entry.preview, entry.text || '');
    if (
      normalized.structured ||
      normalized.text ||
      normalized.codes.length ||
      normalized.map ||
      (normalized.textBlocks?.length || 0) > 0
    ) {
      return normalized;
    }
  }
  if (!entry.text) return null;
  return { text: entry.text, textBlocks: [entry.text], codes: [], map: null, maps: [], structured: false };
}

export function getCachedProjectPreview(
  accountKey: string,
  project: Pick<CloudProjectSummary, 'id' | 'updated_at'>,
): string | null {
  const data = getCachedProjectPreviewData(accountKey, project);
  return data?.text || null;
}

export function cacheProjectPreview(
  accountKey: string,
  project: Pick<CloudProjectSummary, 'id' | 'updated_at'>,
  text: string,
  preview?: ProjectPreviewData | null,
): void {
  const clean = text.trim();
  if (!clean && !preview) return;
  const cache = readCache(accountKey);
  const entry: PreviewCacheEntry = {
    text: clean || (preview?.text || '').trim(),
    updatedAt: project.updated_at,
  };
  if (preview) {
    const normalized = normalizePreviewData({ ...preview, text: entry.text || preview.text }, entry.text);
    entry.preview = normalized;
    entry.text = normalized.text || entry.text;
  } else {
    const existing = cache[project.id];
    if (existing && existing.updatedAt === project.updated_at && existing.preview) {
      entry.preview = existing.preview;
    }
  }
  cache[project.id] = entry;
  writeCache(accountKey, cache);
}

export function cacheProjectPreviewData(
  accountKey: string,
  project: Pick<CloudProjectSummary, 'id' | 'updated_at'>,
  preview: ProjectPreviewData,
): void {
  const clean = preview.text.trim();
  if (!clean && !preview.codes.length && !preview.map && !preview.maps?.length && !preview.structured) return;
  cacheProjectPreview(accountKey, project, clean, preview);
}

function stripMarkup(value: unknown): string {
  if (typeof value !== 'string') return '';
  let text = value;
  if (typeof DOMParser !== 'undefined') {
    try {
      const parsed = new DOMParser().parseFromString(value, 'text/html').body.textContent;
      if (parsed !== null && parsed !== undefined) {
        // Ne garder le parsing HTML que s'il retire effectivement des balises.
        if (/<[a-z][\s\S]*>/i.test(value)) text = parsed;
      }
    } catch {
      text = value.replace(/<[^>]+>/g, ' ');
    }
  } else {
    text = value.replace(/<[^>]+>/g, ' ');
  }
  return text.replace(/\s+/g, ' ').trim();
}

function stripLeadingHeading(text: string, title: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let first = 0;
  while (first < lines.length && !lines[first].trim()) first += 1;
  if (first >= lines.length) return text;
  const line = lines[first].trim();
  if (!/^#\s+/.test(line)) return text;
  const heading = line.replace(/^#+\s+/, '').replace(/[*_`]/g, '').trim();
  const docTitle = (title || '').trim();
  if (docTitle && heading.toLowerCase() !== docTitle.toLowerCase()) return text;
  lines.splice(first, 1);
  return lines.join('\n').trim();
}

function cleanMarkdownForPreview(markdown: string, title: string, onCode: (code: ProjectPreviewCode) => void): string {
  let text = markdown || '';

  // Les balises de code inline [morse]...[/morse] deviennent des spécimens
  // structurés ; on garde leur texte clair lisible dans l'extrait.
  text = text.replace(
    /\[([a-z][a-z0-9_]*)(?:\s+key="([^"]*)")?\]([\s\S]*?)\[\/\1\]/gi,
    (_match, moduleId: string, key: string | undefined, inner: string) => {
      const mod = moduleId.toLowerCase();
      const clear = stripMarkup(inner);
      if (clear) {
        onCode({ moduleId: mod, sampleText: clear.slice(0, CODE_SAMPLE_LIMIT), ...(key ? { vigenereKey: key } : {}) });
      }
      return clear;
    },
  );

  // Les blocs de code SVG (Gilwell, etc.) ne sont pas du texte lisible.
  text = text.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, (_m, inner: string) => {
    if (/<svg[\s>]/i.test(inner) || inner.length > 400) return '';
    return `\n${inner}\n`;
  });

  text = stripLeadingHeading(text, title);
  text = text
    .replace(/\r\n?/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/^\s*>\s?/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]+/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text;
}

function pickStepText(step: any): string {
  if (!step || typeof step !== 'object') return '';
  for (const key of ['solutionText', 'encodedText', 'text', 'content', 'html']) {
    const candidate = stripMarkup(step[key]);
    if (candidate) return candidate;
  }
  return '';
}

function normalizePoint(value: any): [number, number] | null {
  if (!Array.isArray(value) || value.length < 2) return null;
  const a = Number(value[0]);
  const b = Number(value[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return [a, b];
}

function collectRouteCoords(state: any): [number, number][] {
  const collectStages = (stages: any): [number, number][] => {
    if (!Array.isArray(stages)) return [];
    return stages
      .map((s) => normalizePoint(s?.coords))
      .filter(Boolean) as [number, number][];
  };
  const collectPoly = (steps: any): [number, number][] => {
    if (!Array.isArray(steps)) return [];
    const points: [number, number][] = [];
    for (const step of steps) {
      if (!Array.isArray(step?.coords)) continue;
      for (const coord of step.coords) {
        const point = normalizePoint(coord);
        // Les tracés polygonalisés sont en [lon, lat] ; on les convertit en [lat, lon].
        if (point) points.push([point[1], point[0]]);
      }
      if (points.length >= 60) break;
    }
    return points;
  };

  if (Array.isArray(state?.itineraries)) {
    for (const itin of state.itineraries) {
      const fromStages = collectStages(itin?.stages);
      if (fromStages.length >= 2) return fromStages.slice(0, 60);
      const fromPoly = collectPoly(itin?.polygonal_steps);
      if (fromPoly.length >= 2) return fromPoly.slice(0, 60);
    }
  }
  const stages = collectStages(state?.stages);
  if (stages.length >= 2) return stages.slice(0, 60);
  const poly = collectPoly(state?.polygonal_steps);
  if (poly.length >= 2) return poly.slice(0, 60);
  return [];
}

function collectMapsFromLegacyStep(step: any): ProjectPreviewMap | null {
  if (!step || typeof step !== 'object') return null;
  const moduleId = String(step.moduleId || '');
  if (!MAP_MODULE_IDS.has(moduleId)) return null;
  const coords = Array.isArray(step.coords)
    ? (step.coords.map(normalizePoint).filter(Boolean) as [number, number][])
    : [];
  const centerPoint = normalizePoint(step.mapPersist?.center) || normalizePoint(step.mapCenter);
  const fallbackTitle = `${step.fromLabel || ''}${step.fromLabel && step.toLabel ? ' → ' : ''}${step.toLabel || ''}`.trim();
  const title = step.mapPersist?.title || step.title || fallbackTitle || undefined;
  return normalizeMap({
    title: title || undefined,
    center: centerPoint || coords[0] || undefined,
    routeCoords: coords,
    scaleName: step.mapPersist?.scaleName || '1:25 000',
  });
}

export function extractProjectPreviewData(state: any, maxLen = PREVIEW_LIMIT): ProjectPreviewData {
  if (!state || typeof state !== 'object') {
    return { text: '', codes: [], map: null, maps: [], structured: true };
  }

  const docTitle = String(
    state.document_title ||
    state.editor_doc?.title ||
    state.title ||
    '',
  ).trim();

  const textBlocks: string[] = [];
  const codes: ProjectPreviewCode[] = [];
  const maps: ProjectPreviewMap[] = [];

  const addTextBlock = (raw: string) => {
    const clean = stripMarkup(raw).replace(/[ \t]+/g, ' ').trim();
    if (!clean) return;
    if (textBlocks.some((existing) => existing === clean)) return;
    if (textBlocks.length >= MAX_TEXT_BLOCKS) return;
    textBlocks.push(clean);
  };

  const addCode = (code: ProjectPreviewCode) => {
    const normalized = normalizeCode(code);
    if (!normalized) return;
    if (codes.some((c) => c.moduleId === normalized.moduleId && c.sampleText === normalized.sampleText)) return;
    if (codes.length >= MAX_CODES) return;
    codes.push(normalized);
  };

  const addMap = (map: ProjectPreviewMap | null) => {
    const normalized = normalizeMap(map);
    if (!normalized) return;
    if (maps.length >= 4) return;
    maps.push(normalized);
  };

  const addMarkdown = (markdown: string, title = docTitle) => {
    const clean = cleanMarkdownForPreview(markdown, title, addCode);
    if (clean) {
      // On garde les retours à la ligne utiles à la lecture de l'extrait.
      for (const paragraph of clean.split(/\n{2,}/)) {
        const line = paragraph.replace(/\n+/g, ' ').trim();
        if (line) addTextBlock(line);
      }
    }
  };

  const stateRouteCoords = collectRouteCoords(state);

  // 1. Document de l'éditeur (blocs libres Notion / carnet).
  const editorDoc = state.editor_doc;
  const carnetBlocks: any[] = Array.isArray(editorDoc?.blocks) ? editorDoc.blocks : [];
  let docHasMapBlock = false;
  for (const block of carnetBlocks) {
    if (!block || typeof block !== 'object') continue;
    switch (block.type) {
      case 'markdown': {
        addMarkdown(String(block.content || ''), editorDoc?.title || docTitle);
        break;
      }
      case 'cipher': {
        const moduleId = String(block.moduleId || block.cipher || '');
        const sample = stripMarkup(block.clearText || block.sampleText || block.renderedText || '');
        if (moduleId && sample) {
          addCode({
            moduleId,
            sampleText: sample.slice(0, CODE_SAMPLE_LIMIT),
            ...(block.vigenereKey ? { vigenereKey: String(block.vigenereKey) } : {}),
          });
        }
        if (sample) addTextBlock(sample);
        break;
      }
      case 'map_overview':
      case 'map_general':
      case 'map_print_zone': {
        docHasMapBlock = true;
        const persist = block.mapPersist || {};
        addMap({
          title: block.title || block.zoneNote || 'Carte du raid',
          center: normalizePoint(persist.center) || normalizePoint(block.center) || stateRouteCoords[0] || undefined,
          routeCoords: stateRouteCoords.length >= 2 ? stateRouteCoords : undefined,
          scaleName: persist.scaleName || block.scaleName || '1:25 000',
        });
        break;
      }
      case 'map_snippet': {
        const cfg = block.config || block;
        docHasMapBlock = true;
        addMap({
          title: cfg.title || block.title || 'Extrait de carte',
          center: normalizePoint(cfg.center) || undefined,
          routeCoords: Array.isArray(cfg.routeCoords)
            ? cfg.routeCoords.map(normalizePoint).filter(Boolean) as [number, number][]
            : undefined,
          scaleName: cfg.scaleName || '1:25 000',
        });
        break;
      }
      case 'title_page': {
        if (block.config?.title && !docTitle) addTextBlock(String(block.config.title));
        break;
      }
      default:
      break;
    }
  }

  // 2. Blocs au format DocumentV2 éventuellement présents dans l'état.
  const v2Blocks: any[] = Array.isArray(state.blocks) ? state.blocks : [];
  for (const block of v2Blocks) {
    if (!block || typeof block !== 'object') continue;
    if (block.type === 'title_page') continue;
    if (block.type === 'crypto_block') {
      const cfg = block.config || block;
      const moduleId = String(cfg.cipher || cfg.moduleId || '');
      const sample = stripMarkup(cfg.sourceText || cfg.renderedText || block.renderedText || '');
      if (moduleId && sample) {
        addCode({
          moduleId,
          sampleText: sample.slice(0, CODE_SAMPLE_LIMIT),
          ...(cfg.key ? { vigenereKey: String(cfg.key) } : {}),
        });
      }
      if (sample) addTextBlock(sample);
    } else if (block.type === 'map_snippet') {
      const cfg = block.config || block;
      docHasMapBlock = true;
      addMap({
        title: cfg.title || block.title || 'Extrait de carte',
        center: normalizePoint(cfg.center) || undefined,
        routeCoords: Array.isArray(cfg.routeCoords)
          ? cfg.routeCoords.map(normalizePoint).filter(Boolean) as [number, number][]
          : undefined,
        scaleName: cfg.scaleName || '1:25 000',
      });
    } else if (block.type === 'rich_text' && Array.isArray(block.content)) {
      for (const part of block.content) {
        if (!part || typeof part !== 'object') continue;
        if (part.type === 'inline_image' || (part.type === 'code_block' && part.language === 'svg')) continue;
        if (part.type === 'bullet_list' || part.type === 'ordered_list') {
          for (const item of part.items || []) addTextBlock(String(item || ''));
        } else if (typeof part.text === 'string') {
          addMarkdown(part.text, docTitle);
        }
      }
    }
  }

  // 3. Étapes legacy (carnet_steps) et itinéraires.
  const steps: any[] = [];
  if (Array.isArray(state.carnet_steps)) steps.push(...state.carnet_steps);
  if (Array.isArray(state.itineraries)) {
    for (const itin of state.itineraries) {
      if (itin && Array.isArray(itin.carnet_steps)) steps.push(...itin.carnet_steps);
    }
  }

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    if (step.isTitleStep) continue;
    const moduleId = String(step.moduleId || '');
    const readable = pickStepText(step);
    if (MAP_MODULE_IDS.has(moduleId)) {
      addMap(collectMapsFromLegacyStep(step));
      if (!docHasMapBlock && readable) addTextBlock(readable);
      continue;
    }
    if (CIPHER_MODULE_IDS.has(moduleId) || step.manualType === 'code') {
      const key = step.vigenereKey || step.key;
      const sample = stripMarkup(step.solutionText || step.clearText || readable);
      if (moduleId && moduleId !== 'texte_clair' && sample) {
        addCode({
          moduleId,
          sampleText: sample.slice(0, CODE_SAMPLE_LIMIT),
          ...(key ? { vigenereKey: String(key) } : {}),
        });
      }
      if (readable) addTextBlock(readable);
      continue;
    }
    if (readable) addTextBlock(readable);
  }

  const orderedMaps = [...maps].sort(
    (a, b) => (b.routeCoords?.length || 0) - (a.routeCoords?.length || 0),
  );

  const joinedText = textBlocks.join('\n').trim();
  const text = joinedText.slice(0, maxLen);
  return normalizePreviewData({
    text,
    textBlocks,
    codes,
    map: orderedMaps[0] ?? null,
    maps: orderedMaps,
    structured: true,
  }, text);
}

/** Extrait le début lisible du carnet depuis l'état réel du document. */
export function extractProjectPreview(state: any, maxLen = PREVIEW_LIMIT): string {
  return extractProjectPreviewData(state, maxLen).text;
}
