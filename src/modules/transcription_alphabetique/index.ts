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

function mapLetters(text: string, fn: (idx: number, pos: number, ch: string) => string): string {
  const norm = cleanAlpha(text);
  let pos = 0;
  let out = '';
  for (const ch of norm) {
    const idx = AZ.indexOf(ch);
    if (idx >= 0) {
      out += fn(idx, pos, ch);
      pos++;
    } else {
      out += ch;
    }
  }
  return out;
}

const def: LocalCipherDef = {
    id: 'transcription_alphabetique',
    name: 'Transcription Alphabetique',
    capability: 'alphabetic',
    settings: [
      { key: 'key', label: 'Alphabet cible (26 car.)', type: 'text', defaultValue: 'ZYXWVUTSRQPONMLKJIHGFEDCBA', uppercase: true },
    ],
    encode: (t, o) => {
      const target = buildKeyedAlphabet(String(o?.key ?? 'ZYXWVUTSRQPONMLKJIHGFEDCBA'));
      return mapLetters(t, (idx) => target[idx]);
    },
    decode: (t, o) => {
      const target = buildKeyedAlphabet(String(o?.key ?? 'ZYXWVUTSRQPONMLKJIHGFEDCBA'));
      return cleanAlpha(t)
        .split('')
        .map((ch) => {
          const i = target.indexOf(ch);
          return i >= 0 ? AZ[i] : ch;
        })
        .join('');
    },
  };

export const TRANSCRIPTION_ALPHABETIQUE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "transcription_alphabetique",
  name: "Transcription Alphabetique",
  capability: "alphabetic" as const,
  settings: TRANSCRIPTION_ALPHABETIQUE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
