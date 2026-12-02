import type { ModuleSettingField } from '../utils';

export type SiyaqVariant = 'indic' | 'ottoman';

export interface SiyaqOptions {
  siyaqFont?: SiyaqVariant;
  decode?: boolean;
}

interface SiyaqSystem {
  className: string;
  zero: string;
  units: string[];
  tens: string[];
  hundreds: string[];
  thousands: string[];
}

const SYSTEMS: Record<SiyaqVariant, SiyaqSystem> = {
  "indic": {
    "className": "font-noto-siyaq-numbers-indic",
    "zero": "𞲴",
    "units": [
      "𞱱",
      "𞱲",
      "𞱳",
      "𞱴",
      "𞱵",
      "𞱶",
      "𞱷",
      "𞱸",
      "𞱹"
    ],
    "tens": [
      "𞱺",
      "𞱻",
      "𞱼",
      "𞱽",
      "𞱾",
      "𞱿",
      "𞲀",
      "𞲁",
      "𞲂"
    ],
    "hundreds": [
      "𞲃",
      "𞲄",
      "𞲅",
      "𞲆",
      "𞲇",
      "𞲈",
      "𞲉",
      "𞲊",
      "𞲋"
    ],
    "thousands": [
      "𞲌",
      "𞲍",
      "𞲎",
      "𞲏",
      "𞲐",
      "𞲑",
      "𞲒",
      "𞲓",
      "𞲔"
    ]
  },
  "ottoman": {
    "className": "font-noto-siyaq-numbers-ottoman",
    "zero": "𞴮",
    "units": [
      "𞴁",
      "𞴂",
      "𞴃",
      "𞴄",
      "𞴅",
      "𞴆",
      "𞴇",
      "𞴈",
      "𞴉"
    ],
    "tens": [
      "𞴊",
      "𞴋",
      "𞴌",
      "𞴍",
      "𞴎",
      "𞴏",
      "𞴐",
      "𞴑",
      "𞴒"
    ],
    "hundreds": [
      "𞴓",
      "𞴔",
      "𞴕",
      "𞴖",
      "𞴗",
      "𞴘",
      "𞴙",
      "𞴚",
      "𞴛"
    ],
    "thousands": [
      "𞴜",
      "𞴝",
      "𞴞",
      "𞴟",
      "𞴠",
      "𞴡",
      "𞴢",
      "𞴣",
      "𞴤"
    ]
  }
};

function buildReverseMap(sys: SiyaqSystem): Record<string, number> {
  const rev: Record<string, number> = { [sys.zero]: 0 };
  sys.units.forEach((g, i) => { rev[g] = i + 1; });
  sys.tens.forEach((g, i) => { rev[g] = (i + 1) * 10; });
  sys.hundreds.forEach((g, i) => { rev[g] = (i + 1) * 100; });
  sys.thousands.forEach((g, i) => { rev[g] = (i + 1) * 1000; });
  return rev;
}

const REVERSE_ALL: Record<string, number> = {
  ...buildReverseMap(SYSTEMS.indic),
  ...buildReverseMap(SYSTEMS.ottoman),
};

export const SETTINGS: ModuleSettingField[] = [
  {
    key: 'siyaqFont',
    label: 'Système Siyaq',
    type: 'select',
    defaultValue: 'indic',
    renderAsFontPicker: true,
    options: [
      { value: 'indic', label: 'Siyaq Indien / Moghol (𞱱–𞲴)', fontClass: "font-noto-siyaq-numbers-indic", previewText: "𞱽𞱲", previewNote: 'Noto Sans Indic Siyaq' },
      { value: 'ottoman', label: 'Siyaq Ottoman (𞴁–𞴽)', fontClass: "font-noto-siyaq-numbers-ottoman", previewText: "𞴍𞴂", previewNote: 'Noto Serif Ottoman Siyaq' },
    ],
  },
];

function encodeSingleNumber(n: number, sys: SiyaqSystem): string {
  if (n === 0) return sys.zero;
  if (n > 9999) {
    return String(n).split('').map((d) => encodeSingleNumber(Number(d), sys)).join(' ');
  }
  const parts: string[] = [];
  const k = Math.floor(n / 1000);
  const h = Math.floor((n % 1000) / 100);
  const t = Math.floor((n % 100) / 10);
  const u = n % 10;
  if (k > 0) parts.push(sys.thousands[k - 1]);
  if (h > 0) parts.push(sys.hundreds[h - 1]);
  if (t > 0) parts.push(sys.tens[t - 1]);
  if (u > 0) parts.push(sys.units[u - 1]);
  return parts.join('');
}

export function encode(text: string, options: SiyaqOptions = {}): string {
  if (options.decode) return decode(text);
  const sys = SYSTEMS[options.siyaqFont ?? 'indic'] ?? SYSTEMS.indic;
  return text.replace(/\d+/g, (m) => encodeSingleNumber(parseInt(m, 10), sys));
}

export function decode(text: string): string {
  return text.replace(/[\u{1EC71}-\u{1ECB4}\u{1ED01}-\u{1ED3D}]+/gu, (cluster) => {
    let sum = 0;
    for (const ch of Array.from(cluster)) {
      const val = REVERSE_ALL[ch];
      if (typeof val !== 'number') return cluster;
      sum += val;
    }
    return String(sum);
  });
}

export function getFontClass(options: SiyaqOptions = {}): string {
  return (SYSTEMS[options.siyaqFont ?? 'indic'] ?? SYSTEMS.indic).className;
}

export function getAnnexeData(options: SiyaqOptions = {}) {
  const sys = SYSTEMS[options.siyaqFont ?? 'indic'] ?? SYSTEMS.indic;
  const cls = sys.className;
  return {
    title: `Chiffres Siyaq · ${options.siyaqFont === 'ottoman' ? 'Ottoman' : 'Indien / Moghol'}`,
    subtitle: 'Additionnez les symboles de milliers, centaines, dizaines et unités (0–9999)',
    valueClass: cls,
    pairs: [
      { key: '0', value: sys.zero, valueClass: cls },
      ...sys.units.map((g, i) => ({ key: String(i + 1), value: g, valueClass: cls })),
      ...sys.tens.map((g, i) => ({ key: String((i + 1) * 10), value: g, valueClass: cls })),
    ],
    extraGroups: [
      {
        label: 'Centaines & Milliers',
        pairs: [
          ...sys.hundreds.map((g, i) => ({ key: String((i + 1) * 100), value: g, valueClass: cls })),
          ...sys.thousands.map((g, i) => ({ key: String((i + 1) * 1000), value: g, valueClass: cls })),
        ],
      },
    ],
  };
}

export default {
  id: 'siyaq_numbers',
  name: 'Chiffres Anciens Siyaq (Inde & Empire Ottoman)',
  capability: 'numeric',
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
