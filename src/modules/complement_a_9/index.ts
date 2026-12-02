export function encodeComplementA9(text: string): { encoded_text: string } {
  const encoded_text = text.replace(/\d/g, (d) => String(9 - Number(d)));
  return { encoded_text };
}

export default {
  id: 'complement_a_9',
  name: 'Complément à 9',
  capability: 'numeric',
  transform: (text: string) => encodeComplementA9(text).encoded_text,
  encode: encodeComplementA9,
};
