import { normalizeAccents, type ModuleSettingField } from '../utils';

export type ArameenFont =
  | 'qumran'
  | 'damascus'
  | 'elephantine'
  | 'nabataean'
  | 'noto_imperial_aramaic'
  | 'noto_nabataean';

export interface ArameenOptions {
  arameenFont?: ArameenFont;
  decode?: boolean;
}

const QUMRAN_MAP: Record<string, string> = {
  A: 'a', B: 'b', C: 'P', D: 'd', E: 'H', F: 'T', G: 'g', H: 'h',
  I: 'i', J: 'X', K: 'k', L: 'l', M: 'm', N: 'n', O: 'o', P: 'p',
  Q: 'q', R: 'r', S: 's', T: 't', U: 'u', V: 'K', W: 'w', X: 'x',
  Y: 'M', Z: 'z',
};

const DAMASCUS_MAP: Record<string, string> = {
  A: ')', B: 'b', C: 'c', D: 'd', E: '#', F: '(', G: 'g', H: 'h',
  I: '+', J: 'C', K: 'k', L: 'l', M: 'm', N: 'n', O: 'K', P: 'p',
  Q: 'q', R: 'r', S: 's', T: 't', U: 'M', V: 'N', W: 'w', X: 'x',
  Y: 'P', Z: 'z',
};

const ELEPHANTINE_MAP: Record<string, string> = {
  A: ')', B: 'b', C: 'c', D: 'd', E: 'h', F: 'p', G: 'g', H: '$',
  I: 'y', J: 'T', K: 'k', L: 'l', M: 'm', N: 'n', O: '(', P: 'p',
  Q: 'q', R: 'r', S: 's', T: 't', U: 'w', V: 'w', W: 'w', X: 'x',
  Y: 'y', Z: 'z',
};

const NABATAEAN_MAP: Record<string, string> = {
  A: ')', B: 'b', C: 'c', D: 'd', E: 'h', F: 'p', G: 'g', H: '$',
  I: 'y', J: '+', K: 'k', L: 'l', M: 'm', N: 'n', O: '(', P: 'p',
  Q: 'q', R: 'r', S: 's', T: 't', U: 'w', V: 'w', W: 'w', X: 'x',
  Y: 'y', Z: 'z',
};

const NOTO_IMPERIAL_MAP: Record<string, string> = {
  "A": "𐡀",
  "B": "𐡁",
  "C": "𐡂",
  "D": "𐡃",
  "E": "𐡄",
  "F": "𐡅",
  "G": "𐡆",
  "H": "𐡇",
  "I": "𐡈",
  "J": "𐡉",
  "K": "𐡊",
  "L": "𐡋",
  "M": "𐡌",
  "N": "𐡍",
  "O": "𐡎",
  "P": "𐡏",
  "Q": "𐡐",
  "R": "𐡑",
  "S": "𐡒",
  "T": "𐡓",
  "U": "𐡔",
  "V": "𐡕",
  "W": "𐡘",
  "X": "𐡙",
  "Y": "𐡚",
  "Z": "𐡛"
};
const NOTO_NABATAEAN_MAP: Record<string, string> = {
  "A": "𐢀",
  "B": "𐢁",
  "C": "𐢂",
  "D": "𐢃",
  "E": "𐢄",
  "F": "𐢅",
  "G": "𐢆",
  "H": "𐢇",
  "I": "𐢈",
  "J": "𐢉",
  "K": "𐢊",
  "L": "𐢋",
  "M": "𐢌",
  "N": "𐢍",
  "O": "𐢎",
  "P": "𐢏",
  "Q": "𐢐",
  "R": "𐢑",
  "S": "𐢒",
  "T": "𐢓",
  "U": "𐢔",
  "V": "𐢕",
  "W": "𐢖",
  "X": "𐢗",
  "Y": "𐢘",
  "Z": "𐢙"
};

function invertMap(map: Record<string, string>): Record<string, string> {
  const inv: Record<string, string> = {};
  for (const [plain, cipher] of Object.entries(map)) {
    if (!inv[cipher]) inv[cipher] = plain;
  }
  return inv;
}

