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

function encodeBase100(text: string, decode: boolean): string {
  if (!decode) {
    return Array.from(toBytes(text))
      .map((b) => String.fromCodePoint(0x1f3f7 + b)) // emoji range per byte
      .join('');
  }
  const bytes: number[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp >= 0x1f3f7 && cp <= 0x1f3f7 + 255) {
      bytes.push(cp - 0x1f3f7);
    }
  }
  return fromBytes(new Uint8Array(bytes));
}

const def: LocalCipherDef = {
    id: 'code_base100_emoji',
    name: 'Base100',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeBase100(t, false),
    decode: (t) => encodeBase100(t, true),
  };

export const CODE_BASE100_EMOJI_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_base100_emoji",
  name: "Base100",
  capability: "alphanumeric" as const,
  settings: CODE_BASE100_EMOJI_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
