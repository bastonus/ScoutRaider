/**
 * Alphabet Nazcaä Cipher Module
 * Source font & vector outlines: NazcaanRegular.ttf
 * Supports A-Z, a-z, 0-9 and auxiliary glyph symbols (& [ ] | ¢ § ¿ ę •).
 */
import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';
import { NAZCAAN_GLYPHS } from './nazcaanGlyphs';

export type NazcaanRenderMode = 'svg' | 'font';

export const ALPHABET_NAZCAA_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Rendu Nazcaä',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Nazcaä)' },
      { value: 'font', label: 'Police NazcaanRegular.ttf' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface NazcaanOptions {
  renderMode?: NazcaanRenderMode;
  showSvgLabels?: boolean;
  decode?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeNazcaanText(text: string): string {
  return normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z0-9\[\]| \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeNazcaan(
  text: string,
  options: NazcaanOptions = {},
): string {
  if (options.decode) return decodeNazcaan(text);
  return normalizeNazcaanText(text);
}

export function decodeNazcaan(cipher: string): string {
  return normalizeNazcaanText(cipher).trim();
}

export function renderNazcaanSVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
    showSvgLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showLabels ?? options.showSvgLabels);
  const normalized = normalizeNazcaanText(text);

  const scale = 0.27;
  const gapX = 3.2;
  const rowH = showLabels ? 40 : 30;
  const lines = normalized.split('\n');
  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 10;
        continue;
      }

      const glyph = NAZCAAN_GLYPHS[ch] ?? NAZCAAN_GLYPHS[ch.toUpperCase()];
      if (!glyph) continue;

      const gx = cx - glyph.xmin * scale;
      const gw = Math.max(5, (glyph.xmax - glyph.xmin) * scale);

      parts.push(
        `<g transform="translate(${gx.toFixed(1)}, ${oy.toFixed(1)}) scale(${scale})"><path d="${glyph.d}" fill="${stroke}"/></g>`,
      );

      if (showLabels) {
        parts.push(
          `<text x="${(cx + gw / 2).toFixed(1)}" y="${(oy + 34).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
        );
      }

      cx += gw + gapX;
    }

    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Nazcaä">${parts.join('')}</svg>`;
}

export function getAnnexeData(opts?: {
  helpLevel?: 'all' | 'schemas' | 'half';
  renderMode?: NazcaanRenderMode;
}) {
  const helpLevel = opts?.helpLevel ?? 'all';
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const digits = '0123456789'.split('');
  const visibleLetters =
    helpLevel === 'half'
      ? letters.slice(0, 13)
      : helpLevel === 'schemas'
        ? letters.slice(0, 8)
        : letters;

  return {
    title: 'Alphabet Nazcaä',
    subtitle: '26 lettres (A–Z) et 10 chiffres (0–9) · Glyphes vectoriels extraits de NazcaanRegular.ttf',
    explanation:
      'Chaque lettre majuscule ou minuscule (normalisée sans accent) et chaque chiffre correspond à un glyphe Nazcaä distinct.',
    svgItems: visibleLetters.map((ch) => ({
      key: ch,
      svg: renderNazcaanSVG(ch, { showLabels: false }),
    })),
    digitsSvgItems: digits.map((d) => ({
      key: d,
      svg: renderNazcaanSVG(d, { showLabels: false }),
    })),
    notes: [
      'Les lettres accentuées (é, è, à, ç…) sont automatiquement converties vers leur lettre de base A–Z.',
      'Compatible en rendu vectoriel SVG et avec la police NazcaanRegular.ttf incluse dans le module.',
    ],
  };
}

export default {
  id: 'alphabet_nazcaa',
  name: 'Alphabet Nazcaä',
  capability: 'symbolic_visual' as const,
  settings: ALPHABET_NAZCAA_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    encodeNazcaan(text, opts as NazcaanOptions),
  encode: (text: string, opts?: ModuleSettingsValues) =>
    encodeNazcaan(text, opts as NazcaanOptions),
  decode: (text: string) => decodeNazcaan(text),
  renderSvg: (text: string, opts?: ModuleSettingsValues) =>
    renderNazcaanSVG(text, {
      showLabels: Boolean(opts?.showSvgLabels),
      strokeColor: typeof opts?.strokeColor === 'string' ? opts.strokeColor : undefined,
    }),
  getAnnexeData,
};
