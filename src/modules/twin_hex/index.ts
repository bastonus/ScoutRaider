import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

function encodeTwinHex(text: string, decode: boolean): string {
  if (!decode) {
    const padded = text.length % 2 === 1 ? `${text} ` : text;
    const out: string[] = [];
    for (let i = 0; i < padded.length; i += 2) {
      const code = (padded.charCodeAt(i) & 0xff) * 256 + (padded.charCodeAt(i + 1) & 0xff);
      out.push(code.toString(36).toUpperCase().padStart(4, '0'));
    }
    return out.join('');
  }
  const clean = text.trim().replace(/\s+/g, '');
  let out = '';
  for (let i = 0; i + 3 < clean.length; i += 4) {
    const val = parseInt(clean.slice(i, i + 4), 36);
    if (!Number.isNaN(val)) {
      out += String.fromCharCode((val >> 8) & 0xff, val & 0xff);
    }
  }
  return out.trimEnd();
}

const def: LocalCipherDef = {
    id: 'chiffre_twin_hex',
    name: "Twin Hex",
    capability: 'alphabetic',
    settings: [],
    encode: (t) => encodeTwinHex(t, false),
    decode: (t) => encodeTwinHex(t, true),
  };

export const CHIFFRE_TWIN_HEX_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_twin_hex",
  name: "Twin Hex",
  capability: "alphabetic" as const,
  settings: CHIFFRE_TWIN_HEX_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
