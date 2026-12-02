import { normalizeAccents } from '../utils';

export function encodeAtbash(text: string): { encoded_text: string } {
  const clean = normalizeAccents(text);
  const encoded_text = clean.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(base + (25 - (ch.charCodeAt(0) - base)));
  });
  return { encoded_text };
}

export default {
  id: 'atbash',
  name: "Atbash",
  capability: 'alphabetic',
  transform: (text: string) => encodeAtbash(text).encoded_text,
  encode: encodeAtbash,
};
