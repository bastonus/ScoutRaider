/**
 * Maritime Module — Standard v2.1
 * Authentic colored SVG International Code of Signals (ICS) flags (A-Z, 0-9),
 * NATO phonetic spelling with word separators & reverse decoder, and legacy font mode.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MaritimeMode = 'svg' | 'nato' | 'font';

export const MARITIME_SETTINGS: ModuleSettingField[] = [
  {
    key: 'maritimeMode',
    label: 'Mode Maritime',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Pavillons ICS couleur (SVG)' },
      { value: 'nato', label: 'Épellation OTAN' },
      { value: 'font', label: 'Police Maritime (mari-01.ttf)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les pavillons',
    type: 'toggle',
    defaultValue: false,
  },
];

export const NATO_MAP: Record<string, string> = {
  A: 'Alpha', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo',
  F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett',
  K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar',
  P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango',
  U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
  '0': 'Nadazero', '1': 'Unaone', '2': 'Bissotwo', '3': 'Terrathree',
  '4': 'Kartefour', '5': 'Pantafive', '6': 'Soxisix', '7': 'Setteseven',
  '8': 'Oktoeight', '9': 'Novenine',
};

const REVERSE_NATO_MAP: Record<string, string> = {
  ...Object.fromEntries(Object.entries(NATO_MAP).map(([k, v]) => [v.toUpperCase(), k])),
  ALFA: 'A',
  JULIET: 'J',
  XRAY: 'X',
  ZERO: '0',
  ONE: '1',
  TWO: '2',
  THREE: '3',
  FOUR: '4',
  FIVE: '5',
  SIX: '6',
  SEVEN: '7',
  EIGHT: '8',
  NINE: '9',
};

const C_BLUE = '#1D4ED8';
const C_RED = '#DC2626';
const C_YELLOW = '#FACC15';
const C_WHITE = '#FFFFFF';
const C_BLACK = '#18181B';

let _icsClipCounter = 0;

function renderSingleIcsFlagInner(ch: string, ox: number, oy: number): string {
  const w = 32;
  const h = 22;
  const clipId = `ics_${ch}_${ox}_${oy}_${++_icsClipCounter}`;
  const isSwallowtail = ch === 'A' || ch === 'B';
  const isPennant = ch >= '0' && ch <= '9';

  const outlinePath = isSwallowtail
    ? `M0,0 L${w},0 L${w - 7},${h / 2} L${w},${h} L0,${h} Z`
    : isPennant
      ? `M0,0 L${w},6 L${w},${h - 6} L0,${h} Z`
      : `M0,0 L${w},0 L${w},${h} L0,${h} Z`;

  let body = '';
  switch (ch) {
    case 'A':
      body = `<rect x="0" y="0" width="${w / 2}" height="${h}" fill="${C_WHITE}"/><rect x="${w / 2}" y="0" width="${w / 2}" height="${h}" fill="${C_BLUE}"/>`;
      break;
    case 'B':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_RED}"/>`;
      break;
    case 'C':
      body = [C_BLUE, C_WHITE, C_RED, C_WHITE, C_BLUE]
        .map((c, idx) => `<rect x="0" y="${(idx * h) / 5}" width="${w}" height="${h / 5 + 0.3}" fill="${c}"/>`)
        .join('');
      break;
    case 'D':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_YELLOW}"/><rect x="0" y="${h * 0.25}" width="${w}" height="${h * 0.5}" fill="${C_BLUE}"/>`;
      break;
    case 'E':
      body = `<rect x="0" y="0" width="${w}" height="${h / 2}" fill="${C_BLUE}"/><rect x="0" y="${h / 2}" width="${w}" height="${h / 2}" fill="${C_RED}"/>`;
      break;
    case 'F':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_WHITE}"/><polygon points="${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}" fill="${C_RED}"/>`;
      break;
    case 'G':
      body = Array.from({ length: 6 }, (_, i) =>
        `<rect x="${(i * w) / 6}" y="0" width="${w / 6 + 0.3}" height="${h}" fill="${i % 2 === 0 ? C_YELLOW : C_BLUE}"/>`,
      ).join('');
      break;
    case 'H':
      body = `<rect x="0" y="0" width="${w / 2}" height="${h}" fill="${C_WHITE}"/><rect x="${w / 2}" y="0" width="${w / 2}" height="${h}" fill="${C_RED}"/>`;
      break;
    case 'I':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_YELLOW}"/><circle cx="${w / 2}" cy="${h / 2}" r="5.5" fill="${C_BLACK}"/>`;
      break;
    case 'J':
      body = [C_BLUE, C_WHITE, C_BLUE]
        .map((c, i) => `<rect x="0" y="${(i * h) / 3}" width="${w}" height="${h / 3 + 0.3}" fill="${c}"/>`)
        .join('');
      break;
    case 'K':
      body = `<rect x="0" y="0" width="${w / 2}" height="${h}" fill="${C_YELLOW}"/><rect x="${w / 2}" y="0" width="${w / 2}" height="${h}" fill="${C_BLUE}"/>`;
      break;
    case 'L':
      body = `<rect x="0" y="0" width="${w / 2}" height="${h / 2}" fill="${C_YELLOW}"/><rect x="${w / 2}" y="0" width="${w / 2}" height="${h / 2}" fill="${C_BLACK}"/><rect x="0" y="${h / 2}" width="${w / 2}" height="${h / 2}" fill="${C_BLACK}"/><rect x="${w / 2}" y="${h / 2}" width="${w / 2}" height="${h / 2}" fill="${C_YELLOW}"/>`;
      break;
    case 'M':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_BLUE}"/><path d="M0,0 L${w},${h} M${w},0 L0,${h}" stroke="${C_WHITE}" stroke-width="4.5"/>`;
      break;
    case 'N':
      body = Array.from({ length: 16 }, (_, idx) => {
        const r = Math.floor(idx / 4);
        const c = idx % 4;
        return `<rect x="${(c * w) / 4}" y="${(r * h) / 4}" width="${w / 4 + 0.3}" height="${h / 4 + 0.3}" fill="${(r + c) % 2 === 0 ? C_BLUE : C_WHITE}"/>`;
      }).join('');
      break;
    case 'O':
      body = `<polygon points="0,0 ${w},0 ${w},${h}" fill="${C_RED}"/><polygon points="0,0 ${w},${h} 0,${h}" fill="${C_YELLOW}"/>`;
      break;
    case 'P':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_BLUE}"/><rect x="${w * 0.28}" y="${h * 0.25}" width="${w * 0.44}" height="${h * 0.5}" fill="${C_WHITE}"/>`;
      break;
    case 'Q':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_YELLOW}"/>`;
      break;
    case 'R':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_RED}"/><rect x="${w * 0.4}" y="0" width="${w * 0.2}" height="${h}" fill="${C_YELLOW}"/><rect x="0" y="${h * 0.38}" width="${w}" height="${h * 0.24}" fill="${C_YELLOW}"/>`;
      break;
    case 'S':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_WHITE}"/><rect x="${w * 0.28}" y="${h * 0.25}" width="${w * 0.44}" height="${h * 0.5}" fill="${C_BLUE}"/>`;
      break;
    case 'T':
      body = [C_RED, C_WHITE, C_BLUE]
        .map((c, i) => `<rect x="${(i * w) / 3}" y="0" width="${w / 3 + 0.3}" height="${h}" fill="${c}"/>`)
        .join('');
      break;
    case 'U':
      body = `<rect x="0" y="0" width="${w / 2}" height="${h / 2}" fill="${C_RED}"/><rect x="${w / 2}" y="0" width="${w / 2}" height="${h / 2}" fill="${C_WHITE}"/><rect x="0" y="${h / 2}" width="${w / 2}" height="${h / 2}" fill="${C_WHITE}"/><rect x="${w / 2}" y="${h / 2}" width="${w / 2}" height="${h / 2}" fill="${C_RED}"/>`;
      break;
    case 'V':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_WHITE}"/><path d="M0,0 L${w},${h} M${w},0 L0,${h}" stroke="${C_RED}" stroke-width="4.5"/>`;
      break;
    case 'W':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_BLUE}"/><rect x="5" y="4" width="${w - 10}" height="${h - 8}" fill="${C_WHITE}"/><rect x="10" y="7.5" width="${w - 20}" height="${h - 15}" fill="${C_RED}"/>`;
      break;
    case 'X':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_WHITE}"/><rect x="${w * 0.4}" y="0" width="${w * 0.2}" height="${h}" fill="${C_BLUE}"/><rect x="0" y="${h * 0.38}" width="${w}" height="${h * 0.24}" fill="${C_BLUE}"/>`;
      break;
    case 'Y':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_YELLOW}"/>` +
        [-16, -4, 8, 20, 32]
          .map((x) => `<polygon points="${x},0 ${x + 6},0 ${x - 8},${h} ${x - 14},${h}" fill="${C_RED}"/>`)
          .join('');
      break;
    case 'Z':
      body = `<polygon points="0,0 ${w},0 ${w / 2},${h / 2}" fill="${C_YELLOW}"/><polygon points="${w},0 ${w},${h} ${w / 2},${h / 2}" fill="${C_BLUE}"/><polygon points="0,${h} ${w},${h} ${w / 2},${h / 2}" fill="${C_RED}"/><polygon points="0,0 0,${h} ${w / 2},${h / 2}" fill="${C_BLACK}"/>`;
      break;
    case '0':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_YELLOW}"/><rect x="${w * 0.32}" y="0" width="${w * 0.36}" height="${h}" fill="${C_RED}"/>`;
      break;
    case '1':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_WHITE}"/><circle cx="10" cy="${h / 2}" r="4.8" fill="${C_RED}"/>`;
      break;
    case '2':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_BLUE}"/><circle cx="10" cy="${h / 2}" r="4.8" fill="${C_WHITE}"/>`;
      break;
    case '3':
      body = [C_RED, C_WHITE, C_BLUE]
        .map((c, i) => `<rect x="${(i * w) / 3}" y="0" width="${w / 3 + 0.3}" height="${h}" fill="${c}"/>`)
        .join('');
      break;
    case '4':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_RED}"/><rect x="9" y="0" width="5" height="${h}" fill="${C_WHITE}"/><rect x="0" y="${h * 0.38}" width="${w}" height="${h * 0.24}" fill="${C_WHITE}"/>`;
      break;
    case '5':
      body = `<rect x="0" y="0" width="${w / 2}" height="${h}" fill="${C_YELLOW}"/><rect x="${w / 2}" y="0" width="${w / 2}" height="${h}" fill="${C_BLUE}"/>`;
      break;
    case '6':
      body = `<rect x="0" y="0" width="${w}" height="${h / 2}" fill="${C_BLACK}"/><rect x="0" y="${h / 2}" width="${w}" height="${h / 2}" fill="${C_WHITE}"/>`;
      break;
    case '7':
      body = `<rect x="0" y="0" width="${w}" height="${h / 2}" fill="${C_YELLOW}"/><rect x="0" y="${h / 2}" width="${w}" height="${h / 2}" fill="${C_RED}"/>`;
      break;
    case '8':
      body = `<rect x="0" y="0" width="${w}" height="${h}" fill="${C_WHITE}"/><rect x="9" y="0" width="5" height="${h}" fill="${C_RED}"/><rect x="0" y="${h * 0.38}" width="${w}" height="${h * 0.24}" fill="${C_RED}"/>`;
      break;
    case '9':
      body = `<rect x="0" y="0" width="${w / 2}" height="${h / 2}" fill="${C_WHITE}"/><rect x="${w / 2}" y="0" width="${w / 2}" height="${h / 2}" fill="${C_BLACK}"/><rect x="0" y="${h / 2}" width="${w / 2}" height="${h / 2}" fill="${C_RED}"/><rect x="${w / 2}" y="${h / 2}" width="${w / 2}" height="${h / 2}" fill="${C_YELLOW}"/>`;
      break;
    default:
      return '';
  }

  return `
    <g transform="translate(${ox}, ${oy})">
      <defs><clipPath id="${clipId}"><path d="${outlinePath}"/></clipPath></defs>
      <g clip-path="url(#${clipId})">${body}</g>
      <path d="${outlinePath}" fill="none" stroke="rgba(128,128,128,0.55)" stroke-width="1"/>
    </g>
  `;
}

export function renderMaritimeFlagsSVG(
  text: string,
  options: { showLabels?: boolean; labelColor?: string } = {},
): string {
  const clean = normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
  const lines = clean.split('\n');
  const flagW = 32;
  const gapX = 6;
  const wordGap = 16;
  const rowH = options.showLabels ? 40 : 28;
  const labelColor = options.labelColor || 'currentColor';

  let maxW = 60;
  const elements: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 4 + rowIdx * rowH;
    let cursorX = 4;
    const words = line.trim().split(/\s+/).filter(Boolean);
    words.forEach((word, wIdx) => {
      if (wIdx > 0) cursorX += wordGap;
      for (const ch of word) {
        if (NATO_MAP[ch]) {
          elements.push(renderSingleIcsFlagInner(ch, cursorX, oy));
          if (options.showLabels) {
            elements.push(
              `<text x="${cursorX + flagW / 2}" y="${oy + 33}" text-anchor="middle" font-size="10" font-family="var(--font-mono)" fill="${labelColor}" opacity="0.78">${ch}</text>`,
            );
          }
          cursorX += flagW + gapX;
        }
      }
    });
    if (cursorX > maxW) maxW = cursorX;
  });

  const height = Math.max(32, lines.length * rowH + 6);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${maxW + 4}" height="${height}" viewBox="0 0 ${maxW + 4} ${height}">${elements.join('')}</svg>`;
}

export function encodeMaritime(
  text: string,
  mode: MaritimeMode = 'svg',
): {
  encoded_text: string;
  font_text: string;
  nato_text: string;
  nato_tokens: string[];
  svg: string;
} {
  const normalized = normalizeAccents(text).toUpperCase();
  const fontText = normalized.replace(/[^A-Z0-9 \n]/g, '');
  const lines = fontText.split('\n');
  const natoTokens: string[] = [];

  const natoText = lines
    .map((line) => {
      const words = line.trim().split(/\s+/).filter(Boolean);
      return words
        .map((w) =>
          w
            .split('')
            .map((ch) => {
              const tok = NATO_MAP[ch] || ch;
              natoTokens.push(tok);
              return tok;
            })
            .join(' '),
        )
        .join(' / ');
    })
    .join('\n');

  const svg = renderMaritimeFlagsSVG(fontText);
  const encoded_text = mode === 'nato' ? natoText : fontText;

  return {
    encoded_text,
    font_text: fontText,
    nato_text: natoText,
    nato_tokens: natoTokens,
    svg,
  };
}

export function decodeMaritime(text: string): string {
  const lines = text.split(/\r?\n/);
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      if (!trimmed.includes(' ') && !trimmed.includes('/')) {
        const upper = trimmed.toUpperCase();
        return REVERSE_NATO_MAP[upper] ?? upper;
      }
      const words = trimmed.split(/\s*[/|]\s*/);
      const hasNatoWord = trimmed
        .split(/[\s/·•|]+/)
        .some((tok) => Boolean(REVERSE_NATO_MAP[tok.toUpperCase()]));
      if (!hasNatoWord) {
        // Already ICS letter/font representation
        return trimmed.toUpperCase();
      }
      return words
        .map((w) =>
          w
            .trim()
            .split(/[\s·•]+/)
            .filter(Boolean)
            .map((tok) => REVERSE_NATO_MAP[tok.toUpperCase()] ?? tok)
            .join(''),
        )
        .join(' ');
    })
    .join('\n');
}

export default {
  id: 'maritime',
  name: 'Pavillons Maritimes & OTAN',
  capability: 'symbolic_visual',
  settings: MARITIME_SETTINGS,
  transform: (text: string, opts?: { mode?: MaritimeMode }) =>
    encodeMaritime(text, opts?.mode ?? 'svg').encoded_text,
  encode: encodeMaritime,
  decode: decodeMaritime,
  renderSVG: renderMaritimeFlagsSVG,
  natoTable: NATO_MAP,
};
