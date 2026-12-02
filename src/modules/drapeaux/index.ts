/**
 * Parcours à Fanions (Drapeaux) Module — Standard v2.1
 * Vector SVG colored pennant sequence for outdoor scout trail marking.
 */
import type { ModuleSettingField } from '../utils';

export const FLAG_COLORS = [
  { name: 'Rouge', hex: '#DC2626' },
  { name: 'Bleu', hex: '#2563EB' },
  { name: 'Vert', hex: '#16A34A' },
  { name: 'Jaune', hex: '#CA8A04' },
  { name: 'Violet', hex: '#7C3AED' },
  { name: 'Orange', hex: '#EA580C' },
];

export const DRAPEAUX_SETTINGS: ModuleSettingField[] = [
  {
    key: 'drapeauxMode',
    label: 'Rendu fanions',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Fanions vectoriels (SVG)' },
      { value: 'text', label: 'Balises texte [Fanion]' },
    ],
  },
];

export function renderDrapeauxSVG(
  text: string,
  options: { textColor?: string } = {},
): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="32" viewBox="0 0 180 32"><text x="6" y="20" font-size="12" fill="${options.textColor || 'currentColor'}" opacity="0.65">Aucun fanion défini</text></svg>`;
  }

  const labelColor = options.textColor || 'currentColor';
  let cursorX = 6;
  const parts: string[] = [];

  words.forEach((word, idx) => {
    const color = FLAG_COLORS[idx % FLAG_COLORS.length];
    const safeWord = word
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const estWidth = Math.max(46, word.length * 8 + 30);

    // Pole + triangular pennant
    parts.push(`
      <g transform="translate(${cursorX}, 6)">
        <line x1="4" y1="2" x2="4" y2="30" stroke="${labelColor}" stroke-width="2" stroke-linecap="round"/>
        <polygon points="5,3 24,10 5,17" fill="${color.hex}" stroke="rgba(128,128,128,0.4)" stroke-width="0.8"/>
        <text x="29" y="14" font-size="11.5" font-weight="600" font-family="var(--font-ui)" fill="${labelColor}">${safeWord}</text>
        <text x="29" y="26" font-size="9.5" font-family="var(--font-mono)" fill="${color.hex}">${color.name}</text>
      </g>
    `);

    cursorX += estWidth + 14;
    if (idx < words.length - 1) {
      parts.push(`<text x="${cursorX - 8}" y="22" font-size="12" fill="${labelColor}" opacity="0.45">→</text>`);
      cursorX += 8;
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.max(120, cursorX + 4)}" height="40" viewBox="0 0 ${Math.max(120, cursorX + 4)} 40">${parts.join('')}</svg>`;
}

export function encodeDrapeaux(text: string): { encoded_text: string; svg: string } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return { encoded_text: 'Aucun repère défini', svg: renderDrapeauxSVG('') };
  }
  const encoded_text = words
    .map((w, idx) => {
      const color = FLAG_COLORS[idx % FLAG_COLORS.length];
      return `[Fanion ${color.name}] ${w}`;
    })
    .join('  →  ');
  return { encoded_text, svg: renderDrapeauxSVG(text) };
}

export function decodeDrapeaux(text: string): string {
  return text
    .replace(/\[Fanion\s+[^\]]+\]\s*/gi, '')
    .replace(/\s*→\s*/g, ' ')
    .trim();
}

export default {
  id: 'drapeaux',
  name: 'Parcours à Fanions',
  capability: 'symbolic_visual',
  settings: DRAPEAUX_SETTINGS,
  transform: (text: string) => encodeDrapeaux(text).encoded_text,
  encode: encodeDrapeaux,
  decode: decodeDrapeaux,
  renderSVG: renderDrapeauxSVG,
};
