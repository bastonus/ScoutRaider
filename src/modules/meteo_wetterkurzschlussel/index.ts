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

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function encodeWetter(text: string, keyOffset: number, decode: boolean): string {
  const off = Number(keyOffset) || 0;
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const CODES = Array.from({ length: 26 }, (_, i) => {
    const a = letters[(i * 7 + 3) % 26];
    const b = letters[(i * 11 + 5) % 26];
    const c = letters[(i * 17 + 1) % 26];
    return a + b + c;
  });
  if (!decode) {
    return cleanAlpha(text)
      .split(/(\s+)/)
      .map((seg) => {
        if (/^\s+$/.test(seg)) return ' / ';
        return seg
          .split('')
          .map((ch) => {
            const idx = AZ.indexOf(ch);
            return idx >= 0 ? CODES[mod(idx + off, 26)] : ch;
          })
          .join(' ');
      })
      .join('')
      .trim();
  }
  return text
    .trim()
    .split(/\s+/)
    .map((tok) => {
      if (tok === '/') return ' ';
      const idx = CODES.indexOf(tok.toUpperCase());
      return idx >= 0 ? AZ[mod(idx - off, 26)] : tok;
    })
    .join('');
}

const OFFSET_FIELD: ModuleSettingField = {
  key: 'offset',
  label: 'Décalage',
  type: 'number',
  defaultValue: 3,
  min: -25,
  max: 25,
};

const def: LocalCipherDef = {
    id: 'codes_meteo_wetterkurzschlussel',
    name: 'Wetterkurzschlussel',
    capability: 'alphabetic',
    settings: [{ ...OFFSET_FIELD, label: 'Table mensuelle (décalage)', defaultValue: 0 }],
    encode: (t, o) => encodeWetter(t, Number(o?.offset ?? 0), false),
    decode: (t, o) => encodeWetter(t, Number(o?.offset ?? 0), true),
  };

export const CODES_METEO_WETTERKURZSCHLUSSEL_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "codes_meteo_wetterkurzschlussel",
  name: "Wetterkurzschlussel",
  capability: "alphabetic" as const,
  settings: CODES_METEO_WETTERKURZSCHLUSSEL_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
