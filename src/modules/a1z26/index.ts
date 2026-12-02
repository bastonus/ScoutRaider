import { normalizeAccents } from '../utils';

export function encodeA1Z26(
  text: string,
  decode: boolean = false,
): { encoded_text: string } {
  if (!decode) {
    const norm = normalizeAccents(text).toUpperCase();
    const words = norm.split(/\s+/).filter(Boolean);
    const encoded_text = words
      .map((word) =>
        word
          .split('')
          .map((ch) => {
            if (ch >= 'A' && ch <= 'Z') return String(ch.charCodeAt(0) - 64);
            if (ch >= '0' && ch <= '9') return `[${ch}]`;
            return ch;
          })
          .join('-'),
      )
      .join(' / ');
    return { encoded_text };
  }

  const words = text.split('/').map((w) => w.trim());
  const decoded = words
    .map((word) =>
      word
        .split(/[\s-]+/)
        .filter(Boolean)
        .map((tok) => {
          const bracket = tok.match(/^\[(\d)\]$/);
          if (bracket) return bracket[1];
          const num = parseInt(tok, 10);
          if (num >= 1 && num <= 26) return String.fromCharCode(64 + num);
          return tok;
        })
        .join(''),
    )
    .join(' ');
  return { encoded_text: decoded };
}

export default {
  id: 'a1z26',
  name: 'A1Z26 (lettres ↔ numéros)',
  capability: 'alphanumeric',
  transform: (text: string, opts?: { decode?: boolean }) =>
    encodeA1Z26(text, opts?.decode ?? false).encoded_text,
  encode: encodeA1Z26,
};
