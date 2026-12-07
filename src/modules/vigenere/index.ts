/**
 * Vigenère Module — Standard v2.0
 * Polyalphabetic encryption with configurable key and decode support.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const VIGENERE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Clé Vigenère',
    type: 'text',
    defaultValue: 'MOUSTACHE',
    uppercase: true,
    placeholder: 'EX: MOUSTACHE',
    hint: 'Mot-clé alphabétique utilisé pour le décalage polyalphabétique',
  },
];

export function encodeVigenere(
  text: string,
  key: string = 'SCOUT',
  decode: boolean = false
): { encoded_text: string; key: string } {
  const cleanKey = normalizeAccents(key).toLowerCase().replace(/[^a-z]/g, '') || 'scout';
  const cleanText = normalizeAccents(text);
  let result = '';
  let j = 0;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    if (char.match(/[a-z]/i)) {
      const isUpper = char === char.toUpperCase();
      const charCode = char.toLowerCase().charCodeAt(0) - 97;
      const keyCode = cleanKey[j % cleanKey.length].charCodeAt(0) - 97;
      let newCode: number;
      if (decode) {
        newCode = (charCode - keyCode + 26) % 26;
      } else {
        newCode = (charCode + keyCode) % 26;
      }
      result += String.fromCharCode(newCode + (isUpper ? 65 : 97));
      j++;
    } else {
      result += char;
    }
  }

  return {
    encoded_text: result,
    key: cleanKey.toUpperCase()
  };
}

export function decodeVigenere(text: string, key: string): string {
  return encodeVigenere(text, key, true).encoded_text;
}

export type TabulaRectaVariant = 'vigenere' | 'beaufort_standard' | 'beaufort_variante';

export interface TabulaRectaDiagramOptions {
  variant?: TabulaRectaVariant;
  strokeColor?: string;
  accentColor?: string;
  colColor?: string;
  rowColor?: string;
  zebraRowColor?: string;
  zebraColColor?: string;
  strokeWidth?: number;
  showExample?: boolean;
  customLabels?: Record<string, string>;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function drawArrowHead(
  tipX: number,
  tipY: number,
  dir: 'up' | 'down' | 'left' | 'right',
  color: string,
  colorKey?: string,
): string {
  const len = 8.5;
  const halfW = 4.5;
  let points = '';
  if (dir === 'down') {
    points = `${tipX},${tipY} ${tipX - halfW},${tipY - len} ${tipX + halfW},${tipY - len}`;
  } else if (dir === 'up') {
    points = `${tipX},${tipY} ${tipX - halfW},${tipY + len} ${tipX + halfW},${tipY + len}`;
  } else if (dir === 'right') {
    points = `${tipX},${tipY} ${tipX - len},${tipY - halfW} ${tipX - len},${tipY + halfW}`;
  } else {
    points = `${tipX},${tipY} ${tipX + len},${tipY - halfW} ${tipX + len},${tipY + halfW}`;
  }
  const roleAttrs = colorKey
    ? ` data-annexe-role="color" data-annexe-color-key="${colorKey}" style="cursor:pointer"`
    : '';
  return `<polygon${roleAttrs} points="${points}" fill="${color}"/>`;
}

/**
 * Renders the 26x26 Tabula Recta SVG with alternating row/column zebra shading,
 * cross-reading rule & directional arrows for Vigenère, Beaufort standard, and Variante de Beaufort.
 */
