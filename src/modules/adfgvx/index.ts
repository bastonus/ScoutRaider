import { normalizeAccents, type ModuleSettingField } from '../utils';

export const ADFGVX_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Mot-clé de transposition',
    type: 'text',
    defaultValue: 'RAID',
    uppercase: true,
    placeholder: 'RAID',
  },
];

const ADFGVX_HEADERS = ['A', 'D', 'F', 'G', 'V', 'X'];
const ADFGVX_GRID = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function encodeAdfgvx(
  text: string,
  key: string = 'RAID',
  decode: boolean = false,
): { encoded_text: string; key: string } {
  const cleanKey = (normalizeAccents(key).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'RAID');
  const cols = cleanKey.length;
  const keyOrder = cleanKey
    .split('')
    .map((ch, idx) => ({ ch, idx }))
    .sort((a, b) => a.ch.localeCompare(b.ch) || a.idx - b.idx);

  if (!decode) {
    const clean = normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9]/g, '');
    let fractioned = '';
    for (const ch of clean) {
      const i = ADFGVX_GRID.indexOf(ch);
      if (i >= 0) {
        fractioned += ADFGVX_HEADERS[Math.floor(i / 6)] + ADFGVX_HEADERS[i % 6];
      }
    }
    const columns: string[] = Array.from({ length: cols }, () => '');
    for (let i = 0; i < fractioned.length; i++) {
      columns[i % cols] += fractioned[i];
    }
    const encoded_text = keyOrder.map(({ idx }) => columns[idx]).join(' ');
    return { encoded_text, key: cleanKey };
  }

  // Decode
  const cipher = text.toUpperCase().replace(/[^ADFGVX]/g, '');
  const total = cipher.length;
  const baseLen = Math.floor(total / cols);
  const extra = total % cols;
  const colStrings: string[] = Array(cols).fill('');

  let cursor = 0;
  for (const { idx } of keyOrder) {
    const len = baseLen + (idx < extra ? 1 : 0);
    colStrings[idx] = cipher.slice(cursor, cursor + len);
    cursor += len;
  }

  let fractioned = '';
  const maxRows = baseLen + (extra > 0 ? 1 : 0);
  for (let r = 0; r < maxRows; r++) {
    for (let c = 0; c < cols; c++) {
      if (colStrings[c][r]) fractioned += colStrings[c][r];
    }
  }

  let decoded = '';
  for (let i = 0; i + 1 < fractioned.length; i += 2) {
    const r = ADFGVX_HEADERS.indexOf(fractioned[i]);
    const c = ADFGVX_HEADERS.indexOf(fractioned[i + 1]);
    if (r >= 0 && c >= 0) {
      decoded += ADFGVX_GRID[r * 6 + c];
    }
  }
  return { encoded_text: decoded, key: cleanKey };
}

export default {
  id: 'adfgvx',
  name: "ADFGVX",
  capability: 'alphanumeric',
  settings: ADFGVX_SETTINGS,
  transform: (text: string, opts?: { key?: string; decode?: boolean }) =>
    encodeAdfgvx(text, opts?.key ?? 'RAID', opts?.decode ?? false).encoded_text,
  encode: encodeAdfgvx,
};
