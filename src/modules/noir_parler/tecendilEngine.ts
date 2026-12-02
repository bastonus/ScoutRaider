import { TECENDIL_MODES, type TecendilModeData } from './tecendilModesData';

export type TengwarMode =
  | 'french_general'
  | 'sindarin'
  | 'quenya'
  | 'beleriand'
  | 'english';

export interface TengwarGlyphToken {
  kind: 'glyph' | 'space' | 'newline' | 'punct';
  base: string;       // tengwa name e.g. 'tinco', 'parma', 'telco', 'aara', 'hook', 'pusta'
  tehtar: string[];   // diacritics e.g. ['triple-dot-above', 'bar-above']
  latin: string;      // source latin slice
  literal: string;    // e.g. '{tinco}[triple-dot-above]'
}

export interface TengwarTranscriptionResult {
  mode: TengwarMode;
  tokens: TengwarGlyphToken[];
  literal: string;
  encoded_text: string;
}

const FRENCH_GENERAL_MODE: TecendilModeData = {
  name: 'french-general',
  languageCode: 'fra',
  tehtarFollow: true,
  rrule: true,
  normalizeVowels: false,
  preprocess: {
    'œ': 'oe',
    'æ': 'ae',
    '([^0-9\\s]+)-([^0-9\\s]+)': '$1 $2',
  },
  words: {
    et: '{telco}[acute]{tinco}',
    le: '{lambe}[acute]',
    la: '{lambe}[triple-dot-above]',
    les: '{lambe}[acute]{hook}',
    de: '{ando}[acute]',
    du: '{ando}[left-curl]',
    des: '{ando}[acute]{hook}',
    un: '[left-curl]{nuumen}',
    une: '[left-curl]{nuumen}[dot-below]',
  },
  map: {
    // Voyelles et accents français
    a: '[triple-dot-above]',
    'à': '[triple-dot-above]',
    'â': '[triple-dot-above]{aara}',
    e: '[acute]',
    'é': '[double-acute]',
    'è': '[acute]',
    'ê': '[acute]{aara}',
    'ë': '[acute]',
    'e$': '[dot-below]',
    i: '[dot-above]',
    'î': '[dot-above]{aara}',
    'ï': '[dot-above]',
    o: '[right-curl]',
    'ô': '[right-curl]{aara}',
    u: '[left-curl]',
    'ù': '[left-curl]',
    'û': '[left-curl]{aara}',
    'ü': '[left-curl]',
    y: '[double-dot-above]',
    '^y': '{anna}',
    'y$': '[double-dot-above]{telco}',

    // Diphtongues et digrammes vocaliques français
    ou: '[left-curl]{vala}',
    'où': '[left-curl]{vala}',
    'oû': '[left-curl]{vala}',
    au: '[triple-dot-above]{vala}',
    eau: '[triple-dot-above]{vala}',
    ai: '[triple-dot-above]{anna}',
    ei: '[acute]{anna}',
    oi: '[right-curl]{anna}',
    eu: '[acute]{vala}',
    oe: '[right-curl]{telco}[acute]',
    ui: '[left-curl]{anna}',

    // Consonnes de base
    b: '{umbar}',
    c: '{quesse}',
    'ç': '{silme-nuquerna}',
    ce: '{silme-nuquerna}[acute]',
    ci: '{silme-nuquerna}[dot-above]',
    cy: '{silme-nuquerna}[double-dot-above]',
    d: '{ando}',
    f: '{formen}',
    g: '{ungwe}',
    ge: '{anca}[acute]',
    gi: '{anca}[dot-above]',
    gy: '{anca}[double-dot-above]',
    gue: '{ungwe}[acute]',
    gui: '{ungwe}[dot-above]',
    gn: '{nwalme}',
    h: '{hyarmen}',
    j: '{anca}',
    k: '{quesse}',
    l: '{lambe}',
    m: '{malta}',
    n: '{nuumen}',
    p: '{parma}',
    ph: '{formen}',
    qu: '{quesse}[over-twist]',
    q: '{quesse}',
    r: '{roomen}',
    s: '{silme}',
    t: '{tinco}',
    th: '{thuule}',
    v: '{ampa}',
    w: '{vala}',
    x: '{quesse}[right-curl-below]',
    z: '{esse-nuquerna}',

    // Digrammes & nasales
    ch: '{harma}',
    sh: '{harma}',
    nt: '[bar-above]{tinco}',
    nd: '[bar-above]{ando}',
    mp: '[bar-above]{parma}',
    mb: '[bar-above]{umbar}',
    nc: '[bar-above]{quesse}',
    nk: '[bar-above]{quesse}',
    ng: '[bar-above]{ungwe}',
    nch: '[bar-above]{harma}',

    // Géminées
    bb: '[bar-below]{umbar}',
    cc: '[bar-below]{quesse}',
    dd: '[bar-below]{ando}',
    ff: '[bar-below]{formen}',
    gg: '[bar-below]{ungwe}',
    ll: '[bar-inside]{lambe}',
    mm: '[bar-below]{malta}',
    nn: '[bar-below]{nuumen}',
    pp: '[bar-below]{parma}',
    rr: '[bar-below]{roomen}',
    ss: '{esse}',
    tt: '[bar-below]{tinco}',
    's$': '{hook}',
  },
};

