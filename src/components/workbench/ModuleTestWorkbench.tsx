import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Download, ExternalLink, Search } from 'lucide-react';
import {
  IMPLEMENTED_MODULES,
  decodeWithModule,
  encodeCistercian,
  encodeHybridSegments,
  encodeMayan,
  encodeWithModule,
  getCipherNature,
  getModuleSettingsSchema,
  isTengwarSvgFont,
  renderCirthSVG,
  renderCistercianGlyphSVGs,
  renderCistercianSequenceSVG,
  renderDancingMenSVG,
  renderDiceCipherSVG,
  renderDorabellaSVG,
  renderDrapeauxSVG,
  renderFontanaSVG,
  renderHexahueSVG,
  renderKlingonSVG,
  renderMandalorianSVG,
  renderAurebeshSVG,
  renderTradeCodeSVG,
  renderGnommishSVG,
  renderDeadspaceSVG,
  renderGerudoSVG,
  renderSheikahSVG,
  renderHylianBotwSVG,
  renderHylianSsSVG,
  renderHylianTpSVG,
  renderHylianWwSVG,
  renderHylian64SVG,
  renderCodeChinoisSVG,
  renderMapCipherSVG,
  renderCodageVerticalSVG,
  renderMaritimeFlagsSVG,
  renderMayanSequenceSVG,
  renderNoirParlerSVG,
  renderPigpenSVG,
  renderRosicrucienSVG,
  renderSceauTempliersSVG,
  renderSemaphoreSVG,
  renderTemplierSVG,
  renderTengwarSVG,
  renderWizpenSVG,
  getSennaarLanguageMeta,
  translateTextToSennaar,
  type EncodeOptions,
  type ImplementedModuleInfo,
  type ImplementedModuleId,
  type ModuleSettingsValues,
  type SennaarLanguageId,
} from '../../logic/ModuleEngine';
import {
  getCatalogLinksForModule,
  getModuleOrigin,
} from '../../modules/plannedCatalog';
import {
  NATURE_FILTERS,
  type NatureFilterId,
} from '../../logic/manifestAffinity';
import { buildOccurrenceAttrPatch, serializeAttrMap } from '../editor/MarkdownCipherRenderer';
import { RomanDigitText, resolveCipherFontCls } from '../editor/UnifiedCipherEditor';
import { SrModuleSettingsForm } from '../ui/ContextMenuLibrary';
import {
  copyPlainTextToClipboard,
  resolveClassicLatinCopyText,
  type CodeExportTarget,
} from '../../logic/codeExport';
import { CodeExportModal, HoverExportButton } from '../export/CodeExportModal';

interface ModuleTestWorkbenchProps {
  onSendToEditor: (
    moduleId: ImplementedModuleId,
    sampleText: string,
    vigenereKey: string,
  ) => void;
}

type OriginFilter = 'all' | 'new' | 'legacy';
type CapabilityFilter =
  | 'all'
  | 'alphabetic'
  | 'numeric'
  | 'alphanumeric'
  | 'symbolic_visual';

const NUMERIC_ONLY_MODULES = new Set<string>([
  'cistercien',
  'maya',
  'siyaq_numbers',
  'cesar_numerique',
  'substitution_mot_cle_10',
  'complement_a_9',
  'systeme_majeur',
  'chiffres_romains',
]);

const QUICK_START_MODULE_IDS = ['morse', 'vigenere', 'polybe', 'templier'];

// Mobile-only touch targets for the workbench card actions. Scoped here so the
// desktop layout (27px CTAs) stays untouched.
const WORKBENCH_MOBILE_CSS = `
@media (max-width: 640px) {
  .sr-workbench-card-actions {
    width: 100%;
    gap: 8px !important;
  }
  .sr-workbench-card-cta {
    min-height: 44px !important;
    height: auto !important;
    padding: 8px 12px !important;
    font-size: 12px !important;
    line-height: 1.2;
    flex: 1 1 auto;
  }
  .sr-workbench-chip-btn {
    min-height: 44px !important;
    height: auto !important;
    padding: 8px 10px !important;
    font-size: 12px !important;
  }
  .sr-workbench-card .sr-export-hover-btn {
    min-height: 44px;
    height: auto;
    padding: 8px 12px;
  }
}
`;

