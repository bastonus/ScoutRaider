/**
 * Authentic Hexahue 2x3 color block definitions extracted from hexahue.colr.ttf (COLR/CPAL tables)
 * Invented by Josh Cramer · Color font by Bryndan W. Meyerholt
 * Cell order: [top-left, top-right, middle-left, middle-right, bottom-left, bottom-right]
 */

export type HexahueColorCode = 'R' | 'Y' | 'G' | 'C' | 'B' | 'M' | 'K' | 'Gr' | 'W';

export const HEXAHUE_COLORS: Record<HexahueColorCode, { hex: string; label: string }> = {
  R:  { hex: '#FF0000', label: 'Rouge' },
  Y:  { hex: '#FFFF00', label: 'Jaune' },
  G:  { hex: '#00FF00', label: 'Vert' },
  C:  { hex: '#00FFFF', label: 'Cyan' },
  B:  { hex: '#0000FF', label: 'Bleu' },
  M:  { hex: '#FF00FF', label: 'Magenta' },
  K:  { hex: '#111111', label: 'Noir' },
  Gr: { hex: '#808080', label: 'Gris' },
  W:  { hex: '#FFFFFF', label: 'Blanc' },
};

export type HexahueGrid = readonly [
  HexahueColorCode,
  HexahueColorCode,
  HexahueColorCode,
  HexahueColorCode,
  HexahueColorCode,
  HexahueColorCode,
];

export const HEXAHUE_GLYPHS: Record<string, HexahueGrid> = {
  A: ['M', 'R', 'G', 'Y', 'B', 'C'],
  B: ['R', 'M', 'G', 'Y', 'B', 'C'],
  C: ['R', 'G', 'M', 'Y', 'B', 'C'],
  D: ['R', 'G', 'Y', 'M', 'B', 'C'],
  E: ['R', 'G', 'Y', 'B', 'M', 'C'],
  F: ['R', 'G', 'Y', 'B', 'C', 'M'],
  G: ['G', 'R', 'Y', 'B', 'C', 'M'],
  H: ['G', 'Y', 'R', 'B', 'C', 'M'],
  I: ['G', 'Y', 'B', 'R', 'C', 'M'],
  J: ['G', 'Y', 'B', 'C', 'R', 'M'],
  K: ['G', 'Y', 'B', 'C', 'M', 'R'],
  L: ['Y', 'G', 'B', 'C', 'M', 'R'],
  M: ['Y', 'B', 'G', 'C', 'M', 'R'],
  N: ['Y', 'B', 'C', 'G', 'M', 'R'],
  O: ['Y', 'B', 'C', 'M', 'G', 'R'],
  P: ['Y', 'B', 'C', 'M', 'R', 'G'],
  Q: ['B', 'Y', 'C', 'M', 'R', 'G'],
  R: ['B', 'C', 'Y', 'M', 'R', 'G'],
  S: ['B', 'C', 'M', 'Y', 'R', 'G'],
  T: ['B', 'C', 'M', 'R', 'Y', 'G'],
  U: ['B', 'C', 'M', 'R', 'G', 'Y'],
  V: ['C', 'B', 'M', 'R', 'G', 'Y'],
  W: ['C', 'M', 'B', 'R', 'G', 'Y'],
  X: ['C', 'M', 'R', 'B', 'G', 'Y'],
  Y: ['C', 'M', 'R', 'G', 'B', 'Y'],
  Z: ['C', 'M', 'R', 'G', 'Y', 'B'],
  0: ['K', 'Gr', 'W', 'K', 'Gr', 'W'],
  1: ['Gr', 'K', 'W', 'K', 'Gr', 'W'],
  2: ['Gr', 'W', 'K', 'K', 'Gr', 'W'],
  3: ['Gr', 'W', 'K', 'Gr', 'K', 'W'],
  4: ['Gr', 'W', 'K', 'Gr', 'W', 'K'],
  5: ['W', 'Gr', 'K', 'Gr', 'W', 'K'],
  6: ['W', 'K', 'Gr', 'Gr', 'W', 'K'],
  7: ['W', 'K', 'Gr', 'W', 'Gr', 'K'],
  8: ['W', 'K', 'Gr', 'W', 'K', 'Gr'],
  9: ['K', 'W', 'Gr', 'W', 'K', 'Gr'],
  '.': ['K', 'W', 'W', 'K', 'K', 'W'],
  ',': ['W', 'K', 'K', 'W', 'W', 'K'],
  ' ': ['W', 'W', 'W', 'W', 'W', 'W'],
  '_': ['K', 'K', 'K', 'K', 'K', 'K'],
};
