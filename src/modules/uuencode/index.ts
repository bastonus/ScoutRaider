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
    id: 'encodage_uu',
    name: 'UUencode',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => {
      const bytes = toBytes(t);
      const lines: string[] = ['begin 644 message.txt'];
      const encChar = (v: number) => String.fromCharCode(v === 0 ? 96 : (v & 63) + 32);
      for (let off = 0; off < bytes.length; off += 45) {
        const chunk = bytes.subarray(off, off + 45);
        let line = encChar(chunk.length);
        for (let i = 0; i < chunk.length; i += 3) {
          const b0 = chunk[i], b1 = chunk[i + 1] ?? 0, b2 = chunk[i + 2] ?? 0;
          line +=
            encChar(b0 >> 2) +
            encChar(((b0 << 4) | (b1 >> 4)) & 63) +
            encChar(((b1 << 2) | (b2 >> 6)) & 63) +
            encChar(b2 & 63);
        }
        lines.push(line);
      }
      lines.push('`', 'end');
      return lines.join('\n');
    },
    decode: (t) => {
      const decChar = (c: string) => {
        const code = c.charCodeAt(0);
        return code === 96 ? 0 : (code - 32) & 63;
      };
      const lines = t.split('\n').filter((l) => l && !l.startsWith('begin ') && l !== 'end' && l !== '`');
      const out: number[] = [];
      for (const ln of lines) {
        const len = decChar(ln[0]);
        const row: number[] = [];
        for (let i = 1; i + 3 < ln.length; i += 4) {
          const c0 = decChar(ln[i]), c1 = decChar(ln[i + 1]), c2 = decChar(ln[i + 2]), c3 = decChar(ln[i + 3]);
          row.push((c0 << 2) | (c1 >> 4), ((c1 << 4) | (c2 >> 2)) & 0xff, ((c2 << 6) | c3) & 0xff);
        }
        out.push(...row.slice(0, len));
      }
      return fromBytes(new Uint8Array(out));
    },
  };

export const ENCODAGE_UU_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "encodage_uu",
  name: "UUencode",
  capability: "alphanumeric" as const,
  settings: ENCODAGE_UU_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
