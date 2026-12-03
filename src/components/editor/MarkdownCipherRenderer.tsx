import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
  CIRTH_FONT_CLASS_MAP,
  encodeCipherStack,
  encodeHybridSegments,
  encodeWithModule,
  getSemaphoreFontClass,
  getTengwarFontCssClass,
  IMPLEMENTED_MODULES,
  MODULE_INFO_MAP,
  MODULE_SETTINGS_MAP,
  normalizeCipherStackOrdering,
  resolvePluginFontClass,
  type CipherStackStepInput,
  type EncodeOptions,
  type ImplementedModuleId,
  type ModuleSettingsValues,
} from '../../logic/ModuleEngine';
import type { CarnetViewMode } from '../../logic/carnetTypes';
import { SrSolutionTooltip, type HoverSolutionState } from '../ui/ContextMenuLibrary';

marked.use({ gfm: true, breaks: true });

/**
 * Cache LRU des rendus Markdown + chiffrement. Le coût dominant sur les longs
 * pavés est l'encodage des codes inline : on le réutilise dès qu'un bloc est
 * remonté ou que l'on revient sur une même vue.
 */
const RENDER_CACHE_LIMIT = 16;
const renderHtmlCache = new Map<string, string>();

function readRenderCache(key: string): string | undefined {
  const value = renderHtmlCache.get(key);
  if (value === undefined) return undefined;
  renderHtmlCache.delete(key);
  renderHtmlCache.set(key, value);
  return value;
}

function writeRenderCache(key: string, value: string): void {
  renderHtmlCache.delete(key);
  renderHtmlCache.set(key, value);
  if (renderHtmlCache.size > RENDER_CACHE_LIMIT) {
    const oldest = renderHtmlCache.keys().next().value;
    if (oldest !== undefined) renderHtmlCache.delete(oldest);
  }
}

interface MarkdownCipherRendererProps {
  content: string;
  viewMode: Exclude<CarnetViewMode, 'raw'>;
  blockSolutionOverride?: boolean;
  onCipherContextMenu?: (info: { occIndex: number; x: number; y: number }) => void;
  onCipherClick?: (info: { occIndex: number; x: number; y: number }) => void;
}

const CIPHER_TAG_ALIASES = [
  'fontana',
  'mandalorian',
  'mandoa',
  'klingon',
  'piqad',
  'trade_code',
  'deadspace',
  'unitologie',
  'unitology',
  'gerudo',
  'sheikah',
  'hylian',
  'hylian_albw',
  'skyward_sword',
  'twilight_princess',
  'wind_waker',
  'ancient_hylian',
  'hylien_64',
  'ocarina',
  'vertical',
  'squareone',
  'chinois',
  'samourai',
  'samouraï',
  'sennaar',
  'devots',
  'guerriers',
  'bardes',
  'alchimistes',
  'ermites',
  'reclus',
] as const;

const NON_INLINE_CIPHER_MODULE_IDS = new Set<string>([
  'texte_clair',
  'gilwell',
  'profil_altimetrique',
  'apercu_carte',
  'carte_simple',
]);

export const CIPHER_TAGS: string[] = Array.from(
  new Set([
    ...IMPLEMENTED_MODULES.filter((m) => !NON_INLINE_CIPHER_MODULE_IDS.has(m.id)).map(
      (m) => m.id,
    ),
    ...CIPHER_TAG_ALIASES,
  ]),
);

export const CIPHER_TAG_SET = new Set<string>(CIPHER_TAGS);
const CIPHER_TAGS_PATTERN = [...CIPHER_TAGS]
  .sort((a, b) => b.length - a.length)
  .join('|');

