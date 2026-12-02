import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface SolresolOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const SOLRESOL_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Portée musicale SVG (5 lignes)' },
      { value: 'text', label: 'Syllabes musicales (Do-Do, Do-Ré…)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous la portée',
    type: 'toggle',
    defaultValue: false,
  },
];

const NOTES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'] as const;
const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const CHAR_TO_NOTES: Record<string, [number, number]> = {};
const NOTES_TO_CHAR: Record<string, string> = {};

for (let i = 0; i < CHARSET.length; i++) {
  const n1 = Math.floor(i / 7);
  const n2 = i % 7;
  CHAR_TO_NOTES[CHARSET[i]] = [n1, n2];
  NOTES_TO_CHAR[`${NOTES[n1].toLowerCase()}-${NOTES[n2].toLowerCase()}`] = CHARSET[i];
}

const NOTE_ALIASES: Record<string, string> = {
  do: 'do', ut: 'do', c: 'do',
  re: 're', ré: 're', d: 're',
  mi: 'mi', e: 'mi',
  fa: 'fa', f: 'fa',
  sol: 'sol', so: 'sol', g: 'sol',
  la: 'la', a: 'la',
  si: 'si', ti: 'si', b: 'si',
};

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeSolresol(text: string, options: SolresolOptions = {}): string {
  if (options.decode) return decodeSolresol(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '  /  ';
      return Array.from(part)
        .map((ch) => {
          const pair = CHAR_TO_NOTES[ch];
          return pair ? `${NOTES[pair[0]]}-${NOTES[pair[1]]}` : ch;
        })
        .join(' ');
    })
    .join('');
}

export function decodeSolresol(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .split(/\s*\/\s*/)
        .map((word) =>
          word
            .trim()
            .split(/\s+/)
            .map((tok) => {
              const parts = normalizeAccents(tok).toLowerCase().split(/[-·]/);
              if (parts.length === 2) {
                const a = NOTE_ALIASES[parts[0]];
                const b = NOTE_ALIASES[parts[1]];
                if (a && b) return NOTES_TO_CHAR[`${a}-${b}`] ?? tok;
              }
              return tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

export function renderSolresolSVG(text: string, options: SolresolOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  // 5 staff lines from top (F5=8, D5=13, B4=18, G4=23, E4=28); step = 2.5 per scale note
  // Bottom line E4 = 28 -> D4 = 30.5, C4 (Do) = 33 (with ledger line!), E4(Mi)=28, F4(Fa)=25.5, G4(Sol)=23, A4(La)=20.5, B4(Si)=18
  const lineYs = [8, 13, 18, 23, 28];
  const noteY = [33, 30.5, 28, 25.5, 23, 20.5, 18]; // Do..Si

  const pairW = 24;
  const pairGap = 5;
  const rowH = showLabels ? 48 : 38;
  const lines = clean.split('\n');
  let maxW = 40;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = rowIdx * rowH;
    let cx = 8;
    const staffStartX = 4;

    const glyphItems: string[] = [];
    for (const ch of line) {
      if (ch === ' ') {
        // Measure barline on spaces
        glyphItems.push(
          `<line x1="${(cx + 3).toFixed(1)}" y1="${oy + 8}" x2="${(cx + 3).toFixed(1)}" y2="${oy + 28}" stroke="${stroke}" stroke-width="1.2" opacity="0.55"/>`,
        );
        cx += 9;
        continue;
      }
      const pair = CHAR_TO_NOTES[ch];
      if (!pair) {
        glyphItems.push(
          `<text x="${(cx + 4).toFixed(1)}" y="${oy + 23}" font-size="12" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 12;
        continue;
      }

      const xs = [cx + 5, cx + 17];
      for (let i = 0; i < 2; i++) {
        const noteIdx = pair[i];
        const ny = oy + noteY[noteIdx];
        const nx = xs[i];
        if (noteIdx === 0) {
          // Ledger line for C4 (Do)
          glyphItems.push(
            `<line x1="${(nx - 4.8).toFixed(1)}" y1="${ny}" x2="${(nx + 4.8).toFixed(1)}" y2="${ny}" stroke="${stroke}" stroke-width="1.2"/>`,
          );
        }
        glyphItems.push(
          `<ellipse cx="${nx.toFixed(1)}" cy="${ny}" rx="3.2" ry="2.3" transform="rotate(-18 ${nx.toFixed(1)} ${ny})" fill="${stroke}"/>`,
          `<line x1="${(nx + 2.8).toFixed(1)}" y1="${ny}" x2="${(nx + 2.8).toFixed(1)}" y2="${(ny - 13).toFixed(1)}" stroke="${stroke}" stroke-width="1.2"/>`,
        );
      }
      // Beam connecting the note pair
      const topStem1 = oy + noteY[pair[0]] - 13;
      const topStem2 = oy + noteY[pair[1]] - 13;
      glyphItems.push(
        `<line x1="${(xs[0] + 2.8).toFixed(1)}" y1="${topStem1.toFixed(1)}" x2="${(xs[1] + 2.8).toFixed(1)}" y2="${topStem2.toFixed(1)}" stroke="${stroke}" stroke-width="2"/>`,
      );

      if (showLabels) {
        glyphItems.push(
          `<text x="${(cx + pairW / 2 - 1).toFixed(1)}" y="${oy + 43}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += pairW + pairGap;
    }

    const staffEndX = Math.max(staffStartX + 24, cx + 2);
    for (const ly of lineYs) {
      parts.push(
        `<line x1="${staffStartX}" y1="${oy + ly}" x2="${staffEndX}" y2="${oy + ly}" stroke="${stroke}" stroke-width="0.9" opacity="0.38"/>`,
      );
    }
    parts.push(...glyphItems);
    if (staffEndX + 4 > maxW) maxW = staffEndX + 4;
  });

  const totalH = Math.max(38, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Solresol">${parts.join('')}</svg>`;
}

export default {
  id: 'solresol',
  name: 'Solresol (Portée musicale)',
  capability: 'alphanumeric',
  settings: SOLRESOL_SETTINGS,
  encode: encodeSolresol,
  decode: decodeSolresol,
  renderSvg: renderSolresolSVG,
};
