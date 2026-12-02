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

function encodeChaocipher(text: string, leftStart: string, rightStart: string, decode: boolean): string {
  let left = buildKeyedAlphabet(leftStart || 'HXUCZVAMDSLKPEFJRIGTWOBNYQ');
  let right = buildKeyedAlphabet(rightStart || 'PTLNBQDEOYSFAVZKGJRIHWXUMC');
  const rotatePermute = (l: string, r: string, idx: number): [string, string] => {
    // Rotate left to idx -> nadir at index 13, shift 1..13 left by 1
    let lRot = l.slice(idx) + l.slice(0, idx);
    lRot = lRot[0] + lRot.slice(2, 14) + lRot[1] + lRot.slice(14);
    // Rotate right so idx moves to 0, then shift one more left so idx is at end
    let rRot = r.slice(idx) + r.slice(0, idx);
    rRot = rRot.slice(1) + rRot[0];
    rRot = rRot.slice(0, 2) + rRot.slice(3, 14) + rRot[2] + rRot.slice(14);
    return [lRot, rRot];
  };

  return mapLetters(text, (_i, _p, ch) => {
    if (!decode) {
      const idx = right.indexOf(ch);
      if (idx < 0) return ch;
      const cipherCh = left[idx];
      [left, right] = rotatePermute(left, right, idx);
      return cipherCh;
    }
    const idx = left.indexOf(ch);
    if (idx < 0) return ch;
    const plainCh = right[idx];
    [left, right] = rotatePermute(left, right, idx);
    return plainCh;
  });
}

const def: LocalCipherDef = {
    id: 'chiffre_chaocipher',
    name: "Chaocipher",
    capability: 'alphabetic',
    settings: [
      { key: 'key', label: 'Roue gauche', type: 'text', defaultValue: 'HXUCZVAMDSLKPEFJRIGTWOBNYQ', uppercase: true },
      { key: 'key2', label: 'Roue droite', type: 'text', defaultValue: 'PTLNBQDEOYSFAVZKGJRIHWXUMC', uppercase: true },
    ],
    encode: (t, o) => encodeChaocipher(t, String(o?.key ?? ''), String(o?.key2 ?? ''), false),
    decode: (t, o) => encodeChaocipher(t, String(o?.key ?? ''), String(o?.key2 ?? ''), true),
  };

export const CHIFFRE_CHAOCIPHER_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_chaocipher",
  name: "Chaocipher",
  capability: "alphabetic" as const,
  settings: CHIFFRE_CHAOCIPHER_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
