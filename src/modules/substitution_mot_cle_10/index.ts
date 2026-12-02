import { normalizeAccents, type ModuleSettingField } from '../utils';

export const SUBSTITUTION_MOT_CLE_10_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Mot-clé (10 lettres)',
    type: 'text',
    defaultValue: 'CHARLESTON',
    uppercase: true,
    placeholder: 'CHARLESTON',
  },
];

function buildTenLetterKey(keyword: string = 'CHARLESTON'): string {
  const clean = normalizeAccents(keyword).toUpperCase().replace(/[^A-Z]/g, '');
  const seen: string[] = [];
  for (const ch of clean + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (!seen.includes(ch)) seen.push(ch);
    if (seen.length === 10) break;
  }
  return seen.join('');
}

export function encodeSubstitutionMotCle10(
  text: string,
  key: string = 'CHARLESTON',
  decode: boolean = false,
): { encoded_text: string; key: string } {
  const mapKey = buildTenLetterKey(key);
  if (!decode) {
    const encoded_text = text.replace(/\d/g, (d) => mapKey[Number(d)] ?? d);
    return { encoded_text, key: mapKey };
  }
  const upper = normalizeAccents(text).toUpperCase();
  const encoded_text = upper
    .split('')
    .map((ch) => {
      const idx = mapKey.indexOf(ch);
      return idx >= 0 ? String(idx) : ch;
    })
    .join('');
  return { encoded_text, key: mapKey };
}

export default {
  id: 'substitution_mot_cle_10',
  name: 'Substitution par mot-clé (10 lettres)',
  capability: 'numeric',
  settings: SUBSTITUTION_MOT_CLE_10_SETTINGS,
  transform: (text: string, opts?: { key?: string; decode?: boolean }) =>
    encodeSubstitutionMotCle10(text, opts?.key ?? 'CHARLESTON', opts?.decode ?? false)
      .encoded_text,
  encode: encodeSubstitutionMotCle10,
};
