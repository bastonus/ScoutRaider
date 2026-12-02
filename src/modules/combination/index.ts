import { normalizeAccents, type ModuleSettingField } from '../utils';

export const COMBINATION_CIPHER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'pipeline',
    label: 'Chaîne d’étapes (séparées par |)',
    type: 'text',
    defaultValue: 'cesar:+3 | atbash',
    placeholder: 'cesar:+3 | atbash | a1z26',
    hint: 'Étapes gérées : cesar:+N, atbash, reverse, rail:N, vigenere:CLE, a1z26, morse, binaire, hex, keyboard, comp9',
  },
];

export interface CombinationStep {
  name: string;
  arg?: string;
}

export function parseCombinationPipeline(pipeline = 'cesar:+3 | atbash'): CombinationStep[] {
  const rawSteps = pipeline
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  if (rawSteps.length === 0) return [{ name: 'cesar', arg: '+3' }, { name: 'atbash' }];
  return rawSteps.map((step) => {
    const colonIdx = step.indexOf(':');
    if (colonIdx === -1) return { name: step.toLowerCase() };
    return {
      name: step.slice(0, colonIdx).trim().toLowerCase(),
      arg: step.slice(colonIdx + 1).trim(),
    };
  });
}

// ── Self-Contained Step Primitives (No Sibling Module Dependencies) ──────────

function stepCesar(text: string, offset: number, decode: boolean): string {
  const shift = (((decode ? -offset : offset) % 26) + 26) % 26;
  return normalizeAccents(text).replace(/[A-Za-z]/g, (ch) => {
    const base = ch >= 'a' && ch <= 'z' ? 97 : 65;
    return String.fromCharCode(((ch.charCodeAt(0) - base + shift) % 26) + base);
  });
}

function stepAtbash(text: string): string {
  return normalizeAccents(text).replace(/[A-Za-z]/g, (ch) => {
    const base = ch >= 'a' && ch <= 'z' ? 97 : 65;
    return String.fromCharCode(base + (25 - (ch.charCodeAt(0) - base)));
  });
}

function stepVigenere(text: string, key: string, decode: boolean): string {
  const cleanKey = normalizeAccents(key).toUpperCase().replace(/[^A-Z]/g, '') || 'SCOUT';
  let kIdx = 0;
  return normalizeAccents(text).replace(/[A-Za-z]/g, (ch) => {
    const base = ch >= 'a' && ch <= 'z' ? 97 : 65;
    const k = cleanKey.charCodeAt(kIdx % cleanKey.length) - 65;
    kIdx++;
    const delta = decode ? (26 - k) % 26 : k;
    return String.fromCharCode(((ch.charCodeAt(0) - base + delta) % 26) + base);
  });
}

function stepA1Z26(text: string, decode: boolean): string {
  if (decode) {
    return text
      .split(/\s*\/\s*/)
      .map((word) =>
        word
          .trim()
          .split(/[\s-]+/)
          .map((tok) => {
            const n = parseInt(tok, 10);
            return n >= 1 && n <= 26 ? String.fromCharCode(64 + n) : tok;
          })
          .join(''),
      )
      .join(' ');
  }
  return normalizeAccents(text)
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      Array.from(word)
        .map((ch) => {
          const code = ch.charCodeAt(0);
          return code >= 65 && code <= 90 ? String(code - 64) : ch;
        })
        .join('-'),
    )
    .join(' / ');
}

const COMBO_MORSE_MAP: Record<string, string> = {
  A: '·−', B: '−···', C: '−·−·', D: '−··', E: '·', F: '··−·', G: '−−·', H: '····',
  I: '··', J: '·−−−', K: '−·−', L: '·−··', M: '−−', N: '−·', O: '−−−', P: '·−−·',
  Q: '−−·−', R: '·−·', S: '···', T: '−', U: '··−', V: '···−', W: '·−−', X: '−··−',
  Y: '−·−−', Z: '−−··', '0': '−−−−−', '1': '·−−−−', '2': '··−−−', '3': '···−−',
  '4': '····−', '5': '·····', '6': '−····', '7': '−−···', '8': '−−−··', '9': '−−−−·',
};
const COMBO_MORSE_REV = new Map(Object.entries(COMBO_MORSE_MAP).map(([k, v]) => [v, k]));

