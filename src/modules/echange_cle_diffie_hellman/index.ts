import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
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

const def: LocalCipherDef = {
    id: 'echange_cle_diffie_hellman',
    name: 'Echange de Clés Diffie-Hellman',
    capability: 'alphanumeric',
    settings: [
      { key: 'rsaP', label: 'Modulo premier p', type: 'number', defaultValue: 23, min: 5, max: 99991 },
      { key: 'rsaE', label: 'Générateur g', type: 'number', defaultValue: 5, min: 2, max: 1000 },
      { key: 'offset', label: 'Secret privé a', type: 'number', defaultValue: 6, min: 1, max: 9999 },
    ],
    encode: (t, o) => {
      const p = BigInt(o?.rsaP ?? 23);
      const g = BigInt(o?.rsaE ?? 5);
      const a = BigInt(o?.offset ?? 6);
      const A = modPow(g, a, p);
      const bMatch = t.match(/\d+/);
      const B = bMatch ? BigInt(bMatch[0]) : modPow(g, 15n, p);
      const K = modPow(B, a, p);
      return `A=${A} · K_partagée=${K} (p=${p}, g=${g})`;
    },
    decode: (t) => t,
  };

export const ECHANGE_CLE_DIFFIE_HELLMAN_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "echange_cle_diffie_hellman",
  name: "Echange de Clés Diffie-Hellman",
  capability: "alphanumeric" as const,
  settings: ECHANGE_CLE_DIFFIE_HELLMAN_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