export const TENGWAR_MODES_MAP: Record<TengwarMode, TecendilModeData> = {
  french_general: FRENCH_GENERAL_MODE,
  sindarin: TECENDIL_MODES.sindarin,
  quenya: TECENDIL_MODES.quenya,
  beleriand: TECENDIL_MODES.beleriand,
  english: TECENDIL_MODES.english,
};

const BUILTIN_VOWEL_TEHTAR: Record<string, string> = {
  a: '[triple-dot-above]',
  e: '[acute]',
  i: '[dot-above]',
  o: '[right-curl]',
  u: '[left-curl]',
  y: '[double-dot-above]',
};

const DIGIT_TENGWAR: Record<string, string> = {
  '0': '{zero}',
  '1': '{one}',
  '2': '{two}',
  '3': '{three}',
  '4': '{four}',
  '5': '{five}',
  '6': '{six}',
  '7': '{seven}',
  '8': '{eight}',
  '9': '{nine}',
};

const PUNCT_TENGWAR: Record<string, string> = {
  ',': '{pusta}',
  '.': '{double-pusta}',
  ';': '{double-pusta}',
  ':': '{colon}',
  '!': '{colon}',
  '?': '{double-pusta}',
  '-': '{dash}',
  '–': '{dash}',
  '—': '{dash}',
  '·': '{pusta}',
};

const CONSONANT_MODIFIER_TEHTAR = new Set([
  'bar-above',
  'over-bar',
  'tilde-above',
  'over-twist',
  'bar-below',
  'bar-inside',
  'dot-inside',
  'double-dot-inside',
  'right-curl-below',
  'double-dot-below',
  'dot-below',
  'triple-dot-below',
  'ring-below',
]);

