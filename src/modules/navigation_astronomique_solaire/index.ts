/**
 * Navigation astronomique / solaire — Calcul d'azimut solaire, direction d'ombre et cadran de montre.
 */
import type { ModuleSettingField } from '../utils';

export const NAVIGATION_SOLAIRE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Cadran solaire & ombre SVG' },
      { value: 'text', label: 'Azimut solaire & ombre (texte)' },
    ],
  },
  {
    key: 'utcOffset',
    label: 'Heure légale (fuseau France)',
    type: 'select',
    defaultValue: '2',
    options: [
      { value: '2', label: 'UTC+2 (heure d’été)' },
      { value: '1', label: 'UTC+1 (heure d’hiver)' },
      { value: '0', label: 'UTC+0 (heure solaire pure)' },
    ],
  },
  {
    key: 'hemisphere',
    label: 'Hémisphère',
    type: 'select',
    defaultValue: 'N',
    options: [
      { value: 'N', label: 'Nord (midi solaire au Sud 180°)' },
      { value: 'S', label: 'Sud (midi solaire au Nord 0°)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caps Soleil / Ombre',
    type: 'toggle',
    defaultValue: true,
  },
];

interface SolarFix {
  hh: number;
  mm: number;
  solarHour: number;
  sunAz: number;
  shadowAz: number;
}

function normAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function parseSolarTimes(
  input: string,
  options: { utcOffset?: string | number; hemisphere?: string } = {},
): SolarFix[] {
  const utcOffset = Number(options.utcOffset ?? 2);
  const hemi = String(options.hemisphere || 'N').toUpperCase() === 'S' ? 'S' : 'N';
  const matches = Array.from(input.matchAll(/\b(\d{1,2})\s*[:hH]\s*(\d{2})\b/g));
  const out: SolarFix[] = [];

  for (const m of matches) {
    const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
    const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
    const localHour = hh + mm / 60;
    const solarHour = ((localHour - utcOffset + 24) % 24);
    const hourAngle = (solarHour - 12) * 15;
    const sunAz = normAngle(hemi === 'N' ? 180 + hourAngle : -hourAngle);
    const shadowAz = normAngle(sunAz + 180);
    out.push({ hh, mm, solarHour, sunAz, shadowAz });
  }
  return out;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function encodeNavigationSolaire(
  text: string,
  options: { utcOffset?: string | number; hemisphere?: string } = {},
): { encoded_text: string } {
  const fixes = parseSolarTimes(text, options);
  if (fixes.length === 0) return { encoded_text: text.trim() };

  return {
    encoded_text: fixes
      .map(
        (f) =>
          `${pad2(f.hh)}h${pad2(f.mm)} → Soleil ${Math.round(f.sunAz)}° · Ombre ${Math.round(f.shadowAz)}°`,
      )
      .join(' ; '),
  };
}

export function decodeNavigationSolaire(
  encoded: string,
  options: { utcOffset?: string | number; hemisphere?: string } = {},
): { decoded_text: string } {
  const timeMatches = Array.from(encoded.matchAll(/(\d{2})h(\d{2})\s*→/g));
  if (timeMatches.length > 0) {
    return { decoded_text: timeMatches.map((m) => `${m[1]}:${m[2]}`).join(' ; ') };
  }
  const azMatch = encoded.match(/Soleil\s+(\d+(?:[.,]\d+)?)\s*°/i);
  if (azMatch) {
    const utcOffset = Number(options.utcOffset ?? 2);
    const hemi = String(options.hemisphere || 'N').toUpperCase() === 'S' ? 'S' : 'N';
    const sunAz = parseFloat(azMatch[1].replace(',', '.'));
    const hourAngle = hemi === 'N' ? sunAz - 180 : -sunAz;
    const solarH = ((12 + hourAngle / 15) % 24 + 24) % 24;
    const localH = ((solarH + utcOffset) % 24 + 24) % 24;
    const hh = Math.floor(localH);
    const mm = Math.round((localH - hh) * 60) % 60;
    return { decoded_text: `${pad2(hh)}:${pad2(mm)}` };
  }
  return { decoded_text: encoded };
}

export function renderNavigationSolaireSvg(
  text: string,
  options: {
    utcOffset?: string | number;
    hemisphere?: string;
    showLabels?: boolean;
    showSvgLabels?: boolean;
  } = {},
): string {
  const fixes = parseSolarTimes(text, options);
  const fix = fixes[0] ?? parseSolarTimes('14:30', options)[0];
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const r = 74;

  const sunRad = (fix.sunAz * Math.PI) / 180;
  const shRad = (fix.shadowAz * Math.PI) / 180;
  const sx = cx + r * Math.sin(sunRad);
  const sy = cy - r * Math.cos(sunRad);
  const ox = cx + r * 0.85 * Math.sin(shRad);
  const oy = cy - r * 0.85 * Math.cos(shRad);

  const parts: string[] = [
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.4"/>`,
    `<line x1="${cx}" y1="${cy - r - 6}" x2="${cx}" y2="${cy + r + 6}" stroke="currentColor" stroke-opacity="0.18"/>`,
    `<line x1="${cx - r - 6}" y1="${cy}" x2="${cx + r + 6}" y2="${cy}" stroke="currentColor" stroke-opacity="0.18"/>`,
    `<text x="${cx}" y="20" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.75">N 0°</text>`,
    `<text x="${cx}" y="${size - 10}" text-anchor="middle" font-size="9" font-weight="600" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.65">S 180°</text>`,
    `<text x="${size - 14}" y="${cy + 3}" text-anchor="middle" font-size="9" font-weight="600" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.65">E</text>`,
    `<text x="14" y="${cy + 3}" text-anchor="middle" font-size="9" font-weight="600" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.65">O</text>`,
    `<line x1="${cx}" y1="${cy}" x2="${sx.toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#D97706" stroke-width="2" stroke-dasharray="4 2.5"/>`,
    `<line x1="${cx}" y1="${cy}" x2="${ox.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="currentColor" stroke-width="2.5" opacity="0.72" stroke-linecap="round"/>`,
    `<circle cx="${cx}" cy="${cy}" r="3.5" fill="currentColor"/>`,
    `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="7" fill="#F59E0B" stroke="#FFFFFF" stroke-width="1.3"/>`,
  ];

  if (showLabels) {
    parts.push(
      `<text x="${cx}" y="${cy + r + 19}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="#D97706">${pad2(fix.hh)}h${pad2(fix.mm)} · Soleil ${Math.round(fix.sunAz)}° / Ombre ${Math.round(fix.shadowAz)}°</text>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="inline-block overflow-visible" role="img" aria-label="Cadran solaire et ombre">${parts.join('')}</svg>`;
}

export function getNavigationSolaireAnnexeData(options: { utcOffset?: string | number; hemisphere?: string } = {}) {
  const utc = Number(options.utcOffset ?? 2);
  const hemi = String(options.hemisphere || 'N').toUpperCase() === 'S' ? 'Sud' : 'Nord';
  return {
    title: `Navigation solaire & cadran d’ombres (UTC+${utc}, Hémisphère ${hemi})`,
    subtitle: 'Méthode de la montre à aiguilles et direction de l’ombre portée',
    explanation:
      'En hémisphère Nord, pointez l’aiguille des heures (en heure solaire = heure légale − décalage UTC) vers le Soleil : la bissectrice entre cette aiguille et le chiffre 12 indique le Sud (180°). L’ombre d’un bâton vertical pointe exactement à +180° du Soleil.',
    diagramSvg: renderNavigationSolaireSvg('14:30', { ...options, showLabels: true }),
    pairs: [
      { key: '08h solaire', value: 'Soleil ≈ 120° (ESE) · Ombre 300°' },
      { key: '12h solaire', value: 'Soleil = 180° (S) · Ombre 0° (N)' },
      { key: '16h solaire', value: 'Soleil ≈ 240° (OSO) · Ombre 60°' },
      { key: '18h solaire', value: 'Soleil ≈ 270° (O) · Ombre 90° (E)' },
    ],
  };
}

export default {
  id: 'navigation_astronomique_solaire',
  name: 'Navigation astronomique / solaire',
  capability: 'map_path',
  settings: NAVIGATION_SOLAIRE_SETTINGS,
  encode: encodeNavigationSolaire,
  decode: decodeNavigationSolaire,
  renderSvg: renderNavigationSolaireSvg,
  getAnnexeData: getNavigationSolaireAnnexeData,
  transform: (text: string, opts?: { utcOffset?: string | number; hemisphere?: string }) =>
    encodeNavigationSolaire(text, opts).encoded_text,
};
