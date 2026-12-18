import type {
  ElevationPoint,
  EncodeOptions,
  GilwellInputStep,
  ImplementedModuleId,
  ReadingDirection,
} from './ModuleEngine';
import type { MapAppearance } from './mapLayout';

export type CarnetViewMode = 'participant' | 'solution' | 'raw';

export interface CipherStackStep {
  moduleId: ImplementedModuleId;
  options?: EncodeOptions;
}

export interface BlockCommonStyle {
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  fontScale?: number;
  isSolutionOverride?: boolean;
  /**
   * Position du bloc libre dans le flux carte :
   * - `-1` : avant les étapes générées ;
   * - `n` : après l'étape carte couvrant le tronçon `n` ;
   * - `undefined` : à la fin (compatibilité avec les documents existants).
   */
  anchorSegmentIdx?: number | null;
}

export type AnnexeHelpLevel = 'all' | 'schemas' | 'half';
export type AnnexeVisibility = 'auto' | 'optional' | 'none';
export type AnnexeColorMode = 'single' | 'by_module';

export type CarnetBlock =
  | (BlockCommonStyle & {
      id: string;
      type: 'markdown';
      title?: string;
      stageTag?: string;
      content: string;
    })
  | (BlockCommonStyle & {
      id: string;
      type: 'cipher';
      title: string;
      stageTag?: string;
      moduleId: ImplementedModuleId;
      complementModuleId?: ImplementedModuleId | '';
      cipherStack?: CipherStackStep[];
      clearText: string;
      vigenereKey?: string;
      caesarOffset?: number;
      morseMode?: 'unicode' | 'ascii' | 'custom' | 'font' | 'symbols';
      morseSeparatorMode?: 'slash_double' | 'space_slash';
      morseDot?: string;
      morseDash?: string;
      morseLetterSep?: string;
      morseWordSep?: string;
      polybeVariant?: '6x6' | '5x5';
      maritimeMode?: 'svg' | 'nato' | 'font';
      templierMode?: 'svg' | 'font';
      pigpenMode?: 'svg' | 'font_masonic';
      drapeauxMode?: 'svg' | 'text';
      semaphoreMode?: 'svg' | 'font';
      semaphoreBase?: 'person' | 'pillar' | 'empty';
      semaphoreStyle?: 'regular' | 'bold' | 'slanted' | 'bold_slanted' | 'mono';
      semaphoreNumeralMarkers?: boolean;
      dancingMenMode?: 'svg' | 'font';
      dancingMenFlagMode?: 'word_end' | 'none' | 'all' | 'preserve';
      diceCipherMode?: 'origin_single' | 'origin_stream' | 'classic_2d6';
      diceKey?: string;
      diceRenderStyle?: 'svg' | 'text';
      dorabellaMode?: 'svg' | 'font';
      dorabellaVariant?: 'direct' | 'solkey' | 'custom';
      dorabellaKey?: string;
      fontanaMode?: 'svg' | 'text';
      fontanaLatinEquiv?: boolean;
      mandalorianMode?: 'svg' | 'font';
      hexahueMode?: 'svg' | 'font';
      hexahueSpaceStyle?: 'black' | 'white';
      klingonMode?: 'svg' | 'font';
      klingonStyle?: 'hasta' | 'mandel' | 'vahbo';
      aurebeshMode?: 'svg' | 'font';
      aurebeshStyle?: 'standard' | 'condensed';
      aurebeshDigraphs?: boolean;
      tradeCodeMode?: 'svg' | 'font';
      gnommishMode?: 'svg' | 'font';
      deadspaceMode?: 'svg' | 'font';
      gerudoMode?: 'svg' | 'font';
      sheikahMode?: 'svg' | 'font';
      sheikahStyle?: 'regular' | 'bold';
      hylianBotwMode?: 'svg' | 'font';
      hylianSsMode?: 'svg' | 'font';
      hylianTpMode?: 'svg' | 'font';
      hylianTpStyle?: 'gcn_regular' | 'gcn_bold' | 'wii_regular' | 'wii_bold';
      hylianWwMode?: 'svg' | 'font';
      hylian64Mode?: 'svg' | 'font';
      chineseVariant?: 'classic' | 'samourai';
      chineseDigits?: boolean;
      chineseRotate90?: boolean;
      mapCipherMode?: 'svg' | 'text';
      verticalStyle?: 'courbes' | 'droit';
      verticalDirection?: 'bottom_up' | 'top_down' | 'rows_bottom_up';
      verticalRotationMode?: 'fixed_90' | 'random_letter' | 'random_free' | 'alternating_line';
      verticalVariableRotation?: boolean;
      verticalStrokeWidth?: number;
      verticalHandwritten?: number;
      verticalCurveRadius?: number;
      verticalWearGaps?: number;
      verticalMaxRows?: number | string;
      verticalRuledLines?: boolean;
      verticalMode?: 'svg' | 'font';
      wizpenCase?: 'lowercase' | 'uppercase' | 'preserve';
      wizpenSpacing?: 'compact' | 'expanded';
      wizpenMode?: 'svg' | 'font';
      baseVariant?: 'base64' | 'base32';
      t9WordSeparator?: 'zero' | 'slash';
      tapFormat?: 'dots' | 'numbers';
      faces?: number;
      rails?: number;
      period?: number;
      preserveSpaces?: boolean;
      affineA?: number;
      affineB?: number;
      showSvgLabels?: boolean;
      runesMode?: 'reversible' | 'phonetic';
      runeSeparator?: 'dot' | 'space';
      oghamMode?: 'reversible' | 'phonetic';
      oghamFeathers?: boolean;
      brailleNumericPrefix?: boolean;
      brailleFrenchAccents?: boolean;
      greekMode?: 'reversible' | 'phonetic';
      greekCase?: 'upper' | 'lower';
      greekFont?: 'ui' | 'serif' | 'mono';
      tengwarMode?: 'french_general' | 'sindarin' | 'quenya' | 'beleriand' | 'english';
      tengwarFont?: string;
      noirParlerMode?: 'black_speech' | 'black_speech_french';
      cirthMode?: 'angerthas_erebor' | 'angerthas_moria' | 'angerthas_daeron' | 'cirth_nurlam';
      cirthFont?: 'svg' | 'cirth_erebor' | 'cirth_erebor_1' | 'cirth_erebor_2' | 'angerthas' | 'constructium';
      cirthSeparator?: 'dot' | 'colon' | 'space';
      moonRuneMode?: 'hobbit_phonetic' | 'reversible';
      moonRunesFont?: 'babelstone_runic' | 'noto_runic' | 'system_mono';
      runesFont?: 'noto_runic' | 'babelstone_runic' | 'runic_alt' | 'system_mono';
      oghamFont?: 'noto_ogham' | 'system_mono';
      brailleFont?: 'noto_symbols2' | 'system_mono';
      cipherFont?: 'default' | 'mono' | 'sans' | 'serif';
      romanDigits?: boolean;
      decodeGuide?: 'none' | 'space' | 'underline' | 'dashed';
      transpositionMode?: 'word_reverse' | 'global_reverse' | 'pair_swap';
      routePattern?: 'columns' | 'snake' | 'diagonal' | 'spiral_cw' | 'snake_vert' | 'diag_tr';
      spiralMode?: 'inward' | 'outward';
      keyboardLayout?: 'azerty' | 'qwerty';
      pipeline?: string;
      bookText?: string;
      precision?: string;
      utmFormat?: 'mgrs' | 'utm';
      paceLengthCm?: number;
      walkSpeedKmh?: number;
      startTime?: string;
      refPoint?: string;
      pluginOptions?: Record<string, string | number | boolean>;
    })
  | (BlockCommonStyle & {
      id: string;
      type: 'gilwell';
      title: string;
      stageTag?: string;
      readingDirection: ReadingDirection;
      pageFormat?: 'infinite' | 'A4' | 'A4-landscape' | 'A5' | 'A5-landscape' | 'A6' | 'A3' | 'scout-pocket' | 'letter' | 'square-20';
      columnsPerPage?: number;
      autoFitColumns?: boolean;
      showColumnDividers?: boolean;
      margin?: number;
      wrapWidth?: number;
      avoidCenterAxisText?: boolean;
      numberingEnabled?: boolean;
      badgeShape?: 'none' | 'circle' | 'rounded' | 'square' | 'diamond' | 'hexagon';
      badgeFilled?: boolean;
      numberingFormat?: 'arabic' | 'alpha-upper' | 'alpha-lower' | 'roman';
      numberingPosition?: 'auto' | 'left' | 'right';
      numberingStartAt?: number;
      numberingPrefix?: string;
      numberingSuffix?: string;
      axisVisible?: boolean;
      axisLineStyle?: 'dashed' | 'dotted' | 'solid' | 'dash-dot' | 'long-dash' | 'double';
      nodeStyle?: 'circle' | 'ring' | 'diamond' | 'square' | 'none';
      nodeSize?: number;
      arrowLength?: number;
      flowConnectorEnabled?: boolean;
      flowConnectorShape?: 'stepped' | 'curved' | 'diagonal';
      flowConnectorLineStyle?: 'dashed' | 'dotted' | 'solid' | 'dash-dot' | 'long-dash';
      flowConnectorShowArrow?: boolean;
      flowConnectorShowLabel?: boolean;
      showNorth?: boolean;
      northLabel?: string;
      showStart?: boolean;
      startLabel?: string;
      subsequentStartMode?: 'repeat-start' | 'suite';
      suiteTemplate?: string;
      pageStartOverrides?: Record<string, string>;
      stepTextTemplate?: string;
      fontFamily?: string;
      fontSizeMode?: 'auto' | 'fixed';
      fontSizeBase?: number;
      steps: GilwellInputStep[];
    })
  | (BlockCommonStyle & {
      id: string;
      type: 'elevation';
      title: string;
      stageTag?: string;
      showMetrics?: boolean;
      points: ElevationPoint[];
    })
  | (BlockCommonStyle & {
      id: string;
      type: 'map_overview';
      title: string;
      stageTag?: string;
      showNorthArrow: boolean;
      showScale: boolean;
      emergencyContacts: string[];
      zoneNote: string;
    })
  | (BlockCommonStyle & {
      id: string;
      type: 'map_general';
      title: string;
      stageTag?: string;
      /**
       * Carte générale pleine largeur. Le cadrage est ajusté automatiquement
       * pour faire tenir tout l'itinéraire dans la page, sans contrainte
       * d'échelle stricte (contrairement aux extraits de carte du carnet).
       */
      mapPersist?: MapAppearance;
    })
  | (BlockCommonStyle & {
      id: string;
      type: 'map_print_zone';
      title: string;
      stageTag?: string;
      mapPersist?: MapAppearance;
    })
  | (BlockCommonStyle & {
      id: string;
      type: 'planned_stub';
      title: string;
      stageTag?: string;
      catalogId: string;
      sampleInput: string;
      notes: string;
    })
  | (BlockCommonStyle & {
      id: string;
      type: 'annexe';
      moduleId: ImplementedModuleId;
      collapsed?: boolean;
      pinned?: boolean;
      accentColor?: string;
      helpLevel?: AnnexeHelpLevel;
      showDigits?: boolean;
      showLetterTable?: boolean;
      showExplanation?: boolean;
      dotRadius?: number;
      skeletonWidth?: number;
      skeletonOpacity?: number;
      strokeWidth?: number;
      customLabels?: Record<string, string>;
      customColors?: Record<string, string>;
      bookText?: string;
    })
  | {
      id: string;
      type: 'page_break';
      stageTag?: string;
      textAlign?: 'left' | 'center' | 'right';
      textColor?: string;
      anchorSegmentIdx?: number | null;
    };