export function renderTabulaRectaDiagramSVG(options: TabulaRectaDiagramOptions = {}): string {
  const variant: TabulaRectaVariant = options.variant ?? 'vigenere';
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const colColor = options.colColor || '#2563EB';
  const rowColor = options.rowColor || '#16A34A';
  const zebraRowColor = options.zebraRowColor || '#64748B';
  const zebraColColor = options.zebraColColor || '#3B82F6';
  const sw = options.strokeWidth ?? 2.3;
  const showExample = options.showExample !== false;
  const labels = options.customLabels || {};
  const lbl = (k: string, fallback: string) => escapeXml(labels[k] ?? fallback);
  const uiFont = "var(--font-ui), 'Adwaita Sans', Cantarell, system-ui, sans-serif";
  const monoFont = "var(--font-mono), ui-monospace, monospace";

  const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const cell = 24;
  const n = 26;
  const gx = 80;
  const gy = 112;
  const gridSize = n * cell; // 624
  const width = 744;
  const height = showExample ? 814 : 758;

  const defaultTitle =
    variant === 'beaufort_standard'
      ? 'Règle de lecture Beaufort sur Tabula Recta'
      : variant === 'beaufort_variante'
        ? 'Règle de lecture Variante Beaufort sur Tabula Recta'
        : 'Règle de lecture croisée sur Tabula Recta';

  const defaultTopLabel =
    variant === 'beaufort_standard'
      ? 'Alphabet clair / chiffré (Entrée)'
      : variant === 'beaufort_variante'
        ? 'Alphabet chiffré (Résultat)'
        : 'Alphabet clair (Texte en clair)';

  const defaultLeftLabel =
    variant === 'beaufort_standard'
      ? 'Alphabet résultant (Chiffré / Clair)'
      : 'Alphabet de la clé';

  const defaultFormula =
    variant === 'beaufort_standard'
      ? 'Clé (O) − Clair (M) = Chiffré (C) · (réciproque)'
      : variant === 'beaufort_variante'
        ? 'Clair (O) − Clé (C) = Chiffré (M)'
        : 'Clé (C) × Clair (M) = Chiffré (O)';

  const parts: string[] = [];

  // Title & Axis titles
  parts.push(
    `<text data-annexe-role="text" data-annexe-key="tr_title" x="${gx + gridSize / 2}" y="30" text-anchor="middle" font-family="${uiFont}" font-size="20" font-weight="700" fill="${stroke}" style="cursor:text">${lbl('tr_title', defaultTitle)}</text>`,
    `<text data-annexe-role="text" data-annexe-key="tr_top_label" x="${gx + gridSize / 2}" y="60" text-anchor="middle" font-family="${uiFont}" font-size="13.5" font-weight="600" fill="${colColor}" style="cursor:text">${lbl('tr_top_label', defaultTopLabel)}</text>`,
    `<text data-annexe-role="text" data-annexe-key="tr_left_label" x="24" y="${gy + gridSize / 2}" text-anchor="middle" transform="rotate(-90 24 ${gy + gridSize / 2})" font-family="${uiFont}" font-size="13.5" font-weight="600" fill="${rowColor}" style="cursor:text">${lbl('tr_left_label', defaultLeftLabel)}</text>`,
  );

  // Example coordinates: Row C (idx 2), Col M (idx 12), Intersection O (idx 14)
  const exRow = 2; // C
  const exCol = 12; // M
  const targetX = gx + exCol * cell; // 368
  const targetY = gy + exRow * cell; // 160
  const targetCx = targetX + cell / 2; // 380
  const targetCy = targetY + cell / 2; // 172

  // Alternating row shading (odd rows) for easy horizontal tracking
  if (zebraRowColor !== 'none' && zebraRowColor !== 'transparent') {
    for (let r = 0; r < n; r++) {
      if (r % 2 === 1) {
        const ry = gy + r * cell;
        parts.push(
          `<rect data-annexe-role="color" data-annexe-color-key="tr_zebra_row" x="${gx}" y="${ry}" width="${gridSize}" height="${cell}" fill="${zebraRowColor}" fill-opacity="0.09" style="cursor:pointer"/>`,
          `<rect data-annexe-role="color" data-annexe-color-key="tr_zebra_row" x="${gx - 32}" y="${ry}" width="${cell}" height="${cell}" rx="2" fill="${zebraRowColor}" fill-opacity="0.09" style="cursor:pointer"/>`,
        );
      }
    }
  }

  // Alternating column shading (odd columns) for easy vertical tracking
  if (zebraColColor !== 'none' && zebraColColor !== 'transparent') {
    for (let c = 0; c < n; c++) {
      if (c % 2 === 1) {
        const cx = gx + c * cell;
        parts.push(
          `<rect data-annexe-role="color" data-annexe-color-key="tr_zebra_col" x="${cx}" y="${gy}" width="${cell}" height="${gridSize}" fill="${zebraColColor}" fill-opacity="0.06" style="cursor:pointer"/>`,
          `<rect data-annexe-role="color" data-annexe-color-key="tr_zebra_col" x="${cx}" y="${gy - 30}" width="${cell}" height="${cell}" rx="2" fill="${zebraColColor}" fill-opacity="0.06" style="cursor:pointer"/>`,
        );
      }
    }
  }

  if (showExample) {
    // Active example band highlights along Row C and Col M
    parts.push(
      `<rect data-annexe-role="color" data-annexe-color-key="tr_row" x="${gx}" y="${targetY}" width="${exCol * cell}" height="${cell}" fill="${rowColor}" fill-opacity="0.14" style="cursor:pointer"/>`,
      `<rect data-annexe-role="color" data-annexe-color-key="tr_col" x="${targetX}" y="${gy}" width="${cell}" height="${exRow * cell}" fill="${colColor}" fill-opacity="0.14" style="cursor:pointer"/>`,
      `<rect data-annexe-role="accent" x="${targetX}" y="${targetY}" width="${cell}" height="${cell}" fill="${accent}" fill-opacity="0.17" style="cursor:pointer"/>`,
    );
  }

  // Subtle internal grid lines
  for (let i = 1; i < n; i++) {
    const vx = gx + i * cell;
    const hy = gy + i * cell;
    parts.push(
      `<line pointer-events="none" x1="${vx}" y1="${gy}" x2="${vx}" y2="${gy + gridSize}" stroke="${stroke}" stroke-opacity="0.14" stroke-width="0.8"/>`,
      `<line pointer-events="none" x1="${gx}" y1="${hy}" x2="${gx + gridSize}" y2="${hy}" stroke="${stroke}" stroke-opacity="0.14" stroke-width="0.8"/>`,
    );
  }

  // Outer Tabula Recta frame
  parts.push(
    `<rect pointer-events="none" x="${gx}" y="${gy}" width="${gridSize}" height="${gridSize}" fill="none" stroke="${stroke}" stroke-opacity="0.72" stroke-width="1.6"/>`,
  );

  // Top column headers (A..Z) and Left row headers (A..Z)
  for (let c = 0; c < n; c++) {
    const cx = gx + c * cell + cell / 2;
    const isTargetCol = showExample && c === exCol;
    if (isTargetCol) {
      parts.push(
        `<rect data-annexe-role="color" data-annexe-color-key="tr_col" x="${gx + c * cell}" y="${gy - 30}" width="${cell}" height="${cell}" rx="2" fill="${colColor}" fill-opacity="0.16" stroke="${colColor}" stroke-width="${sw}" style="cursor:pointer"/>`,
      );
    }
    parts.push(
      `<text pointer-events="none" x="${cx}" y="${gy - 18}" text-anchor="middle" dominant-baseline="central" font-family="${monoFont}" font-size="11.5" font-weight="${isTargetCol ? '700' : '600'}" fill="${isTargetCol ? colColor : stroke}" opacity="${isTargetCol ? '1' : '0.88'}">${AZ[c]}</text>`,
    );
  }

  for (let r = 0; r < n; r++) {
    const cy = gy + r * cell + cell / 2;
    const isTargetRow = showExample && r === exRow;
    if (isTargetRow) {
      parts.push(
        `<rect data-annexe-role="color" data-annexe-color-key="tr_row" x="${gx - 32}" y="${gy + r * cell}" width="${cell}" height="${cell}" rx="2" fill="${rowColor}" fill-opacity="0.16" stroke="${rowColor}" stroke-width="${sw}" style="cursor:pointer"/>`,
      );
    }
    parts.push(
      `<text pointer-events="none" x="${gx - 20}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${monoFont}" font-size="11.5" font-weight="${isTargetRow ? '700' : '600'}" fill="${isTargetRow ? rowColor : stroke}" opacity="${isTargetRow ? '1' : '0.88'}">${AZ[r]}</text>`,
    );
  }

  // 26x26 interior letters
  for (let r = 0; r < n; r++) {
    const cy = gy + r * cell + cell / 2;
    for (let c = 0; c < n; c++) {
      const cx = gx + c * cell + cell / 2;
      const ch = AZ[(r + c) % 26];
      const isCellTarget = showExample && r === exRow && c === exCol;
      parts.push(
        `<text pointer-events="none" x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${monoFont}" font-size="11" font-weight="${isCellTarget ? '800' : '500'}" fill="${isCellTarget ? accent : stroke}" opacity="${isCellTarget ? '1' : '0.86'}">${ch}</text>`,
      );
    }
  }

  if (showExample) {
    // Accent border around target cell O
    parts.push(
      `<rect data-annexe-role="accent" x="${targetX}" y="${targetY}" width="${cell}" height="${cell}" rx="2" fill="none" stroke="${accent}" stroke-width="${(sw + 0.3).toFixed(1)}" style="cursor:pointer"/>`,
    );

    // Directional arrows matching the cipher's reading direction
    const rowStartEdge = gx - 8;
    const rowCellLeftEdge = targetX - 3;
    const colTopEdge = gy - 6;
    const colCellTopEdge = targetY - 3;

    if (variant === 'vigenere') {
      parts.push(
        `<line data-annexe-role="color" data-annexe-color-key="tr_row" x1="${rowStartEdge}" y1="${targetCy}" x2="${rowCellLeftEdge - 7}" y2="${targetCy}" stroke="${rowColor}" stroke-width="${sw}" stroke-opacity="0.85" stroke-linecap="round" style="cursor:pointer"/>`,
        drawArrowHead(rowCellLeftEdge, targetCy, 'right', rowColor, 'tr_row'),
        `<line data-annexe-role="color" data-annexe-color-key="tr_col" x1="${targetCx}" y1="${colTopEdge}" x2="${targetCx}" y2="${colCellTopEdge - 7}" stroke="${colColor}" stroke-width="${sw}" stroke-opacity="0.85" stroke-linecap="round" style="cursor:pointer"/>`,
        drawArrowHead(targetCx, colCellTopEdge, 'down', colColor, 'tr_col'),
      );
    } else if (variant === 'beaufort_standard') {
      parts.push(
        `<line data-annexe-role="color" data-annexe-color-key="tr_col" x1="${targetCx}" y1="${colTopEdge}" x2="${targetCx}" y2="${colCellTopEdge - 7}" stroke="${colColor}" stroke-width="${sw}" stroke-opacity="0.85" stroke-linecap="round" style="cursor:pointer"/>`,
        drawArrowHead(targetCx, colCellTopEdge, 'down', colColor, 'tr_col'),
        `<line data-annexe-role="color" data-annexe-color-key="tr_row" x1="${rowCellLeftEdge}" y1="${targetCy}" x2="${rowStartEdge + 7}" y2="${targetCy}" stroke="${rowColor}" stroke-width="${sw}" stroke-opacity="0.85" stroke-linecap="round" style="cursor:pointer"/>`,
        drawArrowHead(rowStartEdge, targetCy, 'left', rowColor, 'tr_row'),
      );
    } else {
      parts.push(
        `<line data-annexe-role="color" data-annexe-color-key="tr_row" x1="${rowStartEdge}" y1="${targetCy}" x2="${rowCellLeftEdge - 7}" y2="${targetCy}" stroke="${rowColor}" stroke-width="${sw}" stroke-opacity="0.85" stroke-linecap="round" style="cursor:pointer"/>`,
        drawArrowHead(rowCellLeftEdge, targetCy, 'right', rowColor, 'tr_row'),
        `<line data-annexe-role="color" data-annexe-color-key="tr_col" x1="${targetCx}" y1="${colCellTopEdge}" x2="${targetCx}" y2="${colTopEdge + 7}" stroke="${colColor}" stroke-width="${sw}" stroke-opacity="0.85" stroke-linecap="round" style="cursor:pointer"/>`,
        drawArrowHead(targetCx, colTopEdge, 'up', colColor, 'tr_col'),
      );
    }

    // Bottom formula callout box
    const boxW = 472;
    const boxH = 40;
    const boxX = gx + (gridSize - boxW) / 2;
    const boxY = gy + gridSize + 20;
    parts.push(
      `<rect data-annexe-role="accent" x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="8" fill="${accent}" fill-opacity="0.06" stroke="${accent}" stroke-width="${sw}" style="cursor:pointer"/>`,
      `<text data-annexe-role="text" data-annexe-key="tr_formula" x="${gx + gridSize / 2}" y="${boxY + boxH / 2}" text-anchor="middle" dominant-baseline="central" font-family="${uiFont}" font-size="14.5" font-weight="700" fill="${accent}" style="cursor:text">${lbl('tr_formula', defaultFormula)}</text>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${parts.join('')}</svg>`;
}

export default {
  id: 'vigenere',
  name: "Vigenère",
  capability: 'alphanumeric',
  settings: VIGENERE_SETTINGS,
  transform: (text: string, options?: { key?: string; decode?: boolean }) => {
    return encodeVigenere(text, options?.key, options?.decode).encoded_text;
  },
  encode: encodeVigenere,
  decode: decodeVigenere,
  renderTabulaRectaDiagramSVG,
};
