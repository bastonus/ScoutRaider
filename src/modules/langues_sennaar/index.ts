import { type ModuleSettingField } from '../utils';
import {
  ALCHEMIST_NUMERAL_SHIFTS,
  SENNAAR_GLYPH_PATHS,
  SENNAAR_SVG_SIZE,
} from './sennaarSvgData';
import {
  SENNAAR_LANGUAGES,
  translateTextToSennaar,
  type SennaarGlyphToken,
  type SennaarLanguageId,
} from './sennaarLexicon';

export interface SennaarOptions {
  sennaarLanguage?: SennaarLanguageId;
  sennaarGrammarMode?: 'authentic' | 'literal';
  sennaarIgnoreArticles?: boolean;
  sennaarUnknownMode?: 'badge' | 'skip';
  sennaarShirorekha?: boolean;
  showSvgLabels?: boolean;
  decode?: boolean;
}

export const LANGUES_SENNAAR_SETTINGS: ModuleSettingField[] = [
  {
    key: 'sennaarLanguage',
    label: 'Peuple de la Tour',
    type: 'select',
    defaultValue: 'devotees',
    options: [
      { value: 'devotees', label: 'Dévots (34 signes · SVO · redoublement)' },
      { value: 'warriors', label: 'Guerriers (36 signes · SVO · sans pronoms)' },
      { value: 'bards', label: 'Bardes (42 signes · OSV · shirorekha)' },
      { value: 'alchemists', label: 'Alchimistes (32 mots + nombres 0–9999)' },
      { value: 'anchorites', label: 'Ermites / Reclus (32 signes · 16 segments)' },
    ],
  },
  {
    key: 'sennaarGrammarMode',
    label: 'Grammaire',
    type: 'select',
    defaultValue: 'authentic',
    options: [
      { value: 'authentic', label: 'Authentique du jeu (OSV Bardes, pluriels…)' },
      { value: 'literal', label: 'Mot à mot (ordre saisi)' },
    ],
  },
  {
    key: 'sennaarUnknownMode',
    label: 'Mots absents du lexique',
    type: 'select',
    defaultValue: 'badge',
    options: [
      { value: 'badge', label: 'Signaler en ambre [? mot]' },
      { value: 'skip', label: 'Ignorer les mots inconnus' },
    ],
  },
  {
    key: 'sennaarIgnoreArticles',
    label: 'Ignorer articles & prépositions (le, la, de, à…)',
    type: 'toggle',
    defaultValue: true,
  },
  {
    key: 'sennaarShirorekha',
    label: 'Barre supérieure continue (Bardes)',
    type: 'toggle',
    defaultValue: true,
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les mots sous les glyphes',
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

function renderGlyphInnerPaths(glyphId: string, colorAttr = 'currentColor'): string {
  const paths = SENNAAR_GLYPH_PATHS[glyphId];
  if (!paths || paths.length === 0) return '';
  return paths
    .map(
      (p) =>
        `<path d="${p.d}"${p.t ? ` transform="${p.t}"` : ''} fill="${colorAttr}" fill-rule="nonzero"/>`,
    )
    .join('');
}

function renderAlchemistNumberInner(num: number): string {
  const safe = Math.max(0, Math.min(9999, Math.floor(num)));
  const stem = renderGlyphInnerPaths('A_num0');
  if (safe === 0) return stem;

  const u = safe % 10;
  const t = Math.floor(safe / 10) % 10;
  const h = Math.floor(safe / 100) % 10;
  const k = Math.floor(safe / 1000) % 10;

  const parts: string[] = [stem];
  const S = SENNAAR_SVG_SIZE;

  const addQuadrant = (digit: number, outerTransform: string) => {
    if (digit <= 0 || digit > 9) return;
    const shift = ALCHEMIST_NUMERAL_SHIFTS[digit] ?? { dx: 0, dy: 0 };
    const inner = renderGlyphInnerPaths(`A_num${digit}`);
    parts.push(
      `<g transform="${outerTransform} translate(${shift.dx}, ${shift.dy})">${inner}</g>`,
    );
  };

  // Units: bottom-right (native Miraheze orientation)
  if (u > 0) addQuadrant(u, '');
  // Tens: bottom-left (mirror X around stem center S/2)
  if (t > 0) addQuadrant(t, `translate(${S}, 0) scale(-1, 1)`);
  // Hundreds: top-right (mirror Y around center S/2)
  if (h > 0) addQuadrant(h, `translate(0, ${S}) scale(1, -1)`);
  // Thousands: top-left (mirror X & Y around center)
  if (k > 0) addQuadrant(k, `translate(${S}, ${S}) scale(-1, -1)`);

  return parts.join('');
}

export function renderSennaarSingleGlyphSVG(glyphId: string, size = 44): string {
  const inner = renderGlyphInnerPaths(glyphId);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${SENNAAR_SVG_SIZE} ${SENNAAR_SVG_SIZE}" color="currentColor">${inner}</svg>`;
}

export function renderSennaarAlchemistNumberSVG(value: number, size = 44): string {
  const inner = renderAlchemistNumberInner(value);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${SENNAAR_SVG_SIZE} ${SENNAAR_SVG_SIZE}" color="currentColor">${inner}</svg>`;
}

export function encodeSennaar(text: string, options: SennaarOptions = {}): string {
  if (options.decode) return decodeSennaar(text, options);
  const lang = options.sennaarLanguage ?? 'devotees';
  const res = translateTextToSennaar(text, lang, {
    grammarMode: options.sennaarGrammarMode ?? 'authentic',
    ignoreArticles: options.sennaarIgnoreArticles ?? true,
  });

  const skipUnknown = (options.sennaarUnknownMode ?? 'badge') === 'skip';

  return res.lines
    .map((line) =>
      line.tokens
        .filter((tok) => !(skipUnknown && tok.kind === 'unknown'))
        .map((tok) => {
          if (tok.kind === 'glyph') return tok.fr;
          if (tok.kind === 'alchemist_number') return String(tok.value);
          return `[? ${tok.sourceWord}]`;
        })
        .join(' · '),
    )
    .join('\n');
}

export function decodeSennaar(text: string, options: SennaarOptions = {}): string {
  const lang = options.sennaarLanguage ?? 'devotees';
  const res = translateTextToSennaar(text, lang, {
    grammarMode: 'literal',
    ignoreArticles: options.sennaarIgnoreArticles ?? true,
  });

  return res.lines
    .map((line) =>
      line.tokens
        .map((tok) => {
          if (tok.kind === 'glyph') return tok.fr;
          if (tok.kind === 'alchemist_number') return String(tok.value);
          return `[inconnu : ${tok.sourceWord}]`;
        })
        .join(' '),
    )
    .join('\n');
}

export function renderSennaarSVG(text: string, options: SennaarOptions = {}): string {
  const lang = options.sennaarLanguage ?? 'devotees';
  const showLabels = Boolean(options.showSvgLabels);
  const skipUnknown = (options.sennaarUnknownMode ?? 'badge') === 'skip';
  const showShirorekha = options.sennaarShirorekha ?? true;

  const res = translateTextToSennaar(text, lang, {
    grammarMode: options.sennaarGrammarMode ?? 'authentic',
    ignoreArticles: options.sennaarIgnoreArticles ?? true,
  });

  const glyphSize = 46;
  const glyphGap = lang === 'bards' && showShirorekha ? 8 : 12;
  const unknownGap = 10;
  const labelHeight = showLabels ? 16 : 0;
  const rowHeight = glyphSize + labelHeight + 10;
  const padX = 10;
  const padY = 8;
  const maxRowWidth = 660;

  type PlacedItem =
    | {
        kind: 'glyph';
        token: Extract<SennaarGlyphToken, { kind: 'glyph' }>;
        x: number;
        y: number;
        w: number;
      }
    | {
        kind: 'alchemist_number';
        token: Extract<SennaarGlyphToken, { kind: 'alchemist_number' }>;
        x: number;
        y: number;
        w: number;
      }
    | {
        kind: 'unknown';
        word: string;
        x: number;
        y: number;
        w: number;
      };

  const rows: Array<{
    items: PlacedItem[];
    width: number;
    shirorekhaRuns: Array<{ x1: number; x2: number }>;
  }> = [];

  for (const clause of res.lines) {
    const visibleTokens = clause.tokens.filter(
      (t) => !(skipUnknown && t.kind === 'unknown'),
    );
    if (visibleTokens.length === 0) {
      rows.push({ items: [], width: 0, shirorekhaRuns: [] });
      continue;
    }

    let curItems: PlacedItem[] = [];
    let curX = padX;

    const flushRow = () => {
      if (curItems.length === 0) return;
      const runs: Array<{ x1: number; x2: number }> = [];
      if (res.language.hasShirorekha && showShirorekha) {
        let runStart: number | null = null;
        let runEnd = 0;
        let glyphCount = 0;
        for (const it of curItems) {
          if (it.kind === 'glyph') {
            if (runStart === null) runStart = it.x + 2;
            runEnd = it.x + it.w - 2;
            glyphCount++;
          } else {
            if (runStart !== null && glyphCount >= 2) {
              runs.push({ x1: runStart, x2: runEnd });
            }
            runStart = null;
            glyphCount = 0;
          }
        }
        if (runStart !== null && glyphCount >= 2) {
          runs.push({ x1: runStart, x2: runEnd });
        }
      }
      rows.push({
        items: curItems,
        width: curX + padX,
        shirorekhaRuns: runs,
      });
      curItems = [];
      curX = padX;
    };

    for (const tok of visibleTokens) {
      if (tok.kind === 'unknown') {
        const txt = `? ${tok.sourceWord}`;
        const chipW = Math.max(46, Math.min(180, txt.length * 7.2 + 16));
        if (curItems.length > 0 && curX + chipW + padX > maxRowWidth) {
          flushRow();
        }
        if (curItems.length > 0) curX += 2;
        curItems.push({ kind: 'unknown', word: tok.sourceWord, x: curX, y: 0, w: chipW });
        curX += chipW + unknownGap;
      } else if (tok.kind === 'glyph') {
        if (curItems.length > 0 && curX + glyphSize + padX > maxRowWidth) {
          flushRow();
        }
        curItems.push({
          kind: 'glyph',
          token: tok,
          x: curX,
          y: 0,
          w: glyphSize,
        });
        curX += glyphSize + glyphGap;
      } else {
        if (curItems.length > 0 && curX + glyphSize + padX > maxRowWidth) {
          flushRow();
        }
        curItems.push({
          kind: 'alchemist_number',
          token: tok,
          x: curX,
          y: 0,
          w: glyphSize,
        });
        curX += glyphSize + glyphGap;
      }
    }
    flushRow();
  }

  // Filter trailing blank rows if any, keep at least 1
  const activeRows = rows.filter((r, i) => r.items.length > 0 || i === 0);
  const showOovHint = res.unknownWords.length > 0;
  const hintHeight = showOovHint ? 22 : 0;

  const contentMaxW = Math.max(
    240,
    ...activeRows.map((r) => r.width),
    showOovHint ? 380 : 0,
  );
  const totalH = Math.max(
    glyphSize + padY * 2 + labelHeight,
    padY * 2 + activeRows.length * rowHeight - 6 + hintHeight,
  );

  const svgParts: string[] = [];
  const scaleFactor = glyphSize / SENNAAR_SVG_SIZE;

  activeRows.forEach((row, rIdx) => {
    const rowY = padY + rIdx * rowHeight;

    // Bards shirorekha connecting bar across glyph tops
    for (const run of row.shirorekhaRuns) {
      svgParts.push(
        `<rect x="${run.x1.toFixed(1)}" y="${(rowY + 1.5).toFixed(1)}" width="${(run.x2 - run.x1).toFixed(1)}" height="2.4" rx="1.2" fill="currentColor" opacity="0.88"/>`,
      );
    }

    for (const item of row.items) {
      if (item.kind === 'unknown') {
        const chipY = rowY + (glyphSize - 26) / 2;
        svgParts.push(
          `<g transform="translate(${item.x.toFixed(1)}, ${chipY.toFixed(1)})">` +
            `<rect x="0" y="0" width="${item.w.toFixed(1)}" height="26" rx="6" fill="rgba(217, 119, 6, 0.12)" stroke="#d97706" stroke-width="1.2" stroke-dasharray="3 2"/>` +
            `<text x="${(item.w / 2).toFixed(1)}" y="16.5" text-anchor="middle" font-size="11" font-weight="600" font-family="var(--font-mono), monospace" fill="#d97706">? ${escapeXml(item.word)}</text>` +
          `</g>`,
        );
      } else if (item.kind === 'glyph') {
        const inner = renderGlyphInnerPaths(item.token.glyphId);
        svgParts.push(
          `<g transform="translate(${item.x.toFixed(1)}, ${rowY.toFixed(1)}) scale(${scaleFactor.toFixed(5)})">${inner}</g>`,
        );
        if (showLabels) {
          svgParts.push(
            `<text x="${(item.x + glyphSize / 2).toFixed(1)}" y="${(rowY + glyphSize + 12).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" font-family="var(--font-ui), sans-serif" fill="currentColor" opacity="0.72">${escapeXml(item.token.fr)}</text>`,
          );
        }
      } else {
        const inner = renderAlchemistNumberInner(item.token.value);
        svgParts.push(
          `<g transform="translate(${item.x.toFixed(1)}, ${rowY.toFixed(1)}) scale(${scaleFactor.toFixed(5)})">${inner}</g>`,
        );
        if (showLabels) {
          svgParts.push(
            `<text x="${(item.x + glyphSize / 2).toFixed(1)}" y="${(rowY + glyphSize + 12).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono), monospace" fill="currentColor" opacity="0.78">${item.token.value}</text>`,
          );
        }
      }
    }
  });

  if (showOovHint) {
    const noteY = totalH - 6;
    const msg =
      res.recognizedCount === 0
        ? `Lexique fermé (${res.language.nameFr} : ${res.language.words.length} concepts) — aucun mot reconnu dans ce texte`
        : `${res.unknownWords.length} mot${res.unknownWords.length > 1 ? 's' : ''} absent${res.unknownWords.length > 1 ? 's' : ''} du lexique ${res.language.nameFr} (${res.language.words.length} mots max)`;
    svgParts.push(
      `<text x="${padX}" y="${noteY}" font-size="10.5" font-weight="500" font-family="var(--font-ui), sans-serif" fill="#d97706" opacity="0.92">${escapeXml(msg)}</text>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(contentMaxW)}" height="${Math.ceil(totalH)}" viewBox="0 0 ${Math.ceil(contentMaxW)} ${Math.ceil(totalH)}" color="currentColor">${svgParts.join('')}</svg>`;
}

export function getAnnexeData(options: SennaarOptions & { helpLevel?: 'all' | 'schemas' | 'half' } = {}) {
  const lang = options.sennaarLanguage ?? 'devotees';
  const meta = SENNAAR_LANGUAGES[lang] ?? SENNAAR_LANGUAGES.devotees;
  const helpLevel = options.helpLevel ?? 'all';

  const visibleWords =
    helpLevel === 'half'
      ? meta.words.slice(0, Math.ceil(meta.words.length / 2))
      : helpLevel === 'schemas'
        ? meta.words.slice(0, 12)
        : meta.words;

  const svgItems = visibleWords.map((w) => ({
    key: w.fr,
    svg: renderSennaarSingleGlyphSVG(`${meta.prefix}_${w.key}`, 42),
  }));

  const digitsSvgItems = meta.hasNumerals
    ? Array.from({ length: 10 }, (_, d) => ({
        key: String(d),
        svg: renderSennaarAlchemistNumberSVG(d, 40),
      }))
    : undefined;

  const extraGroups = [
    {
      label: `Grammaire du peuple (${meta.nameFr})`,
      pairs: meta.grammarBulletsFr.map((rule, idx) => ({
        key: `Règle ${idx + 1}`,
        value: rule,
        valueClass: 'font-ui-clean',
      })),
    },
    {
      label: 'Exemples authentiques du jeu',
      pairs: meta.examples.map((ex) => ({
        key: ex.gloss,
        value: ex.fr,
        valueClass: 'font-ui-clean',
      })),
    },
    {
      label: 'Comparatif des 5 langues de la Tour',
      pairs: [
        { key: 'Dévots', value: '34 signes, SVO, pluriel par redoublement', valueClass: 'font-ui-clean' },
        { key: 'Guerriers', value: '36 signes, SVO, pluriel avant le nom, sans je/tu', valueClass: 'font-ui-clean' },
        { key: 'Bardes', value: '42 signes, OSV, encadrement négation/question, shirorekha', valueClass: 'font-ui-clean' },
        { key: 'Alchimistes', value: '32 mots + nombres 0 à 9999 en 4 quadrants', valueClass: 'font-ui-clean' },
        { key: 'Ermites', value: '32 signes à 16 segments, idéogrammes composés', valueClass: 'font-ui-clean' },
      ],
    },
  ];

  const notes: string[] = [
    `Ce n’est pas un alphabet A–Z : le peuple ${meta.nameFr} ne possède que ${meta.words.length} concepts${meta.hasNumerals ? ' (+ chiffres 0–9999)' : ''}.`,
    'Les mots français absents du lexique apparaissent en ambre [? mot] ; reformulez votre phrase avec le vocabulaire ci-dessus.',
  ];
  if (meta.hasNumerals) {
    notes.push(
      'Nombres alchimiques (0–9999) : la même hampe verticale porte les Unités en bas à droite, Dizaines en bas à gauche, Centaines en haut à droite et Milliers en haut à gauche.',
    );
  }

  return {
    title: `Chants of Sennaar (${meta.nameFr})`,
    subtitle: `${meta.levelLabel}, ${meta.words.length} idéogrammes (lexique fermé)`,
    explanation:
      `${meta.summaryFr} Attention : ces écritures ne codent pas des lettres mais uniquement des mots entiers du jeu. ` +
      'Pour chiffrer un message, utilisez exclusivement les concepts du tableau ci-dessous.',
    svgItems,
    digitsSvgItems,
    extraGroups,
    notes,
  };
}

export { SENNAAR_LANGUAGES, translateTextToSennaar };

export default {
  id: 'langues_sennaar',
  name: 'Langues de Chants of Sennaar',
  capability: 'alphanumeric',
  settings: LANGUES_SENNAAR_SETTINGS,
  sennaarLanguages: SENNAAR_LANGUAGES,
  translateTextToSennaar,
  encode: encodeSennaar,
  decode: decodeSennaar,
  renderSvg: renderSennaarSVG,
  getAnnexeData,
};
