import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const def: LocalCipherDef = {
    id: 'caracteres_controle_ascii',
    name: 'Caractères de Controles ASCII',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      Array.from(t)
        .map((ch) => {
          const c = ch.charCodeAt(0);
          const names = ['NUL','SOH','STX','ETX','EOT','ENQ','ACK','BEL','BS','HT','LF','VT','FF','CR','SO','SI','DLE','DC1','DC2','DC3','DC4','NAK','SYN','ETB','CAN','EM','SUB','ESC','FS','GS','RS','US'];
          if (c < 32) return `<${names[c]}>`;
          if (c === 127) return '<DEL>';
          return c < 128 ? `${ch}(0x${c.toString(16).toUpperCase().padStart(2, '0')})` : ch;
        })
        .join(' '),
    decode: (t) =>
      t.replace(/(.)\(0x[0-9a-fA-F]{2}\)\s*/g, '$1').replace(/<LF>/g, '\n').replace(/<HT>/g, '\t'),
  };

export const CARACTERES_CONTROLE_ASCII_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "caracteres_controle_ascii",
  name: "Caractères de Controles ASCII",
  capability: "alphanumeric" as const,
  settings: CARACTERES_CONTROLE_ASCII_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
