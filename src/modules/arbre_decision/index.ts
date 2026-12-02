/**
 * Arbre de décision — Embranchements conditionnels O/N et codage binaire G/D sur arbre à 5 niveaux.
 */
import type { ModuleSettingField } from '../utils';
import { normalizeAlpha } from '../utils';

export const ARBRE_DECISION_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Schéma d’arbre vectoriel SVG' },
      { value: 'text', label: 'Chemins G/D ou règles (texte)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les étiquettes des branches',
    type: 'toggle',
    defaultValue: true,
  },
];

interface RuleNode {
  question: string;
  yesLabel: string;
  noLabel: string;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function parseRules(input: string): RuleNode[] {
  const lines = input
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const nodes: RuleNode[] = [];
  for (const line of lines) {
    const m = line.match(
      /^(.+?)\s*(?:->|=>|:)\s*O(?:UI)?\s*:\s*([^|]+)\|\s*N(?:ON)?\s*:\s*(.+)$/i,
    );
    if (m) {
      nodes.push({
        question: m[1].trim(),
        yesLabel: m[2].trim(),
        noLabel: m[3].trim(),
      });
    }
  }
  return nodes;
}

export function encodeArbreDecision(text: string): { encoded_text: string } {
  const rules = parseRules(text);
  if (rules.length > 0) {
    return {
      encoded_text: rules
        .map(
          (r, i) =>
            `N${i + 1}[${r.question}] ⇒ SI OUI→${r.yesLabel} | SI NON→${r.noLabel}`,
        )
        .join(' ; '),
    };
  }

  const clean = normalizeAlpha(text);
  const words = clean.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { encoded_text: '' };

  return {
    encoded_text: words
      .map((word) =>
        Array.from(word)
          .map((ch) => {
            const idx = ch.charCodeAt(0) - 65;
            if (idx < 0 || idx > 25) return '';
            return idx
              .toString(2)
              .padStart(5, '0')
              .replace(/0/g, 'G')
              .replace(/1/g, 'D');
          })
          .filter(Boolean)
          .join('·'),
      )
      .filter(Boolean)
      .join(' / '),
  };
}

export function decodeArbreDecision(encoded: string): { decoded_text: string } {
  if (/⇒\s*SI OUI→/i.test(encoded)) {
    const parts = encoded
      .split(/\s*;\s*/)
      .map((seg) => {
        const m = seg.match(/^N\d+\[(.+?)\]\s*⇒\s*SI OUI→(.+?)\s*\|\s*SI NON→(.+)$/i);
        return m ? `${m[1]} -> O: ${m[2]} | N: ${m[3]}` : seg;
      })
      .filter(Boolean);
    return { decoded_text: parts.join(' ; ') };
  }

  const words = encoded.split(/\s*\/\s*/);
  const outWords = words
    .map((w) =>
      w
        .split(/[·\s]+/)
        .map((tok) => {
          if (!/^[GD]{5}$/i.test(tok)) return '';
          const bin = tok.toUpperCase().replace(/G/g, '0').replace(/D/g, '1');
          const idx = parseInt(bin, 2);
          return idx >= 0 && idx <= 25 ? String.fromCharCode(65 + idx) : '';
        })
        .join(''),
    )
    .filter(Boolean);

  return { decoded_text: outWords.join(' ') || encoded };
}

export function renderArbreDecisionSvg(
  text: string,
  options: { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const rules = parseRules(text);
  const w = 340;
  const h = 190;

  if (rules.length > 0) {
    const r = rules[0];
    const parts: string[] = [
      `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
      `<line x1="${w / 2}" y1="54" x2="88" y2="122" stroke="#16A34A" stroke-width="2"/>`,
      `<line x1="${w / 2}" y1="54" x2="${w - 88}" y2="122" stroke="#DC2626" stroke-width="2"/>`,
      `<rect x="${w / 2 - 92}" y="18" width="184" height="36" rx="8" fill="#059669" fill-opacity="0.16" stroke="#059669" stroke-width="1.4"/>`,
      `<text x="${w / 2}" y="40" text-anchor="middle" font-size="10.5" font-weight="700" font-family="sans-serif" fill="currentColor">${escapeXml(r.question.slice(0, 28))}</text>`,
      `<rect x="18" y="122" width="136" height="40" rx="8" fill="#16A34A" fill-opacity="0.14" stroke="#16A34A" stroke-width="1.3"/>`,
      `<text x="86" y="146" text-anchor="middle" font-size="10" font-weight="600" font-family="sans-serif" fill="currentColor">${escapeXml(r.yesLabel.slice(0, 20))}</text>`,
      `<rect x="${w - 154}" y="122" width="136" height="40" rx="8" fill="#DC2626" fill-opacity="0.12" stroke="#DC2626" stroke-width="1.3"/>`,
      `<text x="${w - 86}" y="146" text-anchor="middle" font-size="10" font-weight="600" font-family="sans-serif" fill="currentColor">${escapeXml(r.noLabel.slice(0, 20))}</text>`,
    ];
    if (showLabels) {
      parts.push(
        `<text x="116" y="88" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="#16A34A">OUI</text>`,
        `<text x="${w - 116}" y="88" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="#DC2626">NON</text>`,
      );
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Arbre de décision">${parts.join('')}</svg>`;
  }

  // Binary 5-level path visualization for first letter
  const clean = normalizeAlpha(text).replace(/\s+/g, '');
  const ch = clean[0] || 'A';
  const bits = Math.max(0, Math.min(25, ch.charCodeAt(0) - 65))
    .toString(2)
    .padStart(5, '0');
  const parts: string[] = [
    `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
  ];

  let cx = w / 2;
  let cy = 24;
  let dx = 72;
  const dy = 30;
  for (let i = 0; i < 5; i++) {
    const isRight = bits[i] === '1';
    const nxLeft = cx - dx;
    const nxRight = cx + dx;
    const ny = cy + dy;
    parts.push(
      `<line x1="${cx.toFixed(1)}" y1="${cy}" x2="${nxLeft.toFixed(1)}" y2="${ny}" stroke="${!isRight ? '#059669' : 'currentColor'}" stroke-opacity="${!isRight ? '1' : '0.22'}" stroke-width="${!isRight ? '2.2' : '1'}"/>`,
      `<line x1="${cx.toFixed(1)}" y1="${cy}" x2="${nxRight.toFixed(1)}" y2="${ny}" stroke="${isRight ? '#059669' : 'currentColor'}" stroke-opacity="${isRight ? '1' : '0.22'}" stroke-width="${isRight ? '2.2' : '1'}"/>`,
      `<circle cx="${cx.toFixed(1)}" cy="${cy}" r="4" fill="#059669"/>`,
    );
    if (showLabels) {
      parts.push(
        `<text x="${((cx + (isRight ? nxRight : nxLeft)) / 2 + (isRight ? 8 : -8)).toFixed(1)}" y="${(cy + dy / 2).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="#059669">${isRight ? 'D' : 'G'}</text>`,
      );
    }
    cx = isRight ? nxRight : nxLeft;
    cy = ny;
    dx *= 0.55;
  }
  parts.push(
    `<circle cx="${cx.toFixed(1)}" cy="${cy}" r="8" fill="#059669"/>`,
    `<text x="${cx.toFixed(1)}" y="${cy + 3.5}" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="#FFFFFF">${ch}</text>`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Arbre binaire de décision">${parts.join('')}</svg>`;
}

export default {
  id: 'arbre_decision',
  name: 'Arbre de décision',
  capability: 'alphabetic',
  settings: ARBRE_DECISION_SETTINGS,
  encode: encodeArbreDecision,
  decode: decodeArbreDecision,
  renderSvg: renderArbreDecisionSvg,
  transform: (text: string) => encodeArbreDecision(text).encoded_text,
};