export function resolveTagModuleId(tag: string, optionsStr?: string): ImplementedModuleId {
  if (tag === 'wizpen' && optionsStr) {
    const attrs = parseAttrMap(optionsStr);
    const s = attrs.style?.toLowerCase();
    if (s === 'rosicrucian') return 'rosicrucien';
    if (s === 'templar_pigpen') return 'sceau_templiers';
    if (s === 'masonic') return 'pigpen';
  }
  if (tag === 'fontana') return 'fontana_cipher';
  if (tag === 'mandalorian' || tag === 'mandoa') return 'mandalorian_mandoa';
  if (tag === 'klingon' || tag === 'piqad') return 'klingon_piqad';
  if (tag === 'trade_code') return 'star_wars_trade_code';
  if (tag === 'unitologie' || tag === 'unitology') return 'deadspace';
  if (tag === 'sheikah') return 'sheikah_botw';
  if (tag === 'hylian' || tag === 'hylian_albw') return 'hylian_botw';
  if (tag === 'skyward_sword') return 'hylian_ss';
  if (tag === 'twilight_princess') return 'hylian_tp';
  if (tag === 'wind_waker' || tag === 'ancient_hylian') return 'hylian_ww';
  if (tag === 'hylien_64' || tag === 'ocarina') return 'hylian_64';
  if (tag === 'vertical' || tag === 'squareone') return 'codage_vertical';
  if (tag === 'chinois' || tag === 'samourai' || tag === 'samouraï') return 'code_chinois';
  if (
    tag === 'sennaar' ||
    tag === 'devots' ||
    tag === 'guerriers' ||
    tag === 'bardes' ||
    tag === 'alchimistes' ||
    tag === 'ermites' ||
    tag === 'reclus'
  ) {
    return 'langues_sennaar';
  }
  return tag as ImplementedModuleId;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface ParsedTagOptions extends EncodeOptions {
  mode?: string;
  viewSolution?: boolean;
  showSvgLabels?: boolean;
  stack?: CipherStackStepInput[];
}

export function parseCipherStackAttr(rawStack?: string): CipherStackStepInput[] | undefined {
  if (!rawStack) return undefined;
  try {
    const parsed = JSON.parse(decodeURIComponent(rawStack));
    if (!Array.isArray(parsed)) return undefined;
    const steps: CipherStackStepInput[] = [];
    for (const item of parsed) {
      if (item && typeof item === 'object' && typeof item.moduleId === 'string' && item.moduleId) {
        steps.push({
          moduleId: item.moduleId as ImplementedModuleId,
          options:
            item.options && typeof item.options === 'object'
              ? ({ ...item.options } as EncodeOptions)
              : undefined,
        });
      }
    }
    return steps.length > 0 ? steps : undefined;
  } catch {
    return undefined;
  }
}

export function serializeCipherStackAttr(steps?: CipherStackStepInput[]): string | undefined {
  if (!steps || steps.length < 2) return undefined;
  const compact = steps.map((st) => {
    const cleanOpts: Record<string, unknown> = {};
    if (st.options) {
      for (const [k, v] of Object.entries(st.options)) {
        if (k === 'stack' || k === 'viewSolution' || k === 'verticalMaxWidthPx') continue;
        if (v !== undefined && v !== '') cleanOpts[k] = v;
      }
    }
    return Object.keys(cleanOpts).length > 0
      ? { moduleId: st.moduleId, options: cleanOpts }
      : { moduleId: st.moduleId };
  });
  return encodeURIComponent(JSON.stringify(compact)).replace(/'/g, '%27');
}

function stripStackMetaOptions(opts: ParsedTagOptions): EncodeOptions {
  const { stack: _s, viewSolution: _v, ...rest } = opts;
  return rest;
}

export function getOccurrenceStack(occ: MarkdownCipherOccurrence): CipherStackStepInput[] {
  const outerOpts = stripStackMetaOptions(occ.parsedOpts);
  const rawStack = occ.parsedOpts.stack;
  if (rawStack && rawStack.length >= 2) {
    const normalized = normalizeCipherStackOrdering(rawStack);
    if (normalized.length > 0) {
      const lastIdx = normalized.length - 1;
      const last = normalized[lastIdx];
      normalized[lastIdx] = {
        moduleId: occ.moduleId,
        options: { ...(last.options ?? {}), ...outerOpts },
      };
      return normalized;
    }
  }
  return [{ moduleId: occ.moduleId, options: outerOpts }];
}

export interface MarkdownCipherOccurrence {
  index: number;
  kind: 'bb' | 'xml' | 'fence';
  tag: string;
  moduleId: ImplementedModuleId;
  optionsStr: string;
  inner: string;
  start: number;
  end: number;
  parsedOpts: ParsedTagOptions;
}

export function parseAttrMap(optionsStr?: string): Record<string, string> {
  const map: Record<string, string> = {};
  if (!optionsStr) return map;
  const attrRegex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s\]>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = attrRegex.exec(optionsStr)) !== null) {
    map[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return map;
}

export function parseCipherOptions(moduleId: string, optionsStr?: string): ParsedTagOptions {
  const opts: ParsedTagOptions = {};
  const attrs = parseAttrMap(optionsStr);

  if (attrs.key) opts.key = attrs.key;
  if (attrs.offset !== undefined && !Number.isNaN(Number(attrs.offset))) {
    opts.offset = parseInt(attrs.offset, 10);
  }
  if (attrs.variant) {
    const val = attrs.variant.toLowerCase();
    if (moduleId === 'dorabella' && (val === 'direct' || val === 'solkey' || val === 'custom')) {
      opts.dorabellaVariant = val;
    } else if (moduleId === 'code_chinois' && (val === 'classic' || val === 'samourai')) {
      opts.chineseVariant = val;
    } else if (val === '6x6' || val === '5x5') opts.polybeVariant = val;
    else if (val === 'base32' || val === 'base64') opts.variant = val;
  }
  if (attrs.mode) {
    const m = attrs.mode.toLowerCase();
    opts.mode = m;
    if (moduleId === 'morse' && (m === 'unicode' || m === 'ascii' || m === 'custom' || m === 'font' || m === 'symbols')) {
      opts.morseMode = m === 'symbols' ? 'custom' : m;
    } else if (moduleId === 'maritime' && (m === 'svg' || m === 'nato' || m === 'font')) {
      opts.maritimeMode = m;
    } else if (moduleId === 'templier' && (m === 'svg' || m === 'font')) {
      opts.templierMode = m;
    } else if (moduleId === 'pigpen' && (m === 'svg' || m === 'font_masonic')) {
      opts.pigpenMode = m;
    } else if (moduleId === 'wizpen' && (m === 'svg' || m === 'font')) {
      opts.wizpenMode = m;
    } else if (
      moduleId === 'tengwar' &&
      (m === 'french_general' || m === 'sindarin' || m === 'quenya' || m === 'beleriand' || m === 'english')
    ) {
      opts.tengwarMode = m;
    } else if (
      moduleId === 'noir_parler' &&
      (m === 'black_speech' || m === 'black_speech_french')
    ) {
      opts.noirParlerMode = m;
    } else if (
      moduleId === 'cirth' &&
      (m === 'angerthas_erebor' || m === 'angerthas_moria' || m === 'angerthas_daeron' || m === 'cirth_nurlam')
    ) {
      opts.cirthMode = m;
    } else if (
      moduleId === 'moon_runes' &&
      (m === 'hobbit_phonetic' || m === 'reversible')
    ) {
      opts.moonRuneMode = m;
    } else if (moduleId === 'drapeaux' && (m === 'svg' || m === 'text')) {
      opts.drapeauxMode = m;
    } else if (moduleId === 'semaphore' && (m === 'svg' || m === 'font')) {
      opts.semaphoreMode = m;
    } else if (moduleId === 'dancing_men' && (m === 'svg' || m === 'font')) {
      opts.dancingMenMode = m;
    } else if (moduleId === 'dice_cipher' && (m === 'svg' || m === 'text')) {
      opts.diceRenderStyle = m;
    } else if (moduleId === 'dorabella' && (m === 'svg' || m === 'font')) {
      opts.dorabellaMode = m;
    } else if (moduleId === 'fontana_cipher' && (m === 'svg' || m === 'text')) {
      opts.fontanaMode = m;
    } else if (moduleId === 'mandalorian_mandoa' && (m === 'svg' || m === 'font')) {
      opts.mandalorianMode = m;
    } else if (moduleId === 'hexahue' && (m === 'svg' || m === 'font')) {
      opts.hexahueMode = m;
    } else if (moduleId === 'klingon_piqad' && (m === 'svg' || m === 'font')) {
      opts.klingonMode = m;
    } else if (moduleId === 'aurebesh' && (m === 'svg' || m === 'font')) {
      opts.aurebeshMode = m;
    } else if (moduleId === 'star_wars_trade_code' && (m === 'svg' || m === 'font')) {
      opts.tradeCodeMode = m;
    } else if (moduleId === 'gnommish' && (m === 'svg' || m === 'font')) {
      opts.gnommishMode = m;
    } else if (moduleId === 'deadspace' && (m === 'svg' || m === 'font')) {
      opts.deadspaceMode = m;
    } else if (moduleId === 'gerudo' && (m === 'svg' || m === 'font')) {
      opts.gerudoMode = m;
    } else if (moduleId === 'sheikah_botw' && (m === 'svg' || m === 'font')) {
      opts.sheikahMode = m;
    } else if (moduleId === 'hylian_botw' && (m === 'svg' || m === 'font')) {
      opts.hylianBotwMode = m;
    } else if (moduleId === 'hylian_ss' && (m === 'svg' || m === 'font')) {
      opts.hylianSsMode = m;
    } else if (moduleId === 'hylian_tp' && (m === 'svg' || m === 'font')) {
      opts.hylianTpMode = m;
    } else if (moduleId === 'hylian_ww' && (m === 'svg' || m === 'font')) {
      opts.hylianWwMode = m;
    } else if (moduleId === 'hylian_64' && (m === 'svg' || m === 'font')) {
      opts.hylian64Mode = m;
    } else if (moduleId === 'map_cipher' && (m === 'svg' || m === 'text')) {
      opts.mapCipherMode = m;
    } else if (moduleId === 'codage_vertical' && (m === 'svg' || m === 'font')) {
      opts.verticalMode = m;
    } else if (moduleId === 'runes_futhark' && (m === 'reversible' || m === 'phonetic')) {
      opts.runesMode = m;
    } else if (moduleId === 'ogham' && (m === 'reversible' || m === 'phonetic')) {
      opts.oghamMode = m;
    } else if (moduleId === 'alphabet_grec' && (m === 'reversible' || m === 'phonetic')) {
      opts.greekMode = m;
    } else if (m === 'svg' || m === 'font' || m === 'text') {
      opts.renderMode = m;
    }
  }
  if (attrs.spacestyle) {
    const sp = attrs.spacestyle.toLowerCase();
    if (sp === 'black' || sp === 'white') opts.hexahueSpaceStyle = sp;
  }
  if (attrs.latinequiv !== undefined) {
    opts.fontanaLatinEquiv = attrs.latinequiv !== 'false' && attrs.latinequiv !== '0';
  }
  if (attrs.vstyle) {
    const vs = attrs.vstyle.toLowerCase();
    if (vs === 'courbes' || vs === 'droit') opts.verticalStyle = vs;
  }
  if (attrs.vdir) {
    const vd = attrs.vdir.toLowerCase();
    if (vd === 'bottom_up' || vd === 'top_down' || vd === 'rows_bottom_up') {
      opts.verticalDirection = vd;
    }
  }
  if (attrs.vrotmode) {
    const vm = attrs.vrotmode.toLowerCase();
    if (
      vm === 'fixed_90' ||
      vm === 'random_letter' ||
      vm === 'random_free' ||
      vm === 'alternating_line'
    ) {
      opts.verticalRotationMode = vm;
    }
  }
  if (attrs.vrot !== undefined) {
    opts.verticalVariableRotation = attrs.vrot !== 'false' && attrs.vrot !== '0';
  }
  if (attrs.vsw !== undefined) {
    const n = parseFloat(attrs.vsw);
    if (Number.isFinite(n)) opts.verticalStrokeWidth = n;
  }
  if (attrs.vhw !== undefined) {
    const n = parseFloat(attrs.vhw);
    if (Number.isFinite(n)) opts.verticalHandwritten = n;
  }
  if (attrs.vrad !== undefined) {
    const n = parseFloat(attrs.vrad);
    if (Number.isFinite(n)) opts.verticalCurveRadius = n;
  }
  if (attrs.vgaps !== undefined) {
    const n = parseFloat(attrs.vgaps);
    if (Number.isFinite(n)) opts.verticalWearGaps = n;
  }
  if (attrs.vmaxrows !== undefined) {
    const n = Number(attrs.vmaxrows);
    opts.verticalMaxRows = Number.isFinite(n) && n > 0 ? n : 0;
  }
  if (attrs.vruled !== undefined) {
    opts.verticalRuledLines = attrs.vruled === 'true' || attrs.vruled === '1';
  }
  if (attrs.cvariant) {
    const cv = attrs.cvariant.toLowerCase();
    if (cv === 'classic' || cv === 'samourai') opts.chineseVariant = cv;
  }
  if (attrs.cdigits !== undefined) {
    opts.chineseDigits = attrs.cdigits === 'true' || attrs.cdigits === '1';
  }
  if (attrs.crot90 !== undefined) {
    opts.chineseRotate90 = attrs.crot90 !== 'false' && attrs.crot90 !== '0';
  }
  if (attrs.dicemode) {
    const dm = attrs.dicemode.toLowerCase();
    if (dm === 'origin_single' || dm === 'origin_stream' || dm === 'classic_2d6') {
      opts.diceCipherMode = dm;
    }
  }
  if (attrs.dicekey !== undefined) {
    opts.diceKey = attrs.dicekey;
  }
  if (attrs.dorakey !== undefined) {
    opts.dorabellaKey = attrs.dorakey;
  }
  if (attrs.base) {
    const b = attrs.base.toLowerCase();
    if (moduleId === 'semaphore' && (b === 'person' || b === 'pillar' || b === 'empty')) {
      opts.semaphoreBase = b;
    }
  }
  if (attrs.nummarkers !== undefined) {
    opts.semaphoreNumeralMarkers = attrs.nummarkers !== 'false' && attrs.nummarkers !== '0';
  }
  if (attrs.flags) {
    const fl = attrs.flags.toLowerCase();
    if (fl === 'word_end' || fl === 'none' || fl === 'all' || fl === 'preserve') {
      opts.dancingMenFlagMode = fl;
    }
  }
  if (attrs.font) {
    const f = attrs.font.toLowerCase();
    if (moduleId === 'tengwar' || moduleId === 'noir_parler') {
      opts.tengwarFont = f as EncodeOptions['tengwarFont'];
    } else if (moduleId === 'cirth') {
      opts.cirthFont = f as EncodeOptions['cirthFont'];
    } else if (moduleId === 'moon_runes') {
      opts.moonRunesFont = f as EncodeOptions['moonRunesFont'];
    } else if (moduleId === 'runes_futhark') {
      opts.runesFont = f as EncodeOptions['runesFont'];
    } else if (moduleId === 'ogham') {
      opts.oghamFont = f as EncodeOptions['oghamFont'];
    } else if (moduleId === 'braille') {
      opts.brailleFont = f as EncodeOptions['brailleFont'];
    } else if (moduleId === 'alphabet_grec') {
      opts.greekFont = f as EncodeOptions['greekFont'];
    } else if (MODULE_INFO_MAP[moduleId]?.hasCustomFont) {
      opts.fontVariant = f;
    } else {
      opts.cipherFont = f as EncodeOptions['cipherFont'];
    }
  }
  if (attrs.sep === 'slash_double' || attrs.sep === 'space_slash') {
    opts.morseSeparatorMode = attrs.sep;
  }
  if (attrs.dot !== undefined) opts.morseDot = attrs.dot;
  if (attrs.dash !== undefined) opts.morseDash = attrs.dash;
  if (attrs.lsep !== undefined) opts.morseLetterSep = attrs.lsep;
  if (attrs.wsep !== undefined) opts.morseWordSep = attrs.wsep;
  if (attrs.t9sep === 'zero' || attrs.t9sep === 'slash') {
    opts.t9WordSeparator = attrs.t9sep;
  }
  if (attrs.tap === 'dots' || attrs.tap === 'numbers') {
    opts.tapFormat = attrs.tap;
  }
  if (attrs.runesep === 'dot' || attrs.runesep === 'space') {
    opts.runeSeparator = attrs.runesep;
  }
  if (attrs.cirthsep === 'dot' || attrs.cirthsep === 'colon' || attrs.cirthsep === 'space') {
    opts.cirthSeparator = attrs.cirthsep;
  }
  if (attrs.rails !== undefined) opts.rails = parseInt(attrs.rails, 10) || 3;
  if (attrs.faces !== undefined) opts.faces = parseInt(attrs.faces, 10) || 4;
  if (attrs.period !== undefined) opts.period = parseInt(attrs.period, 10) || 5;
  if (attrs.a !== undefined) opts.affineA = parseInt(attrs.a, 10) || 5;
  if (attrs.b !== undefined) opts.affineB = parseInt(attrs.b, 10) || 8;
  if (attrs.preservespaces !== undefined) {
    opts.preserveSpaces = attrs.preservespaces === 'true' || attrs.preservespaces === '1';
  }
  if (attrs.oghamfeathers !== undefined) {
    opts.oghamFeathers = attrs.oghamfeathers !== 'false' && attrs.oghamfeathers !== '0';
  }
  if (attrs.braillenum !== undefined) {
    opts.brailleNumericPrefix = attrs.braillenum !== 'false' && attrs.braillenum !== '0';
  }
  if (attrs.brailleaccents !== undefined) {
    opts.brailleFrenchAccents = attrs.brailleaccents !== 'false' && attrs.brailleaccents !== '0';
  }
  if (attrs.case) {
    const c = attrs.case.toLowerCase();
    if (c === 'lowercase' || c === 'uppercase' || c === 'preserve') opts.wizpenCase = c;
    if (c === 'upper' || c === 'lower') opts.greekCase = c;
  }
  if (attrs.spacing) {
    const sp = attrs.spacing.toLowerCase();
    if (sp === 'compact' || sp === 'expanded') opts.wizpenSpacing = sp;
  }
  if (attrs.style) {
    const s = attrs.style.toLowerCase();
    if (
      moduleId === 'semaphore' &&
      (s === 'regular' || s === 'bold' || s === 'slanted' || s === 'bold_slanted' || s === 'mono')
    ) {
      opts.semaphoreStyle = s;
    } else if (
      moduleId === 'klingon_piqad' &&
      (s === 'hasta' || s === 'mandel' || s === 'vahbo')
    ) {
      opts.klingonStyle = s;
    } else if (
      moduleId === 'aurebesh' &&
      (s === 'standard' || s === 'condensed')
    ) {
      opts.aurebeshStyle = s;
    } else if (
      moduleId === 'sheikah_botw' &&
      (s === 'regular' || s === 'bold')
    ) {
      opts.sheikahStyle = s;
    } else if (
      moduleId === 'hylian_tp' &&
      (s === 'gcn_regular' || s === 'gcn_bold' || s === 'wii_regular' || s === 'wii_bold')
    ) {
      opts.hylianTpStyle = s;
    } else if (s === 'font' || s === 'wizpen') {
      opts.wizpenMode = 'font';
    }
  }
  if (attrs.digraphs !== undefined && moduleId === 'aurebesh') {
    opts.aurebeshDigraphs = attrs.digraphs !== 'false' && attrs.digraphs !== '0';
  }
  if (attrs.showlabels !== undefined) {
    opts.showSvgLabels = attrs.showlabels === 'true' || attrs.showlabels === '1';
  }
  if (attrs.view === 'solution') {
    opts.viewSolution = true;
  }
  if (attrs.guide === 'space' || attrs.guide === 'underline' || attrs.guide === 'dashed' || attrs.guide === 'none') {
    opts.decodeGuide = attrs.guide;
  }
  if (attrs.romandigits !== undefined) {
    opts.romanDigits = attrs.romandigits === 'true' || attrs.romandigits === '1';
  }
  if (attrs.complement) {
    opts.complementModuleId = attrs.complement;
  }
  if (
    attrs.transpositionmode === 'word_reverse' ||
    attrs.transpositionmode === 'global_reverse' ||
    attrs.transpositionmode === 'pair_swap'
  ) {
    opts.transpositionMode = attrs.transpositionmode;
  }
  if (
    attrs.routepattern === 'columns' ||
    attrs.routepattern === 'snake' ||
    attrs.routepattern === 'diagonal' ||
    attrs.routepattern === 'spiral_cw' ||
    attrs.routepattern === 'snake_vert' ||
    attrs.routepattern === 'diag_tr'
  ) {
    opts.routePattern = attrs.routepattern;
  }
  if (attrs.spiralmode === 'inward' || attrs.spiralmode === 'outward') {
    opts.spiralMode = attrs.spiralmode;
  }
  if (attrs.keyboardlayout === 'azerty' || attrs.keyboardlayout === 'qwerty') {
    opts.keyboardLayout = attrs.keyboardlayout;
  }
  if (attrs.pipeline !== undefined) opts.pipeline = attrs.pipeline;
  if (attrs.booktext !== undefined) opts.bookText = attrs.booktext;
  if (attrs.precision !== undefined) opts.precision = attrs.precision;
  if (attrs.utmformat === 'mgrs' || attrs.utmformat === 'utm') {
    opts.utmFormat = attrs.utmformat;
  }
  const paceAttr = attrs.pacelengthcm ?? attrs.pacelength;
  if (paceAttr !== undefined && !Number.isNaN(Number(paceAttr))) {
    opts.paceLengthCm = Number(paceAttr);
  }
  const walkAttr = attrs.walkspeedkmh ?? attrs.walkspeed;
  if (walkAttr !== undefined && !Number.isNaN(Number(walkAttr))) {
    opts.walkSpeedKmh = Number(walkAttr);
  }
  if (attrs.starttime !== undefined) opts.startTime = attrs.starttime;
  if (attrs.refpoint !== undefined) opts.refPoint = attrs.refpoint;
  if (moduleId === 'langues_sennaar') {
    const rawLang = (attrs.sennaarlanguage ?? attrs.lang ?? attrs.peuple ?? attrs.language ?? '').toLowerCase();
    if (rawLang === 'devots' || rawLang === 'dévots' || rawLang === 'devotees') {
      opts.sennaarLanguage = 'devotees';
    } else if (rawLang === 'guerriers' || rawLang === 'warriors') {
      opts.sennaarLanguage = 'warriors';
    } else if (rawLang === 'bardes' || rawLang === 'bards') {
      opts.sennaarLanguage = 'bards';
    } else if (rawLang === 'alchimistes' || rawLang === 'alchemists') {
      opts.sennaarLanguage = 'alchemists';
    } else if (rawLang === 'ermites' || rawLang === 'reclus' || rawLang === 'anchorites') {
      opts.sennaarLanguage = 'anchorites';
    }
    const gMode = (attrs.sennaargrammarmode ?? attrs.grammar ?? '').toLowerCase();
    if (gMode === 'authentic' || gMode === 'literal') opts.sennaarGrammarMode = gMode;
    const uMode = (attrs.sennaarunknownmode ?? attrs.unknown ?? '').toLowerCase();
    if (uMode === 'badge' || uMode === 'skip') opts.sennaarUnknownMode = uMode;
    const igAttr = attrs.sennaarignorearticles ?? attrs.ignorearticles ?? attrs.ignore_articles;
    if (igAttr !== undefined) opts.sennaarIgnoreArticles = igAttr !== 'false' && igAttr !== '0';
    const shAttr = attrs.sennaarshirorekha ?? attrs.shirorekha;
    if (shAttr !== undefined) opts.sennaarShirorekha = shAttr !== 'false' && shAttr !== '0';
  }
  if (attrs.stack) {
    const parsedStack = parseCipherStackAttr(attrs.stack);
    if (parsedStack) opts.stack = parsedStack;
  }
  for (const field of MODULE_SETTINGS_MAP[moduleId] || []) {
    if (opts[field.key] !== undefined) continue;
    const rawAttr = attrs[field.key.toLowerCase()];
    if (rawAttr === undefined) continue;
    if (field.type === 'toggle') {
      opts[field.key] = rawAttr !== 'false' && rawAttr !== '0';
    } else if (field.type === 'number') {
      const n = Number(rawAttr);
      if (Number.isFinite(n)) opts[field.key] = n;
    } else {
      opts[field.key] = rawAttr;
    }
  }
  return opts;
}

export function serializeAttrMap(attrs: Record<string, string | number | boolean | undefined>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === '' || v === false) continue;
    const valStr = typeof v === 'boolean' ? 'true' : String(v);
    parts.push(`${k}="${valStr.replace(/"/g, "'")}"`);
  }
  return parts.join(' ');
}