function normalizeModeVowels(word: string): string {
  return word
    .replace(/ā/g, 'â')
    .replace(/ē/g, 'ê')
    .replace(/ī/g, 'î')
    .replace(/ō/g, 'ô')
    .replace(/ū/g, 'û')
    .replace(/aa/g, 'â')
    .replace(/ee/g, 'ê')
    .replace(/ii/g, 'î')
    .replace(/oo/g, 'ô')
    .replace(/uu/g, 'û')
    .replace(/ä/g, 'a')
    .replace(/ë/g, 'e')
    .replace(/ï/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u');
}

function applyPreprocess(text: string, preprocess: Record<string, string>): string {
  let out = text;
  for (const [pattern, replacement] of Object.entries(preprocess)) {
    if (pattern.startsWith('/') && pattern.endsWith('/') && pattern.length > 2) {
      try {
        const rx = new RegExp(pattern.slice(1, -1), 'gi');
        out = out.replace(rx, replacement);
        continue;
      } catch {
        // Fallback to literal replace
      }
    }
    try {
      const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      // Support ^ anchor in preprocess rules like "^r"
      const rx = pattern.startsWith('^')
        ? new RegExp(`(^|\\s)${pattern.slice(1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi')
        : new RegExp(escaped, 'gi');
      if (pattern.startsWith('^')) {
        out = out.replace(rx, `$1${replacement}`);
      } else {
        out = out.replace(rx, replacement);
      }
    } catch {
      out = out.split(pattern).join(replacement);
    }
  }
  return out;
}

interface RuleEntry {
  key: string;
  core: string;
  startAnchor: boolean;
  endAnchor: boolean;
  value: string;
  specificity: number;
}

function compileRules(mode: TecendilModeData): RuleEntry[] {
  const entries: RuleEntry[] = [];
  for (const [rawKey, value] of Object.entries(mode.map)) {
    if (!rawKey) continue;
    const startAnchor = rawKey.startsWith('^');
    const endAnchor = rawKey.endsWith('$');
    const core = rawKey.replace(/^\^/, '').replace(/\$$/, '').toLowerCase();
    if (!core) continue;
    entries.push({
      key: rawKey,
      core,
      startAnchor,
      endAnchor,
      value,
      specificity: core.length * 10 + (startAnchor ? 2 : 0) + (endAnchor ? 2 : 0),
    });
  }
  entries.sort((a, b) => b.specificity - a.specificity);
  return entries;
}

const COMPILED_RULES_CACHE = new Map<TengwarMode, RuleEntry[]>();
function getCompiledRules(modeId: TengwarMode, mode: TecendilModeData): RuleEntry[] {
  let cached = COMPILED_RULES_CACHE.get(modeId);
  if (!cached) {
    cached = compileRules(mode);
    COMPILED_RULES_CACHE.set(modeId, cached);
  }
  return cached;
}

interface RawPiece {
  kind: 'tengwa' | 'tehta' | 'empty';
  name: string;
  latin: string;
}

function parseLiteralPieces(literal: string, latin: string): RawPiece[] {
  const pieces: RawPiece[] = [];
  const rx = /\{([^}]*)\}|\[([^\]]+)\]/g;
  let m: RegExpExecArray | null;
  let first = true;
  while ((m = rx.exec(literal)) !== null) {
    const label = first ? latin : '';
    first = false;
    if (m[1] !== undefined) {
      const name = m[1].trim().toLowerCase();
      if (!name) {
        pieces.push({ kind: 'empty', name: '', latin: label });
      } else {
        pieces.push({ kind: 'tengwa', name, latin: label });
      }
    } else if (m[2] !== undefined) {
      pieces.push({ kind: 'tehta', name: m[2].trim().toLowerCase(), latin: label });
    }
  }
  return pieces;
}

function isVowelChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /^[aeiouyàáâäèéêëìíîïòóôöùúûüÿœæ]$/i.test(ch);
}

function transcribeWordPieces(
  rawWord: string,
  modeId: TengwarMode,
  mode: TecendilModeData,
): RawPiece[] {
  const lower = rawWord.toLowerCase();
  const exactWord = mode.words[lower] || mode.words[rawWord];
  if (exactWord && /[\{\[]/.test(exactWord)) {
    return parseLiteralPieces(exactWord, rawWord);
  }
  const sourceWord = exactWord || (mode.normalizeVowels ? normalizeModeVowels(lower) : lower);
  const rules = getCompiledRules(modeId, mode);

  const pieces: RawPiece[] = [];
  let i = 0;

  while (i < sourceWord.length) {
    let matched: RuleEntry | null = null;
    for (const rule of rules) {
      if (rule.startAnchor && i !== 0) continue;
      if (rule.endAnchor && i + rule.core.length !== sourceWord.length) continue;
      if (sourceWord.startsWith(rule.core, i)) {
        matched = rule;
        break;
      }
    }

    if (matched) {
      // Apply rrule if single 'r' matched and mode.rrule is true
      if (mode.rrule && matched.core === 'r' && !matched.endAnchor) {
        const nextCh = sourceWord[i + 1];
        const rTengwa = isVowelChar(nextCh) ? '{roomen}' : '{oore}';
        pieces.push(...parseLiteralPieces(rTengwa, rawWord.slice(i, i + 1)));
      } else {
        pieces.push(...parseLiteralPieces(matched.value, rawWord.slice(i, i + matched.core.length)));
      }
      i += matched.core.length;
      continue;
    }

    const ch = sourceWord[i];
    if (BUILTIN_VOWEL_TEHTAR[ch]) {
      pieces.push({
        kind: 'tehta',
        name: BUILTIN_VOWEL_TEHTAR[ch].slice(1, -1),
        latin: rawWord.slice(i, i + 1),
      });
    } else if (DIGIT_TENGWAR[ch]) {
      pieces.push({
        kind: 'tengwa',
        name: DIGIT_TENGWAR[ch].slice(1, -1),
        latin: rawWord.slice(i, i + 1),
      });
    } else if (PUNCT_TENGWAR[ch]) {
      pieces.push({
        kind: 'tengwa',
        name: PUNCT_TENGWAR[ch].slice(1, -1),
        latin: rawWord.slice(i, i + 1),
      });
    } else if (ch === 'r' && mode.rrule) {
      const nextCh = sourceWord[i + 1];
      pieces.push({
        kind: 'tengwa',
        name: isVowelChar(nextCh) ? 'roomen' : 'oore',
        latin: rawWord.slice(i, i + 1),
      });
    } else {
      // Unmapped character fallback: keep safe carrier or ignore
      const fallbackMap: Record<string, string> = {
        b: 'umbar',
        c: 'quesse',
        d: 'ando',
        f: 'formen',
        g: 'ungwe',
        h: 'hyarmen',
        j: 'anca',
        k: 'quesse',
        l: 'lambe',
        m: 'malta',
        n: 'nuumen',
        p: 'parma',
        q: 'quesse',
        r: 'roomen',
        s: 'silme',
        t: 'tinco',
        v: 'ampa',
        w: 'vala',
        x: 'quesse',
        z: 'esse',
      };
      if (fallbackMap[ch]) {
        pieces.push({ kind: 'tengwa', name: fallbackMap[ch], latin: rawWord.slice(i, i + 1) });
      }
    }
    i += 1;
  }

  return pieces;
}

function assembleWordGlyphs(
  pieces: RawPiece[],
  tehtarFollow: boolean,
): TengwarGlyphToken[] {
  const glyphs: TengwarGlyphToken[] = [];

  if (tehtarFollow) {
    // Vowel tehtar attach to the NEXT consonant tengwa; consonant modifiers attach to the immediate tengwa
    let pendingTehtar: string[] = [];
    let pendingLatin = '';

    for (let idx = 0; idx < pieces.length; idx++) {
      const p = pieces[idx];
      if (p.kind === 'empty') {
        if (pendingTehtar.length > 0) {
          glyphs.push(makeGlyphToken('telco', pendingTehtar, pendingLatin));
          pendingTehtar = [];
          pendingLatin = '';
        }
        continue;
      }
      if (p.kind === 'tehta') {
        // Check if this is a consonant modifier that comes BEFORE a tengwa in Tecendil map (e.g. [bar-above]{ando})
        // or a vowel tehta. In either case in tehtarFollow, both attach onto the next tengwa,
        // UNLESS we already have a vowel tehta in pendingTehtar -> flush previous onto {telco}.
        const isMod = CONSONANT_MODIFIER_TEHTAR.has(p.name);
        const alreadyHasVowel = pendingTehtar.some((t) => !CONSONANT_MODIFIER_TEHTAR.has(t));
        if (!isMod && alreadyHasVowel) {
          glyphs.push(makeGlyphToken('telco', pendingTehtar, pendingLatin));
          pendingTehtar = [p.name];
          pendingLatin = p.latin;
        } else {
          pendingTehtar.push(p.name);
          pendingLatin += p.latin;
        }
        continue;
      }

      // p.kind === 'tengwa'
      // Special: trailing hook attaches to previous glyph or stands alone? Keep as glyph token so SVG can draw s-hook!
      const tehtarForThis = [...pendingTehtar];
      let latinForThis = pendingLatin + p.latin;
      pendingTehtar = [];
      pendingLatin = '';

      // Consume any immediately following consonant modifier if any? Usually in Tecendil tehtar precede the tengwa when tehtarFollow=true,
      // except word overrides or special sequences like `{silme-nuquerna}[acute]` where tehta is explicitly after the tengwa!
      while (idx + 1 < pieces.length && pieces[idx + 1].kind === 'tehta') {
        const nextPiece = pieces[idx + 1];
        // Look ahead: if there's another tengwa after it AND tehtarFollow is true, could it belong to the next tengwa?
        // Only if the literal explicitly put `[tehta]` right after `{tengwa}` inside a single rule (empty latin on nextPiece!)
        if (!nextPiece.latin) {
          tehtarForThis.push(nextPiece.name);
          idx++;
        } else {
          break;
        }
      }

      glyphs.push(makeGlyphToken(p.name, tehtarForThis, latinForThis));
    }

    if (pendingTehtar.length > 0) {
      glyphs.push(makeGlyphToken('telco', pendingTehtar, pendingLatin));
    }
  } else {
    // Quenya / tehtarFollow=false: tehtar attach to the PRECEDING tengwa
    for (let idx = 0; idx < pieces.length; idx++) {
      const p = pieces[idx];
      if (p.kind === 'empty') {
        continue;
      }
      if (p.kind === 'tengwa') {
        glyphs.push(makeGlyphToken(p.name, [], p.latin));
      } else if (p.kind === 'tehta') {
        const isMod = CONSONANT_MODIFIER_TEHTAR.has(p.name);
        const prev = glyphs[glyphs.length - 1];
        const prevHasVowel = prev ? prev.tehtar.some((t) => !CONSONANT_MODIFIER_TEHTAR.has(t)) : true;
        // Check if previous piece in raw array was 'empty' `{}` which blocks attachment
        const prevWasEmpty = idx > 0 && pieces[idx - 1].kind === 'empty';

        if (prev && !prevWasEmpty && (isMod || !prevHasVowel) && prev.base !== 'pusta' && prev.base !== 'double-pusta') {
          prev.tehtar.push(p.name);
          prev.latin += p.latin;
          prev.literal = formatLiteral(prev.base, prev.tehtar);
        } else {
          glyphs.push(makeGlyphToken('telco', [p.name], p.latin));
        }
      }
    }
  }

  return glyphs;
}

function formatLiteral(base: string, tehtar: string[]): string {
  return `{${base}}${tehtar.map((t) => `[${t}]`).join('')}`;
}

function makeGlyphToken(base: string, tehtar: string[], latin: string): TengwarGlyphToken {
  return {
    kind: 'glyph',
    base,
    tehtar,
    latin,
    literal: formatLiteral(base, tehtar),
  };
}

/**
 * Transcribes arbitrary text into Tengwar using the selected Tecendil mode.
 * Supports explicit Tecendil literal overrides like `{tinco}[triple-dot-above]`.
 */
export function transcribeTengwar(
  text: string,
  modeId: TengwarMode = 'french_general',
): TengwarTranscriptionResult {
  const mode = TENGWAR_MODES_MAP[modeId] || FRENCH_GENERAL_MODE;
  if (!text) {
    return { mode: modeId, tokens: [], literal: '', encoded_text: '' };
  }

  // If input already consists of Tengwar literal syntax `{...}`, parse directly
  if (/^[\s{}\[\]a-z0-9-]+$/i.test(text) && /\{[a-z-]+\}/i.test(text)) {
    const pieces = parseLiteralPieces(text, '');
    const tokens: TengwarGlyphToken[] = [];
    let current: TengwarGlyphToken | null = null;
    for (const p of pieces) {
      if (p.kind === 'tengwa') {
        if (current) tokens.push(current);
        current = makeGlyphToken(p.name, [], p.name);
      } else if (p.kind === 'tehta') {
        if (!current) current = makeGlyphToken('telco', [], '');
        current.tehtar.push(p.name);
        current.literal = formatLiteral(current.base, current.tehtar);
      }
    }
    if (current) tokens.push(current);
    const literal = tokens.map((t) => t.literal).join('');
    return { mode: modeId, tokens, literal, encoded_text: literal };
  }

  const preprocessed = applyPreprocess(text, mode.preprocess);
  const tokens: TengwarGlyphToken[] = [];

  // Split by whitespace, newlines, and punctuation while keeping delimiters
  const chunks = preprocessed.split(/(\r?\n|[ \t]+|[.,;:!?—–\-]+)/);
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
        const pName = (PUNCT_TENGWAR[ch] || '{pusta}').slice(1, -1);
        tokens.push({
          kind: 'punct',
          base: pName,
          tehtar: [],
          latin: ch,
          literal: `{${pName}}`,
        });
      }
      continue;
    }

    const pieces = transcribeWordPieces(chunk, modeId, mode);
    const wordGlyphs = assembleWordGlyphs(pieces, mode.tehtarFollow);
    tokens.push(...wordGlyphs);
  }

  const literal = tokens.map((t) => t.literal).join('');
  return {
    mode: modeId,
    tokens,
    literal,
    encoded_text: literal,
  };
}

const TENGWA_TO_LATIN: Record<string, string> = {
  tinco: 't',
  parma: 'p',
  calma: 'c',
  quesse: 'k',
  ando: 'd',
  umbar: 'b',
  anga: 'g',
  ungwe: 'g',
  thuule: 'th',
  formen: 'f',
  harma: 'ch',
  hwesta: 'ch',
  anto: 'dh',
  ampa: 'v',
  anca: 'j',
  unque: 'gh',
  oore: 'r',
  nwalme: 'ng',
  noldo: 'ng',
  nuumen: 'n',
  malta: 'm',
  'malta-with-curl': 'mh',
  anna: 'y',
  vilya: 'w',
  vala: 'w',
  roomen: 'r',
  arda: 'rh',
  lambe: 'l',
  alda: 'lh',
  silme: 's',
  'alt-silme': 's',
  'silme-nuquerna': 's',
  'alt-silme-nuquerna': 's',
  esse: 'ss',
  'alt-esse': 'z',
  'esse-nuquerna': 'z',
  hyarmen: 'h',
  halla: 'h',
  yanta: 'e',
  uure: 'u',
  osse: 'a',
  telco: '',
  aara: '',
  'extended-tinco': 'th',
  'extended-parma': 'ph',
  'extended-calma': 'ch',
  'extended-quesse': 'kx',
  'extended-ando': 'dh',
  'extended-umbar': 'bh',
  'extended-anga': 'gh',
  'extended-ungwe': 'gh',
  'hwesta-sindarinwa': 'hw',
  hook: 's',
  'hook-looped-left': 's',
  'lifted-hook': 's',
  'the-shorthand': 'the',
  'of-shorthand': 'of',
  'of-the-shorthand': 'of the',
  'and-shorthand': 'and',
  pusta: ',',
  'double-pusta': '.',
  colon: ':',
  dash: '-',
  zero: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
};

const TEHTA_TO_LATIN: Record<string, string> = {
  'triple-dot-above': 'a',
  'reversed-triple-dot-above': 'a',
  acute: 'e',
  'double-acute': 'é',
  grave: 'è',
  'dot-above': 'i',
  'double-dot-above': 'y',
  'right-curl': 'o',
  'double-right-curl': 'oo',
  'left-curl': 'u',
  'double-left-curl': 'uu',
  breve: 'y',
  'dot-below': 'e',
  'double-dot-below': 'y',
};

/**
 * Decodes Tengwar literal notation `{tinco}[triple-dot-above]...` back to approximate Latin text.
 */
export function decodeTengwarLiterals(
  input: string,
  tehtarFollow = true,
): string {
  if (!input.trim()) return '';
  if (!/\{[a-z0-9-]+\}/i.test(input)) return input;

  const words = input.split(/(\s+)/);
  return words
    .map((chunk) => {
      if (!chunk || /^\s+$/.test(chunk)) return chunk;
      const rx = /\{([a-z0-9-]+)\}((?:\[[a-z0-9-]+\])*)/gi;
      let m: RegExpExecArray | null;
      let out = '';
      while ((m = rx.exec(chunk)) !== null) {
        const base = m[1].toLowerCase();
        const tehtaMatches = [...m[2].matchAll(/\[([a-z0-9-]+)\]/gi)].map((x) =>
          x[1].toLowerCase(),
        );
        const consonant = TENGWA_TO_LATIN[base] ?? '';
        const nasalPrefix = tehtaMatches.some((t) => t === 'bar-above' || t === 'tilde-above' || t === 'over-bar')
          ? 'n'
          : '';
        const vowelStr = tehtaMatches
          .filter((t) => TEHTA_TO_LATIN[t])
          .map((t) => TEHTA_TO_LATIN[t])
          .join('');
        const isSilentE = tehtaMatches.includes('dot-below');
        const mainVowels = tehtaMatches
          .filter((t) => t !== 'dot-below' && TEHTA_TO_LATIN[t])
          .map((t) => TEHTA_TO_LATIN[t])
          .join('');
        const wSuffix = tehtaMatches.includes('over-twist') ? 'u' : '';
        const doubleConsonant =
          tehtaMatches.includes('bar-below') || tehtaMatches.includes('bar-inside')
            ? consonant
            : '';

        if (tehtarFollow) {
          out += mainVowels + nasalPrefix + consonant + doubleConsonant + wSuffix + (isSilentE ? 'e' : '');
        } else {
          out += nasalPrefix + consonant + doubleConsonant + wSuffix + vowelStr;
        }
      }
      return out || chunk;
    })
    .join('');
}
