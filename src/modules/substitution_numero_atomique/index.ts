import { normalizeAccents, type ModuleSettingField } from '../utils';

export type AtomicMode = 'a1z26_elements' | 'word_spelling';
export type AtomicFormat = 'symbol' | 'number';

export interface AtomicOptions {
  atomicMode?: AtomicMode;
  atomicFormat?: AtomicFormat;
  decode?: boolean;
}

export const ATOMIC_SETTINGS: ModuleSettingField[] = [
  {
    key: 'atomicMode',
    label: 'Méthode chimique',
    type: 'select',
    defaultValue: 'a1z26_elements',
    options: [
      { value: 'a1z26_elements', label: 'A1Z26 chimique (A=H/1 … Z=Fe/26, 100% réversible)' },
      { value: 'word_spelling', label: 'Orthographe par éléments (1–118)' },
    ],
  },
  {
    key: 'atomicFormat',
    label: 'Sortie affichée',
    type: 'select',
    defaultValue: 'symbol',
    options: [
      { value: 'symbol', label: 'Symboles chimiques (H He Li…)' },
      { value: 'number', label: 'Numéros atomiques (1 2 3…)' },
    ],
  },
];

// All 118 IUPAC chemical elements (1..118)
export const ELEMENTS_118: readonly string[] = [
  'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne',
  'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca',
  'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn',
  'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr',
  'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn',
  'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Pr', 'Nd',
  'Pm', 'Sm', 'Eu', 'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb',
  'Lu', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg',
  'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn', 'Fr', 'Ra', 'Ac', 'Th',
  'Pa', 'U', 'Np', 'Pu', 'Am', 'Cm', 'Bk', 'Cf', 'Es', 'Fm',
  'Md', 'No', 'Lr', 'Rf', 'Db', 'Sg', 'Bh', 'Hs', 'Mt', 'Ds',
  'Rg', 'Cn', 'Nh', 'Fl', 'Mc', 'Lv', 'Ts', 'Og',
];

const SYMBOL_TO_NUM = new Map<string, number>();
ELEMENTS_118.forEach((sym, idx) => {
  SYMBOL_TO_NUM.set(sym.toLowerCase(), idx + 1);
});

// Digit tokens in A1Z26 mode use elements 27..36 (Co..Kr) so 0-9 stay distinct & reversible
const DIGIT_TO_NUM: Record<string, number> = {
  '0': 27, // Co
  '1': 28, // Ni
  '2': 29, // Cu
  '3': 30, // Zn
  '4': 31, // Ga
  '5': 32, // Ge
  '6': 33, // As
  '7': 34, // Se
  '8': 35, // Br
  '9': 36, // Kr
};

const NUM_TO_DIGIT: Record<number, string> = Object.fromEntries(
  Object.entries(DIGIT_TO_NUM).map(([d, n]) => [n, d]),
);

function spellWordInElements(word: string): Array<{ type: 'el'; num: number } | { type: 'raw'; ch: string }> {
  const lower = word.toLowerCase();
  const n = lower.length;
  // DP to find tokenization maximizing matched letters, preferring fewer tokens
  const dp: Array<{ matched: number; tokens: number; items: Array<{ type: 'el'; num: number } | { type: 'raw'; ch: string }> }> =
    new Array(n + 1);
  dp[n] = { matched: 0, tokens: 0, items: [] };

  for (let i = n - 1; i >= 0; i--) {
    let best: (typeof dp)[number] = {
      matched: dp[i + 1].matched,
      tokens: dp[i + 1].tokens + 1,
      items: [{ type: 'raw', ch: word[i] }, ...dp[i + 1].items],
    };

    for (const len of [2, 1]) {
      if (i + len <= n) {
        const sub = lower.slice(i, i + len);
        const num = SYMBOL_TO_NUM.get(sub);
        if (num !== undefined) {
          const candMatched = dp[i + len].matched + len;
          const candTokens = dp[i + len].tokens + 1;
          if (
            candMatched > best.matched ||
            (candMatched === best.matched && candTokens < best.tokens)
          ) {
            best = {
              matched: candMatched,
              tokens: candTokens,
              items: [{ type: 'el', num }, ...dp[i + len].items],
            };
          }
        }
      }
    }
    dp[i] = best;
  }
  return dp[0].items;
}

