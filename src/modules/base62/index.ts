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

const def: LocalCipherDef = {
    id: 'codage_base62',
    name: "Base62",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => {
      const alpha = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
      const bytes = toBytes(t);
      if (bytes.length === 0) return '';
      let n = 1n;
      for (const b of bytes) n = (n << 8n) + BigInt(b);
      let out = '';
      while (n > 0n) {
        out = alpha[Number(n % 62n)] + out;
        n /= 62n;
      }
      return out;
    },
    decode: (t) => {
      const alpha = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
      let n = 0n;
      for (const ch of t.trim()) {
        const v = alpha.indexOf(ch);
        if (v >= 0) n = n * 62n + BigInt(v);
      }
      if (n <= 1n) return '';
      const bytes: number[] = [];
      while (n > 1n) {
        bytes.push(Number(n & 0xffn));
        n >>= 8n;
      }
      bytes.reverse();
      return fromBytes(new Uint8Array(bytes));
    },
  };

export const CODAGE_BASE62_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "codage_base62",
  name: "Base62",
  capability: "alphanumeric" as const,
  settings: CODAGE_BASE62_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
