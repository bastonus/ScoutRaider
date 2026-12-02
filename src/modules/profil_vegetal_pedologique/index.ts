/**
 * Itinéraire par profil végétal et pédologique — Succession de milieux botaniques et d'horizons de sol.
 * Chaque lettre A–Z associe une formation végétale (dont l'initiale porte la lettre) et son sol typique.
 */
import type { ModuleSettingField } from '../utils';
import { normalizeAlpha } from '../utils';

export const PROFIL_VEGETAL_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'text',
    options: [
      { value: 'text', label: 'Fiches d’étapes botaniques & sol (texte)' },
      { value: 'svg', label: 'Coupe écologique & stratigraphique SVG' },
    ],
  },
  {
    key: 'detailMode',
    label: 'Format des stations',
    type: 'select',
    defaultValue: 'full',
    options: [
      { value: 'full', label: 'Complet (N° · Milieu · Horizon pédologique)' },
      { value: 'compact', label: 'Compact (Milieu [Sol])' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres A–Z sous la coupe SVG',
    type: 'toggle',
    defaultValue: true,
  },
];

type FloraKind = 'broadleaf' | 'conifer' | 'shrub' | 'wetland';

interface BioStation {
  letter: string;
  flora: string;
  soil: string;
  ph: string;
  horizonColor: string;
  canopyColor: string;
  floraKind: FloraKind;
}

export const BIO_STATIONS: Record<string, BioStation> = {
  A: { letter: 'A', flora: 'Aulnaie', soil: 'Tourbe & gley hydromorphe', ph: 'pH 5,4', horizonColor: '#3B2F2F', canopyColor: '#15803D', floraKind: 'wetland' },
  B: { letter: 'B', flora: 'Boulaie', soil: 'Podzol sablonneux à cendre', ph: 'pH 4,6', horizonColor: '#9CA3AF', canopyColor: '#4D7C0F', floraKind: 'broadleaf' },
  C: { letter: 'C', flora: 'Chênaie', soil: 'Brunisol limoneux à mull', ph: 'pH 6,2', horizonColor: '#78350F', canopyColor: '#166534', floraKind: 'broadleaf' },
  D: { letter: 'D', flora: 'Douglaseraie', soil: 'Sol brun acide à moder', ph: 'pH 5,1', horizonColor: '#92400E', canopyColor: '#065F46', floraKind: 'conifer' },
  E: { letter: 'E', flora: 'Érablière', soil: 'Calcosol humifère sur éboulis', ph: 'pH 7,3', horizonColor: '#A8A29E', canopyColor: '#65A30D', floraKind: 'broadleaf' },
  F: { letter: 'F', flora: 'Frênaie', soil: 'Colluviosol alluvial frais', ph: 'pH 6,8', horizonColor: '#57534E', canopyColor: '#16A34A', floraKind: 'broadleaf' },
  G: { letter: 'G', flora: 'Genêtière', soil: 'Ranker granitique filtrant', ph: 'pH 4,9', horizonColor: '#B45309', canopyColor: '#CA8A04', floraKind: 'shrub' },
  H: { letter: 'H', flora: 'Hêtraie', soil: 'Néoluvisol forestier lixivié', ph: 'pH 5,6', horizonColor: '#854D0E', canopyColor: '#15803D', floraKind: 'broadleaf' },
  I: { letter: 'I', flora: 'Ifaie', soil: 'Rendzine carbonatée superficielle', ph: 'pH 7,6', horizonColor: '#D6D3D1', canopyColor: '#14532D', floraKind: 'conifer' },
  J: { letter: 'J', flora: 'Jonceraie', soil: 'Réductisol argileux saturé', ph: 'pH 5,8', horizonColor: '#4B5563', canopyColor: '#0D9488', floraKind: 'wetland' },
  K: { letter: 'K', flora: 'Kermès', soil: 'Terra rossa karstique fersialitique', ph: 'pH 7,4', horizonColor: '#B91C1C', canopyColor: '#3F6212', floraKind: 'shrub' },
  L: { letter: 'L', flora: 'Lande', soil: 'Podzol humique à alios ferrique', ph: 'pH 4,2', horizonColor: '#6B21A8', canopyColor: '#9333EA', floraKind: 'shrub' },
  M: { letter: 'M', flora: 'Mélèzin', soil: 'Cryosol pierreux subalpin', ph: 'pH 5,5', horizonColor: '#78716C', canopyColor: '#0F766E', floraKind: 'conifer' },
  N: { letter: 'N', flora: 'Noiseraie', soil: 'Brunisol méso-saturé', ph: 'pH 6,4', horizonColor: '#713F12', canopyColor: '#22C55E', floraKind: 'shrub' },
  O: { letter: 'O', flora: 'Ormaie', soil: 'Sol brun profond sur lœss', ph: 'pH 6,7', horizonColor: '#A16207', canopyColor: '#15803D', floraKind: 'broadleaf' },
  P: { letter: 'P', flora: 'Pinède', soil: 'Arénosol siliceux sec', ph: 'pH 4,8', horizonColor: '#D97706', canopyColor: '#047857', floraKind: 'conifer' },
  Q: { letter: 'Q', flora: 'Querciaie', soil: 'Calcarisol fissuré méditerranéen', ph: 'pH 7,7', horizonColor: '#E7E5E4', canopyColor: '#365314', floraKind: 'broadleaf' },
  R: { letter: 'R', flora: 'Roselière', soil: 'Histosol tourbeux immergé', ph: 'pH 6,1', horizonColor: '#292524', canopyColor: '#059669', floraKind: 'wetland' },
  S: { letter: 'S', flora: 'Sapinière', soil: 'Alocrisol acide montagnard', ph: 'pH 4,7', horizonColor: '#7C2D12', canopyColor: '#064E3B', floraKind: 'conifer' },
  T: { letter: 'T', flora: 'Tremblaie', soil: 'Pélosol limono-argileux', ph: 'pH 5,9', horizonColor: '#6D28D9', canopyColor: '#84CC16', floraKind: 'broadleaf' },
  U: { letter: 'U', flora: 'Ulexaie', soil: 'Lithosol schisteux venté', ph: 'pH 4,5', horizonColor: '#52525B', canopyColor: '#EAB308', floraKind: 'shrub' },
  V: { letter: 'V', flora: 'Vernaie', soil: 'Fluviosol graveleux de berge', ph: 'pH 6,9', horizonColor: '#64748B', canopyColor: '#10B981', floraKind: 'wetland' },
  W: { letter: 'W', flora: 'Wégélie', soil: 'Sol brun anthropisé de lisière', ph: 'pH 6,6', horizonColor: '#9A3412', canopyColor: '#DB2777', floraKind: 'shrub' },
  X: { letter: 'X', flora: 'Xérophile', soil: 'Régosol crayeux sur coteau', ph: 'pH 7,9', horizonColor: '#F5F5F4', canopyColor: '#A3E635', floraKind: 'shrub' },
  Y: { letter: 'Y', flora: 'Ypréau', soil: 'Gleysol limoneux de vallée', ph: 'pH 6,5', horizonColor: '#475569', canopyColor: '#4ADE80', floraKind: 'broadleaf' },
  Z: { letter: 'Z', flora: 'Zostéraie', soil: 'Thalassosol sableux littoral', ph: 'pH 8,1', horizonColor: '#CBD5E1', canopyColor: '#0284C7', floraKind: 'wetland' },
};

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeProfilVegetal(
  text: string,
  options: { detailMode?: string; decode?: boolean } = {},
): { encoded_text: string } {
  if (options.decode) return { encoded_text: decodeProfilVegetal(text).decoded_text };
  const clean = normalizeAlpha(text);
  const words = clean.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { encoded_text: '' };

  const compact = options.detailMode === 'compact';
  const wordOutputs: string[] = [];
  let idx = 1;

  for (const w of words) {
    const stations: string[] = [];
    for (const ch of w) {
      const st = BIO_STATIONS[ch];
      if (!st) {
        stations.push(compact ? ch : `${idx}. ${ch}`);
        idx++;
        continue;
      }
      if (compact) {
        stations.push(`${st.flora} [${st.soil.split(' ')[0]}]`);
      } else {
        stations.push(`${idx}. ${st.flora} (${st.soil} · ${st.ph})`);
      }
      idx++;
    }
    wordOutputs.push(stations.join(compact ? ' → ' : ' ; '));
  }

  return { encoded_text: wordOutputs.join(compact ? ' | ' : ' / ') };
}

export function decodeProfilVegetal(encoded: string): { decoded_text: string } {
  const trimmed = encoded.trim();
  if (!trimmed) return { decoded_text: '' };

  const wordGroups = trimmed.split(/\s*(?:\/|\|)\s*/);
  const words = wordGroups.map((grp) =>
    grp
      .split(/\s*(?:;|→)\s*/)
      .map((tok) => {
        const cleaned = tok.replace(/^\d+\.\s*/, '').trim();
        if (!cleaned) return '';
        const firstWord = cleaned.split(/[\s([]+/)[0] || '';
        const norm = normalizeAlpha(firstWord);
        return norm[0] ?? '';
      })
      .join(''),
  );

  const decoded = words.filter(Boolean).join(' ');
  return { decoded_text: decoded || trimmed };
}

function drawFloraSilhouette(x: number, groundY: number, st: BioStation): string {
  if (st.floraKind === 'conifer') {
    return [
      `<line x1="${x}" y1="${groundY}" x2="${x}" y2="${groundY - 12}" stroke="#78350F" stroke-width="2"/>`,
      `<polygon points="${x},${groundY - 30} ${x - 9},${groundY - 12} ${x + 9},${groundY - 12}" fill="${st.canopyColor}" fill-opacity="0.88"/>`,
      `<polygon points="${x},${groundY - 36} ${x - 6},${groundY - 22} ${x + 6},${groundY - 22}" fill="${st.canopyColor}" fill-opacity="0.95"/>`,
    ].join('');
  }
  if (st.floraKind === 'broadleaf') {
    return [
      `<line x1="${x}" y1="${groundY}" x2="${x}" y2="${groundY - 16}" stroke="#78350F" stroke-width="2.2"/>`,
      `<circle cx="${x}" cy="${groundY - 23}" r="10" fill="${st.canopyColor}" fill-opacity="0.86"/>`,
      `<circle cx="${x - 5}" cy="${groundY - 19}" r="6" fill="${st.canopyColor}" fill-opacity="0.72"/>`,
    ].join('');
  }
  if (st.floraKind === 'wetland') {
    return [
      `<line x1="${x - 4}" y1="${groundY}" x2="${x - 6}" y2="${groundY - 18}" stroke="${st.canopyColor}" stroke-width="1.6"/>`,
      `<line x1="${x}" y1="${groundY}" x2="${x}" y2="${groundY - 22}" stroke="${st.canopyColor}" stroke-width="1.8"/>`,
      `<line x1="${x + 4}" y1="${groundY}" x2="${x + 6}" y2="${groundY - 16}" stroke="${st.canopyColor}" stroke-width="1.6"/>`,
      `<rect x="${x - 1.5}" y="${groundY - 22}" width="3" height="6" rx="1.2" fill="#78350F"/>`,
    ].join('');
  }
  return [
    `<circle cx="${x - 5}" cy="${groundY - 8}" r="6.5" fill="${st.canopyColor}" fill-opacity="0.85"/>`,
    `<circle cx="${x + 5}" cy="${groundY - 7}" r="6" fill="${st.canopyColor}" fill-opacity="0.85"/>`,
    `<circle cx="${x}" cy="${groundY - 12}" r="7" fill="${st.canopyColor}" fill-opacity="0.92"/>`,
  ].join('');
}

function renderTransectSvg(
  stations: Array<{ ch: string; station?: BioStation; isGap?: boolean }>,
  showLabels: boolean,
): string {
  const cellW = 68;
  const padX = 12;
  const groundY = 48;
  const totalW = Math.max(180, padX * 2 + stations.length * cellW);
  const totalH = showLabels ? 116 : 98;
  const parts: string[] = [];

  let curX = padX;
  for (const item of stations) {
    if (item.isGap || !item.station) {
      parts.push(
        `<line x1="${curX + cellW / 2}" y1="12" x2="${curX + cellW / 2}" y2="${groundY + 26}" stroke="currentColor" stroke-opacity="0.22" stroke-dasharray="3 3"/>`,
      );
      curX += cellW;
      continue;
    }
    const st = item.station;
    const cx = curX + cellW / 2;

    // Soil horizon block (humus + bedrock)
    parts.push(
      `<rect x="${curX + 2}" y="${groundY}" width="${cellW - 4}" height="18" rx="2" fill="${st.horizonColor}" fill-opacity="0.82"/>`,
      `<rect x="${curX + 2}" y="${groundY + 18}" width="${cellW - 4}" height="9" rx="1" fill="${st.horizonColor}" fill-opacity="0.35"/>`,
      `<line x1="${curX + 2}" y1="${groundY}" x2="${curX + cellW - 2}" y2="${groundY}" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/>`,
    );

    // Flora silhouette above ground
    parts.push(drawFloraSilhouette(cx, groundY, st));

    // Flora + soil annotations
    const shortSoil = st.soil.split(' ')[0];
    parts.push(
      `<text x="${cx}" y="${groundY + 12}" text-anchor="middle" font-size="7.5" font-weight="600" font-family="ui-monospace, monospace" fill="#FFFFFF">${escapeXml(shortSoil)}</text>`,
      `<text x="${cx}" y="${groundY + 38}" text-anchor="middle" font-size="8" font-weight="700" font-family="ui-sans-serif, system-ui, sans-serif" fill="currentColor">${escapeXml(st.flora)}</text>`,
    );

    if (showLabels) {
      parts.push(
        `<text x="${cx}" y="${groundY + 52}" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="#15803D">${escapeXml(st.letter)} · ${escapeXml(st.ph)}</text>`,
      );
    }

    curX += cellW;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Coupe végétale et pédologique">${parts.join('')}</svg>`;
}

export function renderProfilVegetalSvg(
  text: string,
  options: { renderMode?: string; showLabels?: boolean; showSvgLabels?: boolean } = {},
): string | null {
  if (options.renderMode !== 'svg') return null;
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const clean = normalizeAlpha(text).trim();
  const chars = Array.from(clean || 'CAP');
  const items = chars.map((ch) =>
    ch === ' '
      ? { ch: ' ', isGap: true }
      : { ch, station: BIO_STATIONS[ch] },
  );
  return renderTransectSvg(items, showLabels);
}

export function getProfilVegetalAnnexeData() {
  const sampleItems = ['C', 'A', 'P'].map((ch) => ({ ch, station: BIO_STATIONS[ch] }));
  return {
    title: 'Profil végétal et pédologique (A–Z)',
    subtitle: 'Correspondance botanique & horizon de sol (initiale du milieu = lettre secrète)',
    explanation:
      'Chaque étape de la coupe écologique associe une formation végétale (dont la première lettre donne le caractère clair) et son horizon pédologique typique.',
    diagramSvg: renderTransectSvg(sampleItems, true),
    pairs: Object.values(BIO_STATIONS).map((st) => ({
      key: st.letter,
      value: `${st.flora} — ${st.soil} (${st.ph})`,
    })),
  };
}

export default {
  id: 'profil_vegetal_pedologique',
  name: 'Itinéraire par profil végétal et pédologique',
  capability: 'alphabetic',
  settings: PROFIL_VEGETAL_SETTINGS,
  encode: encodeProfilVegetal,
  decode: decodeProfilVegetal,
  renderSvg: renderProfilVegetalSvg,
  getAnnexeData: getProfilVegetalAnnexeData,
  transform: (text: string, opts?: { detailMode?: string }) =>
    encodeProfilVegetal(text, opts).encoded_text,
};
