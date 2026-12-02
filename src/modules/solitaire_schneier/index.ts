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

function encodeSolitaire(text: string, keyStr: string, decode: boolean): string {
  const deck = Array.from({ length: 54 }, (_, i) => i + 1); // 53=Joker A, 54=Joker B
  const moveDown = (card: number, count: number) => {
    for (let t = 0; t < count; t++) {
      const idx = deck.indexOf(card);
      const nextIdx = (idx + 1) % 54;
      if (idx === 53) {
        deck.pop();
        deck.splice(1, 0, card);
      } else {
        [deck[idx], deck[nextIdx]] = [deck[nextIdx], deck[idx]];
      }
    }
  };
  const stepDeck = (): number => {
    moveDown(53, 1);
    moveDown(54, 2);
    const j1 = deck.indexOf(53);
    const j2 = deck.indexOf(54);
    const lo = Math.min(j1, j2);
    const hi = Math.max(j1, j2);
    const triple = [...deck.slice(hi + 1), ...deck.slice(lo, hi + 1), ...deck.slice(0, lo)];
    deck.splice(0, 54, ...triple);
    const bottom = deck[53] >= 53 ? 53 : deck[53];
    if (bottom < 53) {
      const cut = [...deck.slice(bottom, 53), ...deck.slice(0, bottom), deck[53]];
      deck.splice(0, 54, ...cut);
    }
    const top = deck[0] >= 53 ? 53 : deck[0];
    const outCard = deck[top];
    if (outCard >= 53) return stepDeck();
    return ((outCard - 1) % 26) + 1;
  };
  for (const ch of cleanKeyword(keyStr, 'SOLITAIRE')) {
    stepDeck();
    const k = AZ.indexOf(ch) + 1;
    const cut = [...deck.slice(k, 53), ...deck.slice(0, k), deck[53]];
    deck.splice(0, 54, ...cut);
  }
  return mapLetters(text, (idx) => {
    const ks = stepDeck();
    return AZ[mod(idx + (decode ? -ks : ks), 26)];
  });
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
    id: 'chiffre_solitaire_schneier',
    name: "Solitaire (Schneier)",
    capability: 'alphabetic',
    settings: [{ ...KEY_FIELD, defaultValue: 'SOLITAIRE' }],
    encode: (t, o) => encodeSolitaire(t, String(o?.key ?? 'SOLITAIRE'), false),
    decode: (t, o) => encodeSolitaire(t, String(o?.key ?? 'SOLITAIRE'), true),
  };

export const CHIFFRE_SOLITAIRE_SCHNEIER_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_solitaire_schneier",
  name: "Solitaire (Schneier)",
  capability: "alphabetic" as const,
  settings: CHIFFRE_SOLITAIRE_SCHNEIER_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
