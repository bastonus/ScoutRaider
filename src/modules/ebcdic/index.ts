import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const EBCDIC_TABLE = new Map<number, number>([
  [32,0x40],[33,0x5a],[34,0x7f],[35,0x7b],[36,0x5b],[37,0x6c],[38,0x50],[39,0x7d],
  [40,0x4d],[41,0x5d],[42,0x5c],[43,0x4e],[44,0x6b],[45,0x60],[46,0x4b],[47,0x61],
  [58,0x7a],[59,0x5e],[60,0x4c],[61,0x7e],[62,0x6e],[63,0x6f],[64,0x7c],
]);

for (let i = 0; i < 10; i++) EBCDIC_TABLE.set(48 + i, 0xf0 + i);

for (let i = 0; i < 9; i++) { EBCDIC_TABLE.set(97 + i, 0x81 + i); EBCDIC_TABLE.set(65 + i, 0xc1 + i); }

for (let i = 0; i < 9; i++) { EBCDIC_TABLE.set(106 + i, 0x91 + i); EBCDIC_TABLE.set(74 + i, 0xd1 + i); }

for (let i = 0; i < 8; i++) { EBCDIC_TABLE.set(115 + i, 0xa2 + i); EBCDIC_TABLE.set(83 + i, 0xe2 + i); }

const EBCDIC_REV = new Map<number, number>(Array.from(EBCDIC_TABLE.entries()).map(([k, v]) => [v, k]));

const def: LocalCipherDef = {
    id: 'codage_ebcdic',
    name: "EBCDIC",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      Array.from(t)
        .map((c) => {
          const code = EBCDIC_TABLE.get(c.charCodeAt(0)) ?? c.charCodeAt(0);
          return code.toString(16).toUpperCase().padStart(2, '0');
        })
        .join(' '),
    decode: (t) =>
      t
        .trim()
        .split(/\s+/)
        .map((h) => {
          const v = parseInt(h, 16);
          if (Number.isNaN(v)) return h;
          return String.fromCharCode(EBCDIC_REV.get(v) ?? v);
        })
        .join(''),
  };

export const CODAGE_EBCDIC_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "codage_ebcdic",
  name: "EBCDIC",
  capability: "alphanumeric" as const,
  settings: CODAGE_EBCDIC_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
