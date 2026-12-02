/**
 * Dancing Men Cipher Module (Les Hommes Dansants — Sherlock Holmes)
 * Based on Arthur Conan Doyle's "The Adventure of the Dancing Men" and the freeware GL-DancingMen font.
 * - Supports authentic vector SVG rendering (extracted from GL-DancingMen outlines) and GL-DancingMen OTF/TTF font mode
 * - Supports Conan Doyle's word-ending flag convention (last letter of each word holds a flag, mapped to A–Z vs a–z)
 * - Supports digits 0–9 (0 = dot, 1–9 = 1–9 flags)
 * - Supports bidirectional encode / decode and educational Annexe diagrams
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { DANCING_MEN_GLYPHS } from './dancingMenGlyphs';

export { DANCING_MEN_GLYPHS };

export type DancingMenMode = 'svg' | 'font';
export type DancingMenFlagMode = 'word_end' | 'none' | 'all' | 'preserve';

export const DANCING_MEN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'dancingMenMode',
    label: 'Rendu Hommes Dansants',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (bonshommes articulés)' },
      { value: 'font', label: 'Police GL-DancingMen (OTF/TTF)' },
    ],
  },
  {
    key: 'dancingMenFlagMode',
    label: 'Drapeaux de fin de mot',
    type: 'select',
    defaultValue: 'word_end',
    options: [
      { value: 'word_end', label: 'Drapeau sur la dernière lettre (Conan Doyle)' },
      { value: 'none', label: 'Sans drapeau (lettres simples)' },
      { value: 'all', label: 'Tous avec drapeau' },
      { value: 'preserve', label: 'Selon la casse (MAJ = drapeau)' },
    ],
    hint: 'Dans la nouvelle de Sherlock Holmes, le petit drapeau indique la fin d’un mot',
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les symboles',
    type: 'toggle',
    defaultValue: false,
  },
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Formats input text for GL-DancingMen encoding:
 * - Lowercase (a–z): dancing man without flag
 * - Uppercase (A–Z): dancing man holding end-of-word flag
 * - Digits (0–9): flag numerals
 */
export function formatDancingMenText(
  text: string,
  flagMode: DancingMenFlagMode = 'word_end',
): string {
  const cleaned = normalizeAccents(text).replace(/[^a-zA-Z0-9 \n]/g, ' ');

  if (flagMode === 'none') {
    return cleaned.toLowerCase();
  }
  if (flagMode === 'all') {
    return cleaned.toUpperCase();
  }
  if (flagMode === 'preserve') {
    return cleaned;
  }

  // 'word_end': lowercase all letters except the last letter of each alphabetic word
  return cleaned.replace(/[A-Za-z]+/g, (word) => {
    if (word.length === 1) return word.toUpperCase();
    return word.slice(0, -1).toLowerCase() + word.slice(-1).toUpperCase();
  });
}

export function renderDancingMenSVG(
  text: string,
  options: {
    flagMode?: DancingMenFlagMode;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const flagMode: DancingMenFlagMode = options.flagMode ?? 'word_end';
  const stroke = options.strokeColor || 'currentColor';
  const encoded = formatDancingMenText(text, flagMode);

  const scale = 0.032; // 1000 font units -> ~32px high
  const lines = encoded.split('\n');
  const rowH = options.showLabels ? 44 : 35;
  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cursorX = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cursorX += 11;
        continue;
      }

      const glyph = DANCING_MEN_GLYPHS[ch];
      if (!glyph) continue;

      const leftShift = glyph.xmin < 0 ? -glyph.xmin + 20 : 12;
      const glyphW = Math.max(glyph.aw, glyph.xmax + leftShift + 24) * scale;
      const tx = cursorX + leftShift * scale;

      parts.push(
        `<g transform="translate(${tx.toFixed(2)}, ${oy.toFixed(2)}) scale(${scale})"><path d="${glyph.d}" fill="${stroke}"/></g>`,
      );

      if (options.showLabels) {
        parts.push(
          `<text x="${(cursorX + glyphW / 2).toFixed(2)}" y="${oy + 38}" text-anchor="middle" font-size="9.5" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72">${escapeXml(ch.toUpperCase())}</text>`,
        );
      }

      cursorX += glyphW + 1.5;
    }

    if (cursorX > maxW) maxW = cursorX;
  });

  const height = Math.max(38, lines.length * rowH + 6);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(maxW + 4)}" height="${height}" viewBox="0 0 ${Math.ceil(maxW + 4)} ${height}">${parts.join('')}</svg>`;
}

