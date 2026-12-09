export type ScoutMapFxId = 'parch' | 'crumple' | 'fold' | 'edge' | 'bw' | 'fade';

export type ScoutMapFxState = Partial<Record<ScoutMapFxId, number>>;

export interface ScoutMapFxMeta {
  id: ScoutMapFxId;
  name: string;
  desc: string;
  defaultValue: number;
  hasIntensity: boolean;
}

export const SCOUTMAP_FX_LIST: ScoutMapFxMeta[] = [
  {
    id: 'parch',
    name: 'Parchemin',
    desc: 'Teinte ancienne, fibres et taches discrètes',
    defaultValue: 0.6,
    hasIntensity: true,
  },
  {
    id: 'crumple',
    name: 'Papier froissé',
    desc: 'Froissures en relief',
    defaultValue: 0.5,
    hasIntensity: true,
  },
  {
    id: 'fold',
    name: 'Carte pliée',
    desc: 'Plis marqués, presque déchirés',
    defaultValue: 0.75,
    hasIntensity: true,
  },
  {
    id: 'edge',
    name: 'Bords vieillis',
    desc: 'Bords sombres et abîmés',
    defaultValue: 0.6,
    hasIntensity: true,
  },
  {
    id: 'bw',
    name: 'Noir et blanc',
    desc: 'Photocopie en niveaux de gris',
    defaultValue: 1,
    hasIntensity: false,
  },
  {
    id: 'fade',
    name: 'Délavé',
    desc: 'Couleurs adoucies',
    defaultValue: 0.5,
    hasIntensity: true,
  },
];

const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';

const FX_SVGS = {
  fiber: `<svg ${SVG_NS} width="300" height="300"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .42 0 0 0 0 .27 0 0 0 0 .1 1.5 0 0 0 -.66"/></filter><rect width="300" height="300" filter="url(#f)"/></svg>`,
  stains: `<svg ${SVG_NS} width="1200" height="800" preserveAspectRatio="none"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".004 .006" numOctaves="4" seed="11"/><feColorMatrix values="0 0 0 0 .47 0 0 0 0 .3 0 0 0 0 .09 1.9 0 0 0 -.88"/></filter><rect width="1200" height="800" filter="url(#f)"/></svg>`,
  crumpleD: `<svg ${SVG_NS} width="900" height="700" preserveAspectRatio="none"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency=".007 .012" numOctaves="3" seed="4"/><feDiffuseLighting surfaceScale="7" diffuseConstant="1.1" lighting-color="#fff" result="l"><feDistantLight azimuth="45" elevation="52"/></feDiffuseLighting><feColorMatrix in="l" values="0 0 0 0 .1 0 0 0 0 .08 0 0 0 0 .05 -2.4 0 0 0 1.62"/></filter><rect width="900" height="700" filter="url(#f)"/></svg>`,
  crumpleL: `<svg ${SVG_NS} width="900" height="700" preserveAspectRatio="none"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency=".007 .012" numOctaves="3" seed="4"/><feDiffuseLighting surfaceScale="7" diffuseConstant="1.1" lighting-color="#fff" result="l"><feDistantLight azimuth="45" elevation="52"/></feDiffuseLighting><feColorMatrix in="l" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 2.6 0 0 0 -1.95"/></filter><rect width="900" height="700" filter="url(#f)"/></svg>`,
  fold: `<svg ${SVG_NS} viewBox="0 0 1000 700" preserveAspectRatio="none"><defs><filter id="w" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="7"/></filter><filter id="m" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".02 .06" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 4 0 0 0 -1.4"/></filter><mask id="k"><rect width="1000" height="700" fill="#fff"/><rect width="1000" height="700" filter="url(#m)" opacity=".9"/></mask></defs><g filter="url(#w)" fill="none" stroke-linecap="round" vector-effect="non-scaling-stroke"><g mask="url(#k)"><path d="M250 0V700M500 0V700M750 0V700M0 350H1000" stroke="#3a2a10" stroke-opacity=".45" stroke-width="1.6" vector-effect="non-scaling-stroke"/><path d="M253 0V700M503 0V700M753 0V700M0 353H1000" stroke="#fff" stroke-opacity=".7" stroke-width="2.4" vector-effect="non-scaling-stroke"/></g><path d="M250 0V34M250 666V700M500 0V34M500 666V700M750 0V34M750 666V700M0 350H30M970 350H1000" stroke="#2b1c08" stroke-opacity=".7" stroke-width="2.4" vector-effect="non-scaling-stroke"/><path d="M247 12L253 20L248 30M497 14L503 22L498 32M747 12L753 20L748 30M247 688L253 680L248 670M497 686L503 678L498 668M747 686L753 678L748 668M14 347L22 353L32 348M986 347L978 353L968 348" stroke="#2b1c08" stroke-opacity=".8" stroke-width="1.4" vector-effect="non-scaling-stroke"/></g></svg>`,
  edge: `<svg ${SVG_NS} viewBox="0 0 1000 700" preserveAspectRatio="none"><defs><filter id="r" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="40"/><feGaussianBlur stdDeviation="3"/></filter></defs><rect x="-20" y="-20" width="1040" height="740" fill="none" stroke="#4a2c0c" stroke-width="64" filter="url(#r)" stroke-opacity=".85"/></svg>`,
};

