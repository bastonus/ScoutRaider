/**
 * Signalisation Wig-Wag (Albert J. Myer · General Service Code 1859–1864)
 * 1 = pavillon à gauche, 2 = pavillon à droite, 3 = abaissé devant (fin de mot / espace).
 */
import type { ModuleSettingField } from '../utils';
import { normalizeAlpha } from '../utils';

export const WIG_WAG_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Signaleurs SVG (pavillon 1 / 2 / 3)' },
      { value: 'text', label: 'Séquences numériques (1 / 2 / 3)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres et codes 1/2/3 sous les silhouettes',
    type: 'toggle',
    defaultValue: true,
  },
];

export const WIG_WAG_ALPHA_MAP: Record<string, string> = {
  A: '22',
  B: '2112',
  C: '121',
  D: '222',
  E: '12',
  F: '2221',
  G: '2211',
  H: '122',
  I: '1',
  J: '1122',
  K: '2121',
  L: '221',
  M: '1221',
  N: '11',
  O: '21',
  P: '1212',
  Q: '1211',
  R: '211',
  S: '212',
  T: '2',
  U: '112',
  V: '1222',
  W: '1121',
  X: '2122',
  Y: '111',
  Z: '2222',
};

export const WIG_WAG_DIGIT_MAP: Record<string, string> = {
  '1': '12222',
  '2': '11222',
  '3': '11122',
  '4': '11112',
  '5': '11111',
  '6': '21111',
  '7': '22111',
  '8': '22211',
  '9': '22221',
  '0': '22222',
};

const FULL_MAP: Record<string, string> = {
  ...WIG_WAG_ALPHA_MAP,
  ...WIG_WAG_DIGIT_MAP,
};

const REVERSE_WIG_WAG: Record<string, string> = Object.fromEntries(
  Object.entries(FULL_MAP).map(([k, v]) => [v, k]),
);

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeWigWag(text: string): { encoded_text: string } {
  const clean = normalizeAlpha(text);
  const words = clean.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { encoded_text: '' };

  return {
    encoded_text: words
      .map((w) =>
        Array.from(w)
          .map((ch) => FULL_MAP[ch] ?? ch)
          .join(' '),
      )
      .join(' 3 '),
  };
}

export function decodeWigWag(encoded: string): { decoded_text: string } {
  const tokens = encoded.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { decoded_text: '' };

  let out = '';
  for (const tok of tokens) {
    if (tok === '3' || tok === '33' || tok === '333' || tok === '/') {
      out += ' ';
      continue;
    }
    const ch = REVERSE_WIG_WAG[tok];
    out += ch ?? tok;
  }
  return { decoded_text: out.replace(/\s{2,}/g, ' ').trim() };
}

