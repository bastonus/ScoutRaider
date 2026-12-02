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

const dec = new TextDecoder();

function toBytes(text: string): Uint8Array {
  return enc.encode(text);
}

function fromBytes(bytes: Uint8Array): string {
  try {
    return dec.decode(bytes);
  } catch {
    return '';
  }
}

function encodeChuckNorris(text: string, decode: boolean): string {
  if (!decode) {
    const bits = Array.from(toBytes(text))
      .map((b) => b.toString(2).padStart(7, '0'))
      .join('');
    const blocks: string[] = [];
    let i = 0;
    while (i < bits.length) {
      const bit = bits[i];
      let j = i;
      while (j < bits.length && bits[j] === bit) j++;
      blocks.push(bit === '1' ? '0' : '00', '0'.repeat(j - i));
      i = j;
    }
    return blocks.join(' ');
  }
  const parts = text.trim().split(/\s+/).filter(Boolean);
  let bits = '';
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const bit = parts[i] === '0' ? '1' : '0';
    bits += bit.repeat(parts[i + 1].length);
  }
  const bytes: number[] = [];
  for (let i = 0; i + 7 <= bits.length; i += 7) {
    bytes.push(parseInt(bits.slice(i, i + 7), 2));
  }
  return fromBytes(new Uint8Array(bytes));
}

const def: LocalCipherDef = {
    id: 'code_chuck_norris',
    name: "Unaire Chuck Norris",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeChuckNorris(t, false),
    decode: (t) => encodeChuckNorris(t, true),
  };

export const CODE_CHUCK_NORRIS_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_chuck_norris",
  name: "Unaire Chuck Norris",
  capability: "alphanumeric" as const,
  settings: CODE_CHUCK_NORRIS_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
