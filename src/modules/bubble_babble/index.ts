import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const enc = new TextEncoder();

function toBytes(text: string): Uint8Array {
  return enc.encode(text);
}

const BB_VOWELS = 'aeiouy';

const BB_CONSONANTS = 'bcdfghklmnprstvzx';

function encodeBubbleBabble(text: string): string {
  const bytes = toBytes(text);
  let seed = 1;
  let out = 'x';
  for (let i = 0; i <= bytes.length; i += 2) {
    if (i >= bytes.length) {
      const a = seed % 6;
      const b = 16;
      const c = Math.floor(seed / 6);
      out += `${BB_VOWELS[a]}${BB_CONSONANTS[b]}${BB_VOWELS[c]}`;
      break;
    }
    const b1 = bytes[i];
    const a = (((b1 >> 6) & 3) + seed) % 6;
    const b = (b1 >> 2) & 15;
    const c = ((b1 & 3) + Math.floor(seed / 6)) % 6;
    out += `${BB_VOWELS[a]}${BB_CONSONANTS[b]}${BB_VOWELS[c]}`;
    if (i + 1 < bytes.length) {
      const b2 = bytes[i + 1];
      const d = (b2 >> 4) & 15;
      const e = b2 & 15;
      out += `${BB_CONSONANTS[d]}-${BB_CONSONANTS[e]}`;
      seed = (seed * 5 + b1 * 7 + b2) % 36;
    } else {
      break;
    }
  }
  return out + 'x';
}

const def: LocalCipherDef = {
    id: 'code_bubble_babble',
    name: "Bubble Babble",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeBubbleBabble(t),
    decode: (t) => t,
  };

export const CODE_BUBBLE_BABBLE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "code_bubble_babble",
  name: "Bubble Babble",
  capability: "alphanumeric" as const,
  settings: CODE_BUBBLE_BABBLE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
