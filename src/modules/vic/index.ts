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

function cleanKeyword(key: unknown, fallback = 'SCOUT'): string {
  const k = cleanAlpha(String(key ?? '')).replace(/[^A-Z]/g, '');
  return k || fallback;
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

function encodeVic(text: string, keyStr: string, dateDigits: string, decode: boolean): string {
  const { r1, r2, enc, dec } = buildCheckerboard(keyStr || 'ATONERSI', '2,6');
  const k = cleanKeyword(dateDigits || keyStr || 'VICTOR', 'VICTOR');
  const colOrder = k
    .split('')
    .map((c, i) => ({ c, i }))
    .sort((a, b) => a.c.localeCompare(b.c) || a.i - b.i);
  const cols = colOrder.length;

  const transpose = (s: string, rev: boolean): string => {
    const rows = Math.ceil(s.length / cols);
    if (!rev) {
      const arr = Array.from({ length: cols }, () => '');
      for (let i = 0; i < s.length; i++) arr[i % cols] += s[i];
      return colOrder.map(({ i }) => arr[i]).join('');
    }
    const base = Math.floor(s.length / cols);
    const extra = s.length % cols;
    const colStrs = Array(cols).fill('');
    let cur = 0;
    for (const { i } of colOrder) {
      const len = base + (i < extra ? 1 : 0);
      colStrs[i] = s.slice(cur, cur + len);
      cur += len;
    }
    let out = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (colStrs[c][r]) out += colStrs[c][r];
      }
    }
    return out;
  };

  if (!decode) {
    let digits = '';
    for (const ch of cleanAlpha(text)) {
      if (enc.has(ch)) digits += enc.get(ch);
    }
    return transpose(digits, false);
  }
  const plainDigits = transpose(text.replace(/\D/g, ''), true);
  let out = '';
  let i = 0;
  while (i < plainDigits.length) {
    const ch = plainDigits[i];
    if ((ch === r1 || ch === r2) && i + 1 < plainDigits.length) {
      out += dec.get(plainDigits.slice(i, i + 2)) ?? '';
      i += 2;
    } else {
      out += dec.get(ch) ?? '';
      i++;
    }
  }
  return out;
}

const def: LocalCipherDef = {
    id: 'chiffre_vic',
    name: "VIC",
    capability: 'alphabetic',
    settings: [
      { key: 'key', label: 'Phrase damier', type: 'text', defaultValue: 'ATONERSI', uppercase: true },
      { key: 'key2', label: 'Clé transposition', type: 'text', defaultValue: 'VICTOR', uppercase: true },
    ],
    encode: (t, o) => encodeVic(t, String(o?.key ?? 'ATONERSI'), String(o?.key2 ?? 'VICTOR'), false),
    decode: (t, o) => encodeVic(t, String(o?.key ?? 'ATONERSI'), String(o?.key2 ?? 'VICTOR'), true),
  };

export const CHIFFRE_VIC_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_vic",
  name: "VIC",
  capability: "alphabetic" as const,
  settings: CHIFFRE_VIC_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
