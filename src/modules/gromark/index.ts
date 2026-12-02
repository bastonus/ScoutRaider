import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function cleanAlpha(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function mapLetters(text: string, fn: (idx: number, pos: number, ch: string) => string): string {
  const norm = cleanAlpha(text);
  let pos = 0;
  let out = '';
  for (const ch of norm) {
    const idx = AZ.indexOf(ch);
    if (idx >= 0) {
      out += fn(idx, pos, ch);
      pos++;
    } else {
      out += ch;
    }
  }
  return out;
}

function encodeGromark(text: string, primerStr: string, decode: boolean): string {
  const digits = (String(primerStr || '23154').replace(/\D/g, '') || '23154').slice(0, 8).split('').map(Number);
  const queue = [...digits];
  let qPos = 0;
  return mapLetters(text, (idx) => {
    while (queue.length <= qPos) {
      const a = queue[queue.length - digits.length];
      const b = queue[queue.length - digits.length + 1] ?? queue[queue.length - 1];
      queue.push((a + b) % 10);
    }
    const k = queue[qPos++];
    return AZ[mod(idx + (decode ? -k : k), 26)];
  });
}

const def: LocalCipherDef = {
    id: 'chiffre_gromark',
    name: "Gromark",
    capability: 'alphabetic',
    settings: [{ key: 'key', label: 'Amorce numérique (5 chiffres)', type: 'text', defaultValue: '23154' }],
    encode: (t, o) => encodeGromark(t, String(o?.key ?? '23154'), false),
    decode: (t, o) => encodeGromark(t, String(o?.key ?? '23154'), true),
  };

export const CHIFFRE_GROMARK_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_gromark",
  name: "Gromark",
  capability: "alphabetic" as const,
  settings: CHIFFRE_GROMARK_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
