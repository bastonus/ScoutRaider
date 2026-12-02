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

function buildCheckerboard(keyStr: string, rowDigitsStr: string) {
  const dMatch = String(rowDigitsStr || '3,7').match(/\d/g) || ['3', '7'];
  const r1 = dMatch[0];
  const r2 = dMatch[1] && dMatch[1] !== r1 ? dMatch[1] : String((Number(r1) + 4) % 10);
  const full = buildKeyedAlphabet(keyStr || 'ESANTOIRU', AZ); // 26 letters
  const top8Digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].filter((d) => d !== r1 && d !== r2);
  const enc = new Map<string, string>();
  const dec = new Map<string, string>();
  for (let i = 0; i < 8; i++) {
    enc.set(full[i], top8Digits[i]);
    dec.set(top8Digits[i], full[i]);
  }
  for (let i = 0; i < 10; i++) {
    const ch = full[8 + i];
    const code = r1 + String(i);
    enc.set(ch, code);
    dec.set(code, ch);
  }
  for (let i = 0; i < 8; i++) {
    const ch = full[18 + i];
    const code = r2 + String(i);
    enc.set(ch, code);
    dec.set(code, ch);
  }
  return { r1, r2, enc, dec };
}

function encodeMonomeBinome(text: string, keyStr: string, rowsStr: string, decode: boolean): string {
  const { r1, r2, enc, dec } = buildCheckerboard(keyStr, rowsStr);
  if (!decode) {
    let out = '';
    for (const ch of cleanAlpha(text)) {
      if (enc.has(ch)) out += enc.get(ch);
      else if (ch === ' ') out += ' ';
    }
    return out;
  }
  let out = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === ' ') {
      out += ' ';
      i++;
      continue;
    }
    if ((ch === r1 || ch === r2) && i + 1 < text.length && /\d/.test(text[i + 1])) {
      const pair = text.slice(i, i + 2);
      out += dec.get(pair) ?? pair;
      i += 2;
    } else {
      out += dec.get(ch) ?? ch;
      i++;
    }
  }
  return out;
}

const def: LocalCipherDef = {
    id: 'chiffre_monome_binome',
    name: "Monome-Binome",
    capability: 'alphabetic',
    settings: [
      { key: 'key', label: 'Mot-clé (8 lettres freq.)', type: 'text', defaultValue: 'ESANTOIRU', uppercase: true },
      { key: 'key2', label: '2 chiffres préfixes', type: 'text', defaultValue: '3,7' },
    ],
    encode: (t, o) => encodeMonomeBinome(t, String(o?.key ?? 'ESANTOIRU'), String(o?.key2 ?? '3,7'), false),
    decode: (t, o) => encodeMonomeBinome(t, String(o?.key ?? 'ESANTOIRU'), String(o?.key2 ?? '3,7'), true),
  };

export const CHIFFRE_MONOME_BINOME_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_monome_binome",
  name: "Monome-Binome",
  capability: "alphabetic" as const,
  settings: CHIFFRE_MONOME_BINOME_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