const MAPS: Record<ArameenFont, Record<string, string>> = {
  qumran: QUMRAN_MAP,
  damascus: DAMASCUS_MAP,
  elephantine: ELEPHANTINE_MAP,
  nabataean: NABATAEAN_MAP,
  noto_imperial_aramaic: NOTO_IMPERIAL_MAP,
  noto_nabataean: NOTO_NABATAEAN_MAP,
};

const REV_MAPS: Record<ArameenFont, Record<string, string>> = {
  qumran: invertMap(QUMRAN_MAP),
  damascus: invertMap(DAMASCUS_MAP),
  elephantine: invertMap(ELEPHANTINE_MAP),
  nabataean: invertMap(NABATAEAN_MAP),
  noto_imperial_aramaic: invertMap(NOTO_IMPERIAL_MAP),
  noto_nabataean: invertMap(NOTO_NABATAEAN_MAP),
};

export const ARAMEEN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'arameenFont',
    label: 'Police araméenne',
    type: 'select',
    defaultValue: 'qumran',
    renderAsFontPicker: true,
    options: [
      { value: 'qumran', label: 'Qumrân (Mer Morte)', fontClass: 'font-arameen-qumran', previewText: 'sPout raidHr', previewNote: '26 glyphes distincts' },
      { value: 'damascus', label: 'SP Damas (Syrie)', fontClass: 'font-arameen-damascus', previewText: 'scKMt r)+d#r', previewNote: '26 glyphes distincts' },
      { value: 'elephantine', label: 'Éléphantine (Égypte)', fontClass: 'font-arameen-elephantine', previewText: 'sc(wt r)ydhr', previewNote: '22 consonnes' },
      { value: 'nabataean', label: 'Nabatéen (Pétra)', fontClass: 'font-arameen-nabataean', previewText: 'sc(wt r)ydhr', previewNote: '22 consonnes' },
      { value: 'noto_imperial_aramaic', label: 'Noto Imperial Aramaic (Unicode 𐡀–𐡟)', fontClass: 'font-arameen-noto-imperial', previewText: "𐡒𐡂𐡎𐡔𐡓", previewNote: 'Unicode U+10840' },
      { value: 'noto_nabataean', label: 'Noto Nabataean (Unicode 𐢀–𐢯)', fontClass: 'font-arameen-noto-nabataean', previewText: "𐢒𐢂𐢎𐢔𐢓", previewNote: 'Unicode U+10880' },
    ],
  },
];

export function encodeArameen(text: string, options: ArameenOptions = {}): string {
  if (options.decode) return decodeArameen(text, options);
  const font = options.arameenFont ?? 'qumran';
  const map = MAPS[font] ?? QUMRAN_MAP;
  const clean = normalizeAccents(text).toUpperCase();
  return Array.from(clean).map((ch) => map[ch] ?? ch).join('');
}

export function decodeArameen(text: string, options: ArameenOptions = {}): string {
  const font = options.arameenFont ?? 'qumran';
  const rev = REV_MAPS[font] ?? REV_MAPS.qumran;
  return Array.from(text).map((ch) => rev[ch] ?? ch.toUpperCase()).join('');
}

export function getFontClass(options: ArameenOptions = {}): string {
  switch (options.arameenFont ?? 'qumran') {
    case 'damascus': return 'font-arameen-damascus';
    case 'elephantine': return 'font-arameen-elephantine';
    case 'nabataean': return 'font-arameen-nabataean';
    case 'noto_imperial_aramaic': return 'font-arameen-noto-imperial';
    case 'noto_nabataean': return 'font-arameen-noto-nabataean';
    default: return 'font-arameen-qumran';
  }
}

export function getAnnexeData(options: ArameenOptions = {}) {
  const font = options.arameenFont ?? 'qumran';
  const map = MAPS[font] ?? QUMRAN_MAP;
  const valueClass = getFontClass(options);
  return {
    title: `Alphabet Araméen · ${font.replace('noto_', 'Noto ')}`,
    subtitle: 'Correspondance de substitution araméenne selon la variante choisie',
    valueClass,
    pairs: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => ({ key: ch, value: map[ch] ?? ch, valueClass })),
  };
}

export default {
  id: 'alphabet_arameen',
  name: 'Alphabet Araméen',
  capability: 'alphabetic',
  settings: ARAMEEN_SETTINGS,
  encode: encodeArameen,
  decode: decodeArameen,
  getFontClass,
  getAnnexeData,
};