export const SCOUTMAP_FX_SAMPLE_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg ${SVG_NS} viewBox="0 0 96 58" preserveAspectRatio="none"><rect width="96" height="58" fill="#f1efe4"/><path d="M0 40C20 34 40 46 96 36V58H0Z" fill="#cfe3b7"/><path d="M60 0C56 20 70 30 66 58" stroke="#f2d27a" stroke-width="3" fill="none"/><path d="M0 18C30 12 50 26 96 14" stroke="#7fb5e6" stroke-width="2" fill="none"/><rect x="14" y="22" width="8" height="6" fill="#b9a98f"/><rect x="26" y="26" width="6" height="5" fill="#b9a98f"/><circle cx="80" cy="44" r="6" fill="#9fcf86"/></svg>`,
)}`;

function svgUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return `url("data:image/svg+xml;base64,${btoa(bin)}")`;
}

export function buildScoutMapFxFilter(fx: ScoutMapFxState | undefined): string {
  if (!fx) return '';
  const parts: string[] = [];
  if (fx.parch != null && fx.parch > 0) {
    parts.push(
      `sepia(${(fx.parch * 0.95).toFixed(2)}) saturate(.88) contrast(1.04) brightness(1.03)`,
    );
  }
  if (fx.bw != null && fx.bw > 0) {
    parts.push(`grayscale(${fx.bw}) contrast(1.1)`);
  }
  if (fx.fade != null && fx.fade > 0) {
    parts.push(
      `saturate(${(1 - fx.fade * 0.75).toFixed(2)}) brightness(1.06) contrast(${(1 - fx.fade * 0.2).toFixed(2)})`,
    );
  }
  return parts.join(' ');
}

export interface ScoutMapFxOverlayLayer {
  id: ScoutMapFxId;
  opacity: number;
  backgroundImage: string;
  backgroundSize: string;
  backgroundRepeat: string;
}

export function getScoutMapFxOverlays(
  fx: ScoutMapFxState | undefined,
): ScoutMapFxOverlayLayer[] {
  if (!fx) return [];
  const layers: ScoutMapFxOverlayLayer[] = [];

  for (const meta of SCOUTMAP_FX_LIST) {
    const val = fx[meta.id];
    if (val == null || val <= 0) continue;
    const opacity = Math.max(0.05, Math.min(1, val));

    if (meta.id === 'parch') {
      layers.push({
        id: 'parch',
        opacity,
        backgroundImage: [
          'radial-gradient(ellipse at center, rgba(255,236,190,0) 55%, rgba(120,72,18,.34) 100%)',
          svgUrl(FX_SVGS.stains),
          svgUrl(FX_SVGS.fiber),
        ].join(','),
        backgroundSize: '100% 100%,100% 100%,300px 300px',
        backgroundRepeat: 'no-repeat,no-repeat,repeat',
      });
    } else if (meta.id === 'crumple') {
      layers.push({
        id: 'crumple',
        opacity,
        backgroundImage: [svgUrl(FX_SVGS.crumpleD), svgUrl(FX_SVGS.crumpleL)].join(','),
        backgroundSize: '100% 100%,100% 100%',
        backgroundRepeat: 'no-repeat,no-repeat',
      });
    } else if (meta.id === 'fold') {
      layers.push({
        id: 'fold',
        opacity,
        backgroundImage: svgUrl(FX_SVGS.fold),
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
      });
    } else if (meta.id === 'edge') {
      layers.push({
        id: 'edge',
        opacity,
        backgroundImage: [
          svgUrl(FX_SVGS.edge),
          'radial-gradient(ellipse at center, rgba(0,0,0,0) 62%, rgba(80,45,10,.35) 100%)',
        ].join(','),
        backgroundSize: '100% 100%,100% 100%',
        backgroundRepeat: 'no-repeat,no-repeat',
      });
    }
  }

  return layers;
}