export type PageFormatId = 'A4' | 'A5' | 'A3' | 'letter';
export type PageOrientation = 'portrait' | 'landscape';
export type PageThemeMode = 'paper' | 'app';

export interface PageMarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PageHeaderFooterConfig {
  enabled: boolean;
  left: string;
  center: string;
  right: string;
  fontSizePt?: number;
  color?: string;
  showBorder?: boolean;
  showOnFirstPage?: boolean;
}

export interface CarnetPageLayout {
  mode: 'scroll' | 'page';
  format: PageFormatId;
  orientation: PageOrientation;
  marginsMm: PageMarginsMm;
  paperTheme: PageThemeMode;
  separatePages?: boolean;
  pageGapPx?: number;
  showPageNumbers?: boolean;
  showStageBadgesInExport?: boolean;
  header?: PageHeaderFooterConfig;
  footer?: PageHeaderFooterConfig;
  zoom?: number;
}

export const DEFAULT_PAGE_HEADER: PageHeaderFooterConfig = {
  enabled: false,
  left: '{{title}}',
  center: '',
  right: '{{date}}',
  fontSizePt: 8.5,
  color: '',
  showBorder: true,
  showOnFirstPage: false,
};

export const DEFAULT_PAGE_FOOTER: PageHeaderFooterConfig = {
  enabled: true,
  left: '',
  center: '{{page}} / {{pages}}',
  right: '',
  fontSizePt: 8.5,
  color: '',
  showBorder: false,
  showOnFirstPage: true,
};

