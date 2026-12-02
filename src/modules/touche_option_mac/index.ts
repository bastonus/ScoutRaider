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
    id: 'code_touche_option_mac',
    name: "Touche Option (Mac)",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => {
      const optMap: Record<string, string> = {
        a:'å',b:'∫',c:'ç',d:'∂',e:'´',f:'ƒ',g:'©',h:'˙',i:'ˆ',j:'∆',k:'˚',l:'¬',m:'µ',
        n:'˜',o:'ø',p:'π',q:'œ',r:'®',s:'ß',t:'†',u:'¨',v:'√',w:'∑',x:'≈',y:'¥',z:'Ω',
      };
      return t.toLowerCase().split('').map((c) => optMap[c] ?? c).join('');
    },
    decode: (t) => {
      const rev: Record<string, string> = {
        'å':'a','∫':'b','ç':'c','∂':'d','´':'e','ƒ':'f','©':'g','˙':'h','ˆ':'i','∆':'j','˚':'k','¬':'l','µ':'m',
        '˜':'n','ø':'o','π':'p','œ':'q','®':'r','ß':'s','†':'t','¨':'u','√':'v','∑':'w','≈':'x','¥':'y','Ω':'z',
      };
      return Array.from(t).map((c) => rev[c] ?? c).join('');
    },
  };

export const CODE_TOUCHE_OPTION_MAC_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "code_touche_option_mac",
  name: "Touche Option (Mac)",
  capability: "alphanumeric" as const,
  settings: CODE_TOUCHE_OPTION_MAC_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
