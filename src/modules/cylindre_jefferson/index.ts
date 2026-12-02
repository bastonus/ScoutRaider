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

const JEFFERSON_WHEELS = [
  'ABCEIGDJFVUYMHTQKZOLRXSPWN',
  'ACDEHFIJKTLMOUVWPQRSXYBGNZ',
  'ADKOMJUBGEPHSCZINXFYQRTVWL',
  'AEDCBIFGJHLKMNOPQRSTUVWXZY',
  'AFNQUKDOPITJBRHCYEMSWVGZLX',
  'AGHIJKLBCOEFMNPQRSTUVWXYDZ',
  'AHXCKZNYPQRSTDVWUOJLIBMEFG',
  'AIJKLMBNOPQRCDEFGHSTUVWXYZ',
  'AJKLMBNOPQRCDEFGHISTUVWXYZ',
  'AKLMNOPQRSBTUVWXYZCDEFGHIJ',
  'ALMNOPQRSTCDEFGHIJKUVWXYZB',
  'AMNOPQRSTUDEFGHIJKLVWXYZBC',
];

function encodeJefferson(text: string, rowOffset: number, decode: boolean): string {
  const off = mod(Number(rowOffset) || 6, 26);
  const delta = decode ? -off : off;
  return mapLetters(text, (_idx, pos, ch) => {
    const wheel = JEFFERSON_WHEELS[pos % JEFFERSON_WHEELS.length];
    const i = wheel.indexOf(ch);
    return i >= 0 ? wheel[mod(i + delta, 26)] : ch;
  });
}

const def: LocalCipherDef = {
    id: 'cylindre_jefferson',
    name: 'Cylindre de Jefferson',
    capability: 'alphabetic',
    settings: [{ key: 'offset', label: 'Ligne lue (1–25)', type: 'number', defaultValue: 6, min: 1, max: 25 }],
    encode: (t, o) => encodeJefferson(t, Number(o?.offset ?? 6), false),
    decode: (t, o) => encodeJefferson(t, Number(o?.offset ?? 6), true),
  };

export const CYLINDRE_JEFFERSON_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "cylindre_jefferson",
  name: "Cylindre de Jefferson",
  capability: "alphabetic" as const,
  settings: CYLINDRE_JEFFERSON_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