function drawSignalerFigure(cx: number, cy: number, pos: '1' | '2' | '3'): string {
  // Stick signaller centered at (cx, cy) holding a red-center square flag
  // 1 = dipped left, 2 = dipped right, 3 = dipped forward/down
  const headY = cy - 12;
  const bodyTopY = cy - 8;
  const bodyBotY = cy + 6;
  let tipX = cx;
  let tipY = cy - 26;
  let flagX = cx;
  let flagY = cy - 26;

  if (pos === '1') {
    tipX = cx - 15;
    tipY = cy - 11;
    flagX = cx - 17;
    flagY = cy - 11;
  } else if (pos === '2') {
    tipX = cx + 15;
    tipY = cy - 11;
    flagX = cx + 17;
    flagY = cy - 11;
  } else {
    tipX = cx + 4;
    tipY = cy + 12;
    flagX = cx + 5;
    flagY = cy + 12;
  }

  return [
    `<circle cx="${cx}" cy="${headY}" r="3" fill="currentColor"/>`,
    `<line x1="${cx}" y1="${bodyTopY}" x2="${cx}" y2="${bodyBotY}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
    `<line x1="${cx}" y1="${bodyBotY}" x2="${cx - 4.5}" y2="${cy + 14}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
    `<line x1="${cx}" y1="${bodyBotY}" x2="${cx + 4.5}" y2="${cy + 14}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
    `<line x1="${cx}" y1="${cy - 4}" x2="${tipX}" y2="${tipY}" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>`,
    `<rect x="${flagX - 4}" y="${flagY - 4}" width="8" height="8" rx="1" fill="#FFFFFF" stroke="#DC2626" stroke-width="1.2"/>`,
    `<rect x="${flagX - 1.8}" y="${flagY - 1.8}" width="3.6" height="3.6" fill="#DC2626"/>`,
  ].join('');
}

export function renderWigWagSvg(
  text: string,
  options: { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const clean = normalizeAlpha(text).trim();
  if (!clean) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 44" width="80" height="44"></svg>`;
  }

  const figStep = 34;
  const letterGap = 6;
  const wordGap = 14;
  const figH = showLabels ? 46 : 36;
  const cy = 20;

  let cursorX = 8;
  const parts: string[] = [];

  const chars = Array.from(clean);
  chars.forEach((ch) => {
    if (ch === ' ') {
      parts.push(drawSignalerFigure(cursorX + figStep / 2, cy, '3'));
      if (showLabels) {
        parts.push(
          `<text x="${cursorX + figStep / 2}" y="${cy + 24}" text-anchor="middle" font-size="8" font-weight="700" font-family="ui-monospace, monospace" fill="#DC2626">3</text>`,
        );
      }
      cursorX += figStep + wordGap;
      return;
    }
    const code = FULL_MAP[ch];
    if (!code) return;
    const startX = cursorX;
    for (const bit of code) {
      parts.push(drawSignalerFigure(cursorX + figStep / 2, cy, bit as '1' | '2'));
      cursorX += figStep;
    }
    if (showLabels) {
      const midX = (startX + cursorX) / 2;
      parts.push(
        `<text x="${midX.toFixed(1)}" y="${cy + 24}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor">${escapeXml(ch)} (${code})</text>`,
      );
    }
    parts.push(
      `<line x1="${startX + 4}" y1="${cy + 16}" x2="${cursorX - 4}" y2="${cy + 16}" stroke="currentColor" stroke-opacity="0.22" stroke-width="1"/>`,
    );
    cursorX += letterGap;
  });

  const w = Math.max(44, cursorX + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(w)} ${figH}" width="${Math.ceil(w)}" height="${figH}" class="inline-block overflow-visible" role="img" aria-label="Signalisation Wig-Wag">${parts.join('')}</svg>`;
}

export function getWigWagAnnexeData() {
  const diagramSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 66" width="260" height="66" class="inline-block overflow-visible" role="img" aria-label="Positions Wig-Wag 1, 2, 3">
    ${drawSignalerFigure(44, 24, '1')}
    <text x="44" y="54" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor">1 · Gauche</text>
    ${drawSignalerFigure(130, 24, '2')}
    <text x="130" y="54" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor">2 · Droite</text>
    ${drawSignalerFigure(216, 24, '3')}
    <text x="216" y="54" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="#DC2626">3 · Devant (espace)</text>
  </svg>`;

  return {
    title: 'Signalisation Wig-Wag (General Service Code)',
    subtitle: 'Pavillon unique à 3 positions : 1 = Gauche, 2 = Droite, 3 = Devant (fin de mot)',
    explanation:
      'Chaque lettre correspond à une suite de battements gauche (1) et droite (2) autour de la verticale. Le battement vers l’avant (3) marque la séparation entre les mots.',
    diagramSvg,
    pairs: Object.entries(WIG_WAG_ALPHA_MAP).map(([key, value]) => ({ key, value })),
    digitsPairs: Object.entries(WIG_WAG_DIGIT_MAP).map(([key, value]) => ({ key, value })),
  };
}

export default {
  id: 'wig_wag',
  name: 'Signalisation Wig-Wag',
  capability: 'alphanumeric',
  settings: WIG_WAG_SETTINGS,
  encode: encodeWigWag,
  decode: decodeWigWag,
  renderSvg: renderWigWagSvg,
  getAnnexeData: getWigWagAnnexeData,
  transform: (text: string) => encodeWigWag(text).encoded_text,
};