export function parseMarkdownCipherOccurrences(raw: string): MarkdownCipherOccurrence[] {
  const results: Array<Omit<MarkdownCipherOccurrence, 'index'>> = [];
  const occupied: Array<[number, number]> = [];
  const isInsideOccupied = (start: number, end: number) =>
    occupied.some(([s, e]) => start < e && end > s);

  // 1. Scan cipher fenced codeblocks first (plain markdown ``` codeblocks allow inline cipher tags inside!)
  const fenceRegex = /```([^\n`]*)\n([\s\S]*?)```/g;
  let fm: RegExpExecArray | null;
  while ((fm = fenceRegex.exec(raw)) !== null) {
    const headerLine = (fm[1] || '').trim();
    const tokens = headerLine.split(/\s+/);
    const lowerLang = (tokens[0] || '').toLowerCase();
    const start = fm.index;
    const end = start + fm[0].length;
    if (CIPHER_TAG_SET.has(lowerLang)) {
      occupied.push([start, end]);
      const optionsStr = tokens.slice(1).join(' ');
      const moduleId = resolveTagModuleId(lowerLang, optionsStr);
      const parsedOpts = parseCipherOptions(moduleId, optionsStr);
      if ((lowerLang === 'samourai' || lowerLang === 'samouraï') && !parsedOpts.chineseVariant) {
        parsedOpts.chineseVariant = 'samourai';
      }
      if (moduleId === 'langues_sennaar' && !parsedOpts.sennaarLanguage) {
        if (lowerLang === 'devots') parsedOpts.sennaarLanguage = 'devotees';
        else if (lowerLang === 'guerriers') parsedOpts.sennaarLanguage = 'warriors';
        else if (lowerLang === 'bardes') parsedOpts.sennaarLanguage = 'bards';
        else if (lowerLang === 'alchimistes') parsedOpts.sennaarLanguage = 'alchemists';
        else if (lowerLang === 'ermites' || lowerLang === 'reclus') parsedOpts.sennaarLanguage = 'anchorites';
      }
      results.push({
        kind: 'fence',
        tag: lowerLang,
        moduleId,
        optionsStr,
        inner: fm[2],
        start,
        end,
        parsedOpts,
      });
    }
  }

  // 2. Scan inline BBCode & XML tags in left-to-right order
  const inlineRegex = new RegExp(
    `\\[(${CIPHER_TAGS_PATTERN})(?:\\s+([^\\]]*))?\\]([\\s\\S]*?)\\[\\/\\1\\]|<(${CIPHER_TAGS_PATTERN})(?:\\s+([^>]*))?>([\\s\\S]*?)<\\/\\4>`,
    'gi',
  );
  let im: RegExpExecArray | null;
  while ((im = inlineRegex.exec(raw)) !== null) {
    const start = im.index;
    const end = start + im[0].length;
    if (isInsideOccupied(start, end)) continue;
    occupied.push([start, end]);

    const isBb = Boolean(im[1]);
    const tag = (isBb ? im[1] : im[4]).toLowerCase();
    const optionsStr = (isBb ? im[2] : im[5]) || '';
    const inner = isBb ? im[3] : im[6];
    const moduleId = resolveTagModuleId(tag, optionsStr);
    const parsedOpts = parseCipherOptions(moduleId, optionsStr);
    if ((tag === 'samourai' || tag === 'samouraï') && !parsedOpts.chineseVariant) {
      parsedOpts.chineseVariant = 'samourai';
    }
    if (moduleId === 'langues_sennaar' && !parsedOpts.sennaarLanguage) {
      if (tag === 'devots') parsedOpts.sennaarLanguage = 'devotees';
      else if (tag === 'guerriers') parsedOpts.sennaarLanguage = 'warriors';
      else if (tag === 'bardes') parsedOpts.sennaarLanguage = 'bards';
      else if (tag === 'alchimistes') parsedOpts.sennaarLanguage = 'alchemists';
      else if (tag === 'ermites' || tag === 'reclus') parsedOpts.sennaarLanguage = 'anchorites';
    }
    results.push({
      kind: isBb ? 'bb' : 'xml',
      tag,
      moduleId,
      optionsStr,
      inner,
      start,
      end,
      parsedOpts,
    });
  }

  results.sort((a, b) => a.start - b.start);
  return results.map((r, index) => ({ ...r, index }));
}

export function occurrenceToSettingsValues(occ: MarkdownCipherOccurrence): ModuleSettingsValues {
  const o = occ.parsedOpts;
  const pluginDefaults: ModuleSettingsValues = {};
  for (const field of MODULE_SETTINGS_MAP[occ.moduleId] || []) {
    const raw = o[field.key];
    pluginDefaults[field.key] =
      raw !== undefined && (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean')
        ? raw
        : field.defaultValue;
  }
  const effectiveKey =
    o.key ??
    (pluginDefaults.key !== undefined
      ? String(pluginDefaults.key)
      : occ.moduleId === 'vigenere'
        ? 'MOUSTACHE'
        : '');
  const morseMode = o.morseMode === 'symbols' ? 'custom' : (o.morseMode ?? 'custom');
  return {
    ...pluginDefaults,
    key: effectiveKey,
    offset:
      o.offset ??
      (pluginDefaults.offset !== undefined
        ? Number(pluginDefaults.offset)
        : occ.moduleId === 'avocat'
          ? 10
          : occ.moduleId === 'cassis'
            ? 21
            : occ.moduleId === 'cesar_numerique'
              ? 3
              : 13),
    morseMode,
    morseSeparatorMode: o.morseSeparatorMode ?? 'slash_double',
    morseDot: o.morseDot ?? (morseMode === 'ascii' ? '.' : '·'),
    morseDash: o.morseDash ?? (morseMode === 'ascii' ? '-' : '−'),
    morseLetterSep:
      o.morseLetterSep ?? (o.morseSeparatorMode === 'space_slash' ? ' ' : ' / '),
    morseWordSep:
      o.morseWordSep ?? (o.morseSeparatorMode === 'space_slash' ? ' / ' : ' // '),
    polybeVariant: o.polybeVariant ?? '6x6',
    maritimeMode: o.maritimeMode ?? 'svg',
    templierMode: o.templierMode ?? 'svg',
    pigpenMode: o.pigpenMode ?? 'svg',
    drapeauxMode: o.drapeauxMode ?? 'svg',
    semaphoreMode: o.semaphoreMode ?? 'svg',
    semaphoreBase: o.semaphoreBase ?? 'person',
    semaphoreStyle: o.semaphoreStyle ?? 'regular',
    semaphoreNumeralMarkers: o.semaphoreNumeralMarkers ?? true,
    dancingMenMode: o.dancingMenMode ?? 'svg',
    dancingMenFlagMode: o.dancingMenFlagMode ?? 'word_end',
    diceCipherMode: o.diceCipherMode ?? 'origin_single',
    diceKey: o.diceKey ?? '1,1,1,1,1',
    diceRenderStyle: o.diceRenderStyle ?? 'svg',
    dorabellaMode: o.dorabellaMode ?? 'svg',
    dorabellaVariant: o.dorabellaVariant ?? 'direct',
    dorabellaKey: o.dorabellaKey ?? 'DORABELLA',
    fontanaMode: o.fontanaMode ?? 'svg',
    fontanaLatinEquiv: o.fontanaLatinEquiv ?? true,
    mandalorianMode: o.mandalorianMode ?? 'svg',
    hexahueMode: o.hexahueMode ?? 'svg',
    hexahueSpaceStyle: o.hexahueSpaceStyle ?? 'black',
    klingonMode: o.klingonMode ?? 'svg',
    klingonStyle: o.klingonStyle ?? 'hasta',
    aurebeshMode: o.aurebeshMode ?? 'svg',
    aurebeshStyle: o.aurebeshStyle ?? 'standard',
    aurebeshDigraphs: o.aurebeshDigraphs ?? true,
    tradeCodeMode: o.tradeCodeMode ?? 'svg',
    gnommishMode: o.gnommishMode ?? 'svg',
    deadspaceMode: o.deadspaceMode ?? 'svg',
    gerudoMode: o.gerudoMode ?? 'svg',
    sheikahMode: o.sheikahMode ?? 'svg',
    sheikahStyle: o.sheikahStyle ?? 'regular',
    hylianBotwMode: o.hylianBotwMode ?? 'svg',
    hylianSsMode: o.hylianSsMode ?? 'svg',
    hylianTpMode: o.hylianTpMode ?? 'svg',
    hylianTpStyle: o.hylianTpStyle ?? 'gcn_regular',
    hylianWwMode: o.hylianWwMode ?? 'svg',
    hylian64Mode: o.hylian64Mode ?? 'svg',
    chineseVariant: o.chineseVariant ?? 'classic',
    chineseDigits: o.chineseDigits ?? false,
    chineseRotate90: o.chineseRotate90 ?? false,
    mapCipherMode: o.mapCipherMode ?? 'svg',
    verticalStyle: o.verticalStyle ?? 'courbes',
    verticalDirection: o.verticalDirection ?? 'rows_bottom_up',
    verticalRotationMode:
      o.verticalRotationMode ??
      (o.verticalVariableRotation === true ? 'alternating_line' : 'fixed_90'),
    verticalStrokeWidth: o.verticalStrokeWidth ?? 2.0,
    verticalHandwritten: o.verticalHandwritten ?? 65,
    verticalCurveRadius: o.verticalCurveRadius ?? 75,
    verticalWearGaps: o.verticalWearGaps ?? 35,
    verticalMaxRows: (() => {
      const n = Number(o.verticalMaxRows);
      return Number.isFinite(n) && n > 0 ? n : 0;
    })(),
    verticalRuledLines: o.verticalRuledLines ?? false,
    verticalMode: o.verticalMode ?? 'svg',
    wizpenCase: o.wizpenCase ?? 'lowercase',
    wizpenSpacing: o.wizpenSpacing ?? 'compact',
    wizpenMode: o.wizpenMode ?? 'svg',
    variant: o.variant ?? pluginDefaults.variant ?? 'base64',
    t9WordSeparator: o.t9WordSeparator ?? 'zero',
    tapFormat: o.tapFormat ?? 'dots',
    faces: o.faces ?? (pluginDefaults.faces !== undefined ? Number(pluginDefaults.faces) : 4),
    rails: o.rails ?? (pluginDefaults.rails !== undefined ? Number(pluginDefaults.rails) : 3),
    period: o.period ?? (pluginDefaults.period !== undefined ? Number(pluginDefaults.period) : 5),
    preserveSpaces: o.preserveSpaces ?? pluginDefaults.preserveSpaces ?? false,
    affineA: o.affineA ?? (pluginDefaults.affineA !== undefined ? Number(pluginDefaults.affineA) : 5),
    affineB: o.affineB ?? (pluginDefaults.affineB !== undefined ? Number(pluginDefaults.affineB) : 8),
    showSvgLabels: o.showSvgLabels ?? false,
    runesMode: o.runesMode ?? 'reversible',
    runeSeparator: o.runeSeparator ?? 'dot',
    oghamMode: o.oghamMode ?? 'reversible',
    oghamFeathers: o.oghamFeathers ?? true,
    brailleNumericPrefix: o.brailleNumericPrefix ?? true,
    brailleFrenchAccents: o.brailleFrenchAccents ?? true,
    greekMode: o.greekMode ?? 'reversible',
    greekCase: o.greekCase ?? 'upper',
    greekFont: o.greekFont ?? 'ui',
    tengwarMode: o.tengwarMode ?? 'french_general',
    tengwarFont: o.tengwarFont ?? (occ.moduleId === 'noir_parler' ? 'svg_ring' : 'svg'),
    noirParlerMode: o.noirParlerMode ?? 'black_speech',
    cirthMode: o.cirthMode ?? 'angerthas_erebor',
    cirthFont: o.cirthFont ?? 'svg',
    cirthSeparator: o.cirthSeparator ?? 'dot',
    moonRuneMode: o.moonRuneMode ?? 'hobbit_phonetic',
    moonRunesFont: o.moonRunesFont ?? 'babelstone_runic',
    runesFont: o.runesFont ?? 'noto_runic',
    oghamFont: o.oghamFont ?? 'noto_ogham',
    brailleFont: o.brailleFont ?? 'noto_symbols2',
    cipherFont: o.cipherFont ?? 'default',
    romanDigits: o.romanDigits ?? false,
    complementModuleId: o.complementModuleId ?? '',
    decodeGuide: o.decodeGuide ?? 'none',
    transpositionMode: o.transpositionMode ?? pluginDefaults.transpositionMode ?? 'word_reverse',
    routePattern:
      o.routePattern ??
      pluginDefaults.routePattern ??
      (occ.moduleId === 'grid_transposition' ? 'columns' : 'spiral_cw'),
    spiralMode: o.spiralMode ?? pluginDefaults.spiralMode ?? 'inward',
    keyboardLayout: o.keyboardLayout ?? pluginDefaults.keyboardLayout ?? 'azerty',
    pipeline: o.pipeline ?? pluginDefaults.pipeline ?? 'cesar:+3 | atbash',
    bookText: o.bookText ?? pluginDefaults.bookText ?? '',
    precision: o.precision ?? pluginDefaults.precision ?? (occ.moduleId === 'plus_codes' ? '10' : '5'),
    utmFormat: o.utmFormat ?? 'mgrs',
    paceLengthCm: o.paceLengthCm ?? 145,
    walkSpeedKmh: o.walkSpeedKmh ?? 4,
    startTime: o.startTime ?? '08:30',
    refPoint: o.refPoint ?? '48.8566, 2.3522',
  };
}

export const OCC_KEY_TO_ATTR: Record<string, string> = {
  key: 'key',
  offset: 'offset',
  morseMode: 'mode',
  morseSeparatorMode: 'sep',
  morseDot: 'dot',
  morseDash: 'dash',
  morseLetterSep: 'lsep',
  morseWordSep: 'wsep',
  polybeVariant: 'variant',
  maritimeMode: 'mode',
  templierMode: 'mode',
  pigpenMode: 'mode',
  drapeauxMode: 'mode',
  semaphoreMode: 'mode',
  semaphoreBase: 'base',
  semaphoreStyle: 'style',
  semaphoreNumeralMarkers: 'nummarkers',
  dancingMenMode: 'mode',
  dancingMenFlagMode: 'flags',
  diceCipherMode: 'dicemode',
  diceKey: 'dicekey',
  diceRenderStyle: 'mode',
  dorabellaMode: 'mode',
  dorabellaVariant: 'variant',
  dorabellaKey: 'dorakey',
  fontanaMode: 'mode',
  fontanaLatinEquiv: 'latinequiv',
  mandalorianMode: 'mode',
  hexahueMode: 'mode',
  hexahueSpaceStyle: 'spacestyle',
  klingonMode: 'mode',
  klingonStyle: 'style',
  aurebeshMode: 'mode',
  aurebeshStyle: 'style',
  aurebeshDigraphs: 'digraphs',
  tradeCodeMode: 'mode',
  gnommishMode: 'mode',
  deadspaceMode: 'mode',
  gerudoMode: 'mode',
  sheikahMode: 'mode',
  sheikahStyle: 'style',
  hylianBotwMode: 'mode',
  hylianSsMode: 'mode',
  hylianTpMode: 'mode',
  hylianTpStyle: 'style',
  hylianWwMode: 'mode',
  hylian64Mode: 'mode',
  chineseVariant: 'cvariant',
  chineseDigits: 'cdigits',
  chineseRotate90: 'crot90',
  mapCipherMode: 'mode',
  verticalStyle: 'vstyle',
  verticalDirection: 'vdir',
  verticalRotationMode: 'vrotmode',
  verticalVariableRotation: 'vrot',
  verticalStrokeWidth: 'vsw',
  verticalHandwritten: 'vhw',
  verticalCurveRadius: 'vrad',
  verticalWearGaps: 'vgaps',
  verticalMaxRows: 'vmaxrows',
  verticalRuledLines: 'vruled',
  verticalMode: 'mode',
  wizpenCase: 'case',
  wizpenSpacing: 'spacing',
  wizpenMode: 'mode',
  variant: 'variant',
  t9WordSeparator: 't9sep',
  tapFormat: 'tap',
  faces: 'faces',
  rails: 'rails',
  period: 'period',
  preserveSpaces: 'preservespaces',
  affineA: 'a',
  affineB: 'b',
  showSvgLabels: 'showlabels',
  runesMode: 'mode',
  runeSeparator: 'runesep',
  oghamMode: 'mode',
  oghamFeathers: 'oghamfeathers',
  brailleNumericPrefix: 'braillenum',
  brailleFrenchAccents: 'brailleaccents',
  greekMode: 'mode',
  greekCase: 'case',
  greekFont: 'font',
  tengwarMode: 'mode',
  tengwarFont: 'font',
  noirParlerMode: 'mode',
  cirthMode: 'mode',
  cirthFont: 'font',
  cirthSeparator: 'cirthsep',
  moonRuneMode: 'mode',
  moonRunesFont: 'font',
  runesFont: 'font',
  oghamFont: 'font',
  brailleFont: 'font',
  cipherFont: 'font',
  romanDigits: 'romandigits',
  complementModuleId: 'complement',
  decodeGuide: 'guide',
  transpositionMode: 'transpositionmode',
  routePattern: 'routepattern',
  spiralMode: 'spiralmode',
  keyboardLayout: 'keyboardlayout',
  pipeline: 'pipeline',
  bookText: 'booktext',
  precision: 'precision',
  utmFormat: 'utmformat',
  paceLengthCm: 'pacelengthcm',
  walkSpeedKmh: 'walkspeedkmh',
  startTime: 'starttime',
  refPoint: 'refpoint',
  renderMode: 'mode',
  fontVariant: 'font',
};

export function buildOccurrenceAttrPatch(
  patch: Record<string, string | number | boolean>,
): Record<string, string | number | boolean | undefined> {
  const attrs: Record<string, string | number | boolean | undefined> = {};
  for (const [k, v] of Object.entries(patch)) {
    const attrName = OCC_KEY_TO_ATTR[k] || k.toLowerCase();
    const keepEmptySep = attrName === 'lsep' || attrName === 'wsep';
    attrs[attrName] =
      typeof v === 'boolean'
        ? v
          ? 'true'
          : 'false'
        : (v === '' && !keepEmptySep) ||
            (attrName === 'guide' && v === 'none') ||
            (attrName === 'vmaxrows' && !(Number(v) > 0))
          ? undefined
          : v;
  }
  return attrs;
}

export function applyOccurrenceSettingsBatch(
  raw: string,
  occIndex: number,
  patch: Record<string, string | number | boolean>,
): string {
  const enriched = { ...patch };
  if (enriched.morseMode === 'unicode') {
    enriched.morseDot ??= '·';
    enriched.morseDash ??= '−';
  } else if (enriched.morseMode === 'ascii') {
    enriched.morseDot ??= '.';
    enriched.morseDash ??= '-';
  } else if (
    (enriched.morseDot !== undefined || enriched.morseDash !== undefined) &&
    enriched.morseMode === undefined
  ) {
    enriched.morseMode = 'custom';
  }
  return updateMarkdownCipherOccurrence(raw, occIndex, (occ) => {
    const attrPatch = buildOccurrenceAttrPatch(enriched);
    const existingStack = occ.parsedOpts.stack;
    if (existingStack && existingStack.length >= 2) {
      const updated = normalizeCipherStackOrdering(existingStack);
      const lastIdx = updated.length - 1;
      if (lastIdx >= 0) {
        updated[lastIdx] = {
          ...updated[lastIdx],
          moduleId: occ.moduleId,
          options: { ...(updated[lastIdx].options ?? {}), ...enriched } as EncodeOptions,
        };
        const stackStr = serializeCipherStackAttr(updated);
        if (stackStr) attrPatch.stack = stackStr;
      }
    }
    return { attrs: attrPatch };
  });
}

export function applyOccurrenceSettingPatch(
  raw: string,
  occIndex: number,
  key: string,
  value: string | number | boolean,
): string {
  return applyOccurrenceSettingsBatch(raw, occIndex, { [key]: value });
}

export function applyOccurrenceStackUpdate(
  raw: string,
  occIndex: number,
  nextSteps: CipherStackStepInput[],
): string {
  const normalized = normalizeCipherStackOrdering(nextSteps);
  if (normalized.length === 0) {
    return updateMarkdownCipherOccurrence(raw, occIndex, () => ({ unwrapToPlain: true }));
  }
  const last = normalized[normalized.length - 1];
  return updateMarkdownCipherOccurrence(raw, occIndex, (occ) => {
    const preservedView = occ.parsedOpts.viewSolution ? { view: 'solution' as const } : {};
    const preservedGuide =
      occ.parsedOpts.decodeGuide && occ.parsedOpts.decodeGuide !== 'none'
        ? { guide: occ.parsedOpts.decodeGuide }
        : {};
    const stepPatch: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(last.options ?? {})) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        stepPatch[k] = v;
      }
    }
    const attrs = buildOccurrenceAttrPatch(stepPatch);
    const stackStr = serializeCipherStackAttr(normalized);
    if (stackStr) attrs.stack = stackStr;
    return {
      moduleId: last.moduleId,
      attrs: { ...attrs, ...preservedGuide, ...preservedView },
    };
  });
}

export function updateMarkdownCipherOccurrence(
  raw: string,
  occIndex: number,
  updater: (occ: MarkdownCipherOccurrence) => {
    moduleId?: ImplementedModuleId;
    inner?: string;
    attrs?: Record<string, string | number | boolean | undefined>;
    unwrapToPlain?: boolean;
  },
): string {
  const all = parseMarkdownCipherOccurrences(raw);
  const occ = all[occIndex];
  if (!occ) return raw;

  const patch = updater(occ);
  if (patch.unwrapToPlain) {
    return raw.slice(0, occ.start) + (patch.inner ?? occ.inner) + raw.slice(occ.end);
  }

  const nextModuleId = patch.moduleId ?? occ.moduleId;
  const nextTag = patch.moduleId ? patch.moduleId : occ.tag;
  const nextInner = patch.inner ?? occ.inner;

  const currentAttrs: Record<string, string | number | boolean | undefined> =
    patch.moduleId && patch.moduleId !== occ.moduleId
      ? patch.moduleId === 'vigenere'
        ? { key: 'MOUSTACHE' }
        : {}
      : { ...parseAttrMap(occ.optionsStr) };

  if (patch.attrs) {
    for (const [k, v] of Object.entries(patch.attrs)) {
      if (v === undefined || v === '') {
        delete currentAttrs[k.toLowerCase()];
      } else {
        currentAttrs[k.toLowerCase()] = v;
      }
    }
  }
  if (nextModuleId === 'vigenere' && !currentAttrs.key) {
    currentAttrs.key = 'MOUSTACHE';
  }

  const attrStr = serializeAttrMap(currentAttrs);
  let replacement: string;
  if (occ.kind === 'fence') {
    const header = attrStr ? `${nextTag} ${attrStr}` : nextTag;
    const body = nextInner.endsWith('\n') ? nextInner : `${nextInner}\n`;
    replacement = `\`\`\`${header}\n${body}\`\`\``;
  } else if (occ.kind === 'xml') {
    const open = attrStr ? `<${nextTag} ${attrStr}>` : `<${nextTag}>`;
    replacement = `${open}${nextInner}</${nextTag}>`;
  } else {
    const open = attrStr ? `[${nextTag} ${attrStr}]` : `[${nextTag}]`;
    replacement = `${open}${nextInner}[/${nextTag}]`;
  }

  return raw.slice(0, occ.start) + replacement + raw.slice(occ.end);
}

