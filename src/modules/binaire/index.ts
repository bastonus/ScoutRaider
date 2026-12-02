export function encodeBinaire(
  text: string,
  decode: boolean = false,
): { encoded_text: string } {
  if (!decode) {
    const bytes = new TextEncoder().encode(text);
    const encoded_text = Array.from(bytes)
      .map((b) => b.toString(2).padStart(8, '0'))
      .join(' ');
    return { encoded_text };
  }

  const bits = text.trim().split(/\s+/).filter((b) => /^[01]{1,8}$/.test(b));
  const bytes = new Uint8Array(bits.map((b) => parseInt(b, 2)));
  return { encoded_text: new TextDecoder().decode(bytes) };
}

export default {
  id: 'binaire',
  name: 'Binaire',
  capability: 'numeric',
  transform: (text: string, opts?: { decode?: boolean }) =>
    encodeBinaire(text, opts?.decode ?? false).encoded_text,
  encode: encodeBinaire,
};
