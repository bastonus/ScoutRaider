export function encodeHexAscii(
  text: string,
  decode: boolean = false,
): { encoded_text: string } {
  if (!decode) {
    const bytes = new TextEncoder().encode(text);
    const encoded_text = Array.from(bytes)
      .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
      .join(' ');
    return { encoded_text };
  }

  const hexTokens = text.trim().split(/\s+/).filter((h) => /^[0-9a-fA-F]{2}$/.test(h));
  const bytes = new Uint8Array(hexTokens.map((h) => parseInt(h, 16)));
  return { encoded_text: new TextDecoder().decode(bytes) };
}

export default {
  id: 'hexadecimal_ascii',
  name: 'Hexadécimal / ASCII',
  capability: 'alphanumeric',
  transform: (text: string, opts?: { decode?: boolean }) =>
    encodeHexAscii(text, opts?.decode ?? false).encoded_text,
  encode: encodeHexAscii,
};