function resolveModuleKey(moduleId: string, parsedKey: string | undefined): string | undefined {
  if (parsedKey) return parsedKey;
  if (moduleId === 'vigenere') return 'MOUSTACHE';
  return undefined;
}

export function resolveFontClassForSegment(
  moduleId: string,
  opts: ParsedTagOptions,
  fallbackFontClass?: string,
): string {
  if (moduleId === 'morse') {
    if (opts.morseMode === 'font') return 'font-morse';
    if (opts.cipherFont === 'sans') return 'font-ui-clean';
    if (opts.cipherFont === 'serif') return 'font-editorial';
    return 'font-mono';
  }
  if (moduleId === 'maritime') {
    return opts.maritimeMode === 'font' ? 'font-maritime' : 'font-mono';
  }
  if (moduleId === 'templier') {
    return opts.templierMode === 'font' ? 'font-templier' : 'font-mono';
  }
  if (moduleId === 'wizpen') {
    if (opts.wizpenMode === 'font') {
      return opts.wizpenSpacing === 'expanded' ? 'font-wizpen-expanded' : 'font-wizpen';
    }
    return 'font-mono';
  }
  if (moduleId === 'drapeaux') {
    if (opts.cipherFont === 'mono') return 'font-mono';
    if (opts.cipherFont === 'serif') return 'font-editorial';
    return 'font-ui-clean';
  }
  if (moduleId === 'semaphore') {
    return (opts.semaphoreMode ?? 'svg') === 'font'
      ? getSemaphoreFontClass(opts.semaphoreBase ?? 'person', opts.semaphoreStyle ?? 'regular')
      : 'font-mono';
  }
  if (moduleId === 'dancing_men') {
    return (opts.dancingMenMode ?? 'svg') === 'font' ? 'font-dancing-men' : 'font-mono';
  }
  if (moduleId === 'dorabella') {
    return (opts.dorabellaMode ?? 'svg') === 'font' ? 'font-dorabella' : 'font-mono';
  }
  if (moduleId === 'dice_cipher') {
    return 'font-mono';
  }
  if (moduleId === 'fontana_cipher') {
    return 'font-mono';
  }
  if (moduleId === 'mandalorian_mandoa') {
    return (opts.mandalorianMode ?? 'svg') === 'font' ? 'font-mandalorian' : 'font-mono';
  }
  if (moduleId === 'hexahue') {
    return (opts.hexahueMode ?? 'svg') === 'font' ? 'font-hexahue' : 'font-mono';
  }
  if (moduleId === 'klingon_piqad') {
    if ((opts.klingonMode ?? 'svg') !== 'font') return 'font-mono';
    if (opts.klingonStyle === 'mandel') return 'font-klingon-mandel';
    if (opts.klingonStyle === 'vahbo') return 'font-klingon-vahbo';
    return 'font-klingon-hasta';
  }
  if (moduleId === 'aurebesh') {
    if ((opts.aurebeshMode ?? 'svg') !== 'font') return 'font-mono';
    return opts.aurebeshStyle === 'condensed' ? 'font-aurebesh-condensed' : 'font-aurebesh';
  }
  if (moduleId === 'star_wars_trade_code') {
    return (opts.tradeCodeMode ?? 'svg') === 'font' ? 'font-trade-code' : 'font-mono';
  }
  if (moduleId === 'gnommish') {
    return (opts.gnommishMode ?? 'svg') === 'font' ? 'font-gnommish' : 'font-mono';
  }
  if (moduleId === 'deadspace') {
    return (opts.deadspaceMode ?? 'svg') === 'font' ? 'font-deadspace' : 'font-mono';
  }
  if (moduleId === 'gerudo') {
    return (opts.gerudoMode ?? 'svg') === 'font' ? 'font-gerudo' : 'font-mono';
  }
  if (moduleId === 'sheikah_botw') {
    if ((opts.sheikahMode ?? 'svg') !== 'font') return 'font-mono';
    return opts.sheikahStyle === 'bold' ? 'font-sheikah-bold' : 'font-sheikah';
  }
  if (moduleId === 'hylian_botw') {
    return (opts.hylianBotwMode ?? 'svg') === 'font' ? 'font-hylian-botw' : 'font-mono';
  }
  if (moduleId === 'hylian_ss') {
    return (opts.hylianSsMode ?? 'svg') === 'font' ? 'font-hylian-ss' : 'font-mono';
  }
  if (moduleId === 'hylian_tp') {
    if ((opts.hylianTpMode ?? 'svg') !== 'font') return 'font-mono';
    if (opts.hylianTpStyle === 'gcn_bold') return 'font-hylian-tp-gcn-bold';
    if (opts.hylianTpStyle === 'wii_regular') return 'font-hylian-tp-wii';
    if (opts.hylianTpStyle === 'wii_bold') return 'font-hylian-tp-wii-bold';
    return 'font-hylian-tp-gcn';
  }
  if (moduleId === 'hylian_ww') {
    return (opts.hylianWwMode ?? 'svg') === 'font' ? 'font-hylian-ww' : 'font-mono';
  }
  if (moduleId === 'hylian_64') {
    return (opts.hylian64Mode ?? 'svg') === 'font' ? 'font-hylian-64' : 'font-mono';
  }
  if (moduleId === 'map_cipher') {
    return 'font-mono';
  }
  if (moduleId === 'codage_vertical') {
    if ((opts.verticalMode ?? 'svg') !== 'font') return 'font-mono';
    return opts.verticalStyle === 'droit' ? 'font-codage-vertical-droit' : 'font-codage-vertical';
  }
  if (moduleId === 'tengwar') {
    return getTengwarFontCssClass(opts.tengwarFont ?? 'svg') || 'font-mono';
  }
  if (moduleId === 'noir_parler') {
    return getTengwarFontCssClass(opts.tengwarFont ?? 'svg_ring') || 'font-mono';
  }
  if (moduleId === 'cirth') {
    return CIRTH_FONT_CLASS_MAP[opts.cirthFont ?? 'svg'] || 'font-mono';
  }
  if (moduleId === 'moon_runes') {
    const f = opts.moonRunesFont ?? 'babelstone_runic';
    return f === 'noto_runic'
      ? 'font-runes-noto'
      : f === 'system_mono'
        ? 'font-mono'
        : 'font-runes-babelstone';
  }
  if (moduleId === 'runes_futhark') {
    const f = opts.runesFont ?? 'noto_runic';
    return f === 'babelstone_runic'
      ? 'font-runes-babelstone'
      : f === 'system_mono'
        ? 'font-mono'
        : 'font-runes-noto';
  }
  if (moduleId === 'ogham') {
    return opts.oghamFont === 'system_mono' ? 'font-mono' : 'font-ogham';
  }
  if (moduleId === 'braille') {
    return opts.brailleFont === 'system_mono' ? 'font-mono' : 'font-braille-symbols2';
  }
  if (moduleId === 'alphabet_grec') {
    if (opts.greekFont === 'serif') return 'font-editorial';
    if (opts.greekFont === 'mono') return 'font-mono';
    return 'font-ui-clean';
  }
  const pluginFontCls = resolvePluginFontClass(moduleId, opts);
  if (pluginFontCls && (!opts.cipherFont || opts.cipherFont === 'default')) {
    return pluginFontCls;
  }
  if (opts.cipherFont && opts.cipherFont !== 'default') {
    if (opts.cipherFont === 'mono') return 'font-mono';
    if (opts.cipherFont === 'sans') return 'font-ui-clean';
    if (opts.cipherFont === 'serif') return 'font-editorial';
  }
  return fallbackFontClass || 'font-ui-clean';
}

