import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const enc = new TextEncoder();

const dec = new TextDecoder();

function toBytes(text: string): Uint8Array {
  return enc.encode(text);
}

function fromBytes(bytes: Uint8Array): string {
  try {
    return dec.decode(bytes);
  } catch {
    return '';
  }
}

function modPow(base: bigint, exp: bigint, modVal: bigint): bigint {
  let result = 1n;
  let b = ((base % modVal) + modVal) % modVal;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % modVal;
    e >>= 1n;
    b = (b * b) % modVal;
  }
  return result;
}

function egcd(a: bigint, b: bigint): [bigint, bigint, bigint] {
  if (a === 0n) return [b, 0n, 1n];
  const [g, y, x] = egcd(b % a, a);
  return [g, x - (b / a) * y, y];
}

function modInvBig(e: bigint, phi: bigint): bigint {
  const [g, x] = egcd(((e % phi) + phi) % phi, phi);
  if (g !== 1n) return 1n;
  return ((x % phi) + phi) % phi;
}

function encodeRsa(text: string, pVal: number, qVal: number, eVal: number, decode: boolean): string {
  const p = BigInt(Math.max(17, pVal || 61));
  const q = BigInt(Math.max(19, qVal || 53));
  const n = p * q;
  const phi = (p - 1n) * (q - 1n);
  const e = BigInt(eVal || 17);
  const d = modInvBig(e, phi);
  if (!decode) {
    return Array.from(toBytes(text))
      .map((b) => modPow(BigInt(b), e, n).toString())
      .join(' ');
  }
  const bytes: number[] = [];
  for (const tok of text.trim().split(/\s+/)) {
    if (!/^\d+$/.test(tok)) continue;
    const m = Number(modPow(BigInt(tok), d, n));
    if (m >= 0 && m <= 255) bytes.push(m);
  }
  return fromBytes(new Uint8Array(bytes));
}

const def: LocalCipherDef = {
    id: 'chiffre_rsa',
    name: "RSA",
    capability: 'alphanumeric',
    settings: [
      { key: 'rsaP', label: 'Premier p', type: 'number', defaultValue: 61, min: 17, max: 9973 },
      { key: 'rsaQ', label: 'Premier q', type: 'number', defaultValue: 53, min: 19, max: 9973 },
      { key: 'rsaE', label: 'Exposant public e', type: 'number', defaultValue: 17, min: 3, max: 65537 },
    ],
    encode: (t, o) => encodeRsa(t, Number(o?.rsaP ?? 61), Number(o?.rsaQ ?? 53), Number(o?.rsaE ?? 17), false),
    decode: (t, o) => encodeRsa(t, Number(o?.rsaP ?? 61), Number(o?.rsaQ ?? 53), Number(o?.rsaE ?? 17), true),
  };

export const CHIFFRE_RSA_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_rsa",
  name: "RSA",
  capability: "alphanumeric" as const,
  settings: CHIFFRE_RSA_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
