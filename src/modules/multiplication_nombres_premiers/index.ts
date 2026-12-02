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

const PRIMES_50 = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71,
  73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151,
  157, 163, 167, 173, 179, 181, 191, 193, 197, 199, 211, 223, 227, 229,
];

function encodePrimeMultiplication(text: string, decode: boolean): string {
  if (!decode) {
    const words = cleanAlpha(text).split(/\s+/).filter(Boolean);
    return words
      .map((w) => {
        let prod = 1n;
        let idx = 0;
        for (const ch of w) {
          const val = AZ.indexOf(ch);
          const dIdx = val >= 0 ? val + 1 : /[0-9]/.test(ch) ? 27 + Number(ch) : 0;
          if (dIdx > 0) {
            const p = BigInt(PRIMES_50[idx % PRIMES_50.length]);
            prod *= p ** BigInt(dIdx);
            idx++;
          }
        }
        return prod.toString();
      })
      .join(' ');
  }
  return text
    .trim()
    .split(/\s+/)
    .map((tok) => {
      if (!/^\d+$/.test(tok)) return tok;
      let val = BigInt(tok);
      if (val <= 1n) return '';
      let word = '';
      for (const prime of PRIMES_50) {
        const bp = BigInt(prime);
        let exp = 0;
        while (val % bp === 0n) {
          exp++;
          val /= bp;
        }
        if (exp > 0) {
          word += exp <= 26 ? AZ[exp - 1] : String(exp - 27);
        }
        if (val === 1n) break;
      }
      return word;
    })
    .join(' ');
}

const def: LocalCipherDef = {
    id: 'chiffre_multiplication_nombres_premiers',
    name: "Multiplication Nombres Premiers",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodePrimeMultiplication(t, false),
    decode: (t) => encodePrimeMultiplication(t, true),
  };

export const CHIFFRE_MULTIPLICATION_NOMBRES_PREMIERS_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_multiplication_nombres_premiers",
  name: "Multiplication Nombres Premiers",
  capability: "alphanumeric" as const,
  settings: CHIFFRE_MULTIPLICATION_NOMBRES_PREMIERS_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
