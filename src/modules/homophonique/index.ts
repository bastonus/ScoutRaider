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

function buildHomophonicTable(seedStr: string): { enc: Map<string, string[]>; dec: Map<string, string> } {
  const weights = [4, 2, 2, 3, 7, 2, 2, 2, 4, 1, 1, 3, 2, 4, 4, 2, 1, 4, 4, 4, 4, 2, 1, 1, 1, 1];
  const pool = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, '0'));
  const kw = cleanKeyword(seedStr, 'SCOUT');
  let h = 0;
  for (const c of kw) h = (h * 31 + c.charCodeAt(0)) % 997;
  for (let i = pool.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) & 0x7fffffff;
    const j = h % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const enc = new Map<string, string[]>();
  const dec = new Map<string, string>();
  let cursor = 0;
  for (let l = 0; l < 26; l++) {
    const ch = AZ[l];
    const list: string[] = [];
    for (let k = 0; k < weights[l] && cursor < pool.length; k++) {
      const code = pool[cursor++];
      list.push(code);
      dec.set(code, ch);
    }
    enc.set(ch, list);
  }
  return { enc, dec };
}

function encodeHomophonic(text: string, keyStr: string, decode: boolean): string {
  const { enc, dec } = buildHomophonicTable(keyStr);
  if (!decode) {
    const count: Record<string, number> = {};
    const out: string[] = [];
    for (const ch of cleanAlpha(text)) {
      const list = enc.get(ch);
      if (list) {
        const i = (count[ch] ?? 0) % list.length;
        count[ch] = i + 1;
        out.push(list[i]);
      } else if (ch === ' ') {
        out.push('/');
      }
    }
    return out.join(' ');
  }
  return text
    .trim()
    .split(/\s+/)
    .map((tok) => (tok === '/' ? ' ' : dec.get(tok) ?? tok))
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
    id: 'chiffre_homophonique',
    name: "Homophonique",
    capability: 'alphabetic',
    settings: [KEY_FIELD],
    encode: (t, o) => encodeHomophonic(t, String(o?.key ?? 'SCOUT'), false),
    decode: (t, o) => encodeHomophonic(t, String(o?.key ?? 'SCOUT'), true),
  };

export const CHIFFRE_HOMOPHONIQUE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_homophonique",
  name: "Homophonique",
  capability: "alphabetic" as const,
  settings: CHIFFRE_HOMOPHONIQUE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
