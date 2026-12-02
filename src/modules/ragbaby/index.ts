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

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function encodeRagbaby(text: string, keyStr: string, decode: boolean): string {
  const alpha24 = buildKeyedAlphabet(
    cleanAlpha(keyStr || 'RAGBABY').replace(/J/g, 'I').replace(/X/g, 'W'),
    'ABCDEFGHIKLMNOPQRSTUVWYZ',
  );
  const words = cleanAlpha(text).replace(/J/g, 'I').replace(/X/g, 'W').split(/(\s+)/);
  let wordIndex = 0;
  return words
    .map((seg) => {
      if (/^\s+$/.test(seg) || seg.length === 0) return seg;
      wordIndex++;
      let letterPos = wordIndex;
      let out = '';
      for (const ch of seg) {
        const idx = alpha24.indexOf(ch);
        if (idx < 0) {
          out += ch;
          continue;
        }
        out += alpha24[mod(idx + (decode ? -letterPos : letterPos), 24)];
        letterPos++;
      }
      return out;
    })
    .join('');
}

const KEY_FIELD: ModuleSettingField = {
  key: 'key',
  label: 'Mot-clé',
  type: 'text',
  defaultValue: 'SCOUT',
  uppercase: true,
  placeholder: 'SCOUT',
};

const def: LocalCipherDef = {
    id: 'chiffre_ragbaby',
    name: "Ragbaby",
    capability: 'alphabetic',
    settings: [{ ...KEY_FIELD, defaultValue: 'RAGBABY' }],
    encode: (t, o) => encodeRagbaby(t, String(o?.key ?? 'RAGBABY'), false),
    decode: (t, o) => encodeRagbaby(t, String(o?.key ?? 'RAGBABY'), true),
  };

export const CHIFFRE_RAGBABY_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_ragbaby",
  name: "Ragbaby",
  capability: "alphabetic" as const,
  settings: CHIFFRE_RAGBABY_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
