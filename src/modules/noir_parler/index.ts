/**
 * Inscription de l’Anneau / Noir Parler (Black Speech) — Standard v1.0
 * Fidèle au mode Black Speech General Use de Tolkien & BSSScribe (https://blackspeech.de/transcriber/) :
 * - Les tehtar vocaliques se placent sur la consonne PRÉCÉDENTE (comme sur l’Anneau Unique).
 * - Lettres étendues caractéristiques du Mordor : SH (extended-calma), GH (extended-ungwe), TH (thúle), DH (anto), Z (esse-nuquerna).
 * - Polices : SVG italique de l’Anneau Unique, Tengwar Annatar Italic, Tengwar Artano, Alcarin Tengwar, Annatar, Formal, Gothika…
 */
import type { ModuleSettingField } from '../utils';
import {
  decodeTengwarLiterals,
  type TengwarGlyphToken,
} from './tecendilEngine';
import {
  NOIR_PARLER_FONT_SELECT_OPTIONS,
  csurToTengwarLiterals,
  danSmithToTengwarLiterals,
  formatTokensForTengwarFont,
  type TengwarFontChoice,
} from './tengwarFontMapper';
import {
  renderSingleTengwaTokenSvgBody,
  renderTengwarTokensSVG,
  type TengwarAnnexeFigure,
} from './tengwarSvg';

export type NoirParlerMode = 'black_speech' | 'black_speech_french';

