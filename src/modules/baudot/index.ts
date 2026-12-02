import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface BaudotOptions {
  renderMode?: 'svg' | 'text';
  baudotTextFormat?: 'binary' | 'dots';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const BAUDOT_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Ruban perforé SVG (5 pistes)' },
      { value: 'text', label: 'Texte binaire (01010)' },
    ],
  },
  {
    key: 'baudotTextFormat',
    label: 'Format texte',
    type: 'select',
    defaultValue: 'binary',
    options: [
      { value: 'binary', label: 'Binaire 5 bits (00011)' },
      { value: 'dots', label: 'Points perforés (···●●)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous le ruban',
    type: 'toggle',
    defaultValue: false,
  },
];

// Official ITA2 (CCITT-2) 5-bit codes (MSB first: b1 b2 b3 b4 b5)
const LTRS_CODE = '11111';
const FIGS_CODE = '11011';
const SPACE_CODE = '00100';

const LTRS_TO_CHAR: Record<string, string> = {
  '00011': 'A',
  '11001': 'B',
  '01110': 'C',
  '01001': 'D',
  '00001': 'E',
  '01101': 'F',
  '11010': 'G',
  '10100': 'H',
  '00110': 'I',
  '01011': 'J',
  '01111': 'K',
  '10010': 'L',
  '11100': 'M',
  '01100': 'N',
  '11000': 'O',
  '10110': 'P',
  '10111': 'Q',
  '01010': 'R',
  '00101': 'S',
  '10000': 'T',
  '00111': 'U',
  '11110': 'V',
  '10011': 'W',
  '11101': 'X',
  '10101': 'Y',
  '10001': 'Z',
  [SPACE_CODE]: ' ',
};

const FIGS_TO_CHAR: Record<string, string> = {
  '10111': '1',
  '10011': '2',
  '00001': '3',
  '01010': '4',
  '10000': '5',
  '10101': '6',
  '00111': '7',
  '00110': '8',
  '11000': '9',
  '10110': '0',
  '00011': '-',
  '11001': '?',
  '01110': ':',
  '01111': '(',
  '10010': ')',
  '11100': '.',
  '01100': ',',
  '11101': '/',
  '10001': '+',
  '10100': '#',
  '00101': "'",
  [SPACE_CODE]: ' ',
};

const CHAR_TO_LTRS: Record<string, string> = Object.fromEntries(
  Object.entries(LTRS_TO_CHAR).map(([bits, ch]) => [ch, bits]),
);
const CHAR_TO_FIGS: Record<string, string> = Object.fromEntries(
  Object.entries(FIGS_TO_CHAR).map(([bits, ch]) => [ch, bits]),
);

interface BaudotFrame {
  bits: string;
  label: string;
  isShift: boolean;
}

function encodeToFrames(text: string): BaudotFrame[] {
  const clean = normalizeAccents(text).toUpperCase();
  const frames: BaudotFrame[] = [];
  let mode: 'LTRS' | 'FIGS' = 'LTRS';

  for (const ch of clean) {
    if (ch === ' ') {
      frames.push({ bits: SPACE_CODE, label: '␣', isShift: false });
      continue;
    }
    if (ch === '\n') {
      frames.push({ bits: '01000', label: '↵', isShift: false });
      continue;
    }
    if (mode === 'LTRS') {
      if (CHAR_TO_LTRS[ch]) {
        frames.push({ bits: CHAR_TO_LTRS[ch], label: ch, isShift: false });
      } else if (CHAR_TO_FIGS[ch]) {
        frames.push({ bits: FIGS_CODE, label: 'FIG', isShift: true });
        mode = 'FIGS';
        frames.push({ bits: CHAR_TO_FIGS[ch], label: ch, isShift: false });
      }
    } else {
      if (CHAR_TO_FIGS[ch]) {
        frames.push({ bits: CHAR_TO_FIGS[ch], label: ch, isShift: false });
      } else if (CHAR_TO_LTRS[ch]) {
        frames.push({ bits: LTRS_CODE, label: 'LTR', isShift: true });
        mode = 'LTRS';
        frames.push({ bits: CHAR_TO_LTRS[ch], label: ch, isShift: false });
      }
    }
  }
  return frames;
}

export function encodeBaudot(text: string, options: BaudotOptions = {}): string {
  if (options.decode) return decodeBaudot(text);
  const frames = encodeToFrames(text);
  const fmt = options.baudotTextFormat ?? 'binary';
  return frames
    .map((f) =>
      fmt === 'dots'
        ? f.bits.replace(/0/g, '·').replace(/1/g, '●')
        : f.bits,
    )
    .join(' ');
}

export function decodeBaudot(text: string): string {
  const normalized = text
    .replace(/·/g, '0')
    .replace(/[●•oO]/g, '1')
    .replace(/[^01]/g, '');
  let mode: 'LTRS' | 'FIGS' = 'LTRS';
  let out = '';

  for (let i = 0; i + 5 <= normalized.length; i += 5) {
    const bits = normalized.slice(i, i + 5);
    if (bits === LTRS_CODE) {
      mode = 'LTRS';
      continue;
    }
    if (bits === FIGS_CODE) {
      mode = 'FIGS';
      continue;
    }
    if (bits === '01000' || bits === '00010') {
      if (bits === '01000') out += '\n';
      continue;
    }
    if (bits === SPACE_CODE) {
      out += ' ';
      continue;
    }
    const ch = mode === 'LTRS' ? LTRS_TO_CHAR[bits] : FIGS_TO_CHAR[bits];
    out += ch ?? '?';
  }
  return out;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderBaudotSVG(text: string, options: BaudotOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const frames = encodeToFrames(text);
  if (frames.length === 0) return '';

  const colW = 14;
  const tapeH = 52;
  const rowsY = [8, 16, 24, 30, 38, 45]; // 3 data + sprocket(30) + 2 data
  const dataY = [8, 16, 24, 38, 45];
  const totalW = Math.max(24, frames.length * colW + 10);
  const totalH = showLabels ? tapeH + 16 : tapeH + 6;
  const parts: string[] = [];

  parts.push(
    `<rect x="2" y="2" width="${totalW - 4}" height="${tapeH}" rx="4" fill="none" stroke="${stroke}" stroke-width="1.2" opacity="0.45"/>`,
  );

  frames.forEach((f, idx) => {
    const cx = 5 + idx * colW + colW / 2;
    // Sprocket hole
    parts.push(
      `<circle cx="${cx.toFixed(1)}" cy="${rowsY[3]}" r="1.4" fill="${stroke}" opacity="0.45"/>`,
    );
    // 5 bit holes
    for (let b = 0; b < 5; b++) {
      const cy = dataY[b];
      if (f.bits[b] === '1') {
        parts.push(
          `<circle cx="${cx.toFixed(1)}" cy="${cy}" r="3.1" fill="${f.isShift ? '#0f766e' : stroke}"/>`,
        );
      } else {
        parts.push(
          `<circle cx="${cx.toFixed(1)}" cy="${cy}" r="1.1" fill="${stroke}" opacity="0.16"/>`,
        );
      }
    }
    if (showLabels) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(tapeH + 12).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="600" font-family="ui-monospace,monospace" fill="${f.isShift ? '#0f766e' : stroke}" opacity="0.82">${escapeXml(f.label)}</text>`,
      );
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${totalH}" width="${Math.ceil(totalW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Ruban perforé Baudot">${parts.join('')}</svg>`;
}

export default {
  id: 'code_baudot',
  name: "Baudot (ITA2 / CCITT-2)",
  capability: 'alphanumeric',
  settings: BAUDOT_SETTINGS,
  encode: encodeBaudot,
  decode: decodeBaudot,
  renderSvg: renderBaudotSVG,
};
