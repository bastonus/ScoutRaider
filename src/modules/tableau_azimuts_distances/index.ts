import type { ModuleSettingField } from '../utils';

/**
 * Tableau structuré d'azimuts et distances (roadbook textuel / tableau aligné).
 * Entrée ligne par ligne : "azimut° distance_m [repère]" (ex. "045° 320m Croisement pin").
 */
export const TABLEAU_AZIMUTS_SETTINGS: ModuleSettingField[] = [
  {
    key: 'preserveSpaces',
    label: 'Afficher la distance cumulée',
    type: 'toggle',
    defaultValue: true,
  },
];

export function encodeTableauAzimuts(
  text: string,
  showCumulative = true,
): { encoded_text: string } {
  if (!text.trim()) return { encoded_text: '' };
  let cum = 0;
  const rows: string[] = [];
  const rawLines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  rawLines.forEach((ln, idx) => {
    const m = ln.match(/^(\d+(?:[.,]\d+)?)\s*°?\s+(\d+(?:[.,]\d+)?)\s*m?(.*)$/i);
    if (!m) {
      rows.push(`${String(idx + 1).padStart(2, '0')} | — | — | ${ln}`);
      return;
    }
    const az = String(Math.round(parseFloat(m[1].replace(',', '.')) % 360)).padStart(3, '0');
    const dist = Math.round(parseFloat(m[2].replace(',', '.')));
    cum += dist;
    const note = m[3].trim() || '—';
    rows.push(
      showCumulative
        ? `${String(idx + 1).padStart(2, '0')} | ${az}° | ${dist} m | Σ ${cum} m | ${note}`
        : `${String(idx + 1).padStart(2, '0')} | ${az}° | ${dist} m | ${note}`,
    );
  });

  if (rows.length === 0) return { encoded_text: '' };
  const header = showCumulative
    ? '#  | Azimut | Dist. | Cumul  | Repère\n' + '—'.repeat(42)
    : '#  | Azimut | Dist. | Repère\n' + '—'.repeat(32);
  return { encoded_text: `${header}\n${rows.join('\n')}` };
}

export function decodeTableauAzimuts(text: string): { decoded_text: string } {
  return {
    decoded_text: text
      .split('\n')
      .filter((l) => /^\d{2}\s*\|/.test(l.trim()))
      .map((l) => {
        const cols = l.split('|').map((c) => c.trim());
        const az = cols[1]?.replace('°', '') || '';
        const dist = cols[2]?.replace(/\s*m$/i, '') || '';
        const note = cols.length >= 5 ? cols[4] : cols[3] || '';
        if (!az || az === '—') return note;
        return `${az}° ${dist}m${note && note !== '—' ? ` ${note}` : ''}`;
      })
      .join('\n'),
  };
}

export default {
  id: 'tableau_azimuts_distances',
  name: 'Tableau d’azimuts & distances',
  capability: 'map_path',
  settings: TABLEAU_AZIMUTS_SETTINGS,
  encode: encodeTableauAzimuts,
  decode: decodeTableauAzimuts,
};
