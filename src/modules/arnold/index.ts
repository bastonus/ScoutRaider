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

function encodeArnold(text: string, bookText: string, decode: boolean): string {
  const dict = (cleanAlpha(bookText || 'SCOUTS DE FRANCE TOUJOURS PRETS A SERVIR LE PROCHAIN DANS LA FORET').match(/[A-Z0-9]+/g) || ['SCOUT']);
  const letterMap = new Map<string, string[]>();
  dict.forEach((word, wIdx) => {
    const ch = word[0];
    if (!letterMap.has(ch)) letterMap.set(ch, []);
    letterMap.get(ch)!.push(`${wIdx + 1}`);
  });
  if (!decode) {
    const occ: Record<string, number> = {};
    const toks: string[] = [];
    for (const ch of cleanAlpha(text)) {
      if (AZ.includes(ch)) {
        const list = letterMap.get(ch);
        if (list && list.length > 0) {
          const i = (occ[ch] ?? 0) % list.length;
          occ[ch] = i + 1;
          toks.push(`${list[i]}.1`);
        } else {
          toks.push(`0.${AZ.indexOf(ch) + 1}`);
        }
      } else if (ch === ' ') {
        toks.push('/');
      }
    }
    return toks.join(' ');
  }
  return text
    .trim()
    .split(/\s+/)
    .map((tok) => {
      if (tok === '/') return ' ';
      const [wStr, lStr] = tok.split('.');
      const w = parseInt(wStr, 10);
      const l = parseInt(lStr || '1', 10);
      if (w === 0 && l >= 1 && l <= 26) return AZ[l - 1];
      const word = dict[w - 1];
      return word ? word[Math.max(0, l - 1)] || word[0] : tok;
    })
    .join('');
}

const def: LocalCipherDef = {
    id: 'chiffre_arnold',
    name: "Arnold",
    capability: 'alphabetic',
    settings: [{ key: 'bookText', label: 'Texte dictionnaire', type: 'text', defaultValue: 'SCOUTS DE FRANCE TOUJOURS PRETS A SERVIR LE PROCHAIN DANS LA FORET' }],
    encode: (t, o) => encodeArnold(t, String(o?.bookText ?? ''), false),
    decode: (t, o) => encodeArnold(t, String(o?.bookText ?? ''), true),
  };

export const CHIFFRE_ARNOLD_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_arnold",
  name: "Arnold",
  capability: "alphabetic" as const,
  settings: CHIFFRE_ARNOLD_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
