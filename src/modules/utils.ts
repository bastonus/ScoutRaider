/**
 * Shared utility functions & declarative settings schema for ScoutRaider modules (v2.0)
 */

export type ModuleSettingFieldType = 'text' | 'number' | 'select' | 'toggle';

export interface ModuleSettingOption {
  value: string | number;
  label: string;
  fontClass?: string;
  previewText?: string;
  previewNote?: string;
}

export interface ModuleSettingPreset {
  label: string;
  value: string;
  applyValues?: Record<string, string | number | boolean>;
}

export interface SpecialCharGroup {
  label: string;
  chars: Array<string | { label: string; value: string }>;
}

export interface ModuleSettingField {
  key: string;
  label: string;
  type: ModuleSettingFieldType;
  defaultValue: string | number | boolean;
  group?: string;
  min?: number;
  max?: number;
  step?: number;
  uppercase?: boolean;
  multiline?: boolean;
  rows?: number;
  allowFileImport?: boolean;
  fileAccept?: string;
  placeholder?: string;
  options?: ModuleSettingOption[];
  renderAsFontPicker?: boolean;
  presets?: ModuleSettingPreset[];
  specialChars?: SpecialCharGroup[];
  allowSpecialChars?: boolean;
  charClickMode?: 'replace' | 'insert';
  hint?: string;
}

export type ModuleSettingsValues = Record<string, string | number | boolean | undefined>;

export const ROMAN_DIGIT_TOKENS: Record<string, string> = {
  '0': 'O',
  '1': 'I',
  '2': 'II',
  '3': 'III',
  '4': 'IV',
  '5': 'V',
  '6': 'VI',
  '7': 'VII',
  '8': 'VIII',
  '9': 'IX',
};

export const ROMAN_TOKEN_TO_DIGIT: Record<string, string> = {
  O: '0',
  I: '1',
  II: '2',
  III: '3',
  IV: '4',
  V: '5',
  VI: '6',
  VII: '7',
  VIII: '8',
  IX: '9',
};

export const ROMAN_CLUSTER_START = '\u2060';
export const ROMAN_CLUSTER_END = '\u200B';

export function normalizeAccents(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C');
}

export function normalizeAlpha(text: string): string {
  return normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
