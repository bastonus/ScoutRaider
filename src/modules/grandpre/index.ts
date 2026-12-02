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

const GRANDPRE_WORDS = [
  'COURAGEUX',
  'HARDIMENT',
  'EXPLORATE',
  'MONTAGNES',
  'BIVOUAQUA',
  'SENTIERES',
  'BOUSSOLES',
  'VICTORIEN',
];

function buildGrandpreGrid(keyStr: string): string[] {
  const custom = cleanAlpha(keyStr || '')
    .split(/[\s,;]+/)
    .filter((w) => w.length >= 8);
  const rows = custom.length >= 8 ? custom.slice(0, 8) : GRANDPRE_WORDS;
  return rows.map((w) => w.slice(0, 8).padEnd(8, 'X'));
}

function encodeGrandpre(text: string, keyStr: string, decode: boolean): string {
  const rows = buildGrandpreGrid(keyStr);
  const coordsByChar = new Map<string, string[]>();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const ch = rows[r][c];
      if (!coordsByChar.has(ch)) coordsByChar.set(ch, []);
      coordsByChar.get(ch)!.push(`${r + 1}${c + 1}`);
    }
  }
  if (!decode) {
    const occ: Record<string, number> = {};
    const out: string[] = [];
    for (const ch of cleanAlpha(text)) {
      const list = coordsByChar.get(ch);
      if (list && list.length > 0) {
        const i = (occ[ch] ?? 0) % list.length;
        occ[ch] = i + 1;
        out.push(list[i]);
      } else if (AZ.includes(ch)) {
        out.push(`0${AZ.indexOf(ch) + 1}`);
      } else if (ch === ' ') {
        out.push('/');
      }
    }
    return out.join(' ');
  }
  return text
    .trim()
    .split(/\s+/)
    .map((tok) => {
      if (tok === '/') return ' ';
      if (/^0\d+$/.test(tok)) {
        const n = parseInt(tok, 10);
        return n >= 1 && n <= 26 ? AZ[n - 1] : tok;
      }
      if (/^[1-8][1-8]$/.test(tok)) {
        return rows[Number(tok[0]) - 1][Number(tok[1]) - 1];
      }
      return tok;
    })
    .join('');
}

const def: LocalCipherDef = {
    id: 'chiffre_grandpre',
    name: "Grandpré",
    capability: 'alphabetic',
    settings: [{ key: 'key', label: '8 mots de grille (8 lettres)', type: 'text', defaultValue: '', uppercase: true, placeholder: 'Par défaut (8 mots scouts)' }],
    encode: (t, o) => encodeGrandpre(t, String(o?.key ?? ''), false),
    decode: (t, o) => encodeGrandpre(t, String(o?.key ?? ''), true),
  };

export const CHIFFRE_GRANDPRE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_grandpre",
  name: "Grandpré",
  capability: "alphabetic" as const,
  settings: CHIFFRE_GRANDPRE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
