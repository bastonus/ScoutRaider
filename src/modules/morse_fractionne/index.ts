import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function cleanAlpha(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

function buildKeyedAlphabet(key: string, alphabet = AZ): string {
  const seen = new Set<string>();
  let out = '';
  for (const ch of cleanAlpha(key) + alphabet) {
    if (alphabet.includes(ch) && !seen.has(ch)) {
      seen.add(ch);
      out += ch;
    }
  }
  return out;
}

const MORSE_A_Z: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
};

const MORSE_REV = new Map<string, string>(Object.entries(MORSE_A_Z).map(([k, v]) => [v, k]));

const FRAC_MORSE_TRITS: string[] = [];

for (const a of ['.', '-', 'x']) {
  for (const b of ['.', '-', 'x']) {
    for (const c of ['.', '-', 'x']) {
      FRAC_MORSE_TRITS.push(a + b + c);
    }
  }
}

function encodeFracMorse(text: string, keyStr: string, decode: boolean): string {
  const alpha = buildKeyedAlphabet(keyStr || 'ROUNDTABLE');
  if (!decode) {
    const words = cleanAlpha(text)
      .split(/\s+/)
      .filter(Boolean)
      .map((w) =>
        w
          .split('')
          .map((c) => MORSE_A_Z[c] || '')
          .filter(Boolean)
          .join('x'),
      )
      .filter(Boolean);
    let stream = words.join('xx');
    while (stream.length % 3 !== 0) stream += 'x';
    let out = '';
    for (let i = 0; i < stream.length; i += 3) {
      const idx = FRAC_MORSE_TRITS.indexOf(stream.slice(i, i + 3));
      if (idx >= 0 && idx < 26) out += alpha[idx];
    }
    return out;
  }
  let stream = '';
  for (const ch of cleanAlpha(text)) {
    const idx = alpha.indexOf(ch);
    if (idx >= 0) stream += FRAC_MORSE_TRITS[idx] ?? '';
  }
  return stream
    .split('xx')
    .filter(Boolean)
    .map((w) =>
      w
        .split('x')
        .map((m) => MORSE_REV.get(m) ?? '')
        .join(''),
    )
    .join(' ');
}

const KEY_FIELD: ModuleSettingField = {
  key: 'key',
  label: 'Mot-clé',
  type: 'text',
  defaultValue: 'SCOUT',
  uppercase: true,
  placeholder: 'SCOUT',
};

const def: LocalCipherDef = {
    id: 'code_morse_fractionne',
    name: "Morse Fractionné",
    capability: 'alphabetic',
    settings: [{ ...KEY_FIELD, defaultValue: 'ROUNDTABLE' }],
    encode: (t, o) => encodeFracMorse(t, String(o?.key ?? 'ROUNDTABLE'), false),
    decode: (t, o) => encodeFracMorse(t, String(o?.key ?? 'ROUNDTABLE'), true),
  };

export const CODE_MORSE_FRACTIONNE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_morse_fractionne",
  name: "Morse Fractionné",
  capability: "alphabetic" as const,
  settings: CODE_MORSE_FRACTIONNE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