function CodageVerticalWorkbenchPreview({
  source,
  options,
}: {
  source: string;
  options: Parameters<typeof renderCodageVerticalSVG>[1];
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [widthPx, setWidthPx] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 40) {
        setWidthPx((prev) => (prev !== undefined && Math.abs(prev - w) < 2 ? prev : w));
      }
    };
    measure();
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    return () => ro?.disconnect();
  }, []);

  const svg = useMemo(
    () =>
      renderCodageVerticalSVG(source, {
        ...options,
        verticalMaxWidthPx: options.verticalMaxWidthPx ?? widthPx,
      }),
    [source, options, widthPx],
  );

  return (
    <div
      ref={hostRef}
      className="max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export default function ModuleTestWorkbench({ onSendToEditor }: ModuleTestWorkbenchProps) {
  const [textInput, setTextInput] = useState('RDV AU COL DE LA CROIX A 14H30');
  const [numericInput, setNumericInput] = useState('0 7 42 400 1420 1984');
  const [sennaarTextInput, setSennaarTextInput] = useState('Nous aimer musique');
  const [searchQuery, setSearchQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<OriginFilter>('all');
  const [natureFilter, setNatureFilter] = useState<NatureFilterId>('all');
  const [capFilter, setCapFilter] = useState<CapabilityFilter>('all');
  const [additionalTechniquePages, setAdditionalTechniquePages] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedTextId, setCopiedTextId] = useState<string | null>(null);
  const [exportTarget, setExportTarget] = useState<CodeExportTarget | null>(null);
  const [perModuleValues, setPerModuleValues] = useState<
    Record<string, ModuleSettingsValues>
  >({});

  const testModules = useMemo(
    () =>
      IMPLEMENTED_MODULES.filter(
        (m) =>
          !['gilwell', 'profil_altimetrique', 'apercu_carte', 'carte_simple'].includes(
            m.id,
          ),
      ),
    [],
  );

  const originCounts = useMemo(() => {
    const legacy = testModules.filter((m) => getModuleOrigin(m.id) === 'legacy').length;
    const newlyAdded = testModules.length - legacy;
    return { total: testModules.length, legacy, newlyAdded };
  }, [testModules]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return testModules.filter((m) => {
      const origin = getModuleOrigin(m.id);
      if (originFilter !== 'all' && origin !== originFilter) return false;
      if (natureFilter !== 'all' && getCipherNature(m.id) !== natureFilter) return false;
      if (capFilter !== 'all' && m.dataCapability !== capFilter) return false;
      if (q) {
        return (
          m.label.toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q) ||
          m.shortDesc.toLowerCase().includes(q) ||
          m.dataCapability.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [testModules, originFilter, natureFilter, capFilter, searchQuery]);

  const hasActiveTechniqueFilter =
    Boolean(searchQuery.trim()) ||
    originFilter !== 'all' ||
    natureFilter !== 'all' ||
    capFilter !== 'all';
  const orderedModules = useMemo(() => {
    if (hasActiveTechniqueFilter) return filteredModules;
    const quickStartModules = QUICK_START_MODULE_IDS
      .map((id) => filteredModules.find((mod) => mod.id === id))
      .filter((mod): mod is ImplementedModuleInfo => Boolean(mod));
    const quickStartIds = new Set(quickStartModules.map((mod) => mod.id));
    return [
      ...quickStartModules,
      ...filteredModules.filter((mod) => !quickStartIds.has(mod.id)),
    ];
  }, [filteredModules, hasActiveTechniqueFilter]);
  const initialTechniqueLimit = hasActiveTechniqueFilter ? 8 : 4;
  const visibleTechniqueLimit = initialTechniqueLimit + additionalTechniquePages * 8;
  const visibleModules = orderedModules.slice(0, visibleTechniqueLimit);

  const getModuleSettingsState = (moduleId: ImplementedModuleId): ModuleSettingsValues => {
    const schema = getModuleSettingsSchema(moduleId);
    const defaults: ModuleSettingsValues = {};
    for (const f of schema) {
      defaults[f.key] = f.defaultValue;
    }
    return { ...defaults, ...(perModuleValues[moduleId] || {}) };
  };

  const setModuleSettingsBatch = (
    moduleId: ImplementedModuleId,
    patch: Record<string, string | number | boolean>,
  ) => {
    setPerModuleValues((prev) => {
      const cur = prev[moduleId] || {};
      const next = { ...cur, ...patch };
      if (moduleId === 'morse') {
        if (patch.morseMode === 'unicode') {
          next.morseDot ??= '·';
          next.morseDash ??= '−';
        } else if (patch.morseMode === 'ascii') {
          next.morseDot ??= '.';
          next.morseDash ??= '-';
        } else if (
          (patch.morseDot !== undefined || patch.morseDash !== undefined) &&
          patch.morseMode === undefined
        ) {
          next.morseMode = 'custom';
        }
      }
      return { ...prev, [moduleId]: next };
    });
  };

  const setModuleSetting = (
    moduleId: ImplementedModuleId,
    key: string,
    value: string | number | boolean,
  ) => {
    setModuleSettingsBatch(moduleId, { [key]: value });
  };

  const toEncodeOptions = (
    _moduleId: ImplementedModuleId,
    vals: ModuleSettingsValues,
  ): EncodeOptions => ({
    ...vals,
    key: vals.key !== undefined ? String(vals.key) : undefined,
    offset: vals.offset !== undefined ? Number(vals.offset) : undefined,
    morseMode: vals.morseMode as EncodeOptions['morseMode'],
    morseSeparatorMode: vals.morseSeparatorMode as EncodeOptions['morseSeparatorMode'],
    morseDot: vals.morseDot !== undefined ? String(vals.morseDot) : undefined,
    morseDash: vals.morseDash !== undefined ? String(vals.morseDash) : undefined,
    morseLetterSep: vals.morseLetterSep !== undefined ? String(vals.morseLetterSep) : undefined,
    morseWordSep: vals.morseWordSep !== undefined ? String(vals.morseWordSep) : undefined,
    polybeVariant: vals.polybeVariant as EncodeOptions['polybeVariant'],
    maritimeMode: vals.maritimeMode as EncodeOptions['maritimeMode'],
    templierMode: vals.templierMode as EncodeOptions['templierMode'],
    drapeauxMode: vals.drapeauxMode as EncodeOptions['drapeauxMode'],
    semaphoreMode: vals.semaphoreMode as EncodeOptions['semaphoreMode'],
    semaphoreBase: vals.semaphoreBase as EncodeOptions['semaphoreBase'],
    semaphoreStyle: vals.semaphoreStyle as EncodeOptions['semaphoreStyle'],
    semaphoreNumeralMarkers:
      vals.semaphoreNumeralMarkers !== undefined
        ? Boolean(vals.semaphoreNumeralMarkers)
        : undefined,
    dancingMenMode: vals.dancingMenMode as EncodeOptions['dancingMenMode'],
    dancingMenFlagMode: vals.dancingMenFlagMode as EncodeOptions['dancingMenFlagMode'],
    diceCipherMode: vals.diceCipherMode as EncodeOptions['diceCipherMode'],
    diceKey: vals.diceKey !== undefined ? String(vals.diceKey) : undefined,
    diceRenderStyle: vals.diceRenderStyle as EncodeOptions['diceRenderStyle'],
    dorabellaMode: vals.dorabellaMode as EncodeOptions['dorabellaMode'],
    dorabellaVariant: vals.dorabellaVariant as EncodeOptions['dorabellaVariant'],
    dorabellaKey: vals.dorabellaKey !== undefined ? String(vals.dorabellaKey) : undefined,
    fontanaMode: vals.fontanaMode as EncodeOptions['fontanaMode'],
    fontanaLatinEquiv:
      vals.fontanaLatinEquiv !== undefined ? Boolean(vals.fontanaLatinEquiv) : undefined,
    mandalorianMode: vals.mandalorianMode as EncodeOptions['mandalorianMode'],
    hexahueMode: vals.hexahueMode as EncodeOptions['hexahueMode'],
    hexahueSpaceStyle: vals.hexahueSpaceStyle as EncodeOptions['hexahueSpaceStyle'],
    klingonMode: vals.klingonMode as EncodeOptions['klingonMode'],
    klingonStyle: vals.klingonStyle as EncodeOptions['klingonStyle'],
    aurebeshMode: vals.aurebeshMode as EncodeOptions['aurebeshMode'],
    aurebeshStyle: vals.aurebeshStyle as EncodeOptions['aurebeshStyle'],
    aurebeshDigraphs:
      vals.aurebeshDigraphs !== undefined ? Boolean(vals.aurebeshDigraphs) : undefined,
    tradeCodeMode: vals.tradeCodeMode as EncodeOptions['tradeCodeMode'],
    gnommishMode: vals.gnommishMode as EncodeOptions['gnommishMode'],
    deadspaceMode: vals.deadspaceMode as EncodeOptions['deadspaceMode'],
    gerudoMode: vals.gerudoMode as EncodeOptions['gerudoMode'],
    sheikahMode: vals.sheikahMode as EncodeOptions['sheikahMode'],
    sheikahStyle: vals.sheikahStyle as EncodeOptions['sheikahStyle'],
    hylianBotwMode: vals.hylianBotwMode as EncodeOptions['hylianBotwMode'],
    hylianSsMode: vals.hylianSsMode as EncodeOptions['hylianSsMode'],
    hylianTpMode: vals.hylianTpMode as EncodeOptions['hylianTpMode'],
    hylianTpStyle: vals.hylianTpStyle as EncodeOptions['hylianTpStyle'],
    hylianWwMode: vals.hylianWwMode as EncodeOptions['hylianWwMode'],
    hylian64Mode: vals.hylian64Mode as EncodeOptions['hylian64Mode'],
    chineseVariant: vals.chineseVariant as EncodeOptions['chineseVariant'],
    chineseDigits: vals.chineseDigits !== undefined ? Boolean(vals.chineseDigits) : undefined,
    chineseRotate90:
      vals.chineseRotate90 !== undefined ? Boolean(vals.chineseRotate90) : undefined,
    mapCipherMode: vals.mapCipherMode as EncodeOptions['mapCipherMode'],
    verticalStyle: vals.verticalStyle as EncodeOptions['verticalStyle'],
    verticalDirection: vals.verticalDirection as EncodeOptions['verticalDirection'],
    verticalRotationMode: vals.verticalRotationMode as EncodeOptions['verticalRotationMode'],
    verticalVariableRotation:
      vals.verticalVariableRotation !== undefined
        ? Boolean(vals.verticalVariableRotation)
        : undefined,
    verticalStrokeWidth:
      vals.verticalStrokeWidth !== undefined ? Number(vals.verticalStrokeWidth) : undefined,
    verticalHandwritten:
      vals.verticalHandwritten !== undefined ? Number(vals.verticalHandwritten) : undefined,
    verticalCurveRadius:
      vals.verticalCurveRadius !== undefined ? Number(vals.verticalCurveRadius) : undefined,
    verticalWearGaps:
      vals.verticalWearGaps !== undefined ? Number(vals.verticalWearGaps) : undefined,
    verticalMaxRows:
      vals.verticalMaxRows !== undefined ? Number(vals.verticalMaxRows) || 0 : undefined,
    verticalRuledLines:
      vals.verticalRuledLines !== undefined ? Boolean(vals.verticalRuledLines) : undefined,
    verticalMode: vals.verticalMode as EncodeOptions['verticalMode'],
    wizpenCase: vals.wizpenCase as EncodeOptions['wizpenCase'],
    wizpenSpacing: vals.wizpenSpacing as EncodeOptions['wizpenSpacing'],
    wizpenMode: vals.wizpenMode as EncodeOptions['wizpenMode'],
    variant: vals.variant as EncodeOptions['variant'],
    t9WordSeparator: vals.t9WordSeparator as EncodeOptions['t9WordSeparator'],
    tapFormat: vals.tapFormat as EncodeOptions['tapFormat'],
    faces: vals.faces !== undefined ? Number(vals.faces) : undefined,
    rails: vals.rails !== undefined ? Number(vals.rails) : undefined,
    period: vals.period !== undefined ? Number(vals.period) : undefined,
    preserveSpaces: vals.preserveSpaces !== undefined ? Boolean(vals.preserveSpaces) : undefined,
    affineA: vals.affineA !== undefined ? Number(vals.affineA) : undefined,
    affineB: vals.affineB !== undefined ? Number(vals.affineB) : undefined,
    showSvgLabels: vals.showSvgLabels !== undefined ? Boolean(vals.showSvgLabels) : undefined,
    runesMode: vals.runesMode as EncodeOptions['runesMode'],
    runesFont: vals.runesFont as EncodeOptions['runesFont'],
    runeSeparator: vals.runeSeparator as EncodeOptions['runeSeparator'],
    oghamMode: vals.oghamMode as EncodeOptions['oghamMode'],
    oghamFont: vals.oghamFont as EncodeOptions['oghamFont'],
    oghamFeathers: vals.oghamFeathers !== undefined ? Boolean(vals.oghamFeathers) : undefined,
    brailleFont: vals.brailleFont as EncodeOptions['brailleFont'],
    brailleNumericPrefix:
      vals.brailleNumericPrefix !== undefined ? Boolean(vals.brailleNumericPrefix) : undefined,
    brailleFrenchAccents:
      vals.brailleFrenchAccents !== undefined ? Boolean(vals.brailleFrenchAccents) : undefined,
    greekMode: vals.greekMode as EncodeOptions['greekMode'],
    greekCase: vals.greekCase as EncodeOptions['greekCase'],
    greekFont: vals.greekFont as EncodeOptions['greekFont'],
    tengwarMode: vals.tengwarMode as EncodeOptions['tengwarMode'],
    tengwarFont: vals.tengwarFont as EncodeOptions['tengwarFont'],
    noirParlerMode: vals.noirParlerMode as EncodeOptions['noirParlerMode'],
    cirthMode: vals.cirthMode as EncodeOptions['cirthMode'],
    cirthFont: vals.cirthFont as EncodeOptions['cirthFont'],
    cirthSeparator: vals.cirthSeparator as EncodeOptions['cirthSeparator'],
    moonRuneMode: vals.moonRuneMode as EncodeOptions['moonRuneMode'],
    moonRunesFont: vals.moonRunesFont as EncodeOptions['moonRunesFont'],
    cipherFont: vals.cipherFont as EncodeOptions['cipherFont'],
    romanDigits: vals.romanDigits !== undefined ? Boolean(vals.romanDigits) : undefined,
    complementModuleId: vals.complementModuleId ? String(vals.complementModuleId) : undefined,
    decodeGuide: (vals.decodeGuide as EncodeOptions['decodeGuide']) ?? 'none',
    transpositionMode: vals.transpositionMode as EncodeOptions['transpositionMode'],
    routePattern: vals.routePattern as EncodeOptions['routePattern'],
    spiralMode: vals.spiralMode as EncodeOptions['spiralMode'],
    keyboardLayout: vals.keyboardLayout as EncodeOptions['keyboardLayout'],
    pipeline: vals.pipeline !== undefined ? String(vals.pipeline) : undefined,
    bookText: vals.bookText !== undefined ? String(vals.bookText) : undefined,
    precision: vals.precision !== undefined ? String(vals.precision) : undefined,
    utmFormat: vals.utmFormat as EncodeOptions['utmFormat'],
    paceLengthCm: vals.paceLengthCm !== undefined ? Number(vals.paceLengthCm) : undefined,
    walkSpeedKmh: vals.walkSpeedKmh !== undefined ? Number(vals.walkSpeedKmh) : undefined,
    startTime: vals.startTime !== undefined ? String(vals.startTime) : undefined,
    refPoint: vals.refPoint !== undefined ? String(vals.refPoint) : undefined,
  });

  const cistercianRes = useMemo(() => {
    const vals = perModuleValues.cistercien || {};
    const showLabels = vals.showSvgLabels !== undefined ? Boolean(vals.showSvgLabels) : true;
    const res = encodeCistercian(numericInput);
    const values = res.glyphs.map((g) => g.value);
    const svg = renderCistercianSequenceSVG(values, { showLabels });
    const svgItems = renderCistercianGlyphSVGs(values, { showLabels });
    return { ...res, svg, svgItems };
  }, [numericInput, perModuleValues.cistercien]);

  const mayanRes = useMemo(() => {
    const vals = perModuleValues.maya || {};
    const showLabels = vals.showSvgLabels !== undefined ? Boolean(vals.showSvgLabels) : true;
    const res = encodeMayan(numericInput);
    const values = res.numbers.map((n) => n.value);
    const svg = renderMayanSequenceSVG(values, { showLabels });
    const svgItems = (values.length > 0 ? values : [0]).map((v) => ({
      value: v,
      svg: renderMayanSequenceSVG([v], { showLabels }),
    }));
    return { ...res, svg, svgItems };
  }, [numericInput, perModuleValues.maya]);

  const handleCopy = (id: string, value: string) => {
    void copyPlainTextToClipboard(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleCopyClassicText = async (id: string, value: string) => {
    const ok = await copyPlainTextToClipboard(value);
    if (ok) {
      setCopiedTextId(id);
      setTimeout(() => setCopiedTextId(null), 1500);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <style>{WORKBENCH_MOBILE_CSS}</style>
      {/* 1 · Message */}
      <div className="sr-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Un seul point d’entrée; l’entrée numérique reste disponible au besoin. */}
        <div>
          <label htmlFor="workbench-message-input" className="lbl" style={{ display: 'block' }}>
            Message à chiffrer
          </label>
          <input
            id="workbench-message-input"
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            className="sr-input w-full font-mono"
          />
          <details style={{ marginTop: '10px' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '12px' }}>
              Saisir une suite de nombres
            </summary>
            <label htmlFor="workbench-numeric-input" className="lbl" style={{ display: 'block', marginTop: '8px' }}>
              Nombres à chiffrer
            </label>
            <input
              id="workbench-numeric-input"
              type="text"
              value={numericInput}
              onChange={(e) => setNumericInput(e.target.value)}
              className="sr-input w-full font-mono tabular-nums"
            />
          </details>
        </div>
      </div>

      <div className="sr-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Choisir une technique
            </h2>
          </div>

        </div>

        {/* Search + Origin + Capability filters */}
        <div
          className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-4"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="sr-chip-tabs" role="group" aria-label="Nature du code">
              {NATURE_FILTERS.map((nf) => (
                <button
                  key={nf.id}
                  type="button"
                  data-active={natureFilter === nf.id}
                  aria-pressed={natureFilter === nf.id}
                  onClick={() => {
                    setNatureFilter(nf.id);
                    setAdditionalTechniquePages(0);
                  }}
                  className="sr-chip-tab"
                >
                  {nf.id === 'all'
                    ? 'Tous'
                    : nf.id === 'algorithmic'
                      ? 'Lettres & nombres'
                      : 'Symboles & alphabets'}
                </button>
              ))}
            </div>

            <details>
              <summary style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '12px' }}>
                Filtres avancés
              </summary>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                <div className="sr-chip-tabs" role="group" aria-label="Origine">
                  {(
                    [
                      { id: 'all', label: 'Tous' },
                      { id: 'new', label: 'Récents' },
                      { id: 'legacy', label: 'Classiques' },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      data-active={originFilter === o.id}
                      aria-pressed={originFilter === o.id}
                      onClick={() => {
                        setOriginFilter(o.id);
                        setAdditionalTechniquePages(0);
                      }}
                      className="sr-chip-tab"
                    >
                      {o.label}
                    </button>
                  ))}
                </div>

                <div className="sr-chip-tabs" role="group" aria-label="Capacité des données">
                  {(
                    [
                      { id: 'all', label: 'Toutes capacités' },
                      { id: 'alphabetic', label: 'Lettres' },
                      { id: 'numeric', label: 'Nombres' },
                      { id: 'alphanumeric', label: 'Lettres et nombres' },
                      { id: 'symbolic_visual', label: 'Symboles et alphabets visuels' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      data-active={capFilter === c.id}
                      aria-pressed={capFilter === c.id}
                      onClick={() => {
                        setCapFilter(c.id);
                        setAdditionalTechniquePages(0);
                      }}
                      className="sr-chip-tab"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </details>
          </div>

          <div className="search-bar" style={{ maxWidth: '280px' }}>
            <Search size={14} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
            <input
              type="text"
              aria-label="Rechercher un code"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setAdditionalTechniquePages(0);
              }}
              placeholder="Rechercher un code…"
            />
          </div>
        </div>
      </div>

      {/* Live Output Matrix */}
      {visibleModules.length === 0 ? (
        <div className="sr-card" style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Aucun code ne correspond à votre recherche.
        </div>
      ) : (
        <>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleModules.map((mod) => {
            const schema = getModuleSettingsSchema(mod.id);
            const vals = getModuleSettingsState(mod.id);
            const opts = toEncodeOptions(mod.id, vals);
            const isNumericOnly =
              NUMERIC_ONLY_MODULES.has(mod.id) || mod.dataCapability === 'numeric';
            const isSennaar = mod.id === 'langues_sennaar';
            const source = isSennaar
              ? sennaarTextInput
              : isNumericOnly && !opts.complementModuleId
                ? numericInput
                : textInput;
            const sennaarLangId =
              ((vals.sennaarLanguage as SennaarLanguageId) || 'devotees') as SennaarLanguageId;
            const sennaarMeta = isSennaar ? getSennaarLanguageMeta(sennaarLangId) : null;
            const sennaarTranslation = isSennaar
              ? translateTextToSennaar(source, sennaarLangId, {
                  grammarMode:
                    (vals.sennaarGrammarMode as 'authentic' | 'literal') ?? 'authentic',
                  ignoreArticles:
                    vals.sennaarIgnoreArticles !== undefined
                      ? Boolean(vals.sennaarIgnoreArticles)
                      : true,
                })
              : null;
            const hybrid = encodeHybridSegments(mod.id, opts.complementModuleId, source, opts);
            const encoded = hybrid.textOutput;
            const decoded =
              mod.supportsDecode && !hybrid.isHybrid
                ? decodeWithModule(mod.id, encoded, opts)
                : null;
            const origin = getModuleOrigin(mod.id);
            const links = getCatalogLinksForModule(mod.id);
            const modVigKey = mod.id === 'vigenere' ? String(vals.key || 'MOUSTACHE') : '';
            const guideMode = (vals.decodeGuide as EncodeOptions['decodeGuide']) ?? 'none';
            const textGuideClass = guideMode !== 'none' ? ` sr-decode-${guideMode}` : '';
            const svgGuideClass = guideMode !== 'none' ? ` sr-decode-svg-row-${guideMode}` : '';
            const hasAccordions = new Set(schema.map((f) => f.group || 'Général')).size >= 2;
            const cardExportTarget: CodeExportTarget | null = source.trim()
              ? {
                  kind: 'cipher',
                  title: mod.label,
                  filenameBase: mod.id,
                  moduleId: mod.id,
                  complementModuleId: opts.complementModuleId,
                  clearText: source,
                  encodeOpts: opts,
                }
              : null;
            const cardClassicLatinText = resolveClassicLatinCopyText(cardExportTarget);
            const nonDefaultPatch: Record<string, string | number | boolean> = {};
            for (const f of schema) {
              const curVal = vals[f.key];
              if (curVal === undefined) continue;
              if (f.key === 'key' && mod.id === 'vigenere') {
                nonDefaultPatch.key = String(curVal || 'MOUSTACHE');
                continue;
              }
              if (curVal !== f.defaultValue) {
                nonDefaultPatch[f.key] = curVal;
              }
            }
            if (mod.id === 'morse') {
              if (opts.morseDot === '.' || opts.morseDot === '·') delete nonDefaultPatch.morseDot;
              if (opts.morseDash === '-' || opts.morseDash === '−') delete nonDefaultPatch.morseDash;
            }
            const extraAttrs = serializeAttrMap(buildOccurrenceAttrPatch(nonDefaultPatch));
            const tagSnippet = extraAttrs
              ? `[${mod.id} ${extraAttrs}]${source}[/${mod.id}]`
              : `[${mod.id}]${source}[/${mod.id}]`;

            return (
              <div
                key={mod.id}
                className="sr-card sr-card-hover sr-workbench-card"
                style={{
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div style={{ minWidth: 0 }}>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h2 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {mod.label}
                        </h2>
                        {origin === 'new' && (
                          <span
                            style={{
                              fontSize: '11.5px',
                              fontWeight: 500,
                              color: 'var(--semantic-green)',
                            }}
                          >
                            Nouveau
                          </span>
                        )}
                      </div>
                      <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {mod.shortDesc}
                      </p>
                    </div>

                    <div className="sr-workbench-card-actions flex flex-wrap items-center gap-1.5 sm:justify-end">
                      {cardExportTarget && (
                        <button
                          type="button"
                          onClick={() => setExportTarget(cardExportTarget)}
                          className="sr-btn-primary sr-workbench-card-cta"
                          style={{ height: '27px', padding: '0 10px', fontSize: '11.5px' }}
                          title="Exporter en SVG ou PNG (fond, proportions, espacements…)"
                        >
                          <Download size={12} />
                          <span>Exporter SVG / PNG</span>
                        </button>
                      )}
                      {cardClassicLatinText && (
                        <button
                          type="button"
                          onClick={() => handleCopyClassicText(mod.id, cardClassicLatinText)}
                          className="sr-btn-secondary sr-workbench-card-cta"
                          style={{ height: '27px', padding: '0 9px', fontSize: '11.5px' }}
                          title="Copier le texte encodé (alphabet latin classique)"
                        >
                          {copiedTextId === mod.id ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copiedTextId === mod.id ? 'Copié' : 'Copier'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopy(mod.id, tagSnippet)}
                        className="sr-btn-secondary sr-workbench-card-cta"
                        style={{ height: '27px', padding: '0 9px', fontSize: '11.5px' }}
                        title="Copier la balise Markdown"
                      >
                        {copiedId === mod.id ? <Check size={12} /> : <Copy size={12} />}
                        <span>Balise</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendToEditor(mod.id, source, modVigKey)}
                        className="sr-btn-secondary sr-workbench-card-cta"
                        style={{ height: '27px', padding: '0 9px', fontSize: '11.5px' }}
                        title="Insérer ce code dans le carnet (facultatif)"
                      >
                        <span>Insérer au carnet</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Declarative per-module settings rendered automatically from module schema */}
                  {schema.length > 0 && (
                    hasAccordions ? (
                      <SrModuleSettingsForm
                        schema={schema}
                        values={vals}
                        onChange={(k, v) => setModuleSetting(mod.id, k, v)}
                        onBatchChange={(patch) => setModuleSettingsBatch(mod.id, patch)}
                        compact
                      />
                    ) : (
                      <div
                        style={{
                          padding: '8px 10px',
                          borderRadius: '8px',
                          background: 'var(--bg-dark)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <SrModuleSettingsForm
                          schema={schema}
                          values={vals}
                          onChange={(k, v) => setModuleSetting(mod.id, k, v)}
                          onBatchChange={(patch) => setModuleSettingsBatch(mod.id, patch)}
                          compact
                        />
                      </div>
                    )
                  )}

                  {isSennaar && sennaarMeta && sennaarTranslation && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: 'var(--bg-dark)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          fontSize: '11.5px',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <span>
                          Lexique fermé ({sennaarMeta.words.length} concepts, pas un alphabet A–Z) ·{' '}
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {sennaarTranslation.recognizedCount}/{sennaarTranslation.totalInputWords}
                          </strong>{' '}
                          mots reconnus
                          {sennaarTranslation.unknownWords.length > 0 && (
                            <> · hors lexique : {sennaarTranslation.unknownWords.join(', ')}</>
                          )}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={sennaarTextInput}
                        onChange={(e) => setSennaarTextInput(e.target.value)}
                        placeholder="Phrase de test Sennaar (ex. Nous aimer musique)…"
                        className="sr-input w-full"
                        style={{ fontSize: '12px', padding: '5px 8px' }}
                      />
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {sennaarMeta.examples.map((ex) => (
                          <button
                            key={ex.input}
                            type="button"
                            onClick={() => setSennaarTextInput(ex.input)}
                            className="sr-btn-ghost sr-workbench-chip-btn"
                            style={{
                              height: '22px',
                              fontSize: '11px',
                              padding: '0 7px',
                              border: '1px solid var(--border-subtle)',
                            }}
                            title={`${ex.fr} (${ex.gloss})`}
                          >
                            {ex.input}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Output Surface */}
                  <div
                    className={cardExportTarget ? 'sr-export-hover-wrap' : undefined}
                    style={{
                      position: 'relative',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      background: 'var(--bg-dark)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    {hybrid.isHybrid ? (
                      <div className={`flex flex-wrap items-center gap-1.5${svgGuideClass}`} style={{ color: 'var(--text-primary)' }}>
                        {hybrid.segments.map((seg, sIdx) => (
                          <Fragment key={sIdx}>
                            <span className="inline-flex flex-wrap items-end gap-2 max-w-full">
                              {seg.leadingSpace && !seg.leadingSpace.includes('\n') ? seg.leadingSpace : null}
                              {seg.svgItems && seg.svgItems.length > 0 ? (
                                seg.svgItems.map((itemSvg, gIdx) => (
                                  <span
                                    key={gIdx}
                                    className="inline-flex items-center align-middle max-w-full [&>svg]:max-w-full [&>svg]:h-auto"
                                    dangerouslySetInnerHTML={{ __html: itemSvg }}
                                  />
                                ))
                              ) : seg.svg ? (
                                <span
                                  className="inline-flex items-center align-middle max-w-full [&>svg]:max-w-full [&>svg]:h-auto"
                                  dangerouslySetInnerHTML={{ __html: seg.svg }}
                                />
                              ) : (
                                <span
                                  className={`${resolveCipherFontCls(seg.moduleId, opts)}${textGuideClass}`}
                                >
                                  <RomanDigitText text={seg.text} />
                                </span>
                              )}
                              {seg.trailingSpace && !seg.trailingSpace.includes('\n') ? seg.trailingSpace : null}
                            </span>
                            {(seg.leadingSpace?.includes('\n') || seg.trailingSpace?.includes('\n')) && (
                              <span className="sr-decode-row-break" aria-hidden="true" />
                            )}
                          </Fragment>
                        ))}
                      </div>
                    ) : mod.id === 'cistercien' ? (
                      <>
                        <div
                          className={`font-cistercien break-words${textGuideClass}`}
                          style={{ color: 'var(--text-primary)', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                        >
                          {cistercianRes.font_text}
                        </div>
                        <div
                          className={`flex flex-wrap items-end gap-x-2.5 gap-y-2${svgGuideClass}`}
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {cistercianRes.svgItems.map((item, idx) => (
                            <span
                              key={`${item.value}-${idx}`}
                              className="inline-flex items-center"
                              dangerouslySetInnerHTML={{ __html: item.svg }}
                            />
                          ))}
                        </div>
                      </>
                    ) : mod.id === 'maya' ? (
                      <>
                        <div
                          className={`font-maya break-words${textGuideClass}`}
                          style={{ color: 'var(--text-primary)', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                        >
                          {mayanRes.font_text}
                        </div>
                        <div
                          className={`flex flex-wrap items-end gap-x-2.5 gap-y-2${svgGuideClass}`}
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {mayanRes.svgItems.map((item, idx) => (
                            <span
                              key={`${item.value}-${idx}`}
                              className="inline-flex items-center"
                              dangerouslySetInnerHTML={{ __html: item.svg }}
                            />
                          ))}
                        </div>
                      </>
                    ) : mod.id === 'maritime' && (vals.maritimeMode ?? 'svg') === 'svg' ? (
                      <>
                        <div
                          className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                          dangerouslySetInnerHTML={{
                            __html: renderMaritimeFlagsSVG(source, {
                              showLabels: Boolean(vals.showSvgLabels),
                            }),
                          }}
                        />
                        <div
                          style={{
                            fontSize: '11.5px',
                            color: 'var(--text-secondary)',
                            paddingTop: '6px',
                            borderTop: '1px solid var(--border-subtle)',
                          }}
                        >
                          OTAN : {encodeWithModule('maritime', source, { maritimeMode: 'nato' })}
                        </div>
                      </>
                    ) : mod.id === 'templier' && (vals.templierMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderTemplierSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                            romanDigits: Boolean(vals.romanDigits),
                          }),
                        }}
                      />
                    ) : mod.id === 'sceau_templiers' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderSceauTempliersSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'pigpen' && (vals.pigpenMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderPigpenSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'rosicrucien' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderRosicrucienSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'wizpen' && (vals.wizpenMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderWizpenSVG(source, {
                            caseMode: (vals.wizpenCase as EncodeOptions['wizpenCase']) ?? 'lowercase',
                            spacing: (vals.wizpenSpacing as EncodeOptions['wizpenSpacing']) ?? 'compact',
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'tengwar' &&
                      isTengwarSvgFont((vals.tengwarFont as EncodeOptions['tengwarFont']) ?? 'svg') ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderTengwarSVG(source, {
                            mode: (vals.tengwarMode as EncodeOptions['tengwarMode']) ?? 'french_general',
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'noir_parler' &&
                      isTengwarSvgFont((vals.tengwarFont as EncodeOptions['tengwarFont']) ?? 'svg_ring') ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderNoirParlerSVG(source, {
                            mode: (vals.noirParlerMode as EncodeOptions['noirParlerMode']) ?? 'black_speech',
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'cirth' && (vals.cirthFont ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderCirthSVG(source, {
                            mode: (vals.cirthMode as EncodeOptions['cirthMode']) ?? 'angerthas_erebor',
                            separator: (vals.cirthSeparator as EncodeOptions['cirthSeparator']) ?? 'dot',
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'drapeaux' && (vals.drapeauxMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderDrapeauxSVG(source),
                        }}
                      />
                    ) : mod.id === 'semaphore' && (vals.semaphoreMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderSemaphoreSVG(source, {
                            base: (vals.semaphoreBase as EncodeOptions['semaphoreBase']) ?? 'person',
                            style: (vals.semaphoreStyle as EncodeOptions['semaphoreStyle']) ?? 'regular',
                            numeralMarkers:
                              vals.semaphoreNumeralMarkers !== undefined
                                ? Boolean(vals.semaphoreNumeralMarkers)
                                : true,
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'dancing_men' && (vals.dancingMenMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderDancingMenSVG(source, {
                            flagMode:
                              (vals.dancingMenFlagMode as EncodeOptions['dancingMenFlagMode']) ??
                              'word_end',
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'dice_cipher' && (vals.diceRenderStyle ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderDiceCipherSVG(source, {
                            diceCipherMode:
                              (vals.diceCipherMode as EncodeOptions['diceCipherMode']) ??
                              'origin_single',
                            diceKey: String(vals.diceKey ?? '1,1,1,1,1'),
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'dorabella' && (vals.dorabellaMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderDorabellaSVG(source, {
                            dorabellaVariant:
                              (vals.dorabellaVariant as EncodeOptions['dorabellaVariant']) ??
                              'direct',
                            dorabellaKey: String(vals.dorabellaKey ?? 'DORABELLA'),
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'fontana_cipher' && (vals.fontanaMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderFontanaSVG(source, {
                            fontanaLatinEquiv:
                              vals.fontanaLatinEquiv !== undefined
                                ? Boolean(vals.fontanaLatinEquiv)
                                : true,
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'mandalorian_mandoa' && (vals.mandalorianMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderMandalorianSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'hexahue' && (vals.hexahueMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderHexahueSVG(source, {
                            hexahueSpaceStyle:
                              (vals.hexahueSpaceStyle as EncodeOptions['hexahueSpaceStyle']) ??
                              'black',
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'klingon_piqad' && (vals.klingonMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderKlingonSVG(source, {
                            klingonStyle:
                              (vals.klingonStyle as EncodeOptions['klingonStyle']) ?? 'hasta',
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'aurebesh' && (vals.aurebeshMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderAurebeshSVG(source, {
                            aurebeshStyle:
                              (vals.aurebeshStyle as EncodeOptions['aurebeshStyle']) ?? 'standard',
                            aurebeshDigraphs:
                              vals.aurebeshDigraphs !== undefined
                                ? Boolean(vals.aurebeshDigraphs)
                                : true,
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'star_wars_trade_code' &&
                      (vals.tradeCodeMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderTradeCodeSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'gnommish' && (vals.gnommishMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderGnommishSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'deadspace' && (vals.deadspaceMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderDeadspaceSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'gerudo' && (vals.gerudoMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderGerudoSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'sheikah_botw' && (vals.sheikahMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderSheikahSVG(source, {
                            sheikahStyle:
                              (vals.sheikahStyle as EncodeOptions['sheikahStyle']) ?? 'regular',
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'hylian_botw' && (vals.hylianBotwMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderHylianBotwSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'hylian_ss' && (vals.hylianSsMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderHylianSsSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'hylian_tp' && (vals.hylianTpMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderHylianTpSVG(source, {
                            hylianTpStyle:
                              (vals.hylianTpStyle as EncodeOptions['hylianTpStyle']) ?? 'gcn_regular',
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'hylian_ww' && (vals.hylianWwMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderHylianWwSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'hylian_64' && (vals.hylian64Mode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderHylian64SVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'code_chinois' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderCodeChinoisSVG(source, {
                            chineseVariant:
                              (vals.chineseVariant as EncodeOptions['chineseVariant']) ??
                              'classic',
                            chineseDigits: Boolean(vals.chineseDigits),
                            chineseRotate90: Boolean(vals.chineseRotate90),
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'map_cipher' && (vals.mapCipherMode ?? 'svg') === 'svg' ? (
                      <div
                        className={`max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto${svgGuideClass}`}
                        dangerouslySetInnerHTML={{
                          __html: renderMapCipherSVG(source, {
                            showLabels: Boolean(vals.showSvgLabels),
                          }),
                        }}
                      />
                    ) : mod.id === 'codage_vertical' && (vals.verticalMode ?? 'svg') === 'svg' ? (
                      <CodageVerticalWorkbenchPreview
                        source={source}
                        options={{
                          verticalStyle:
                            (vals.verticalStyle as EncodeOptions['verticalStyle']) ?? 'courbes',
                          verticalDirection:
                            (vals.verticalDirection as EncodeOptions['verticalDirection']) ??
                            'rows_bottom_up',
                          verticalRotationMode:
                            (vals.verticalRotationMode as EncodeOptions['verticalRotationMode']) ??
                            'fixed_90',
                          verticalVariableRotation:
                            vals.verticalVariableRotation !== undefined
                              ? Boolean(vals.verticalVariableRotation)
                              : undefined,
                          verticalStrokeWidth:
                            vals.verticalStrokeWidth !== undefined
                              ? Number(vals.verticalStrokeWidth)
                              : 1.8,
                          verticalHandwritten:
                            vals.verticalHandwritten !== undefined
                              ? Number(vals.verticalHandwritten)
                              : 65,
                          verticalCurveRadius:
                            vals.verticalCurveRadius !== undefined
                              ? Number(vals.verticalCurveRadius)
                              : 75,
                          verticalWearGaps:
                            vals.verticalWearGaps !== undefined
                              ? Number(vals.verticalWearGaps)
                              : 35,
                          verticalMaxRows: vals.verticalMaxRows ?? 0,
                          verticalRuledLines:
                            vals.verticalRuledLines !== undefined
                              ? Boolean(vals.verticalRuledLines)
                              : false,
                          decodeGuide: guideMode,
                          showLabels: Boolean(vals.showSvgLabels),
                        }}
                      />
                    ) : hybrid.hasSvg ? (
                      <div
                        className={`flex flex-wrap items-center gap-1.5${svgGuideClass}`}
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {hybrid.segments.map((seg, sIdx) => (
                          <Fragment key={sIdx}>
                            <span className="inline-flex flex-wrap items-end gap-2 max-w-full">
                              {seg.leadingSpace && !seg.leadingSpace.includes('\n') ? seg.leadingSpace : null}
                              {seg.svgItems && seg.svgItems.length > 0 ? (
                                seg.svgItems.map((itemSvg, gIdx) => (
                                  <span
                                    key={gIdx}
                                    className="inline-flex items-center align-middle max-w-full [&>svg]:max-w-full [&>svg]:h-auto"
                                    dangerouslySetInnerHTML={{ __html: itemSvg }}
                                  />
                                ))
                              ) : seg.svg ? (
                                <span
                                  className="inline-flex items-center align-middle max-w-full [&>svg]:max-w-full [&>svg]:h-auto"
                                  dangerouslySetInnerHTML={{ __html: seg.svg }}
                                />
                              ) : (
                                <span
                                  className={`${resolveCipherFontCls(seg.moduleId, opts)}${textGuideClass}`}
                                >
                                  <RomanDigitText text={seg.text} />
                                </span>
                              )}
                              {seg.trailingSpace && !seg.trailingSpace.includes('\n') ? seg.trailingSpace : null}
                            </span>
                            {(seg.leadingSpace?.includes('\n') || seg.trailingSpace?.includes('\n')) && (
                              <span className="sr-decode-row-break" aria-hidden="true" />
                            )}
                          </Fragment>
                        ))}
                      </div>
                    ) : (
                      <>
                        <div
                          className={`break-words ${resolveCipherFontCls(mod.id, opts)}${textGuideClass}`}
                          style={{ color: 'var(--text-primary)' }}
                        >
                          <RomanDigitText text={encoded} />
                        </div>
                        {mod.id === 'morse' && (
                          <div
                            className="font-mono"
                            style={{
                              fontSize: '11.5px',
                              color: 'var(--text-secondary)',
                              paddingTop: '6px',
                              borderTop: '1px solid var(--border-subtle)',
                            }}
                          >
                            {vals.morseMode === 'ascii'
                              ? `Unicode : ${encodeWithModule('morse', source, {
                                  morseMode: 'unicode',
                                  morseSeparatorMode: opts.morseSeparatorMode,
                                  morseLetterSep: opts.morseLetterSep,
                                  morseWordSep: opts.morseWordSep,
                                })}`
                              : `ASCII : ${encodeWithModule('morse', source, {
                                  morseMode: 'ascii',
                                  morseSeparatorMode: opts.morseSeparatorMode,
                                  morseLetterSep: opts.morseLetterSep,
                                  morseWordSep: opts.morseWordSep,
                                })}`}
                          </div>
                        )}
                        {mod.id === 'maritime' && (
                          <div
                            style={{
                              fontSize: '11.5px',
                              color: 'var(--text-secondary)',
                              paddingTop: '6px',
                              borderTop: '1px solid var(--border-subtle)',
                            }}
                          >
                            OTAN : {encodeWithModule('maritime', source, { maritimeMode: 'nato' })}
                          </div>
                        )}
                      </>
                    )}
                    {cardExportTarget && (
                      <HoverExportButton
                        copyText={cardClassicLatinText}
                        onClick={() => setExportTarget(cardExportTarget)}
                        label="Exporter"
                        title="Exporter en SVG ou PNG (fond, proportions, espacements…)"
                      />
                    )}
                  </div>

                  {decoded !== null && (
                    <div className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                      Décodage vérifié → <span style={{ color: 'var(--semantic-green)' }}>{decoded}</span>
                    </div>
                  )}
                </div>

                {links.length > 0 && (
                  <div
                    className="flex flex-wrap items-center gap-3 pt-2 text-xs"
                    style={{ borderTop: '1px solid var(--border-subtle)' }}
                  >
                    <span style={{ color: 'var(--text-dim)' }}>Ressources :</span>
                    {links.map((lnk) => (
                      <a
                        key={lnk.url + lnk.label}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:underline"
                        style={{ color: 'var(--accent-hover)' }}
                      >
                        <span>{lnk.label}</span>
                        <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {orderedModules.length > initialTechniqueLimit && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {visibleModules.length < orderedModules.length && (
              <button
                type="button"
                className="sr-btn-secondary sr-pressable"
                onClick={() => setAdditionalTechniquePages((count) => count + 1)}
                style={{ minHeight: '44px', padding: '0 18px' }}
              >
                Afficher 8 autres · {orderedModules.length - visibleModules.length}{' '}
                {orderedModules.length - visibleModules.length > 1 ? 'restants' : 'restant'}
              </button>
            )}
            {additionalTechniquePages > 0 && (
              <button
                type="button"
                className="sr-btn-secondary sr-pressable"
                onClick={() => setAdditionalTechniquePages(0)}
                style={{ minHeight: '44px', padding: '0 18px' }}
              >
                Réduire la liste
              </button>
            )}
          </div>
        )}
        </>
      )}

      <CodeExportModal
        target={exportTarget}
        onClose={() => setExportTarget(null)}
      />
    </div>
  );
}