export const DEFAULT_CARNET_PAGE_LAYOUT: CarnetPageLayout = {
  mode: 'page',
  format: 'A4',
  orientation: 'portrait',
  marginsMm: { top: 18, right: 18, bottom: 18, left: 18 },
  paperTheme: 'paper',
  separatePages: true,
  pageGapPx: 24,
  showPageNumbers: true,
  showStageBadgesInExport: false,
  header: DEFAULT_PAGE_HEADER,
  footer: DEFAULT_PAGE_FOOTER,
  zoom: 1,
};

/** Largeur minimale du viewport (px) pour proposer le mode « avec pages » par défaut. */
export const DEFAULT_PAGE_MODE_MIN_VIEWPORT_WIDTH = 900;
/** Largeur minimale de la zone de texte (px) pour que des pages A4 restent lisibles. */
export const DEFAULT_PAGE_MODE_MIN_PANE_WIDTH = 520;

/**
 * Mode d'affichage par défaut d'un carnet sans préférence explicite :
 * « avec pages » sur desktop quand la place disponible le permet,
 * flux continu sur mobile, petits écrans ou panneau trop étroit.
 */
export function resolveDefaultPageMode(
  viewportWidth?: number,
  paneWidth?: number,
): 'page' | 'scroll' {
  const vw = viewportWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
  if (!Number.isFinite(vw) || vw < DEFAULT_PAGE_MODE_MIN_VIEWPORT_WIDTH) return 'scroll';
  if (
    paneWidth != null &&
    Number.isFinite(paneWidth) &&
    paneWidth > 0 &&
    paneWidth < DEFAULT_PAGE_MODE_MIN_PANE_WIDTH
  ) {
    return 'scroll';
  }
  return 'page';
}

export interface CarnetDocument {
  title: string;
  subtitle?: string;
  vigenereKey?: string;
  enabledAnnexes?: string[];
  dismissedAnnexes?: string[];
  showAnnexesAtEnd?: boolean;
  annexeColorMode?: AnnexeColorMode;
  accentColor?: string;
  pageLayout?: CarnetPageLayout;
  blocks: CarnetBlock[];
}