export function encodeAtomicNumber(
  text: string,
  options: AtomicOptions = {},
): string {
  if (options.decode) return decodeAtomicNumber(text, options);
  const clean = normalizeAccents(text);
  const mode = options.atomicMode ?? 'a1z26_elements';
  const format = options.atomicFormat ?? 'symbol';

  if (mode === 'word_spelling') {
    const tokens = clean.split(/(\s+|[A-Za-z]+|\d+)/);
    return tokens
      .map((tok) => {
        if (!tok) return '';
        if (/^\s+$/.test(tok)) return tok.includes('\n') ? '\n' : '   ';
        if (/^\d+$/.test(tok)) {
          if (format === 'symbol') {
            const val = parseInt(tok, 10);
            if (val >= 1 && val <= 118) {
              return ELEMENTS_118[val - 1];
            }
          }
          return tok;
        }
        if (/^[A-Za-z]+$/.test(tok)) {
          const spelled = spellWordInElements(tok);
          return spelled
            .map((item) =>
              item.type === 'el'
                ? format === 'number'
                  ? String(item.num)
                  : ELEMENTS_118[item.num - 1]
                : item.ch,
            )
            .join(format === 'number' ? '-' : '');
        }
        return tok;
      })
      .join('');
  }

  // Default: a1z26_elements (A=1..Z=26, 0..9=27..36)
  const parts = clean.split(/(\s+)/);
  return parts
    .map((part) => {
      if (!part) return '';
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      const outTokens: string[] = [];
      for (const ch of part) {
        const up = ch.toUpperCase();
        const code = up.charCodeAt(0);
        if (code >= 65 && code <= 90) {
          const num = code - 64; // 1..26
          outTokens.push(format === 'number' ? String(num) : ELEMENTS_118[num - 1]);
        } else if (DIGIT_TO_NUM[ch] !== undefined) {
          const num = DIGIT_TO_NUM[ch];
          outTokens.push(format === 'number' ? String(num) : ELEMENTS_118[num - 1]);
        } else {
          outTokens.push(ch);
        }
      }
      return outTokens.join('-');
    })
    .join('');
}

export function decodeAtomicNumber(
  text: string,
  options: AtomicOptions = {},
): string {
  const mode = options.atomicMode ?? 'a1z26_elements';
  const lines = text.split('\n');
  return lines
    .map((line) => {
      const wordGroups = line.split(/ {2,}/);
      return wordGroups
        .map((grp) => {
          const trimmed = grp.trim();
          if (!trimmed) return '';
          if (mode === 'word_spelling') {
            // Convert numbers (dash/space separated) back into chemical symbol letters
            const parts = trimmed.split(/[\s\-·/]+/);
            return parts
              .map((p) => {
                if (/^\d+$/.test(p)) {
                  const num = parseInt(p, 10);
                  if (num >= 1 && num <= 118) return ELEMENTS_118[num - 1].toUpperCase();
                }
                if (/^[A-Za-z]+$/.test(p)) return p.toUpperCase();
                return p;
              })
              .join('');
          }

          // a1z26_elements decode: handles dash/space-separated numbers or element symbols
          const tokens = trimmed.split(/[\s\-·/]+/);
          return tokens
            .map((tok) => {
              let num: number | undefined;
              if (/^\d+$/.test(tok)) {
                num = parseInt(tok, 10);
              } else {
                num = SYMBOL_TO_NUM.get(tok.toLowerCase());
              }
              if (num !== undefined) {
                if (num >= 1 && num <= 26) return String.fromCharCode(64 + num);
                if (NUM_TO_DIGIT[num] !== undefined) return NUM_TO_DIGIT[num];
              }
              return tok;
            })
            .join('');
        })
        .join(' ');
    })
    .join('\n');
}

export default {
  id: 'substitution_numero_atomique',
  name: 'Tableau périodique (Chimie)',
  capability: 'alphanumeric',
  settings: ATOMIC_SETTINGS,
  encode: encodeAtomicNumber,
  decode: decodeAtomicNumber,
};
