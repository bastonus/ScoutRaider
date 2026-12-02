/**
 * Chiffres Romains — Standard v2.1
 * Bidirectional conversion 1..3999 ↔ Roman numerals with strict canonical validation
 * so ordinary French words (IL, MI, CI, MIDI, CIVIL...) are not falsely decoded as numbers.
 */
const ROMAN_PAIRS: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

const ROMAN_VALUES: Record<string, number> = {
  I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000,
};

const CANONICAL_ROMAN_RE = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

function intToRoman(num: number): string {
  if (num <= 0 || num > 3999) return String(num);
  let rem = num;
  let out = '';
  for (const [val, sym] of ROMAN_PAIRS) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

function romanToInt(roman: string): number | null {
  const s = roman.trim().toUpperCase();
  if (!s || !CANONICAL_ROMAN_RE.test(s)) return null;
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const curr = ROMAN_VALUES[s[i]] || 0;
    const next = ROMAN_VALUES[s[i + 1]] || 0;
    total += curr < next ? -curr : curr;
  }
  if (total <= 0 || total > 3999 || intToRoman(total) !== s) return null;
  return total;
}

export function encodeChiffresRomains(
  text: string,
  decode: boolean = false,
): { encoded_text: string } {
  if (!decode) {
    const encoded_text = text.replace(/\d+/g, (m) => intToRoman(parseInt(m, 10)));
    return { encoded_text };
  }
  const encoded_text = text.replace(/\b[IVXLCDM]+\b/g, (m) => {
    const val = romanToInt(m);
    return val !== null ? String(val) : m;
  });
  return { encoded_text };
}

export default {
  id: 'chiffres_romains',
  name: 'Chiffres romains',
  capability: 'numeric',
  transform: (text: string, opts?: { decode?: boolean }) =>
    encodeChiffresRomains(text, opts?.decode ?? false).encoded_text,
  encode: encodeChiffresRomains,
};
