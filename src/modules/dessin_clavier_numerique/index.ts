import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
  renderSvg?: (text: string, opts?: ModuleSettingsValues) => string;
}

const PHONE_KEYS: Record<string, string> = {
  A:'2', B:'22', C:'222', D:'3', E:'33', F:'333', G:'4', H:'44', I:'444',
  J:'5', K:'55', L:'555', M:'6', N:'66', O:'666', P:'7', Q:'77', R:'777', S:'7777',
  T:'8', U:'88', V:'888', W:'9', X:'99', Y:'999', Z:'9999', ' ':'0',
  '1':'1', '2':'2222', '3':'3333', '4':'4444', '5':'5555', '6':'6666', '7':'77777', '8':'8888', '9':'99999', '0':'00',
};

const NUMPAD_COORDS: Record<string, [number, number]> = {
  '7': [0, 0], '8': [1, 0], '9': [2, 0],
  '4': [0, 1], '5': [1, 1], '6': [2, 1],
  '1': [0, 2], '2': [1, 2], '3': [2, 2],
  '0': [1, 3],
};

function renderNumpadDrawingSvg(text: string): string {
  const digits = text.replace(/[^0-9]/g, '');
  const cellW = 16;
  const cellH = 16;
  const pad = 6;
  const w = cellW * 3 + pad * 2;
  const h = cellH * 4 + pad * 2;
  const dots: string[] = [];
  Object.entries(NUMPAD_COORDS).forEach(([d, [cx, cy]]) => {
    const x = pad + cx * cellW + cellW / 2;
    const y = pad + cy * cellH + cellH / 2;
    dots.push(`<circle cx="${x}" cy="${y}" r="2.2" fill="currentColor" opacity="0.28"/><title>${d}</title>`);
  });
  const pts: Array<[number, number]> = [];
  for (const d of digits) {
    const c = NUMPAD_COORDS[d];
    if (c) pts.push([pad + c[0] * cellW + cellW / 2, pad + c[1] * cellH + cellH / 2]);
  }
  const poly =
    pts.length > 1
      ? `<polyline points="${pts.map((p) => `${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="var(--accent-primary, #2563EB)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
      : pts.length === 1
        ? `<circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="3.4" fill="var(--accent-primary, #2563EB)"/>`
        : '';
  const startDot = pts.length > 0 ? `<circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="3" fill="#059669"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Dessin clavier numérique">${dots.join('')}${poly}${startDot}</svg>`;
}

const def: LocalCipherDef = {
    id: 'dessin_clavier_numerique',
    name: 'Dessin sur Clavier Numérique',
    capability: 'alphanumeric',
    settings: [
      { key: 'renderMode', label: 'Rendu', type: 'select', defaultValue: 'svg', options: [
        { value: 'svg', label: 'Tracé vectoriel SVG' }, { value: 'text', label: 'Séquence de touches' },
      ] },
    ],
    encode: (t) => {
      // Map letters via A=2..Z=9 phone digits or preserve digits directly
      const out = normalizeAccents(t)
        .toUpperCase()
        .split('')
        .map((c) => (/[0-9]/.test(c) ? c : PHONE_KEYS[c]?.[0] ?? ''))
        .join('');
      return out || t.replace(/[^0-9]/g, '');
    },
    decode: (t) => t,
    renderSvg: (t) => renderNumpadDrawingSvg(
      normalizeAccents(t).toUpperCase().split('').map((c) => (/[0-9]/.test(c) ? c : PHONE_KEYS[c]?.[0] ?? '')).join('') || '14789',
    ),
  };

export const DESSIN_CLAVIER_NUMERIQUE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  const svg = def.renderSvg?.(text, opts) ?? '';
  return { encoded_text, svg };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "dessin_clavier_numerique",
  name: "Dessin sur Clavier Numérique",
  capability: "alphanumeric" as const,
  settings: DESSIN_CLAVIER_NUMERIQUE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
  renderSvg: (text: string, opts?: ModuleSettingsValues) => def.renderSvg!(text, opts),
};
