import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function rotl32(v: number, n: number): number {
  return (v << n) | (v >>> (32 - n));
}

function md4Bytes(msg: Uint8Array): Uint8Array {
  const bitLen = msg.length * 8;
  const padLen = ((56 - (msg.length + 1) % 64) + 64) % 64;
  const buf = new Uint8Array(msg.length + 1 + padLen + 8);
  buf.set(msg);
  buf[msg.length] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(buf.length - 8, bitLen >>> 0, true);
  dv.setUint32(buf.length - 4, Math.floor(bitLen / 0x100000000), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const r1 = [3, 7, 11, 19];
  const r2 = [3, 5, 9, 13];
  const r3 = [3, 9, 11, 15];
  const idx3 = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15];

  for (let off = 0; off < buf.length; off += 64) {
    const X = new Int32Array(16);
    for (let i = 0; i < 16; i++) X[i] = dv.getInt32(off + i * 4, true);
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 16; i++) {
      const f = (b & c) | (~b & d);
      const t = rotl32((a + f + X[i]) | 0, r1[i % 4]);
      a = d; d = c; c = b; b = t;
    }
    for (let i = 0; i < 16; i++) {
      const k = (i % 4) * 4 + Math.floor(i / 4);
      const g = (b & c) | (b & d) | (c & d);
      const t = rotl32((a + g + X[k] + 0x5a827999) | 0, r2[i % 4]);
      a = d; d = c; c = b; b = t;
    }
    for (let i = 0; i < 16; i++) {
      const h = b ^ c ^ d;
      const t = rotl32((a + h + X[idx3[i]] + 0x6ed9eba1) | 0, r3[i % 4]);
      a = d; d = c; c = b; b = t;
    }
    a0 = (a0 + a) | 0; b0 = (b0 + b) | 0; c0 = (c0 + c) | 0; d0 = (d0 + d) | 0;
  }
  const out = new Uint8Array(16);
  const odv = new DataView(out.buffer);
  odv.setUint32(0, a0, true); odv.setUint32(4, b0, true);
  odv.setUint32(8, c0, true); odv.setUint32(12, d0, true);
  return out;
}

function ntlmHash(text: string): string {
  const utf16 = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    utf16[i * 2] = code & 0xff;
    utf16[i * 2 + 1] = (code >> 8) & 0xff;
  }
  return bytesToHex(md4Bytes(utf16));
}

const def: LocalCipherDef = {
    id: 'hash_ntlm',
    name: 'Hash NTLM',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => ntlmHash(t).toUpperCase(),
    decode: (t) => t,
  };

export const HASH_NTLM_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "hash_ntlm",
  name: "Hash NTLM",
  capability: "alphanumeric" as const,
  settings: HASH_NTLM_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
