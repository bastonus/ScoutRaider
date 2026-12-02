/**
 * Système Majeur (Méthode des chiffres-consonnes) — Standard v2.1
 * Implements genuine French phonetic rules:
 * 0: S, Z, C doux (ce/ci/cy), Ç | 1: T, D | 2: N, GN | 3: M | 4: R
 * 5: L | 6: J, CH, SH, G doux (ge/gi/gy) | 7: K, QU, C dur, G dur, GU(e/i/y)
 * 8: F, V, PH | 9: P, B | X → 70 (ks) | Silent H & double consonants collapsed.
 */
import { normalizeAccents } from '../utils';

const DIGIT_TO_CONSONANTS: Record<string, string> = {
  '0': 'S/Z',
  '1': 'T/D',
  '2': 'N',
  '3': 'M',
  '4': 'R',
  '5': 'L',
  '6': 'J/CH',
  '7': 'K/G',
  '8': 'F/V',
  '9': 'P/B',
};

const SOFT_VOWELS = new Set(['e', 'i', 'y']);

function wordToMajorDigits(rawWord: string): string {
  // Handle guide notation like "s/z·k/g" directly
  if (rawWord.includes('·') || rawWord.includes('/')) {
    const simplified = rawWord
      .split('·')
      .map((part) => part.split('/')[0])
      .join(' ');
    return simplified
      .split(/\s+/)
      .map((p) => wordToMajorDigits(p))
      .join('');
  }

  const w = normalizeAccents(rawWord.replace(/ç/gi, 's')).toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return '';

  const digits: string[] = [];
  const pushDigit = (d: string) => {
    if (digits[digits.length - 1] !== d) {
      digits.push(d);
    }
  };

  for (let i = 0; i < w.length; i++) {
    const ch = w[i];
    const next = w[i + 1] || '';
    const pair = ch + next;

    // French digraphs
    if (pair === 'ch' || pair === 'sh') {
      pushDigit('6');
      i++;
      continue;
    }
    if (pair === 'ph') {
      pushDigit('8');
      i++;
      continue;
    }
    if (pair === 'gn') {
      pushDigit('2');
      i++;
      continue;
    }
    if (pair === 'qu') {
      pushDigit('7');
      i++;
      continue;
    }
    if (pair === 'gu' && SOFT_VOWELS.has(w[i + 2] || '')) {
      pushDigit('7');
      i++;
      continue;
    }
    if (pair === 'sc' && SOFT_VOWELS.has(w[i + 2] || '')) {
      pushDigit('0');
      i++;
      continue;
    }

    switch (ch) {
      case 's':
      case 'z':
        pushDigit('0');
        break;
      case 'c':
        pushDigit(SOFT_VOWELS.has(next) ? '0' : '7');
        break;
      case 't':
      case 'd':
        pushDigit('1');
        break;
      case 'n':
        pushDigit('2');
        break;
      case 'm':
        pushDigit('3');
        break;
      case 'r':
        pushDigit('4');
        break;
      case 'l':
        pushDigit('5');
        break;
      case 'j':
        pushDigit('6');
        break;
      case 'g':
        pushDigit(SOFT_VOWELS.has(next) ? '6' : '7');
        break;
      case 'k':
      case 'q':
        pushDigit('7');
        break;
      case 'f':
      case 'v':
        pushDigit('8');
        break;
      case 'p':
      case 'b':
        pushDigit('9');
        break;
      case 'x':
        // X = K + S (7 then 0)
        pushDigit('7');
        digits.push('0');
        break;
      default:
        // Vowels & silent H/W ignored
        break;
    }
  }

  return digits.join('');
}

export function encodeSystemeMajeur(text: string): { encoded_text: string } {
  const trimmed = text.trim();
  if (!trimmed) return { encoded_text: '' };
  if (/\d/.test(trimmed)) {
    const groups = trimmed.match(/\d+/g) || [];
    const encoded_text = groups
      .map((num) =>
        num
          .split('')
          .map((d) => DIGIT_TO_CONSONANTS[d] || d)
          .join('·'),
      )
      .join('  ');
    return { encoded_text };
  }
  return { encoded_text: decodeSystemeMajeur(trimmed) };
}

export function decodeSystemeMajeur(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words
    .map((w) => {
      if (/^\d+$/.test(w)) return w;
      const digits = wordToMajorDigits(w);
      return digits || w;
    })
    .join(' ');
}

export default {
  id: 'systeme_majeur',
  name: 'Système Majeur',
  capability: 'numeric',
  transform: (text: string) => encodeSystemeMajeur(text).encoded_text,
  encode: encodeSystemeMajeur,
  decode: decodeSystemeMajeur,
};
