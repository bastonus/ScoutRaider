import { normalizeAccents, type ModuleSettingField } from '../utils';

export type ResistorMode = 'digits' | 'bands_ohm';

export interface ResistorOptions {
  renderMode?: 'svg' | 'text';
  resistorMode?: ResistorMode;
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const RESISTOR_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Résistances vectorielles SVG' },
      { value: 'text', label: 'Noms des couleurs (Marron-Rouge…)' },
    ],
  },
  {
    key: 'resistorMode',
    label: 'Lecture des anneaux',
    type: 'select',
    defaultValue: 'digits',
    options: [
      { value: 'digits', label: 'Chiffre par chiffre (1984 → Marron-Blanc-Gris-Jaune)' },
      { value: 'bands_ohm', label: 'Notation Ω (2 chiffres + multiplicateur)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les chiffres sous les résistances',
    type: 'toggle',
    defaultValue: false,
  },
];

export const RESISTOR_COLORS: ReadonlyArray<{
  digit: number;
  name: string;
  hex: string;
  textHex: string;
}> = [
  { digit: 0, name: 'Noir', hex: '#18181B', textHex: '#FAFAFA' },
  { digit: 1, name: 'Marron', hex: '#78350F', textHex: '#FAFAFA' },
  { digit: 2, name: 'Rouge', hex: '#DC2626', textHex: '#FAFAFA' },
  { digit: 3, name: 'Orange', hex: '#F97316', textHex: '#18181B' },
  { digit: 4, name: 'Jaune', hex: '#EAB308', textHex: '#18181B' },
  { digit: 5, name: 'Vert', hex: '#16A34A', textHex: '#FAFAFA' },
  { digit: 6, name: 'Bleu', hex: '#2563EB', textHex: '#FAFAFA' },
  { digit: 7, name: 'Violet', hex: '#9333EA', textHex: '#FAFAFA' },
  { digit: 8, name: 'Gris', hex: '#64748B', textHex: '#FAFAFA' },
  { digit: 9, name: 'Blanc', hex: '#F8FAFC', textHex: '#18181B' },
];

const COLOR_NAME_TO_DIGIT: Record<string, number> = {
  noir: 0, black: 0, zwart: 0,
  marron: 1, brun: 1, brown: 1, bruin: 1,
  rouge: 2, red: 2, rood: 2,
  orange: 3, oranje: 3,
  jaune: 4, yellow: 4, geel: 4,
  vert: 5, green: 5, groen: 5,
  bleu: 6, blue: 6, blauw: 6,
  violet: 7, purple: 7, paars: 7,
  gris: 8, gray: 8, grey: 8, grijs: 8,
  blanc: 9, white: 9, wit: 9,
};

function encodeDigitsForToken(numStr: string, mode: ResistorMode): number[] {
  if (mode === 'bands_ohm' && numStr.length >= 2) {
    // Represent AB * 10^C as 3 bands if trailing zeros only, else fallback to direct digits
    const val = parseInt(numStr, 10);
    if (val >= 10 && /^([1-9]\d)(0*)$/.test(numStr)) {
      const m = numStr.match(/^([1-9]\d)(0*)$/)!;
      if (m[2].length <= 9) {
        return [Number(m[1][0]), Number(m[1][1]), m[2].length];
      }
    }
  }
  return numStr.split('').map((d) => Number(d));
}

export function encodeResistor(text: string, options: ResistorOptions = {}): string {
  if (options.decode) return decodeResistor(text, options);
  const mode = options.resistorMode ?? 'digits';
  return text.replace(/\d+/g, (numStr) => {
    const bands = encodeDigitsForToken(numStr, mode);
    return bands.map((d) => RESISTOR_COLORS[d].name).join('-');
  });
}

export function decodeResistor(text: string, options: ResistorOptions = {}): string {
  const mode = options.resistorMode ?? 'digits';
  const colorPattern = Object.keys(COLOR_NAME_TO_DIGIT).join('|');
  const seqRe = new RegExp(`(?:${colorPattern})(?:\\s*[-·/]\\s*(?:${colorPattern}))*`, 'gi');
  return normalizeAccents(text).replace(seqRe, (match) => {
    const parts = match
      .toLowerCase()
      .split(/\s*[-·/]\s*/)
      .map((p) => COLOR_NAME_TO_DIGIT[p.trim()])
      .filter((n): n is number => n !== undefined);
    if (parts.length === 0) return match;
    if (mode === 'bands_ohm' && parts.length === 3) {
      return `${parts[0]}${parts[1]}${'0'.repeat(parts[2])}`;
    }
    return parts.map(String).join('');
  });
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderResistorSVG(text: string, options: ResistorOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const mode = options.resistorMode ?? 'digits';

  const tokens = text.split(/(\s+|\d+)/).filter(Boolean);
  const parts: string[] = [];
  let cx = 4;
  const cyBody = 8;
  const bodyH = 20;
  const totalH = showLabels ? 44 : 34;

  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      cx += 8;
      continue;
    }
    if (!/^\d+$/.test(tok)) {
      parts.push(
        `<text x="${(cx + 4).toFixed(1)}" y="${(cyBody + 14).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(tok)}</text>`,
      );
      cx += tok.length * 8 + 4;
      continue;
    }

    const bands = encodeDigitsForToken(tok, mode);
    const bandW = 6;
    const bandGap = 4;
    const padX = 7;
    const bodyW = Math.max(20, bands.length * (bandW + bandGap) - bandGap + padX * 2);
    const leadW = 6;

    // Leads
    parts.push(
      `<line x1="${cx}" y1="${cyBody + bodyH / 2}" x2="${cx + leadW}" y2="${cyBody + bodyH / 2}" stroke="${stroke}" stroke-width="2" opacity="0.65"/>`,
      `<line x1="${cx + leadW + bodyW}" y1="${cyBody + bodyH / 2}" x2="${cx + leadW * 2 + bodyW}" y2="${cyBody + bodyH / 2}" stroke="${stroke}" stroke-width="2" opacity="0.65"/>`,
    );
    // Ceramic resistor body
    const bx = cx + leadW;
    parts.push(
      `<rect x="${bx}" y="${cyBody}" width="${bodyW}" height="${bodyH}" rx="5" fill="#E7D8B9" stroke="#78716C" stroke-width="1.2"/>`,
    );

    // Color bands
    bands.forEach((d, bi) => {
      const col = RESISTOR_COLORS[d];
      const rx = bx + padX + bi * (bandW + bandGap);
      parts.push(
        `<rect x="${rx}" y="${cyBody + 0.6}" width="${bandW}" height="${bodyH - 1.2}" fill="${col.hex}" stroke="#44403C" stroke-width="0.45"><title>${col.digit} — ${col.name}</title></rect>`,
      );
    });

    if (showLabels) {
      parts.push(
        `<text x="${(bx + bodyW / 2).toFixed(1)}" y="${(cyBody + bodyH + 11).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(tok)}</text>`,
      );
    }

    cx += leadW * 2 + bodyW + 6;
  }

  const totalW = Math.max(36, cx);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${totalH}" width="${Math.ceil(totalW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Code couleur résistances">${parts.join('')}</svg>`;
}

export default {
  id: 'weerstandscode',
  name: 'Code couleur résistances',
  capability: 'numeric',
  settings: RESISTOR_SETTINGS,
  encode: encodeResistor,
  decode: decodeResistor,
  renderSvg: renderResistorSVG,
};
