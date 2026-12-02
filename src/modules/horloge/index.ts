/**
 * Code horloge (Clock cipher) — Standard v2.1
 * A..X -> 01h..24h, Y -> 00h15, Z -> 00h30, preserving digits & punctuation unambiguously.
 */
import { normalizeAccents } from '../utils';

function charToClock(ch: string): string {
  const code = ch.charCodeAt(0) - 65; // 0..25
  if (code >= 0 && code < 24) {
    return `${String(code + 1).padStart(2, '0')}h`;
  }
  if (code === 24) return '00h15';
  if (code === 25) return '00h30';
  return ch;
}

function clockToChar(tok: string): string {
  if (tok === '00h15' || tok === '00H15') return 'Y';
  if (tok === '00h30' || tok === '00H30') return 'Z';
  const m = tok.match(/^(\d{2})h$/i);
  if (m) {
    const h = parseInt(m[1], 10);
    if (h >= 1 && h <= 24) return String.fromCharCode(64 + h);
  }
  const bracketDigit = tok.match(/^\[(\d)\]$/);
  if (bracketDigit) return bracketDigit[1];
  return tok;
}

export function encodeCodeHorloge(
  text: string,
  decode: boolean = false,
): { encoded_text: string } {
  if (!decode) {
    const norm = normalizeAccents(text).toUpperCase();
    const encoded_text = norm
      .split(/\s+/)
      .filter(Boolean)
      .map((w) =>
        w
          .split('')
          .map((ch) => {
            if (ch >= 'A' && ch <= 'Z') return charToClock(ch);
            if (ch >= '0' && ch <= '9') return ch;
            return ch;
          })
          .join(' '),
      )
      .join(' / ');
    return { encoded_text };
  }

  const decoded = text
    .split('/')
    .map((w) =>
      w
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map(clockToChar)
        .join(''),
    )
    .join(' ');
  return { encoded_text: decoded };
}

export default {
  id: 'code_horloge',
  name: "Horloge (Clock)",
  capability: 'alphanumeric',
  transform: (text: string, opts?: { decode?: boolean }) =>
    encodeCodeHorloge(text, opts?.decode ?? false).encoded_text,
  encode: encodeCodeHorloge,
};
