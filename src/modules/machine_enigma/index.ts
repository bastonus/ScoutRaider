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

const ENIGMA_ROTORS: Record<string, { wiring: string; notch: string }> = {
  I: { wiring: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', notch: 'Q' },
  II: { wiring: 'AJDKSIRUXBLHWTMCQGZNPYFVOE', notch: 'E' },
  III: { wiring: 'BDFHJLCPRTXVZNYEIWGAKMUSQO', notch: 'V' },
  IV: { wiring: 'ESOVPZJAYQUIRHXLNFTGKDCMWB', notch: 'J' },
  V: { wiring: 'VZBRGITYUPSDNHLXAWMJQOFECK', notch: 'Z' },
};

const ENIGMA_REFLECTORS: Record<string, string> = {
  B: 'YRUHQSLDPXNGOKMIEBFZCWVJAT',
  C: 'FVPJIAOYEDRZXWGCTKUQSBNMHL',
};

function encodeEnigma(
  text: string,
  rotorsStr: string,
  posStr: string,
  plugStr: string,
  reflectorKey: string,
): string {
  const rotorIds = String(rotorsStr || 'I II III').toUpperCase().split(/[\s,-]+/).filter((r) => ENIGMA_ROTORS[r]);
  const rL = ENIGMA_ROTORS[rotorIds[0] || 'I'] || ENIGMA_ROTORS.I;
  const rM = ENIGMA_ROTORS[rotorIds[1] || 'II'] || ENIGMA_ROTORS.II;
  const rR = ENIGMA_ROTORS[rotorIds[2] || 'III'] || ENIGMA_ROTORS.III;
  const refl = ENIGMA_REFLECTORS[(reflectorKey || 'B').toUpperCase()] || ENIGMA_REFLECTORS.B;

  const initPos = cleanKeyword(posStr || 'AAA', 'AAA').padEnd(3, 'A');
  let pL = AZ.indexOf(initPos[0]);
  let pM = AZ.indexOf(initPos[1]);
  let pR = AZ.indexOf(initPos[2]);

  const plug = new Map<number, number>();
  for (const pair of cleanAlpha(plugStr || '').split(/\s+/)) {
    if (pair.length === 2 && AZ.includes(pair[0]) && AZ.includes(pair[1])) {
      const a = AZ.indexOf(pair[0]);
      const b = AZ.indexOf(pair[1]);
      if (!plug.has(a) && !plug.has(b)) {
        plug.set(a, b);
        plug.set(b, a);
      }
    }
  }

  const fwd = (c: number, wiring: string, pos: number) =>
    mod(AZ.indexOf(wiring[mod(c + pos, 26)]) - pos, 26);
  const bwd = (c: number, wiring: string, pos: number) =>
    mod(wiring.indexOf(AZ[mod(c + pos, 26)]) - pos, 26);

  return mapLetters(text, (idx) => {
    const mAtNotch = AZ[pM] === rM.notch;
    const rAtNotch = AZ[pR] === rR.notch;
    if (mAtNotch) {
      pL = mod(pL + 1, 26);
      pM = mod(pM + 1, 26);
    } else if (rAtNotch) {
      pM = mod(pM + 1, 26);
    }
    pR = mod(pR + 1, 26);

    let sig = plug.get(idx) ?? idx;
    sig = fwd(sig, rR.wiring, pR);
    sig = fwd(sig, rM.wiring, pM);
    sig = fwd(sig, rL.wiring, pL);
    sig = AZ.indexOf(refl[sig]);
    sig = bwd(sig, rL.wiring, pL);
    sig = bwd(sig, rM.wiring, pM);
    sig = bwd(sig, rR.wiring, pR);
    sig = plug.get(sig) ?? sig;
    return AZ[sig];
  });
}

const def: LocalCipherDef = {
    id: 'chiffre_machine_enigma',
    name: 'Machine Enigma',
    capability: 'alphabetic',
    settings: [
      { key: 'key2', label: 'Rotors (I–V)', type: 'text', defaultValue: 'I II III', uppercase: true },
      { key: 'key', label: 'Position initiale (3 lettres)', type: 'text', defaultValue: 'AAA', uppercase: true },
      { key: 'key3', label: 'Tableau de connexions (ex: AB CD)', type: 'text', defaultValue: '', uppercase: true },
      { key: 'variant', label: 'Réflecteur', type: 'select', defaultValue: 'B', options: [{ value: 'B', label: 'UKW-B' }, { value: 'C', label: 'UKW-C' }] },
    ],
    encode: (t, o) => encodeEnigma(t, String(o?.key2 ?? 'I II III'), String(o?.key ?? 'AAA'), String(o?.key3 ?? ''), String(o?.variant ?? 'B')),
    decode: (t, o) => encodeEnigma(t, String(o?.key2 ?? 'I II III'), String(o?.key ?? 'AAA'), String(o?.key3 ?? ''), String(o?.variant ?? 'B')),
  };

export const CHIFFRE_MACHINE_ENIGMA_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_machine_enigma",
  name: "Machine Enigma",
  capability: "alphabetic" as const,
  settings: CHIFFRE_MACHINE_ENIGMA_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
