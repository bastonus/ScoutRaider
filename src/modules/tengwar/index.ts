/**
 * Tengwar / Elfique Module — Standard v2.3
 * Built on arnog/tecendil-js (https://github.com/arnog/tecendil-js) & BSSScribe CSUR/Dan Smith fonts:
 * - Modes: Français Général (par défaut), Sindarin, Quenya, Beleriand, Anglais
 * - Polices : Calligraphie vectorielle SVG + 18 polices Tengwar embarquées (CSUR & Dan Smith)
 * - Reversibility via Tengwar literal / CSUR / Dan Smith decoder & Latin approximation
 * - Theme-sensitive Annexe table (4 Témar, Tehtar vocaliques & lettres supplémentaires)
 */
import type { ModuleSettingField } from '../utils';
import {
  decodeTengwarLiterals,
  TENGWAR_MODES_MAP,
  transcribeTengwar,
  type TengwarMode,
  type TengwarTranscriptionResult,
} from './tecendilEngine';
import {
  renderTengwarAnnexeFiguresSVG,
  renderTengwarSVG,
  type TengwarAnnexeFigure,
  type TengwarSvgOptions,
} from './tengwarSvg';
import {
  TENGWAR_FONT_SELECT_OPTIONS,
  csurToTengwarLiterals,
  danSmithToTengwarLiterals,
  formatTokensForTengwarFont,
  getTengwarFontCssClass,
  isTengwarSvgFont,
  type TengwarFontChoice,
} from './tengwarFontMapper';

export type {
  TengwarMode,
  TengwarTranscriptionResult,
  TengwarAnnexeFigure,
  TengwarSvgOptions,
  TengwarFontChoice,
};
export {
  TENGWAR_MODES_MAP,
  transcribeTengwar,
  decodeTengwarLiterals,
  renderTengwarSVG,
  renderTengwarAnnexeFiguresSVG,
  TENGWAR_FONT_SELECT_OPTIONS,
  getTengwarFontCssClass,
  isTengwarSvgFont,
};

export const TENGWAR_SETTINGS: ModuleSettingField[] = [
  {
    key: 'tengwarMode',
    label: 'Mode Tengwar (Tecendil)',
    type: 'select',
    defaultValue: 'french_general',
    options: [
      { value: 'french_general', label: 'Français (Mode général)' },
      { value: 'sindarin', label: 'Sindarin (Général)' },
      { value: 'quenya', label: 'Quenya (Classique)' },
      { value: 'beleriand', label: 'Beleriand (Écriture pleine)' },
      { value: 'english', label: 'Anglais (Orthographique)' },
    ],
  },
  {
    key: 'tengwarFont',
    label: 'Police Tengwar',
    type: 'select',
    defaultValue: 'svg',
    renderAsFontPicker: true,
    options: TENGWAR_FONT_SELECT_OPTIONS,
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher le texte latin sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export function encodeTengwar(
  text: string,
  mode: TengwarMode = 'french_general',
  font: TengwarFontChoice = 'svg',
): TengwarTranscriptionResult {
  const res = transcribeTengwar(text, mode);
  const encoded = formatTokensForTengwarFont(res.tokens, res.literal, font);
  return {
    ...res,
    encoded_text: encoded,
  };
}

export function decodeTengwar(
  text: string,
  mode: TengwarMode = 'french_general',
): { decoded_text: string } {
  const modeDef = TENGWAR_MODES_MAP[mode];
  const tehtarFollow = modeDef?.tehtarFollow ?? true;
  if (/[\uE000-\uE07F]/.test(text)) {
    const lit = csurToTengwarLiterals(text);
    return { decoded_text: decodeTengwarLiterals(lit, tehtarFollow) };
  }
  if (!/\{[a-z0-9-]+\}/i.test(text) && /[1-9qazwsxedcrfvtgbyhnujmikolp`~#$%^&P]/i.test(text)) {
    const lit = danSmithToTengwarLiterals(text);
    return { decoded_text: decodeTengwarLiterals(lit, tehtarFollow) };
  }
  return {
    decoded_text: decodeTengwarLiterals(text, tehtarFollow),
  };
}

export default {
  id: 'tengwar',
  name: 'Tengwar / Elfique (Tecendil)',
  capability: 'symbolic_visual',
  settings: TENGWAR_SETTINGS,
  transform: (
    text: string,
    options?: { tengwarMode?: TengwarMode; tengwarFont?: TengwarFontChoice },
  ) => encodeTengwar(text, options?.tengwarMode ?? 'french_general', options?.tengwarFont ?? 'svg').encoded_text,
  encode: encodeTengwar,
  decode: decodeTengwar,
  renderSvg: renderTengwarSVG,
};