export function renderDancingMenAnnexeFiguresSVG(
  options: {
    strokeColor?: string;
    accentColor?: string;
    helpLevel?: 'all' | 'half';
  } = {},
): Array<{ id: string; label: string; svg: string }> {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const scale = 0.036;

  const gLower = DANCING_MEN_GLYPHS['e'];
  const gUpper = DANCING_MEN_GLYPHS['E'];

  const compareSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 62" width="210" height="62">
    <g transform="translate(26, 6) scale(${scale})"><path d="${gLower?.d || ''}" fill="${stroke}"/></g>
    <text x="38" y="52" text-anchor="middle" font-size="8.5" font-weight="600" font-family="var(--font-ui)" fill="${stroke}">e (dans un mot)</text>
    <path d="M84,24 H114 M109,20 L114,24 L109,28" fill="none" stroke="${stroke}" stroke-opacity="0.6" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    <g transform="translate(138, 6) scale(${scale})"><path d="${gUpper?.d || ''}" fill="${accent}"/></g>
    <text x="155" y="52" text-anchor="middle" font-size="8.5" font-weight="700" font-family="var(--font-ui)" fill="${accent}">E + drapeau (fin de mot)</text>
  </svg>`;

  if (options.helpLevel === 'half') {
    return [{ id: 'dm_flag_rule', label: 'Règle du drapeau (fin de mot)', svg: compareSvg }];
  }

  const wordPreviewSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 58" width="180" height="58">
    <g transform="translate(8, 6)">
      ${(['a', 'm', 'i', 'S'] as const)
        .map((ch, idx) => {
          const g = DANCING_MEN_GLYPHS[ch];
          const color = ch === 'S' ? accent : stroke;
          return g
            ? `<g transform="translate(${idx * 30}, 0) scale(${scale})"><path d="${g.d}" fill="${color}"/></g>`
            : '';
        })
        .join('')}
    </g>
    <text x="80" y="50" text-anchor="middle" font-size="9" font-weight="600" font-family="var(--font-ui)" fill="${stroke}">Exemple : « a m i S » (S final avec drapeau)</text>
  </svg>`;

  return [
    { id: 'dm_flag_rule', label: 'Règle du drapeau (Conan Doyle)', svg: compareSvg },
    { id: 'dm_example', label: 'Exemple de fin de mot', svg: wordPreviewSvg },
  ];
}

export function encodeDancingMen(
  text: string,
  options: { flagMode?: DancingMenFlagMode } = {},
): {
  encoded_text: string;
  font_family: string;
  svg: string;
} {
  const flagMode = options.flagMode ?? 'word_end';
  const encoded_text = formatDancingMenText(text, flagMode);
  return {
    encoded_text,
    font_family: 'GlDancingmen',
    svg: renderDancingMenSVG(text, { flagMode }),
  };
}

export function decodeDancingMen(text: string): string {
  return normalizeAccents(text).toUpperCase().replace(/\s+/g, ' ').trim();
}

export default {
  id: 'dancing_men',
  name: 'Dancing Men (hommes dansants)',
  capability: 'symbolic_visual',
  settings: DANCING_MEN_SETTINGS,
  transform: (text: string, opts?: { flagMode?: DancingMenFlagMode }) =>
    encodeDancingMen(text, opts).encoded_text,
  encode: encodeDancingMen,
  decode: decodeDancingMen,
  renderSVG: renderDancingMenSVG,
  renderAnnexeFiguresSVG: renderDancingMenAnnexeFiguresSVG,
};