function formatEncodedTextHtml(text: string): string {
  if (!text.includes('\u2060')) {
    if (text.length > 160 || text.includes('\n')) {
      return text
        .split('\n')
        .map((line) =>
          line
            .split(/(\S+\s*)/g)
            .filter(Boolean)
            .map(
              (tok) =>
                `<span data-sr-page-subitem="true" style="display:inline-block;white-space:pre-wrap">${escapeHtml(tok)}</span>`,
            )
            .join(''),
        )
        .join('<br />');
    }
    return escapeHtml(text);
  }
  return text
    .split(/(\u2060[^\u200B]+\u200B)/g)
    .map((part) => {
      if (part.startsWith('\u2060') && part.endsWith('\u200B')) {
        const inner = part.slice(1, -1);
        return `<span class="sr-roman-digit">${escapeHtml(inner)}</span>`;
      }
      return escapeHtml(part);
    })
    .join('');
}

export function renderEncodedOccurrenceHtml(
  moduleId: string,
  inner: string,
  opts: ParsedTagOptions,
): string {
  const effectiveKey = resolveModuleKey(moduleId, opts.key);
  const fullOpts: EncodeOptions = { ...opts, key: effectiveKey };
  const stackSteps = opts.stack && opts.stack.length > 1 ? opts.stack : null;
  const stackRes = stackSteps ? encodeCipherStack(inner, stackSteps, fullOpts) : null;
  const effectiveModId = stackRes ? stackRes.finalModuleId : moduleId;
  const effectiveRenderOpts = stackRes ? stackRes.finalOptions : fullOpts;
  const hybrid = stackRes
    ? stackRes.hybrid
    : encodeHybridSegments(moduleId, opts.complementModuleId, inner, fullOpts);

  if (!hybrid.hasSvg && !hybrid.isHybrid) {
    return formatEncodedTextHtml(hybrid.textOutput);
  }

  const guide = effectiveRenderOpts.decodeGuide ?? 'none';
  const selfDecodeSvg =
    (effectiveModId === 'codage_vertical' && (effectiveRenderOpts.verticalMode ?? 'svg') === 'svg') ||
    (effectiveModId === 'dice_cipher' && (effectiveRenderOpts.diceRenderStyle ?? 'svg') === 'svg');
  const activeSvgGuide = guide !== 'none' && !selfDecodeSvg ? guide : 'none';
  const cellCls = activeSvgGuide !== 'none' ? `sr-decode-svg-cell-${activeSvgGuide}` : '';

  const formatFlexSpace = (sp: string) => {
    if (!sp) return '';
    if (!sp.includes('\n')) {
      return cellCls
        ? `<span class="${cellCls} sr-decode-svg-gap">${escapeHtml(sp)}</span>`
        : `<span style="white-space:pre">${escapeHtml(sp)}</span>`;
    }
    return sp
      .split('\n')
      .map((part) => {
        if (!part) return '';
        return cellCls
          ? `<span class="${cellCls} sr-decode-svg-gap">${escapeHtml(part)}</span>`
          : `<span style="white-space:pre">${escapeHtml(part)}</span>`;
      })
      .join('<span class="sr-decode-row-break"></span>');
  };

  return hybrid.segments
    .map((seg) => {
      const segInfo = MODULE_INFO_MAP[seg.moduleId];
      const lead = formatFlexSpace(seg.leadingSpace);
      const trail = formatFlexSpace(seg.trailingSpace);
      if (seg.svgItems && seg.svgItems.length > 0) {
        const itemsHtml = seg.svgItems
          .map((itemSvg) =>
            cellCls
              ? `<span class="${cellCls} max-w-full">${itemSvg}</span>`
              : `<span class="inline-flex items-center align-middle max-w-full mr-1.5 mb-1">${itemSvg}</span>`,
          )
          .join('');
        return `${lead}${itemsHtml}${trail}`;
      }
      if (seg.svg) {
        return `${lead}<span class="${cellCls ? `${cellCls} max-w-full [&>svg]:max-w-full [&>svg]:h-auto` : 'inline-flex items-center align-middle max-w-full [&>svg]:max-w-full [&>svg]:h-auto'}">${seg.svg}</span>${trail}`;
      }
      const cls = resolveFontClassForSegment(seg.moduleId, effectiveRenderOpts, segInfo?.fontClass);
      const txtGuide = cellCls ? ` ${cellCls}` : '';
      return `${lead}<span class="${cls}${txtGuide}">${formatEncodedTextHtml(seg.text)}</span>${trail}`;
    })
    .join('');
}