function stepMorse(text: string, decode: boolean): string {
  if (decode) {
    return text
      .trim()
      .split(/\s*\/\/\s*/)
      .map((word) =>
        word
          .trim()
          .split(/\s*\/\s*|\s+/)
          .map((tok) => {
            const norm = tok.replace(/\./g, '·').replace(/-/g, '−');
            return COMBO_MORSE_REV.get(norm) ?? tok;
          })
          .join(''),
      )
      .join(' ');
  }
  return normalizeAccents(text)
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) =>
      Array.from(w)
        .map((ch) => COMBO_MORSE_MAP[ch] ?? ch)
        .join(' / '),
    )
    .join(' // ');
}

function stepBinaire(text: string, decode: boolean): string {
  if (decode) {
    return text
      .trim()
      .split(/\s+/)
      .map((b) => (/^[01]{8}$/.test(b) ? String.fromCharCode(parseInt(b, 2)) : b))
      .join('');
  }
  return Array.from(normalizeAccents(text))
    .map((ch) => ch.charCodeAt(0).toString(2).padStart(8, '0'))
    .join(' ');
}

function stepHex(text: string, decode: boolean): string {
  if (decode) {
    return text
      .trim()
      .split(/\s+/)
      .map((h) => (/^[0-9a-fA-F]{2}$/.test(h) ? String.fromCharCode(parseInt(h, 16)) : h))
      .join('');
  }
  return Array.from(normalizeAccents(text))
    .map((ch) => ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
}

function stepRailFence(text: string, rails: number, decode: boolean): string {
  const r = Math.max(2, Math.floor(rails));
  const clean = normalizeAccents(text).replace(/\s+/g, '');
  if (!clean || clean.length <= 1) return clean;
  const n = clean.length;
  const cycle = 2 * (r - 1);
  if (!decode) {
    const rows = Array.from({ length: r }, () => '');
    for (let i = 0; i < n; i++) {
      const m = i % cycle;
      const row = m < r ? m : cycle - m;
      rows[row] += clean[i];
    }
    return rows.join('');
  }
  const counts = new Array(r).fill(0);
  const rowOf = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const m = i % cycle;
    const row = m < r ? m : cycle - m;
    rowOf[i] = row;
    counts[row]++;
  }
  const slices: string[] = [];
  let pos = 0;
  for (let row = 0; row < r; row++) {
    slices.push(clean.slice(pos, pos + counts[row]));
    pos += counts[row];
  }
  const cursors = new Array(r).fill(0);
  let out = '';
  for (let i = 0; i < n; i++) {
    const row = rowOf[i];
    out += slices[row][cursors[row]++] ?? '';
  }
  return out;
}

function stepReverse(text: string, mode: string): string {
  const norm = normalizeAccents(text);
  if (mode === 'word_reverse') {
    return norm
      .split(/(\s+)/)
      .map((part) => (/^\s+$/.test(part) ? part : Array.from(part).reverse().join('')))
      .join('');
  }
  if (mode === 'pair_swap') {
    const chars = Array.from(norm);
    for (let i = 0; i + 1 < chars.length; i += 2) {
      [chars[i], chars[i + 1]] = [chars[i + 1], chars[i]];
    }
    return chars.join('');
  }
  return Array.from(norm).reverse().join('');
}

const KB_AZERTY = ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'];
const KB_QWERTY = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

function stepKeyboard(text: string, layout: 'azerty' | 'qwerty', decode: boolean): string {
  const rows = layout === 'qwerty' ? KB_QWERTY : KB_AZERTY;
  const shift = decode ? -1 : 1;
  return normalizeAccents(text).replace(/[A-Za-z]/g, (ch) => {
    const up = ch.toUpperCase();
    for (const row of rows) {
      const idx = row.indexOf(up);
      if (idx >= 0) {
        const next = row[((idx + shift) % row.length + row.length) % row.length];
        return ch >= 'a' && ch <= 'z' ? next.toLowerCase() : next;
      }
    }
    return ch;
  });
}

