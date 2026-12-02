/**
 * Dorabella Cipher Module (Edward Elgar, 1897)
 * Source outlines & font: https://github.com/ShadowWolf387/DorabellaCipher (Fonts/elgar.ttf)
 * - 24 scalloped semicircle symbols (1, 2, or 3 loops × 8 compass directions; I=J, U=V)
 * - Supports authentic vector SVG rendering (elgar.ttf outlines) and `elgar.ttf` webfont mode
 * - Supports direct Elgar mapping, ShadowWolf387's DorabellaCipher solution key, or custom 26-letter substitution key
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { DORABELLA_GLYPHS } from './dorabellaGlyphs';

export type DorabellaMode = 'svg' | 'font';
export type DorabellaVariant = 'direct' | 'solkey' | 'custom';

export const DORABELLA_STANDARD_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const DORABELLA_SHADOWWOLF_KEY = 'PSTYEHKWBARIGMXJFVOLDUNCZQ';

export const DORABELLA_SETTINGS: ModuleSettingField[] = [
  {
    key: 'dorabellaMode',
    label: 'Rendu Dorabella',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (courbes d’Elgar)' },
      { value: 'font', label: 'Police Elgar (elgar.ttf)' },
    ],
  },
  {
    key: 'dorabellaVariant',
    label: 'Table de correspondance',
    type: 'select',
    defaultValue: 'direct',
    options: [
      { value: 'direct', label: 'Directe d’Elgar (A–Z, I=J, U=V)' },
      { value: 'solkey', label: 'Clé DorabellaCipher (PSTYEH…)' },
      { value: 'custom', label: 'Mot-clé personnalisé (26 lettres)' },
    ],
    hint: 'Directe = glyphes bruts d’Elgar (1–3 boucles × 8 directions) ; Clé = substitution avant tracé',
  },
  {
    key: 'dorabellaKey',
    label: 'Mot-clé / Alphabet de substitution',
    type: 'text',
    defaultValue: 'DORABELLA',
    placeholder: 'DORABELLA',
    hint: 'Utilisé uniquement lorsque la table « Mot-clé personnalisé » est sélectionnée',
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les symboles',
    type: 'toggle',
    defaultValue: false,
  },
];

export function buildDorabellaSubstitutionKey(
  variant: DorabellaVariant = 'direct',
  customKey = 'DORABELLA',
): string {
  if (variant === 'solkey') return DORABELLA_SHADOWWOLF_KEY;
  if (variant === 'direct') return DORABELLA_STANDARD_ALPHABET;

  const cleaned = normalizeAccents(customKey || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const ch of cleaned + DORABELLA_STANDARD_ALPHABET) {
    if (!seen.has(ch)) {
      seen.add(ch);
      out.push(ch);
    }
  }
  return out.join('');
}

export interface DorabellaOptions {
  dorabellaMode?: DorabellaMode;
  dorabellaVariant?: DorabellaVariant;
  dorabellaKey?: string;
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

export function encodeDorabella(
  text: string,
  options: DorabellaOptions = {},
): string {
  if (options.decode) return decodeDorabella(text, options);

  const variant: DorabellaVariant = options.dorabellaVariant ?? 'direct';
  const cleaned = normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z \n]/g, ' ')
    .replace(/ {2,}/g, ' ');

  if (variant === 'direct') {
    return cleaned;
  }

  // key[cipherIdx] = plainChar  ==>  encrypt: plainChar -> ALPHABET[key.indexOf(plainChar)]
  const key = buildDorabellaSubstitutionKey(variant, options.dorabellaKey);
  let out = '';
  for (const ch of cleaned) {
    if (ch >= 'A' && ch <= 'Z') {
      const idx = key.indexOf(ch);
      out += idx >= 0 ? DORABELLA_STANDARD_ALPHABET[idx] : ch;
    } else {
      out += ch;
    }
  }
  return out;
}

export function decodeDorabella(
  cipher: string,
  options: DorabellaOptions = {},
): string {
  const variant: DorabellaVariant = options.dorabellaVariant ?? 'direct';
  const cleaned = normalizeAccents(cipher).toUpperCase();

  if (variant === 'direct') {
    return cleaned.replace(/[^A-Z \n]/g, '');
  }

  // decrypt: cipherChar -> key[ALPHABET.indexOf(cipherChar)]
  const key = buildDorabellaSubstitutionKey(variant, options.dorabellaKey);
  let out = '';
  for (const ch of cleaned) {
    if (ch >= 'A' && ch <= 'Z') {
      const idx = DORABELLA_STANDARD_ALPHABET.indexOf(ch);
      out += idx >= 0 ? key[idx] : ch;
    } else if (ch === ' ' || ch === '\n') {
      out += ch;
    }
  }
  return out;
}

export function renderDorabellaSVG(
  text: string,
  options: {
    dorabellaVariant?: DorabellaVariant;
    dorabellaKey?: string;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const variant: DorabellaVariant = options.dorabellaVariant ?? 'direct';
  const stroke = options.strokeColor || 'currentColor';
  const encoded = encodeDorabella(text, {
    dorabellaVariant: variant,
    dorabellaKey: options.dorabellaKey,
  });

  const scale = 0.28; // 100 unit em-square -> 28px tile
  const stepX = 27;
  const lines = encoded.split('\n');
  const rowH = options.showLabels ? 40 : 30;
  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 2 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 11;
        continue;
      }

      const glyph = DORABELLA_GLYPHS[ch];
      if (!glyph) continue;

      parts.push(
        `<g transform="translate(${cx.toFixed(1)}, ${oy.toFixed(1)}) scale(${scale})"><path d="${glyph.d}" fill="${stroke}"/></g>`,
      );

      if (options.showLabels) {
        parts.push(
          `<text x="${(cx + 14).toFixed(1)}" y="${(oy + 35).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
        );
      }

      cx += stepX;
    }

    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Chiffre de Dorabella">${parts.join('')}</svg>`;
}

export default {
  id: 'dorabella',
  name: "Dorabella (Edward Elgar)",
  capability: 'symbolic_visual',
  settings: DORABELLA_SETTINGS,
  transform: (text: string, options?: DorabellaOptions) =>
    encodeDorabella(text, options),
  encode: encodeDorabella,
  decode: decodeDorabella,
  renderSvg: renderDorabellaSVG,
};