function protectAndTransformCiphers(
  raw: string,
  viewMode: 'participant' | 'solution',
  maxWidthPx?: number,
): { protectedText: string; placeholders: Map<string, string> } {
  const placeholders = new Map<string, string>();
  const occs = parseMarkdownCipherOccurrences(raw);

  // Build protected text in exact forward scan + preserve non-cipher codeblocks & inline code
  let out = '';
  let cursor = 0;
  let counter = 0;

  for (const occ of occs) {
    if (occ.start > cursor) {
      out += raw.slice(cursor, occ.start);
    }
    const localShowSolution = viewMode === 'solution' || Boolean(occ.parsedOpts.viewSolution);
    const info = MODULE_INFO_MAP[occ.moduleId];
    const effectiveKey = resolveModuleKey(occ.moduleId, occ.parsedOpts.key);
    const stackSteps = getOccurrenceStack(occ);
    const isStacked = stackSteps.length > 1;
    const occOpts: ParsedTagOptions =
      maxWidthPx &&
      (occ.moduleId === 'codage_vertical' ||
        occ.parsedOpts.complementModuleId === 'codage_vertical' ||
        stackSteps.some((s) => s.moduleId === 'codage_vertical'))
        ? { ...occ.parsedOpts, verticalMaxWidthPx: maxWidthPx }
        : occ.parsedOpts;

    const stackChainLabel = isStacked
      ? stackSteps
          .map((s) => (MODULE_INFO_MAP[s.moduleId]?.label || s.moduleId).split(' (')[0])
          .join(' → ')
      : info?.label || occ.tag;

    if (occ.kind === 'fence') {
      const ph = `SRCBX${counter++}END`;
      const clearTrimmed = occ.inner.trim();
      const solutionAttr =
        !localShowSolution
          ? ` data-solution="${escapeHtml(clearTrimmed)}" data-label="${escapeHtml(stackChainLabel)}"`
          : '';

      const guide = occOpts.decodeGuide;
      const guideCls =
        guide && guide !== 'none' ? ` sr-decode-${guide}` : '';
      const selfDecodeSvg =
        (occ.moduleId === 'codage_vertical' && (occOpts.verticalMode ?? 'svg') === 'svg') ||
        (occ.moduleId === 'dice_cipher' && (occOpts.diceRenderStyle ?? 'svg') === 'svg');
      const svgWrapCls =
        guide && guide !== 'none' && !selfDecodeSvg
          ? `sr-decode-svg-wrap-${guide}`
          : 'gap-1';

      let renderedSpan: string;
      if (localShowSolution) {
        renderedSpan = `<span class="cipher-inline font-ui-clean" data-cipher="plain" data-cipher-occ="${occ.index}"${solutionAttr}>${escapeHtml(clearTrimmed)}</span>`;
      } else {
        const stackRes = isStacked
          ? encodeCipherStack(clearTrimmed, stackSteps, { ...occOpts, key: effectiveKey })
          : null;
        const hybrid = stackRes
          ? stackRes.hybrid
          : encodeHybridSegments(occ.moduleId, occOpts.complementModuleId, clearTrimmed, {
              ...occOpts,
              key: effectiveKey,
            });
        const effMod = stackRes ? stackRes.finalModuleId : occ.moduleId;
        const effOpts = stackRes ? stackRes.finalOptions : occOpts;
        const effInfo = MODULE_INFO_MAP[effMod];
        if (hybrid.hasSvg || hybrid.isHybrid) {
          const innerHtml = renderEncodedOccurrenceHtml(occ.moduleId, clearTrimmed, {
            ...occOpts,
            stack: isStacked ? stackSteps : undefined,
          });
          renderedSpan = `<span class="cipher-inline inline-flex flex-wrap items-center align-middle ${svgWrapCls}" data-cipher="${effMod}" data-cipher-occ="${occ.index}"${solutionAttr}>${innerHtml}</span>`;
        } else {
          const fontCls = resolveFontClassForSegment(effMod, effOpts, effInfo?.fontClass);
          renderedSpan = `<span class="cipher-inline ${fontCls}${guideCls}" data-cipher="${effMod}" data-cipher-occ="${occ.index}"${solutionAttr}>${formatEncodedTextHtml(hybrid.textOutput)}</span>`;
        }
      }

      placeholders.set(ph, `<div>${renderedSpan}</div>`);
      out += ph;
    } else {
      const ph = `SRPHX${counter++}END`;
      const solutionAttr =
        !localShowSolution
          ? ` data-solution="${escapeHtml(occ.inner)}" data-label="${escapeHtml(stackChainLabel)}"`
          : '';
      const guide = occ.parsedOpts.decodeGuide;
      const guideCls = guide && guide !== 'none' ? ` sr-decode-${guide}` : '';
      const selfDecodeSvg =
        (occ.moduleId === 'codage_vertical' && (occ.parsedOpts.verticalMode ?? 'svg') === 'svg') ||
        (occ.moduleId === 'dice_cipher' && (occ.parsedOpts.diceRenderStyle ?? 'svg') === 'svg');
      const svgWrapCls =
        guide && guide !== 'none' && !selfDecodeSvg
          ? `sr-decode-svg-wrap-${guide}`
          : 'gap-1';

      if (localShowSolution) {
        placeholders.set(
          ph,
          `<span class="cipher-inline font-ui-clean" data-cipher="plain" data-cipher-occ="${occ.index}"${solutionAttr}>${escapeHtml(occ.inner)}</span>`,
        );
      } else {
        const stackRes = isStacked
          ? encodeCipherStack(occ.inner, stackSteps, { ...occOpts, key: effectiveKey })
          : null;
        const hybrid = stackRes
          ? stackRes.hybrid
          : encodeHybridSegments(occ.moduleId, occOpts.complementModuleId, occ.inner, {
              ...occOpts,
              key: effectiveKey,
            });
        const effMod = stackRes ? stackRes.finalModuleId : occ.moduleId;
        const effOpts = stackRes ? stackRes.finalOptions : occOpts;
        const effInfo = MODULE_INFO_MAP[effMod];
        if (hybrid.hasSvg || hybrid.isHybrid) {
          const innerHtml = renderEncodedOccurrenceHtml(occ.moduleId, occ.inner, {
            ...occOpts,
            stack: isStacked ? stackSteps : undefined,
          });
          placeholders.set(
            ph,
            `<span class="cipher-inline inline-flex flex-wrap items-center align-middle ${svgWrapCls}" data-cipher="${effMod}" data-cipher-occ="${occ.index}"${solutionAttr}>${innerHtml}</span>`,
          );
        } else {
          const fontCls = resolveFontClassForSegment(effMod, effOpts, effInfo?.fontClass);
          placeholders.set(
            ph,
            `<span class="cipher-inline ${fontCls}${guideCls}" data-cipher="${effMod}" data-cipher-occ="${occ.index}"${solutionAttr}>${formatEncodedTextHtml(hybrid.textOutput)}</span>`,
          );
        }
      }
      out += ph;
    }
    cursor = occ.end;
  }

  if (cursor < raw.length) {
    out += raw.slice(cursor);
  }

  // Protect remaining non-cipher codeblocks & inline code (preserving cipher placeholders inside!)
  out = out.replace(/```([^\n`]*)\n([\s\S]*?)```/g, (_match, _lang, code) => {
    const ph = `SRCBX${counter++}END`;
    placeholders.set(ph, `<pre><code>${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`);
    return ph;
  });

  out = out.replace(/`([^`\n]+)`/g, (_match, code) => {
    const ph = `SRICX${counter++}END`;
    placeholders.set(ph, `<code class="inline-code">${escapeHtml(code)}</code>`);
    return ph;
  });

  // Preserve extra blank lines (3+ newlines outside codeblocks/ciphers)
  out = out.replace(/\n\n(\n+)/g, (_m, extra: string) => {
    const blanks = Array.from({ length: extra.length }, () => 'SRBLANKLINEEND').join('\n\n');
    return `\n\n${blanks}\n\n`;
  });

  return { protectedText: out, placeholders };
}

export default function MarkdownCipherRenderer({
  content,
  viewMode,
  blockSolutionOverride = false,
  onCipherContextMenu,
  onCipherClick,
}: MarkdownCipherRendererProps) {
  const [hoverTip, setHoverTip] = useState<HoverSolutionState | null>(null);
  const proseRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number | undefined>(undefined);
  const effectiveView = blockSolutionOverride ? 'solution' : viewMode;
  const tracksContainerWidth = useMemo(
    () => /codage_vertical|vertical|squareone/i.test(content),
    [content],
  );

  useLayoutEffect(() => {
    if (!tracksContainerWidth || typeof window === 'undefined') {
      setContainerWidth(undefined);
      return;
    }
    const el = proseRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 40) {
        setContainerWidth((prev) => (prev !== undefined && Math.abs(prev - w) < 2 ? prev : w));
      }
    };
    measure();
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    return () => ro?.disconnect();
  }, [tracksContainerWidth]);

  const html = useMemo(() => {
    const cacheKey = `${effectiveView}\u0000${tracksContainerWidth ? (containerWidth ?? -1) : -1}\u0000${content}`;
    const cached = readRenderCache(cacheKey);
    if (cached !== undefined) return cached;

    const { protectedText, placeholders } = protectAndTransformCiphers(
      content,
      effectiveView,
      tracksContainerWidth ? containerWidth : undefined,
    );
    let parsed = marked.parse(protectedText, { breaks: true, gfm: true }) as string;
    parsed = parsed.replace(/<p>SRBLANKLINEEND<\/p>/g, '<p class="sr-blank-line"><br /></p>');
    parsed = parsed.replace(/SRBLANKLINEEND/g, '<br />');
    // Expand codeblock/inline-code wrappers first, then cipher placeholders inside them
    placeholders.forEach((replacement, ph) => {
      if (ph.startsWith('SRCBX') || ph.startsWith('SRICX')) {
        parsed = parsed.replace(new RegExp(escapeRegExp(ph), 'g'), replacement);
      }
    });
    placeholders.forEach((replacement, ph) => {
      if (!ph.startsWith('SRCBX') && !ph.startsWith('SRICX')) {
        parsed = parsed.replace(new RegExp(escapeRegExp(ph), 'g'), replacement);
      }
    });
    const sanitized = DOMPurify.sanitize(parsed, {
      ALLOWED_TAGS: [
        'h1', 'h2', 'h3', 'h4', 'p', 'br', 'strong', 'em', 'u', 'del', 'ul', 'ol', 'li',
        'blockquote', 'hr', 'pre', 'code', 'span', 'div', 'a', 'table', 'thead',
        'tbody', 'tr', 'th', 'td',
        'svg', 'g', 'defs', 'clipPath', 'rect', 'polygon', 'path', 'circle', 'line', 'text',
      ],
      ALLOWED_ATTR: [
        'class', 'data-cipher', 'data-cipher-occ', 'data-solution', 'data-label', 'href', 'target', 'rel',
        'id', 'role', 'aria-label', 'viewBox', 'xmlns', 'transform', 'clip-path', 'd', 'points', 'x', 'y',
        'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'width', 'height', 'fill', 'fill-rule', 'stroke',
        'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-opacity',
        'fill-opacity', 'pathLength', 'text-anchor', 'dominant-baseline', 'font-size',
        'font-weight', 'font-family', 'opacity',
      ],
    });
    // Un rendu de plusieurs Mo n'est pas mis en cache pour préserver la mémoire.
    if (sanitized.length < 2_000_000) {
      writeRenderCache(cacheKey, sanitized);
    }
    return sanitized;
  }, [content, effectiveView, tracksContainerWidth, containerWidth]);

  return (
    <>
      <div
        ref={proseRef}
        className="scoutraider-prose"
        onClick={(e) => {
          if (!onCipherClick) return;
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed) return;
          const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-cipher-occ]');
          if (target) {
            const idx = Number(target.getAttribute('data-cipher-occ'));
            if (!Number.isNaN(idx)) {
              e.preventDefault();
              e.stopPropagation();
              setHoverTip(null);
              onCipherClick({ occIndex: idx, x: e.clientX, y: e.clientY });
            }
          }
        }}
        onMouseMove={(e) => {
          if (viewMode !== 'participant') {
            if (hoverTip) setHoverTip(null);
            return;
          }
          const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-solution]');
          const sol = target?.getAttribute('data-solution');
          if (sol) {
            setHoverTip({
              solution: sol,
              label: target?.getAttribute('data-label') || undefined,
              x: e.clientX,
              y: e.clientY,
            });
          } else if (hoverTip) {
            setHoverTip(null);
          }
        }}
        onMouseLeave={() => setHoverTip(null)}
        onContextMenu={(e) => {
          if (!onCipherContextMenu) return;
          const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-cipher-occ]');
          if (target) {
            const idx = Number(target.getAttribute('data-cipher-occ'));
            if (!Number.isNaN(idx)) {
              e.preventDefault();
              e.stopPropagation();
              setHoverTip(null);
              onCipherContextMenu({ occIndex: idx, x: e.clientX, y: e.clientY });
            }
          }
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <SrSolutionTooltip state={viewMode === 'participant' ? hoverTip : null} />
    </>
  );
}