export const NOIR_PARLER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'noirParlerMode',
    label: 'Mode du Noir Parler',
    type: 'select',
    defaultValue: 'black_speech',
    options: [
      { value: 'black_speech', label: 'Noir Parler / Anneau Unique (BSSScribe)' },
      { value: 'black_speech_french', label: 'Noir Parler adapté au français' },
    ],
  },
  {
    key: 'tengwarFont',
    label: 'Police de l’Anneau',
    type: 'select',
    defaultValue: 'svg_ring',
    renderAsFontPicker: true,
    options: NOIR_PARLER_FONT_SELECT_OPTIONS,
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher le texte latin sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

const BS_VOWEL_TEHTAR: Record<string, { tehta: string; longCarrier?: boolean }> = {
  a: { tehta: 'triple-dot-above' },
  'à': { tehta: 'triple-dot-above' },
  'â': { tehta: 'triple-dot-above', longCarrier: true },
  'ā': { tehta: 'triple-dot-above', longCarrier: true },
  e: { tehta: 'acute' },
  'è': { tehta: 'acute' },
  'é': { tehta: 'double-acute' },
  'ê': { tehta: 'double-acute', longCarrier: true },
  'ē': { tehta: 'double-acute', longCarrier: true },
  i: { tehta: 'dot-above' },
  'ï': { tehta: 'dot-above' },
  'î': { tehta: 'double-dot-above' },
  'ī': { tehta: 'double-dot-above' },
  o: { tehta: 'right-curl' },
  'ô': { tehta: 'double-right-curl' },
  'ō': { tehta: 'double-right-curl' },
  u: { tehta: 'left-curl' },
  'ù': { tehta: 'left-curl' },
  'ü': { tehta: 'left-curl' },
  'û': { tehta: 'right-curl', longCarrier: true },
  'ū': { tehta: 'right-curl', longCarrier: true },
  y: { tehta: 'double-dot-above' },
};

function formatLit(base: string, tehtar: string[]): string {
  return `{${base}}${tehtar.map((t) => `[${t}]`).join('')}`;
}

function isVowel(ch: string | undefined): boolean {
  return Boolean(ch && /^[aeiouyàáâäèéêëìíîïòóôöùúûüāēīōū]$/i.test(ch));
}

function transcribeWordToNoirParlerTokens(
  rawWord: string,
  mode: NoirParlerMode,
): TengwarGlyphToken[] {
  const lower = rawWord
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae');

  // Step 1: Parse word into sequential consonant bases and vowel/modifier items (tehtar attach to PRECEDING consonant!)
  const tokens: TengwarGlyphToken[] = [];
  let i = 0;

  const pushConsonant = (base: string, latin: string, extraTehtar: string[] = []) => {
    tokens.push({
      kind: 'glyph',
      base,
      tehtar: [...extraTehtar],
      latin,
      literal: formatLit(base, extraTehtar),
    });
  };

  const attachTehtaToPrev = (tehta: string, latin: string, forceCarrier = false) => {
    const prev = tokens[tokens.length - 1];
    const hasVowelAlready =
      prev?.tehtar.some(
        (t) =>
          t !== 'bar-above' &&
          t !== 'bar-below' &&
          t !== 'over-twist' &&
          t !== 'bar-inside',
      ) ?? true;
    if (forceCarrier || !prev || prev.kind !== 'glyph' || hasVowelAlready) {
      const carrierBase = forceCarrier ? 'aara' : 'telco';
      tokens.push({
        kind: 'glyph',
        base: carrierBase,
        tehtar: [tehta],
        latin,
        literal: formatLit(carrierBase, [tehta]),
      });
    } else {
      prev.tehtar.push(tehta);
      prev.latin += latin;
      prev.literal = formatLit(prev.base, prev.tehtar);
    }
  };

  while (i < lower.length) {
    // Check 3-letter clusters
    const tri = lower.slice(i, i + 3);
    if (tri === 'nch' || tri === 'nsh') {
      pushConsonant('extended-calma', rawWord.slice(i, i + 3), ['bar-above']);
      i += 3;
      continue;
    }
    if (mode === 'black_speech_french' && tri === 'eau') {
      attachTehtaToPrev('right-curl', rawWord.slice(i, i + 3));
      i += 3;
      continue;
    }

    // Check 2-letter clusters
    const di = lower.slice(i, i + 2);
    if (di === 'sh' || (mode === 'black_speech_french' && di === 'ch')) {
      pushConsonant('extended-calma', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'ch') {
      pushConsonant('calma', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'gh') {
      pushConsonant('extended-ungwe', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'th') {
      pushConsonant('thuule', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'dh') {
      pushConsonant('anto', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'kh') {
      pushConsonant('hwesta', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'ph') {
      pushConsonant('formen', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'zh') {
      pushConsonant('anca', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'ng') {
      pushConsonant('ungwe', rawWord.slice(i, i + 2), ['bar-above']);
      i += 2;
      continue;
    }
    if (di === 'nd') {
      pushConsonant('ando', rawWord.slice(i, i + 2), ['bar-above']);
      i += 2;
      continue;
    }
    if (di === 'nt') {
      pushConsonant('tinco', rawWord.slice(i, i + 2), ['bar-above']);
      i += 2;
      continue;
    }
    if (di === 'mb') {
      pushConsonant('umbar', rawWord.slice(i, i + 2), ['bar-above']);
      i += 2;
      continue;
    }
    if (di === 'mp') {
      pushConsonant('parma', rawWord.slice(i, i + 2), ['bar-above']);
      i += 2;
      continue;
    }
    if (di === 'nk' || di === 'nc') {
      pushConsonant('quesse', rawWord.slice(i, i + 2), ['bar-above']);
      i += 2;
      continue;
    }
    if (di === 'gn') {
      pushConsonant('nwalme', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'qu') {
      pushConsonant('quesse', rawWord.slice(i, i + 2), ['over-twist']);
      i += 2;
      continue;
    }
    if (di === 'ss') {
      pushConsonant('esse', rawWord.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (di === 'll') {
      pushConsonant('lambe', rawWord.slice(i, i + 2), ['bar-inside']);
      i += 2;
      continue;
    }
    if (di === 'rr') {
      pushConsonant('oore', rawWord.slice(i, i + 2), ['bar-below']);
      i += 2;
      continue;
    }
    if (di === 'tt') {
      pushConsonant('tinco', rawWord.slice(i, i + 2), ['bar-below']);
      i += 2;
      continue;
    }
    if (di === 'pp') {
      pushConsonant('parma', rawWord.slice(i, i + 2), ['bar-below']);
      i += 2;
      continue;
    }
    if (di === 'nn') {
      pushConsonant('nuumen', rawWord.slice(i, i + 2), ['bar-below']);
      i += 2;
      continue;
    }
    if (di === 'mm') {
      pushConsonant('malta', rawWord.slice(i, i + 2), ['bar-below']);
      i += 2;
      continue;
    }
    if (di === 'aa') {
      attachTehtaToPrev('triple-dot-above', rawWord.slice(i, i + 2), true);
      i += 2;
      continue;
    }
    if (di === 'ee') {
      attachTehtaToPrev('double-acute', rawWord.slice(i, i + 2), false);
      i += 2;
      continue;
    }
    if (di === 'ii') {
      attachTehtaToPrev('double-dot-above', rawWord.slice(i, i + 2), false);
      i += 2;
      continue;
    }
    if (di === 'oo') {
      attachTehtaToPrev('double-right-curl', rawWord.slice(i, i + 2), false);
      i += 2;
      continue;
    }
    if (di === 'uu') {
      attachTehtaToPrev('double-left-curl', rawWord.slice(i, i + 2), false);
      i += 2;
      continue;
    }
    if (mode === 'black_speech_french') {
      if (di === 'ou' || di === 'où' || di === 'oû') {
        attachTehtaToPrev('left-curl', rawWord.slice(i, i + 2));
        i += 2;
        continue;
      }
      if (di === 'au') {
        attachTehtaToPrev('right-curl', rawWord.slice(i, i + 2));
        i += 2;
        continue;
      }
      if (di === 'ai' || di === 'ei') {
        attachTehtaToPrev('acute', rawWord.slice(i, i + 2));
        i += 2;
        continue;
      }
      if (di === 'oi') {
        attachTehtaToPrev('right-curl', rawWord.slice(i, i + 2));
        pushConsonant('anna', '');
        i += 2;
        continue;
      }
    }

    // Single character
    const ch = lower[i];
    if (BS_VOWEL_TEHTAR[ch]) {
      const v = BS_VOWEL_TEHTAR[ch];
      attachTehtaToPrev(v.tehta, rawWord.slice(i, i + 1), Boolean(v.longCarrier));
      i++;
      continue;
    }

    if (ch === 'r') {
      const next = lower[i + 1];
      pushConsonant(isVowel(next) ? 'roomen' : 'oore', rawWord.slice(i, i + 1));
      i++;
      continue;
    }
    if (ch === 's') {
      const nextIsVowel = isVowel(lower[i + 1]);
      // In Ring Black Speech, silme-nuquerna holds tehtar cleanly when followed by vowel
      pushConsonant(nextIsVowel ? 'silme-nuquerna' : 'silme', rawWord.slice(i, i + 1));
      i++;
      continue;
    }
    if (ch === 'z') {
      pushConsonant('esse-nuquerna', rawWord.slice(i, i + 1));
      i++;
      continue;
    }

    const singleMap: Record<string, string> = {
      b: 'umbar',
      c: 'quesse',
      'ç': 'silme-nuquerna',
      d: 'ando',
      f: 'formen',
      g: 'ungwe',
      h: 'hyarmen',
      j: mode === 'black_speech_french' ? 'anca' : 'anna',
      k: 'quesse',
      l: 'lambe',
      m: 'malta',
      n: 'nuumen',
      p: 'parma',
      q: 'quesse',
      t: 'tinco',
      v: 'ampa',
      w: 'vala',
      x: 'quesse',
    };

    if (ch === 'x') {
      pushConsonant('quesse', rawWord.slice(i, i + 1), ['right-curl-below']);
    } else if (singleMap[ch]) {
      pushConsonant(singleMap[ch], rawWord.slice(i, i + 1));
    } else if (ch >= '0' && ch <= '9') {
      const numNames = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
      pushConsonant(numNames[Number(ch)], rawWord.slice(i, i + 1));
    }
    i++;
  }

  return tokens;
}

export function transcribeNoirParler(
  text: string,
  mode: NoirParlerMode = 'black_speech',
): { tokens: TengwarGlyphToken[]; literal: string } {
  if (!text) return { tokens: [], literal: '' };
  const chunks = text.split(/(\r?\n|[ \t]+|[.,;:!?—–\-]+)/);
  const tokens: TengwarGlyphToken[] = [];

  for (const chunk of chunks) {
    if (!chunk) continue;
    if (/^\r?\n$/.test(chunk)) {
      tokens.push({ kind: 'newline', base: '', tehtar: [], latin: chunk, literal: '\n' });
      continue;
    }
    if (/^[ \t]+$/.test(chunk)) {
      tokens.push({ kind: 'space', base: '', tehtar: [], latin: ' ', literal: ' ' });
      continue;
    }
    if (/^[.,;:!?—–\-·]+$/.test(chunk)) {
      for (const ch of chunk) {
        const base =
          ch === '.' || ch === '?' || ch === ';'
            ? 'double-pusta'
            : ch === ':' || ch === '!'
              ? 'colon'
              : ch === '-' || ch === '–' || ch === '—'
                ? 'dash'
                : 'pusta';
        tokens.push({ kind: 'punct', base, tehtar: [], latin: ch, literal: `{${base}}` });
      }
      continue;
    }
    tokens.push(...transcribeWordToNoirParlerTokens(chunk, mode));
  }

  return { tokens, literal: tokens.map((t) => t.literal).join('') };
}

export function encodeNoirParler(
  text: string,
  mode: NoirParlerMode = 'black_speech',
  font: TengwarFontChoice = 'svg_ring',
): { encoded_text: string; literal: string; tokens: TengwarGlyphToken[] } {
  const res = transcribeNoirParler(text, mode);
  return {
    ...res,
    encoded_text: formatTokensForTengwarFont(res.tokens, res.literal, font),
  };
}

export function renderNoirParlerSVG(
  text: string,
  options: {
    mode?: NoirParlerMode;
    showLabels?: boolean;
    scale?: number;
  } = {},
): string {
  const { tokens } = transcribeNoirParler(text, options.mode ?? 'black_speech');
  return renderTengwarTokensSVG(tokens, {
    showLabels: options.showLabels,
    scale: options.scale ?? 1.15,
    italicRing: true,
    ariaLabel: 'Inscription de l’Anneau / Noir Parler',
  });
}

export function decodeNoirParler(text: string): { decoded_text: string } {
  if (/[\uE000-\uE07F]/.test(text)) {
    return { decoded_text: decodeTengwarLiterals(csurToTengwarLiterals(text), false) };
  }
  if (!/\{[a-z0-9-]+\}/i.test(text) && /[1-9qazwsxedcrfvtgbyhnujmikolp`~#$%^&P]/i.test(text)) {
    return { decoded_text: decodeTengwarLiterals(danSmithToTengwarLiterals(text), false) };
  }
  return { decoded_text: decodeTengwarLiterals(text, false) };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderNoirParlerAnnexeFiguresSVG(opts: {
  accentColor?: string;
  helpLevel?: 'all' | 'half';
  customLabels?: Record<string, string>;
} = {}): TengwarAnnexeFigure[] {
  const accent = opts.accentColor || '#b45309';
  const custom = opts.customLabels ?? {};
  const isHalf = opts.helpLevel === 'half';

  const ringTitle =
    custom.np_ring || 'Vers de l’Anneau Unique (« Ash nazg durbatulûk… »)';
  const glyphsTitle =
    custom.np_glyphs || 'Signes caractéristiques du Noir Parler (Mordor)';

  const ringLine = renderNoirParlerSVG('Ash nazg durbatuluk, agh burzum-ishi krimpatul.', {
    showLabels: true,
    scale: 0.92,
  });

  const ringBoxW = 460;
  const ringBoxH = 86;
  const innerGroupMatch = ringLine.match(/<svg[^>]*>([\s\S]*)<\/svg>/i);
  const ringBody = innerGroupMatch ? innerGroupMatch[1] : '';

  const ringSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ringBoxW}" height="${ringBoxH}" viewBox="0 0 ${ringBoxW} ${ringBoxH}"><text x="${ringBoxW / 2}" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" data-annexe-role="text" data-annexe-key="np_ring">${escapeXml(ringTitle)}</text><g transform="translate(8, 22) scale(0.84)">${ringBody}</g></svg>`;

  const specialChars = [
    { base: 'extended-calma', tehtar: [], label: 'sh' },
    { base: 'extended-ungwe', tehtar: [], label: 'gh' },
    { base: 'thuule', tehtar: [], label: 'th' },
    { base: 'anto', tehtar: [], label: 'dh' },
    { base: 'esse-nuquerna', tehtar: [], label: 'z' },
    { base: 'ungwe', tehtar: ['bar-above'], label: 'ng' },
    { base: 'ando', tehtar: ['bar-above'], label: 'nd' },
    { base: 'aara', tehtar: ['right-curl'], label: 'û' },
  ];
  const cellW = 48;
  const gW = specialChars.length * cellW + 18;
  const gH = 84;
  const gParts: string[] = [
    `<text x="${gW / 2}" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" data-annexe-role="text" data-annexe-key="np_glyphs">${escapeXml(glyphsTitle)}</text>`,
  ];
  specialChars.forEach((item, idx) => {
    const x = 14 + idx * cellW;
    const g = renderSingleTengwaTokenSvgBody(item, 'currentColor', accent, true);
    gParts.push(`<g transform="translate(${x + 4}, 25) skewX(-10)">${g.body}</g>`);
    gParts.push(
      `<text x="${x + 15}" y="74" text-anchor="middle" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor">${escapeXml(item.label)}</text>`,
    );
  });

  const figures: TengwarAnnexeFigure[] = [
    {
      id: 'np_glyphs',
      label: glyphsTitle,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${gW}" height="${gH}" viewBox="0 0 ${gW} ${gH}">${gParts.join('')}</svg>`,
    },
  ];
  if (!isHalf) {
    figures.push({
      id: 'np_ring',
      label: ringTitle,
      svg: ringSvg,
    });
  }
  return figures;
}

export default {
  id: 'noir_parler',
  name: 'Inscription de l’Anneau / Noir Parler',
  capability: 'symbolic_visual',
  settings: NOIR_PARLER_SETTINGS,
  encode: encodeNoirParler,
  decode: decodeNoirParler,
};