function stepComp9(text: string): string {
  return text.replace(/[0-9]/g, (d) => String(9 - Number(d)));
}

function applyStepForward(text: string, step: CombinationStep): string {
  switch (step.name) {
    case 'cesar':
    case 'caesar':
    case 'rot': {
      const off = parseInt(step.arg || '3', 10) || 3;
      return stepCesar(text, off, false);
    }
    case 'rot13':
      return stepCesar(text, 13, false);
    case 'atbash':
      return stepAtbash(text);
    case 'vigenere':
      return stepVigenere(text, step.arg || 'SCOUT', false);
    case 'a1z26':
      return stepA1Z26(text, false);
    case 'morse':
      return stepMorse(text, false);
    case 'binaire':
    case 'binary':
      return stepBinaire(text, false);
    case 'hex':
    case 'hexadecimal':
      return stepHex(text, false);
    case 'rail':
    case 'rail_fence': {
      const rails = Math.max(2, parseInt(step.arg || '3', 10) || 3);
      return stepRailFence(text, rails, false);
    }
    case 'reverse':
    case 'transposition_simple':
      return stepReverse(text, step.arg || 'global_reverse');
    case 'keyboard':
    case 'clavier':
      return stepKeyboard(text, step.arg === 'qwerty' ? 'qwerty' : 'azerty', false);
    case 'comp9':
    case 'complement_a_9':
      return stepComp9(text);
    default:
      return normalizeAccents(text);
  }
}

function applyStepBackward(text: string, step: CombinationStep): string {
  switch (step.name) {
    case 'cesar':
    case 'caesar':
    case 'rot': {
      const off = parseInt(step.arg || '3', 10) || 3;
      return stepCesar(text, off, true);
    }
    case 'rot13':
      return stepCesar(text, 13, true);
    case 'atbash':
      return stepAtbash(text);
    case 'vigenere':
      return stepVigenere(text, step.arg || 'SCOUT', true);
    case 'a1z26':
      return stepA1Z26(text, true);
    case 'morse':
      return stepMorse(text, true);
    case 'binaire':
    case 'binary':
      return stepBinaire(text, true);
    case 'hex':
    case 'hexadecimal':
      return stepHex(text, true);
    case 'rail':
    case 'rail_fence': {
      const rails = Math.max(2, parseInt(step.arg || '3', 10) || 3);
      return stepRailFence(text, rails, true);
    }
    case 'reverse':
    case 'transposition_simple':
      return stepReverse(text, step.arg || 'global_reverse');
    case 'keyboard':
    case 'clavier':
      return stepKeyboard(text, step.arg === 'qwerty' ? 'qwerty' : 'azerty', true);
    case 'comp9':
    case 'complement_a_9':
      return stepComp9(text);
    default:
      return text;
  }
}

export function encodeCombinationCipher(
  text: string,
  pipeline = 'cesar:+3 | atbash',
): { encoded_text: string; steps: CombinationStep[] } {
  const steps = parseCombinationPipeline(pipeline);
  if (!text) return { encoded_text: '', steps };
  let cur = text;
  for (const s of steps) {
    cur = applyStepForward(cur, s);
  }
  return { encoded_text: cur, steps };
}

export function decodeCombinationCipher(
  text: string,
  pipeline = 'cesar:+3 | atbash',
): { decoded_text: string } {
  const steps = parseCombinationPipeline(pipeline);
  if (!text) return { decoded_text: '' };
  let cur = text;
  for (let i = steps.length - 1; i >= 0; i--) {
    cur = applyStepBackward(cur, steps[i]);
  }
  return { decoded_text: cur };
}

export default {
  id: 'combination_cipher',
  name: "Sur-chiffrement combiné (multi-étapes)",
  capability: 'alphanumeric',
  settings: COMBINATION_CIPHER_SETTINGS,
  encode: encodeCombinationCipher,
  decode: decodeCombinationCipher,
};
