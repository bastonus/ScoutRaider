import { useEffect, useMemo, useRef, useState } from 'react';
import CipherEditPopup from './CipherEditPopup';
import { Code2, Download, ExternalLink, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { CarnetBlock, CarnetViewMode } from '../../logic/carnetTypes';
import {
  MODULE_INFO_MAP,
  MODULE_SETTINGS_MAP,
  encodeCipherStack,
  encodeHybridSegments,
  getDefaultOptionsForStackStep,
  getModuleSettingsSchema,
  insertCipherIntoStack,
  normalizeCipherStackOrdering,
  renderCartouchePreview,
  renderElevationPreview,
  renderGilwellSvgPages,
  renderGilwellSvgPreview,
  type CipherStackStepInput,
  type EncodeOptions,
  type GilwellPreviewOptions,
  type ImplementedModuleId,
  type ModuleSettingsValues,
  getSennaarLanguageMeta,
  translateTextToSennaar,
  type SennaarLanguageId,
} from '../../logic/ModuleEngine';
import { CATALOG_MAP, generateHubV2Manifest } from '../../modules/plannedCatalog';
import {
  SrMenuDivider,
  SrMenuShell,
  SrModuleSettingsForm,
  SrPopupModal,
  SrSolutionTooltip,
  useResolvedTheme,
  type HoverSolutionState,
} from '../ui/ContextMenuLibrary';
import { CipherEncodedOutput, UnifiedCipherPanel } from './UnifiedCipherEditor';
import {
  buildOccurrenceAttrPatch,
  serializeAttrMap,
  serializeCipherStackAttr,
} from './MarkdownCipherRenderer';
import { renderCartoucheExportSvg, type CodeExportTarget } from '../../logic/codeExport';
import MiniMap from '../textual/MiniMap';
import PrintZonePagesView from '../textual/PrintZonePagesView';
import { useApp } from '../../AppContext';

// ── Shared Block <-> Declarative Module Settings Adapters ───────────────────

const DEFAULT_KEYS: Record<string, string> = {
  vigenere: 'MOUSTACHE',
  substitution_mot_cle_10: 'CHARLESTON',
  playfair: 'SCOUT',
  adfgvx: 'RAID',
  bifide: 'SCOUT',
};

function getSchemaDefaultsForModule(
  moduleId: string,
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const field of MODULE_SETTINGS_MAP[moduleId] || []) {
    out[field.key] = field.defaultValue;
  }
  return out;
}

export function getBlockSettingsValues(block: CarnetBlock): ModuleSettingsValues {
  if (block.type === 'cipher') {
    const schemaDefaults = getSchemaDefaultsForModule(block.moduleId);
    const pluginOpts = block.pluginOptions ?? {};
    const effectiveKey =
      block.vigenereKey ??
      (pluginOpts.key !== undefined ? String(pluginOpts.key) : undefined) ??
      (schemaDefaults.key !== undefined ? String(schemaDefaults.key) : undefined) ??
      DEFAULT_KEYS[block.moduleId] ??
      '';
    const mMode = block.morseMode === 'symbols' ? 'custom' : (block.morseMode ?? 'custom');
    return {
      ...schemaDefaults,
      ...pluginOpts,
      key: effectiveKey,
      offset:
        block.caesarOffset ??
        (pluginOpts.offset !== undefined
          ? Number(pluginOpts.offset)
          : schemaDefaults.offset !== undefined
            ? Number(schemaDefaults.offset)
            : block.moduleId === 'avocat'
              ? 10
              : block.moduleId === 'cassis'
                ? 21
                : block.moduleId === 'cesar_numerique'
                  ? 3
                  : 13),
      morseMode: mMode,
      morseSeparatorMode: block.morseSeparatorMode ?? 'slash_double',
      morseDot: block.morseDot ?? (mMode === 'ascii' ? '.' : '·'),
      morseDash: block.morseDash ?? (mMode === 'ascii' ? '-' : '−'),
      morseLetterSep:
        block.morseLetterSep ??
        (block.morseSeparatorMode === 'space_slash' ? ' ' : ' / '),
      morseWordSep:
        block.morseWordSep ??
        (block.morseSeparatorMode === 'space_slash' ? ' / ' : ' // '),
      polybeVariant: block.polybeVariant ?? '6x6',
      maritimeMode: block.maritimeMode ?? 'svg',
      templierMode: block.templierMode ?? 'svg',
      pigpenMode: block.pigpenMode ?? 'svg',
      drapeauxMode: block.drapeauxMode ?? 'svg',
      semaphoreMode: block.semaphoreMode ?? 'svg',
      semaphoreBase: block.semaphoreBase ?? 'person',
      semaphoreStyle: block.semaphoreStyle ?? 'regular',
      semaphoreNumeralMarkers: block.semaphoreNumeralMarkers ?? true,
      dancingMenMode: block.dancingMenMode ?? 'svg',
      dancingMenFlagMode: block.dancingMenFlagMode ?? 'word_end',
      diceCipherMode: block.diceCipherMode ?? 'origin_single',
      diceKey: block.diceKey ?? '1,1,1,1,1',
      diceRenderStyle: block.diceRenderStyle ?? 'svg',
      dorabellaMode: block.dorabellaMode ?? 'svg',
      dorabellaVariant: block.dorabellaVariant ?? 'direct',
      dorabellaKey: block.dorabellaKey ?? 'DORABELLA',
      fontanaMode: block.fontanaMode ?? 'svg',
      fontanaLatinEquiv: block.fontanaLatinEquiv ?? true,
      mandalorianMode: block.mandalorianMode ?? 'svg',
      hexahueMode: block.hexahueMode ?? 'svg',
      hexahueSpaceStyle: block.hexahueSpaceStyle ?? 'black',
      klingonMode: block.klingonMode ?? 'svg',
      klingonStyle: block.klingonStyle ?? 'hasta',
      aurebeshMode: block.aurebeshMode ?? 'svg',
      aurebeshStyle: block.aurebeshStyle ?? 'standard',
      aurebeshDigraphs: block.aurebeshDigraphs ?? true,
      tradeCodeMode: block.tradeCodeMode ?? 'svg',
      gnommishMode: block.gnommishMode ?? 'svg',
      deadspaceMode: block.deadspaceMode ?? 'svg',
      gerudoMode: block.gerudoMode ?? 'svg',
      sheikahMode: block.sheikahMode ?? 'svg',
      sheikahStyle: block.sheikahStyle ?? 'regular',
      hylianBotwMode: block.hylianBotwMode ?? 'svg',
      hylianSsMode: block.hylianSsMode ?? 'svg',
      hylianTpMode: block.hylianTpMode ?? 'svg',
      hylianTpStyle: block.hylianTpStyle ?? 'gcn_regular',
      hylianWwMode: block.hylianWwMode ?? 'svg',
      hylian64Mode: block.hylian64Mode ?? 'svg',
      chineseVariant: block.chineseVariant ?? 'classic',
      chineseDigits: block.chineseDigits ?? false,
      chineseRotate90: block.chineseRotate90 ?? false,
      mapCipherMode: block.mapCipherMode ?? 'svg',
      verticalStyle: block.verticalStyle ?? 'courbes',
      verticalDirection: block.verticalDirection ?? 'rows_bottom_up',
      verticalRotationMode:
        block.verticalRotationMode ??
        (block.verticalVariableRotation === true ? 'alternating_line' : 'fixed_90'),
      verticalStrokeWidth: block.verticalStrokeWidth ?? 2.0,
      verticalHandwritten: block.verticalHandwritten ?? 65,
      verticalCurveRadius: block.verticalCurveRadius ?? 75,
      verticalWearGaps: block.verticalWearGaps ?? 35,
      verticalMaxRows: (() => {
        const n = Number(block.verticalMaxRows);
        return Number.isFinite(n) && n > 0 ? n : 0;
      })(),
      verticalRuledLines: block.verticalRuledLines ?? false,
      verticalMode: block.verticalMode ?? 'svg',
      wizpenCase: block.wizpenCase ?? 'lowercase',
      wizpenSpacing: block.wizpenSpacing ?? 'compact',
      wizpenMode: block.wizpenMode ?? 'svg',
      variant: block.baseVariant ?? pluginOpts.variant ?? schemaDefaults.variant ?? 'base64',
      t9WordSeparator: block.t9WordSeparator ?? 'zero',
      tapFormat: block.tapFormat ?? 'dots',
      faces:
        block.faces ??
        (pluginOpts.faces !== undefined
          ? Number(pluginOpts.faces)
          : schemaDefaults.faces !== undefined
            ? Number(schemaDefaults.faces)
            : 4),
      rails:
        block.rails ??
        (pluginOpts.rails !== undefined
          ? Number(pluginOpts.rails)
          : schemaDefaults.rails !== undefined
            ? Number(schemaDefaults.rails)
            : 3),
      period:
        block.period ??
        (pluginOpts.period !== undefined
          ? Number(pluginOpts.period)
          : schemaDefaults.period !== undefined
            ? Number(schemaDefaults.period)
            : 5),
      preserveSpaces:
        block.preserveSpaces ??
        (pluginOpts.preserveSpaces !== undefined
          ? Boolean(pluginOpts.preserveSpaces)
          : schemaDefaults.preserveSpaces !== undefined
            ? Boolean(schemaDefaults.preserveSpaces)
            : false),
      affineA:
        block.affineA ??
        (pluginOpts.affineA !== undefined
          ? Number(pluginOpts.affineA)
          : schemaDefaults.affineA !== undefined
            ? Number(schemaDefaults.affineA)
            : 5),
      affineB:
        block.affineB ??
        (pluginOpts.affineB !== undefined
          ? Number(pluginOpts.affineB)
          : schemaDefaults.affineB !== undefined
            ? Number(schemaDefaults.affineB)
            : 8),
      showSvgLabels: block.showSvgLabels ?? false,
      runesMode: block.runesMode ?? 'reversible',
      runeSeparator: block.runeSeparator ?? 'dot',
      oghamMode: block.oghamMode ?? 'reversible',
      oghamFeathers: block.oghamFeathers ?? true,
      brailleNumericPrefix: block.brailleNumericPrefix ?? true,
      brailleFrenchAccents: block.brailleFrenchAccents ?? true,
      greekMode: block.greekMode ?? 'reversible',
      greekCase: block.greekCase ?? 'upper',
      greekFont: block.greekFont ?? 'ui',
      tengwarMode: block.tengwarMode ?? 'french_general',
      tengwarFont: block.tengwarFont ?? (block.moduleId === 'noir_parler' ? 'svg_ring' : 'svg'),
      noirParlerMode: block.noirParlerMode ?? 'black_speech',
      cirthMode: block.cirthMode ?? 'angerthas_erebor',
      cirthFont: block.cirthFont ?? 'svg',
      cirthSeparator: block.cirthSeparator ?? 'dot',
      moonRuneMode: block.moonRuneMode ?? 'hobbit_phonetic',
      moonRunesFont: block.moonRunesFont ?? 'babelstone_runic',
      runesFont: block.runesFont ?? 'noto_runic',
      oghamFont: block.oghamFont ?? 'noto_ogham',
      brailleFont: block.brailleFont ?? 'noto_symbols2',
      cipherFont: block.cipherFont ?? 'default',
      romanDigits: block.romanDigits ?? false,
      complementModuleId: block.complementModuleId ?? '',
      decodeGuide: block.decodeGuide ?? 'none',
      transpositionMode:
        block.transpositionMode ?? pluginOpts.transpositionMode ?? schemaDefaults.transpositionMode ?? 'word_reverse',
      routePattern:
        block.routePattern ??
        pluginOpts.routePattern ??
        schemaDefaults.routePattern ??
        (block.moduleId === 'grid_transposition' ? 'columns' : 'spiral_cw'),
      spiralMode: block.spiralMode ?? pluginOpts.spiralMode ?? schemaDefaults.spiralMode ?? 'inward',
      keyboardLayout:
        block.keyboardLayout ?? pluginOpts.keyboardLayout ?? schemaDefaults.keyboardLayout ?? 'azerty',
      pipeline: block.pipeline ?? pluginOpts.pipeline ?? schemaDefaults.pipeline ?? 'cesar:+3 | atbash',
      bookText: block.bookText ?? pluginOpts.bookText ?? schemaDefaults.bookText ?? '',
      precision:
        block.precision ??
        pluginOpts.precision ??
        schemaDefaults.precision ??
        (block.moduleId === 'plus_codes' ? '10' : '5'),
      utmFormat: block.utmFormat ?? 'mgrs',
      paceLengthCm: block.paceLengthCm ?? 145,
      walkSpeedKmh: block.walkSpeedKmh ?? 4,
      startTime: block.startTime ?? '08:30',
      refPoint: block.refPoint ?? '48.8566, 2.3522',
    };
  }
  if (block.type === 'gilwell') {
    return {
      badgeShape: block.badgeShape ?? 'circle',
      badgeFilled: block.badgeFilled ?? false,
      numberingEnabled: block.numberingEnabled ?? true,
      numberingFormat: block.numberingFormat ?? 'arabic',
      numberingPosition: block.numberingPosition ?? 'auto',
      numberingStartAt: block.numberingStartAt ?? 1,
      numberingPrefix: block.numberingPrefix ?? '',
      numberingSuffix: block.numberingSuffix ?? '',
      nodeStyle: block.nodeStyle ?? 'circle',
      nodeSize: block.nodeSize ?? 4.5,
      axisVisible: block.axisVisible ?? true,
      axisLineStyle: block.axisLineStyle ?? 'long-dash',
      arrowLength: block.arrowLength ?? 2.6,
      avoidCenterAxisText: block.avoidCenterAxisText ?? true,
      pageFormat: block.pageFormat ?? 'infinite',
      readingDirection: block.readingDirection,
      columnsPerPage: block.columnsPerPage ?? (block.steps.length > 3 ? 2 : 1),
      autoFitColumns: block.autoFitColumns ?? true,
      showColumnDividers: block.showColumnDividers ?? false,
      margin: block.margin ?? 1.8,
      wrapWidth: block.wrapWidth ?? 20,
      flowConnectorEnabled: block.flowConnectorEnabled ?? true,
      flowConnectorShape: block.flowConnectorShape ?? 'curved',
      flowConnectorLineStyle: block.flowConnectorLineStyle ?? 'dotted',
      flowConnectorShowArrow: block.flowConnectorShowArrow ?? true,
      flowConnectorShowLabel: block.flowConnectorShowLabel ?? false,
      showNorth: block.showNorth ?? true,
      northLabel: block.northLabel ?? 'NORD',
      showStart: block.showStart ?? true,
      startLabel: block.startLabel ?? 'DÉPART',
      subsequentStartMode: block.subsequentStartMode ?? 'repeat-start',
      suiteTemplate: block.suiteTemplate ?? 'SUITE ({firstStep}–{lastStep})',
      stepTextTemplate: block.stepTextTemplate ?? '{azimut}° sur {distance}m',
      fontFamily: block.fontFamily ?? '"Adwaita Sans", Cantarell, system-ui, sans-serif',
      fontSizeMode: block.fontSizeMode ?? 'auto',
      fontSizeBase: block.fontSizeBase ?? 12,
    };
  }
  if (block.type === 'elevation') {
    return {
      showMetrics: block.showMetrics ?? true,
    };
  }
  if (block.type === 'map_overview') {
    return {
      showNorthArrow: block.showNorthArrow,
      showScale: block.showScale,
      zoneNote: block.zoneNote,
    };
  }
  return {};
}

export function buildGilwellPreviewOptions(
  block: Extract<CarnetBlock, { type: 'gilwell' }>,
  darkSurface: boolean,
): GilwellPreviewOptions {
  return {
    pageFormat: block.pageFormat,
    columnsPerPage: block.columnsPerPage,
    autoFitColumns: block.autoFitColumns,
    showColumnDividers: block.showColumnDividers,
    margin: block.margin,
    wrapWidth: block.wrapWidth,
    avoidCenterAxisText: block.avoidCenterAxisText,
    numberingEnabled: block.numberingEnabled,
    badgeShape: block.badgeShape,
    badgeFilled: block.badgeFilled,
    numberingFormat: block.numberingFormat,
    numberingPosition: block.numberingPosition,
    numberingStartAt: block.numberingStartAt,
    numberingPrefix: block.numberingPrefix,
    numberingSuffix: block.numberingSuffix,
    axisVisible: block.axisVisible,
    axisLineStyle: block.axisLineStyle,
    nodeStyle: block.nodeStyle,
    nodeSize: block.nodeSize,
    arrowLength: block.arrowLength,
    flowConnectorEnabled: block.flowConnectorEnabled,
    flowConnectorShape: block.flowConnectorShape,
    flowConnectorLineStyle: block.flowConnectorLineStyle,
    flowConnectorShowArrow: block.flowConnectorShowArrow,
    flowConnectorShowLabel: block.flowConnectorShowLabel,
    showNorth: block.showNorth,
    northLabel: block.northLabel,
    showStart: block.showStart,
    startLabel: block.startLabel,
    subsequentStartMode: block.subsequentStartMode,
    suiteTemplate: block.suiteTemplate,
    pageStartOverrides: block.pageStartOverrides,
    stepTextTemplate: block.stepTextTemplate,
    fontFamily: block.fontFamily,
    fontSizeMode: block.fontSizeMode,
    fontSizeBase: block.fontSizeBase,
    darkSurface,
  };
}

export function applyBlockSettingsPatch(
  block: CarnetBlock,
  key: string,
  value: string | number | boolean,
): CarnetBlock {
  if (block.type === 'cipher') {
    switch (key) {
      case 'key':
        return { ...block, vigenereKey: String(value) };
      case 'offset':
        return { ...block, caesarOffset: Number(value) };
      case 'morseMode': {
        const mode = value as 'unicode' | 'ascii' | 'custom' | 'font';
        if (mode === 'unicode') {
          return { ...block, morseMode: mode, morseDot: '·', morseDash: '−' };
        }
        if (mode === 'ascii') {
          return { ...block, morseMode: mode, morseDot: '.', morseDash: '-' };
        }
        return { ...block, morseMode: mode };
      }
      case 'morseSeparatorMode':
        return { ...block, morseSeparatorMode: value as 'slash_double' | 'space_slash' };
      case 'morseDot':
        return {
          ...block,
          morseDot: String(value),
          morseMode:
            String(value) === '·' && (block.morseDash ?? '−') === '−'
              ? 'unicode'
              : String(value) === '.' && block.morseDash === '-'
                ? 'ascii'
                : 'custom',
        };
      case 'morseDash':
        return {
          ...block,
          morseDash: String(value),
          morseMode:
            (block.morseDot ?? '·') === '·' && String(value) === '−'
              ? 'unicode'
              : block.morseDot === '.' && String(value) === '-'
                ? 'ascii'
                : 'custom',
        };
      case 'morseLetterSep':
        return { ...block, morseLetterSep: String(value) };
      case 'morseWordSep':
        return { ...block, morseWordSep: String(value) };
      case 'polybeVariant':
        return { ...block, polybeVariant: value as '6x6' | '5x5' };
      case 'maritimeMode':
        return { ...block, maritimeMode: value as 'svg' | 'nato' | 'font' };
      case 'templierMode':
        return { ...block, templierMode: value as 'svg' | 'font' };
      case 'pigpenMode':
        return { ...block, pigpenMode: value as 'svg' | 'font_masonic' };
      case 'drapeauxMode':
        return { ...block, drapeauxMode: value as 'svg' | 'text' };
      case 'semaphoreMode':
        return { ...block, semaphoreMode: value as 'svg' | 'font' };
      case 'semaphoreBase':
        return { ...block, semaphoreBase: value as 'person' | 'pillar' | 'empty' };
      case 'semaphoreStyle':
        return {
          ...block,
          semaphoreStyle: value as 'regular' | 'bold' | 'slanted' | 'bold_slanted' | 'mono',
        };
      case 'semaphoreNumeralMarkers':
        return { ...block, semaphoreNumeralMarkers: Boolean(value) };
      case 'dancingMenMode':
        return { ...block, dancingMenMode: value as 'svg' | 'font' };
      case 'dancingMenFlagMode':
        return {
          ...block,
          dancingMenFlagMode: value as 'word_end' | 'none' | 'all' | 'preserve',
        };
      case 'diceCipherMode':
        return {
          ...block,
          diceCipherMode: value as 'origin_single' | 'origin_stream' | 'classic_2d6',
        };
      case 'diceKey':
        return { ...block, diceKey: String(value) };
      case 'diceRenderStyle':
        return { ...block, diceRenderStyle: value as 'svg' | 'text' };
      case 'dorabellaMode':
        return { ...block, dorabellaMode: value as 'svg' | 'font' };
      case 'dorabellaVariant':
        return { ...block, dorabellaVariant: value as 'direct' | 'solkey' | 'custom' };
      case 'dorabellaKey':
        return { ...block, dorabellaKey: String(value) };
      case 'fontanaMode':
        return { ...block, fontanaMode: value as 'svg' | 'text' };
      case 'fontanaLatinEquiv':
        return { ...block, fontanaLatinEquiv: Boolean(value) };
      case 'mandalorianMode':
        return { ...block, mandalorianMode: value as 'svg' | 'font' };
      case 'hexahueMode':
        return { ...block, hexahueMode: value as 'svg' | 'font' };
      case 'hexahueSpaceStyle':
        return { ...block, hexahueSpaceStyle: value as 'black' | 'white' };
      case 'klingonMode':
        return { ...block, klingonMode: value as 'svg' | 'font' };
      case 'klingonStyle':
        return { ...block, klingonStyle: value as 'hasta' | 'mandel' | 'vahbo' };
      case 'aurebeshMode':
        return { ...block, aurebeshMode: value as 'svg' | 'font' };
      case 'aurebeshStyle':
        return { ...block, aurebeshStyle: value as 'standard' | 'condensed' };
      case 'aurebeshDigraphs':
        return { ...block, aurebeshDigraphs: Boolean(value) };
      case 'tradeCodeMode':
        return { ...block, tradeCodeMode: value as 'svg' | 'font' };
      case 'gnommishMode':
        return { ...block, gnommishMode: value as 'svg' | 'font' };
      case 'deadspaceMode':
        return { ...block, deadspaceMode: value as 'svg' | 'font' };
      case 'gerudoMode':
        return { ...block, gerudoMode: value as 'svg' | 'font' };
      case 'sheikahMode':
        return { ...block, sheikahMode: value as 'svg' | 'font' };
      case 'sheikahStyle':
        return { ...block, sheikahStyle: value as 'regular' | 'bold' };
      case 'hylianBotwMode':
        return { ...block, hylianBotwMode: value as 'svg' | 'font' };
      case 'hylianSsMode':
        return { ...block, hylianSsMode: value as 'svg' | 'font' };
      case 'hylianTpMode':
        return { ...block, hylianTpMode: value as 'svg' | 'font' };
      case 'hylianTpStyle':
        return {
          ...block,
          hylianTpStyle: value as 'gcn_regular' | 'gcn_bold' | 'wii_regular' | 'wii_bold',
        };
      case 'hylianWwMode':
        return { ...block, hylianWwMode: value as 'svg' | 'font' };
      case 'hylian64Mode':
        return { ...block, hylian64Mode: value as 'svg' | 'font' };
      case 'chineseVariant':
        return { ...block, chineseVariant: value as 'classic' | 'samourai' };
      case 'chineseDigits':
        return { ...block, chineseDigits: Boolean(value) };
      case 'chineseRotate90':
        return { ...block, chineseRotate90: Boolean(value) };
      case 'mapCipherMode':
        return { ...block, mapCipherMode: value as 'svg' | 'text' };
      case 'verticalStyle':
        return { ...block, verticalStyle: value as 'courbes' | 'droit' };
      case 'verticalDirection':
        return {
          ...block,
          verticalDirection: value as 'bottom_up' | 'top_down' | 'rows_bottom_up',
        };
      case 'verticalRotationMode':
        return {
          ...block,
          verticalRotationMode: value as
            | 'fixed_90'
            | 'random_letter'
            | 'random_free'
            | 'alternating_line',
        };
      case 'verticalVariableRotation':
        return { ...block, verticalVariableRotation: Boolean(value) };
      case 'verticalStrokeWidth':
        return { ...block, verticalStrokeWidth: Number(value) };
      case 'verticalHandwritten':
        return { ...block, verticalHandwritten: Number(value) };
      case 'verticalCurveRadius':
        return { ...block, verticalCurveRadius: Number(value) };
      case 'verticalWearGaps':
        return { ...block, verticalWearGaps: Number(value) };
      case 'verticalMaxRows': {
        const n = Number(value);
        return { ...block, verticalMaxRows: Number.isFinite(n) && n > 0 ? n : 0 };
      }
      case 'verticalRuledLines':
        return { ...block, verticalRuledLines: Boolean(value) };
      case 'verticalMode':
        return { ...block, verticalMode: value as 'svg' | 'font' };
      case 'wizpenCase':
        return { ...block, wizpenCase: value as 'lowercase' | 'uppercase' | 'preserve' };
      case 'wizpenSpacing':
        return { ...block, wizpenSpacing: value as 'compact' | 'expanded' };
      case 'wizpenMode':
        return { ...block, wizpenMode: value as 'svg' | 'font' };
      case 'variant':
        return { ...block, baseVariant: value as 'base64' | 'base32' };
      case 't9WordSeparator':
        return { ...block, t9WordSeparator: value as 'zero' | 'slash' };
      case 'tapFormat':
        return { ...block, tapFormat: value as 'dots' | 'numbers' };
      case 'faces':
        return { ...block, faces: Number(value) };
      case 'rails':
        return { ...block, rails: Number(value) };
      case 'period':
        return { ...block, period: Number(value) };
      case 'preserveSpaces':
        return { ...block, preserveSpaces: Boolean(value) };
      case 'affineA':
        return { ...block, affineA: Number(value) };
      case 'affineB':
        return { ...block, affineB: Number(value) };
      case 'showSvgLabels':
        return { ...block, showSvgLabels: Boolean(value) };
      case 'runesMode':
        return { ...block, runesMode: value as 'reversible' | 'phonetic' };
      case 'runeSeparator':
        return { ...block, runeSeparator: value as 'dot' | 'space' };
      case 'oghamMode':
        return { ...block, oghamMode: value as 'reversible' | 'phonetic' };
      case 'oghamFeathers':
        return { ...block, oghamFeathers: Boolean(value) };
      case 'brailleNumericPrefix':
        return { ...block, brailleNumericPrefix: Boolean(value) };
      case 'brailleFrenchAccents':
        return { ...block, brailleFrenchAccents: Boolean(value) };
      case 'greekMode':
        return { ...block, greekMode: value as 'reversible' | 'phonetic' };
      case 'greekCase':
        return { ...block, greekCase: value as 'upper' | 'lower' };
      case 'greekFont':
        return { ...block, greekFont: value as 'ui' | 'serif' | 'mono' };
      case 'tengwarMode':
        return {
          ...block,
          tengwarMode: value as 'french_general' | 'sindarin' | 'quenya' | 'beleriand' | 'english',
        };
      case 'tengwarFont':
        return { ...block, tengwarFont: String(value) };
      case 'noirParlerMode':
        return { ...block, noirParlerMode: value as 'black_speech' | 'black_speech_french' };
      case 'cirthMode':
        return {
          ...block,
          cirthMode: value as 'angerthas_erebor' | 'angerthas_moria' | 'angerthas_daeron' | 'cirth_nurlam',
        };
      case 'cirthFont':
        return {
          ...block,
          cirthFont: value as 'svg' | 'cirth_erebor' | 'cirth_erebor_1' | 'cirth_erebor_2' | 'angerthas' | 'constructium',
        };
      case 'cirthSeparator':
        return { ...block, cirthSeparator: value as 'dot' | 'colon' | 'space' };
      case 'moonRuneMode':
        return { ...block, moonRuneMode: value as 'hobbit_phonetic' | 'reversible' };
      case 'moonRunesFont':
        return { ...block, moonRunesFont: value as 'babelstone_runic' | 'noto_runic' | 'system_mono' };
      case 'runesFont':
        return { ...block, runesFont: value as 'noto_runic' | 'babelstone_runic' | 'runic_alt' | 'system_mono' };
      case 'oghamFont':
        return { ...block, oghamFont: value as 'noto_ogham' | 'system_mono' };
      case 'brailleFont':
        return { ...block, brailleFont: value as 'noto_symbols2' | 'system_mono' };
      case 'cipherFont':
        return { ...block, cipherFont: value as 'default' | 'mono' | 'sans' | 'serif' };
      case 'romanDigits':
        return { ...block, romanDigits: Boolean(value) };
      case 'complementModuleId':
        return { ...block, complementModuleId: String(value) as ImplementedModuleId | '' };
      case 'decodeGuide':
        return {
          ...block,
          decodeGuide: value as 'none' | 'space' | 'underline' | 'dashed',
        };
      case 'transpositionMode':
        return {
          ...block,
          transpositionMode: value as 'word_reverse' | 'global_reverse' | 'pair_swap',
        };
      case 'routePattern':
        return {
          ...block,
          routePattern: value as
            | 'columns'
            | 'snake'
            | 'diagonal'
            | 'spiral_cw'
            | 'snake_vert'
            | 'diag_tr',
        };
      case 'spiralMode':
        return { ...block, spiralMode: value as 'inward' | 'outward' };
      case 'keyboardLayout':
        return { ...block, keyboardLayout: value as 'azerty' | 'qwerty' };
      case 'pipeline':
        return { ...block, pipeline: String(value) };
      case 'bookText':
        return { ...block, bookText: String(value) };
      case 'precision':
        return { ...block, precision: String(value) };
      case 'utmFormat':
        return { ...block, utmFormat: value as 'mgrs' | 'utm' };
      case 'paceLengthCm':
        return { ...block, paceLengthCm: Number(value) };
      case 'walkSpeedKmh':
        return { ...block, walkSpeedKmh: Number(value) };
      case 'startTime':
        return { ...block, startTime: String(value) };
      case 'refPoint':
        return { ...block, refPoint: String(value) };
      default:
        return {
          ...block,
          pluginOptions: {
            ...(block.pluginOptions ?? {}),
            [key]: value,
          },
        };
    }
  }
  if (block.type === 'gilwell') {
    return {
      ...block,
      [key]: value,
    };
  }
  if (block.type === 'elevation') {
    if (key === 'showMetrics') {
      return { ...block, showMetrics: Boolean(value) };
    }
  }
  if (block.type === 'map_overview') {
    switch (key) {
      case 'showNorthArrow':
        return { ...block, showNorthArrow: Boolean(value) };
      case 'showScale':
        return { ...block, showScale: Boolean(value) };
      case 'zoneNote':
        return { ...block, zoneNote: String(value) };
      default:
        return block;
    }
  }
  return block;
}

export function applyBlockSettingsBatch(
  block: CarnetBlock,
  patch: Record<string, string | number | boolean>,
): CarnetBlock {
  let next = block;
  for (const [k, v] of Object.entries(patch)) {
    next = applyBlockSettingsPatch(next, k, v);
  }
  return next;
}

export function buildCipherTagSnippet(
  block: Extract<CarnetBlock, { type: 'cipher' }>,
): string {
  const vals = getBlockSettingsValues(block);
  const patch: Record<string, string | number | boolean> = {};

  if (
    [
      'vigenere',
      'substitution_mot_cle_10',
      'playfair',
      'adfgvx',
      'bifide',
      'transposition_colonnes',
      'digraph_cipher',
      'trifid',
      'one_time_pad',
    ].includes(block.moduleId) &&
    vals.key
  ) {
    patch.key = vals.key;
  }
  if (
    [
      'avocat',
      'cassis',
      'cesar_rot13',
      'cesar_numerique',
      'keyboard_code',
      'null_cipher',
      'western_university_code',
    ].includes(block.moduleId) &&
    block.caesarOffset !== undefined
  ) {
    patch.offset = block.caesarOffset;
  }
  if (block.moduleId === 'base32_base64' && block.baseVariant && block.baseVariant !== 'base64') {
    patch.variant = block.baseVariant;
  }
  if (
    ['scytale', 'grid_transposition', 'route_cipher'].includes(block.moduleId) &&
    block.faces !== undefined
  ) {
    patch.faces = block.faces;
  }
  if (block.moduleId === 'rail_fence' && block.rails !== undefined && block.rails !== 3) {
    patch.rails = block.rails;
  }
  if (['bifide', 'trifid', 'polygraphia'].includes(block.moduleId) && block.period !== undefined) {
    patch.period = block.period;
  }
  if (block.moduleId === 'affine') {
    if (block.affineA !== undefined && block.affineA !== 5) patch.affineA = block.affineA;
    if (block.affineB !== undefined && block.affineB !== 8) patch.affineB = block.affineB;
  }
  if (block.preserveSpaces) patch.preserveSpaces = true;
  if (block.transpositionMode && block.transpositionMode !== 'word_reverse') {
    patch.transpositionMode = block.transpositionMode;
  }
  if (block.routePattern) patch.routePattern = block.routePattern;
  if (block.spiralMode && block.spiralMode !== 'inward') patch.spiralMode = block.spiralMode;
  if (block.keyboardLayout && block.keyboardLayout !== 'azerty') {
    patch.keyboardLayout = block.keyboardLayout;
  }
  if (block.pipeline) patch.pipeline = block.pipeline;
  if (block.bookText) patch.bookText = block.bookText;
  if (block.precision) patch.precision = block.precision;
  if (block.utmFormat && block.utmFormat !== 'mgrs') patch.utmFormat = block.utmFormat;
  if (block.paceLengthCm !== undefined && block.paceLengthCm !== 145) {
    patch.paceLengthCm = block.paceLengthCm;
  }
  if (block.walkSpeedKmh !== undefined && block.walkSpeedKmh !== 4) {
    patch.walkSpeedKmh = block.walkSpeedKmh;
  }
  if (block.startTime && block.startTime !== '08:30') patch.startTime = block.startTime;
  if (block.refPoint && block.refPoint !== '48.8566, 2.3522') patch.refPoint = block.refPoint;
  if (block.moduleId === 'wizpen') {
    if (block.wizpenSpacing && block.wizpenSpacing !== 'compact') {
      patch.wizpenSpacing = block.wizpenSpacing;
    }
    if (block.wizpenCase && block.wizpenCase !== 'lowercase') {
      patch.wizpenCase = block.wizpenCase;
    }
    if (block.wizpenMode && block.wizpenMode !== 'svg') {
      patch.wizpenMode = block.wizpenMode;
    }
  }
  if (block.moduleId === 'morse') {
    if (block.morseMode && block.morseMode !== 'unicode' && block.morseMode !== 'symbols') {
      patch.morseMode = block.morseMode;
    }
    if (block.morseSeparatorMode && block.morseSeparatorMode !== 'slash_double') {
      patch.morseSeparatorMode = block.morseSeparatorMode;
    }
    if (block.morseDot && block.morseDot !== '·' && block.morseDot !== '.') {
      patch.morseDot = block.morseDot;
    }
    if (block.morseDash && block.morseDash !== '−' && block.morseDash !== '-') {
      patch.morseDash = block.morseDash;
    }
    if (block.morseLetterSep !== undefined && block.morseLetterSep !== ' / ') {
      patch.morseLetterSep = block.morseLetterSep;
    }
    if (block.morseWordSep !== undefined && block.morseWordSep !== ' // ') {
      patch.morseWordSep = block.morseWordSep;
    }
  }
  if (block.moduleId === 'polybe' && block.polybeVariant && block.polybeVariant !== '6x6') {
    patch.polybeVariant = block.polybeVariant;
  }
  if (block.moduleId === 'maritime' && block.maritimeMode && block.maritimeMode !== 'svg') {
    patch.maritimeMode = block.maritimeMode;
  }
  if (block.moduleId === 'templier' && block.templierMode && block.templierMode !== 'svg') {
    patch.templierMode = block.templierMode;
  }
  if (block.moduleId === 'drapeaux' && block.drapeauxMode && block.drapeauxMode !== 'svg') {
    patch.drapeauxMode = block.drapeauxMode;
  }
  if (block.moduleId === 'semaphore') {
    if (block.semaphoreMode && block.semaphoreMode !== 'svg') {
      patch.semaphoreMode = block.semaphoreMode;
    }
    if (block.semaphoreBase && block.semaphoreBase !== 'person') {
      patch.semaphoreBase = block.semaphoreBase;
    }
    if (block.semaphoreStyle && block.semaphoreStyle !== 'regular') {
      patch.semaphoreStyle = block.semaphoreStyle;
    }
    if (block.semaphoreNumeralMarkers === false) {
      patch.semaphoreNumeralMarkers = false;
    }
  }
  if (block.moduleId === 'dancing_men') {
    if (block.dancingMenMode && block.dancingMenMode !== 'svg') {
      patch.dancingMenMode = block.dancingMenMode;
    }
    if (block.dancingMenFlagMode && block.dancingMenFlagMode !== 'word_end') {
      patch.dancingMenFlagMode = block.dancingMenFlagMode;
    }
  }
  if (block.moduleId === 'dice_cipher') {
    if (block.diceCipherMode && block.diceCipherMode !== 'origin_single') {
      patch.diceCipherMode = block.diceCipherMode;
    }
    if (block.diceKey && block.diceKey !== '1,1,1,1,1') {
      patch.diceKey = block.diceKey;
    }
    if (block.diceRenderStyle && block.diceRenderStyle !== 'svg') {
      patch.diceRenderStyle = block.diceRenderStyle;
    }
  }
  if (block.moduleId === 'dorabella') {
    if (block.dorabellaMode && block.dorabellaMode !== 'svg') {
      patch.dorabellaMode = block.dorabellaMode;
    }
    if (block.dorabellaVariant && block.dorabellaVariant !== 'direct') {
      patch.dorabellaVariant = block.dorabellaVariant;
    }
    if (block.dorabellaKey && block.dorabellaKey !== 'DORABELLA') {
      patch.dorabellaKey = block.dorabellaKey;
    }
  }
  if (block.moduleId === 'fontana_cipher') {
    if (block.fontanaMode && block.fontanaMode !== 'svg') {
      patch.fontanaMode = block.fontanaMode;
    }
    if (block.fontanaLatinEquiv === false) {
      patch.fontanaLatinEquiv = false;
    }
  }
  if (block.moduleId === 'mandalorian_mandoa') {
    if (block.mandalorianMode && block.mandalorianMode !== 'svg') {
      patch.mandalorianMode = block.mandalorianMode;
    }
  }
  if (block.moduleId === 'hexahue') {
    if (block.hexahueMode && block.hexahueMode !== 'svg') {
      patch.hexahueMode = block.hexahueMode;
    }
    if (block.hexahueSpaceStyle && block.hexahueSpaceStyle !== 'black') {
      patch.hexahueSpaceStyle = block.hexahueSpaceStyle;
    }
  }
  if (block.moduleId === 'klingon_piqad') {
    if (block.klingonMode && block.klingonMode !== 'svg') {
      patch.klingonMode = block.klingonMode;
    }
    if (block.klingonStyle && block.klingonStyle !== 'hasta') {
      patch.klingonStyle = block.klingonStyle;
    }
  }
  if (block.moduleId === 'aurebesh') {
    if (block.aurebeshMode && block.aurebeshMode !== 'svg') {
      patch.aurebeshMode = block.aurebeshMode;
    }
    if (block.aurebeshStyle && block.aurebeshStyle !== 'standard') {
      patch.aurebeshStyle = block.aurebeshStyle;
    }
    if (block.aurebeshDigraphs === false) {
      patch.aurebeshDigraphs = false;
    }
  }
  if (block.moduleId === 'star_wars_trade_code') {
    if (block.tradeCodeMode && block.tradeCodeMode !== 'svg') {
      patch.tradeCodeMode = block.tradeCodeMode;
    }
  }
  if (block.moduleId === 'gnommish') {
    if (block.gnommishMode && block.gnommishMode !== 'svg') {
      patch.gnommishMode = block.gnommishMode;
    }
  }
  if (block.moduleId === 'deadspace') {
    if (block.deadspaceMode && block.deadspaceMode !== 'svg') {
      patch.deadspaceMode = block.deadspaceMode;
    }
  }
  if (block.moduleId === 'gerudo') {
    if (block.gerudoMode && block.gerudoMode !== 'svg') {
      patch.gerudoMode = block.gerudoMode;
    }
  }
  if (block.moduleId === 'sheikah_botw') {
    if (block.sheikahMode && block.sheikahMode !== 'svg') {
      patch.sheikahMode = block.sheikahMode;
    }
    if (block.sheikahStyle && block.sheikahStyle !== 'regular') {
      patch.sheikahStyle = block.sheikahStyle;
    }
  }
  if (block.moduleId === 'hylian_botw') {
    if (block.hylianBotwMode && block.hylianBotwMode !== 'svg') {
      patch.hylianBotwMode = block.hylianBotwMode;
    }
  }
  if (block.moduleId === 'hylian_ss') {
    if (block.hylianSsMode && block.hylianSsMode !== 'svg') {
      patch.hylianSsMode = block.hylianSsMode;
    }
  }
  if (block.moduleId === 'hylian_tp') {
    if (block.hylianTpMode && block.hylianTpMode !== 'svg') {
      patch.hylianTpMode = block.hylianTpMode;
    }
    if (block.hylianTpStyle && block.hylianTpStyle !== 'gcn_regular') {
      patch.hylianTpStyle = block.hylianTpStyle;
    }
  }
  if (block.moduleId === 'hylian_ww') {
    if (block.hylianWwMode && block.hylianWwMode !== 'svg') {
      patch.hylianWwMode = block.hylianWwMode;
    }
  }
  if (block.moduleId === 'hylian_64') {
    if (block.hylian64Mode && block.hylian64Mode !== 'svg') {
      patch.hylian64Mode = block.hylian64Mode;
    }
  }
  if (block.moduleId === 'code_chinois') {
    if (block.chineseVariant && block.chineseVariant !== 'classic') {
      patch.chineseVariant = block.chineseVariant;
    }
    if (block.chineseDigits) {
      patch.chineseDigits = true;
    }
    if (block.chineseRotate90) {
      patch.chineseRotate90 = true;
    }
  }
  if (block.moduleId === 'map_cipher') {
    if (block.mapCipherMode && block.mapCipherMode !== 'svg') {
      patch.mapCipherMode = block.mapCipherMode;
    }
  }
  if (block.moduleId === 'codage_vertical') {
    if (block.verticalStyle && block.verticalStyle !== 'courbes') {
      patch.verticalStyle = block.verticalStyle;
    }
    if (block.verticalDirection && block.verticalDirection !== 'rows_bottom_up') {
      patch.verticalDirection = block.verticalDirection;
    }
    if (block.verticalRotationMode && block.verticalRotationMode !== 'fixed_90') {
      patch.verticalRotationMode = block.verticalRotationMode;
    } else if (block.verticalVariableRotation === true && !block.verticalRotationMode) {
      patch.verticalVariableRotation = true;
    }
    if (block.verticalStrokeWidth !== undefined && block.verticalStrokeWidth !== 2.0) {
      patch.verticalStrokeWidth = block.verticalStrokeWidth;
    }
    if (block.verticalHandwritten !== undefined && block.verticalHandwritten !== 65) {
      patch.verticalHandwritten = block.verticalHandwritten;
    }
    if (block.verticalCurveRadius !== undefined && block.verticalCurveRadius !== 75) {
      patch.verticalCurveRadius = block.verticalCurveRadius;
    }
    if (block.verticalWearGaps !== undefined && block.verticalWearGaps !== 35) {
      patch.verticalWearGaps = block.verticalWearGaps;
    }
    if (
      block.verticalMaxRows !== undefined &&
      block.verticalMaxRows !== 'auto' &&
      Number(block.verticalMaxRows) > 0
    ) {
      patch.verticalMaxRows = Number(block.verticalMaxRows);
    }
    if (block.verticalRuledLines === true) {
      patch.verticalRuledLines = true;
    }
    if (block.verticalMode && block.verticalMode !== 'svg') {
      patch.verticalMode = block.verticalMode;
    }
  }
  if (block.moduleId === 'tengwar') {
    if (block.tengwarMode && block.tengwarMode !== 'french_general') {
      patch.tengwarMode = block.tengwarMode;
    }
    if (block.tengwarFont && block.tengwarFont !== 'svg') {
      patch.tengwarFont = block.tengwarFont;
    }
  }
  if (block.moduleId === 'noir_parler') {
    if (block.noirParlerMode && block.noirParlerMode !== 'black_speech') {
      patch.noirParlerMode = block.noirParlerMode;
    }
    if (block.tengwarFont && block.tengwarFont !== 'svg_ring') {
      patch.tengwarFont = block.tengwarFont;
    }
  }
  if (block.moduleId === 'cirth') {
    if (block.cirthMode && block.cirthMode !== 'angerthas_erebor') {
      patch.cirthMode = block.cirthMode;
    }
    if (block.cirthFont && block.cirthFont !== 'svg') {
      patch.cirthFont = block.cirthFont;
    }
    if (block.cirthSeparator && block.cirthSeparator !== 'dot') {
      patch.cirthSeparator = block.cirthSeparator;
    }
  }
  if (block.moduleId === 'moon_runes') {
    if (block.moonRuneMode && block.moonRuneMode !== 'hobbit_phonetic') {
      patch.moonRuneMode = block.moonRuneMode;
    }
    if (block.moonRunesFont && block.moonRunesFont !== 'babelstone_runic') {
      patch.moonRunesFont = block.moonRunesFont;
    }
    if (block.runeSeparator && block.runeSeparator !== 'dot') {
      patch.runeSeparator = block.runeSeparator;
    }
  }
  if (block.moduleId === 'code_telephone_t9' && block.t9WordSeparator && block.t9WordSeparator !== 'zero') {
    patch.t9WordSeparator = block.t9WordSeparator;
  }
  if (block.moduleId === 'tap_code' && block.tapFormat && block.tapFormat !== 'dots') {
    patch.tapFormat = block.tapFormat;
  }
  if (block.moduleId === 'runes_futhark') {
    if (block.runesMode && block.runesMode !== 'reversible') patch.runesMode = block.runesMode;
    if (block.runesFont && block.runesFont !== 'noto_runic') patch.runesFont = block.runesFont;
    if (block.runeSeparator && block.runeSeparator !== 'dot') patch.runeSeparator = block.runeSeparator;
  }
  if (block.moduleId === 'ogham') {
    if (block.oghamMode && block.oghamMode !== 'reversible') patch.oghamMode = block.oghamMode;
    if (block.oghamFont && block.oghamFont !== 'noto_ogham') patch.oghamFont = block.oghamFont;
    if (block.oghamFeathers === false) patch.oghamFeathers = false;
  }
  if (block.moduleId === 'braille') {
    if (block.brailleFont && block.brailleFont !== 'noto_symbols2') patch.brailleFont = block.brailleFont;
    if (block.brailleNumericPrefix === false) patch.brailleNumericPrefix = false;
    if (block.brailleFrenchAccents === false) patch.brailleFrenchAccents = false;
  }
  if (block.moduleId === 'alphabet_grec') {
    if (block.greekMode && block.greekMode !== 'reversible') patch.greekMode = block.greekMode;
    if (block.greekCase && block.greekCase !== 'upper') patch.greekCase = block.greekCase;
    if (block.greekFont && block.greekFont !== 'ui') patch.greekFont = block.greekFont;
  }
  if (block.moduleId === 'pigpen' && block.pigpenMode && block.pigpenMode !== 'svg') {
    patch.pigpenMode = block.pigpenMode;
  }
  if (block.pluginOptions) {
    for (const [pk, pv] of Object.entries(block.pluginOptions)) {
      if (pv !== undefined && pv !== '') {
        patch[pk] = pv;
      }
    }
  }
  if (block.cipherFont && block.cipherFont !== 'default') {
    patch.cipherFont = block.cipherFont;
  }
  if (block.romanDigits) patch.romanDigits = true;
  if (block.showSvgLabels) patch.showSvgLabels = true;
  if (block.complementModuleId) patch.complementModuleId = block.complementModuleId;
  if (block.decodeGuide && block.decodeGuide !== 'none') patch.decodeGuide = block.decodeGuide;

  const attrMap = buildOccurrenceAttrPatch(patch);
  if (block.cipherStack && block.cipherStack.length >= 2) {
    const stackStr = serializeCipherStackAttr(normalizeCipherStackOrdering(block.cipherStack));
    if (stackStr) attrMap.stack = stackStr;
  }
  if (block.isSolutionOverride) {
    attrMap.view = 'solution';
  }
  const attrStr = serializeAttrMap(attrMap);
  const open = attrStr ? `[${block.moduleId} ${attrStr}]` : `[${block.moduleId}]`;
  return `${open}${block.clearText}[/${block.moduleId}]`;
}

export function downloadSvgString(svgContent: string, filename: string) {
  const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseSvgDims(svg: string): { width: number; height: number; inner: string } {
  const wMatch = svg.match(/\bwidth="([0-9.]+)"/);
  const hMatch = svg.match(/\bheight="([0-9.]+)"/);
  const vbMatch = svg.match(/\bviewBox="[0-9.\s-]+ ([0-9.]+) ([0-9.]+)"/);
  const width = wMatch ? Number(wMatch[1]) : vbMatch ? Number(vbMatch[1]) : 120;
  const height = hMatch ? Number(hMatch[1]) : vbMatch ? Number(vbMatch[2]) : 40;
  const inner = svg.replace(/^<svg[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
  return {
    width: Number.isFinite(width) && width > 0 ? width : 120,
    height: Number.isFinite(height) && height > 0 ? height : 40,
    inner,
  };
}

export function extractCipherSvg(
  moduleId: string,
  complementModuleId: string | undefined,
  clearText: string,
  options: Parameters<typeof encodeHybridSegments>[3] & { stack?: CipherStackStepInput[] } = {},
): string | null {
  if (!clearText.trim()) return null;
  const hybrid =
    options.stack && options.stack.length >= 2
      ? encodeCipherStack(clearText, options.stack, options).hybrid
      : encodeHybridSegments(moduleId, complementModuleId, clearText, options);
  if (!hybrid.hasSvg) return null;
  const svgSegs = hybrid.segments.filter((s) => Boolean(s.svg));
  if (svgSegs.length === 0) return null;
  if (svgSegs.length === 1 && !hybrid.isHybrid) {
    return svgSegs[0].svg;
  }
  let cursorX = 0;
  let maxH = 36;
  const groups: string[] = [];
  for (const seg of svgSegs) {
    if (!seg.svg) continue;
    const { width, height, inner } = parseSvgDims(seg.svg);
    groups.push(`<g transform="translate(${cursorX}, 0)">${inner}</g>`);
    cursorX += width + 10;
    if (height > maxH) maxH = height;
  }
  const totalW = Math.max(60, cursorX);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${maxH}" viewBox="0 0 ${totalW} ${maxH}">${groups.join('')}</svg>`;
}

export function buildCipherBlockEncodeOpts(
  block: Extract<CarnetBlock, { type: 'cipher' }>,
  effectiveView: Exclude<CarnetViewMode, 'raw'> = 'participant',
): EncodeOptions & {
  decodeGuide?: 'none' | 'space' | 'underline' | 'dashed';
  showSvgLabels?: boolean;
  stack?: CipherStackStepInput[];
} {
  const vals = getBlockSettingsValues(block);
  const schemaDefaults = getSchemaDefaultsForModule(block.moduleId);
  const normalizedStack =
    block.cipherStack && block.cipherStack.length >= 2
      ? normalizeCipherStackOrdering(block.cipherStack)
      : undefined;
  return {
    ...schemaDefaults,
    ...(block.pluginOptions ?? {}),
    key: String(vals.key ?? ''),
    offset: block.caesarOffset ?? (schemaDefaults.offset as number | undefined),
    morseMode:
      block.morseMode === 'symbols' ? ('custom' as const) : (block.morseMode ?? 'custom'),
    morseSeparatorMode: block.morseSeparatorMode ?? 'slash_double',
    morseDot: block.morseDot,
    morseDash: block.morseDash,
    morseLetterSep: block.morseLetterSep,
    morseWordSep: block.morseWordSep,
    polybeVariant: block.polybeVariant ?? '6x6',
    maritimeMode: block.maritimeMode ?? 'svg',
    templierMode: block.templierMode ?? 'svg',
    pigpenMode: block.pigpenMode ?? 'svg',
    drapeauxMode: block.drapeauxMode ?? 'svg',
    semaphoreMode: block.semaphoreMode ?? 'svg',
    semaphoreBase: block.semaphoreBase ?? 'person',
    semaphoreStyle: block.semaphoreStyle ?? 'regular',
    semaphoreNumeralMarkers: block.semaphoreNumeralMarkers ?? true,
    dancingMenMode: block.dancingMenMode ?? 'svg',
    dancingMenFlagMode: block.dancingMenFlagMode ?? 'word_end',
    diceCipherMode: block.diceCipherMode ?? 'origin_single',
    diceKey: block.diceKey ?? '1,1,1,1,1',
    diceRenderStyle: block.diceRenderStyle ?? 'svg',
    dorabellaMode: block.dorabellaMode ?? 'svg',
    dorabellaVariant: block.dorabellaVariant ?? 'direct',
    dorabellaKey: block.dorabellaKey ?? 'DORABELLA',
    fontanaMode: block.fontanaMode ?? 'svg',
    fontanaLatinEquiv: block.fontanaLatinEquiv ?? true,
    mandalorianMode: block.mandalorianMode ?? 'svg',
    hexahueMode: block.hexahueMode ?? 'svg',
    hexahueSpaceStyle: block.hexahueSpaceStyle ?? 'black',
    klingonMode: block.klingonMode ?? 'svg',
    klingonStyle: block.klingonStyle ?? 'hasta',
    aurebeshMode: block.aurebeshMode ?? 'svg',
    aurebeshStyle: block.aurebeshStyle ?? 'standard',
    aurebeshDigraphs: block.aurebeshDigraphs ?? true,
    tradeCodeMode: block.tradeCodeMode ?? 'svg',
    gnommishMode: block.gnommishMode ?? 'svg',
    deadspaceMode: block.deadspaceMode ?? 'svg',
    gerudoMode: block.gerudoMode ?? 'svg',
    sheikahMode: block.sheikahMode ?? 'svg',
    sheikahStyle: block.sheikahStyle ?? 'regular',
    hylianBotwMode: block.hylianBotwMode ?? 'svg',
    hylianSsMode: block.hylianSsMode ?? 'svg',
    hylianTpMode: block.hylianTpMode ?? 'svg',
    hylianTpStyle: block.hylianTpStyle ?? 'gcn_regular',
    hylianWwMode: block.hylianWwMode ?? 'svg',
    hylian64Mode: block.hylian64Mode ?? 'svg',
    chineseVariant: block.chineseVariant ?? 'classic',
    chineseDigits: block.chineseDigits ?? false,
    chineseRotate90: block.chineseRotate90 ?? false,
    mapCipherMode: block.mapCipherMode ?? 'svg',
    verticalStyle: block.verticalStyle ?? 'courbes',
    verticalDirection: block.verticalDirection ?? 'rows_bottom_up',
    verticalRotationMode: block.verticalRotationMode,
    verticalVariableRotation: block.verticalVariableRotation,
    verticalStrokeWidth: block.verticalStrokeWidth ?? 2.0,
    verticalHandwritten: block.verticalHandwritten ?? 65,
    verticalCurveRadius: block.verticalCurveRadius ?? 75,
    verticalWearGaps: block.verticalWearGaps ?? 35,
    verticalMaxRows: block.verticalMaxRows ?? 0,
    verticalRuledLines: block.verticalRuledLines ?? false,
    verticalMode: block.verticalMode ?? 'svg',
    wizpenCase: block.wizpenCase ?? 'lowercase',
    wizpenSpacing: block.wizpenSpacing ?? 'compact',
    wizpenMode: block.wizpenMode ?? 'svg',
    variant: (block.baseVariant ?? schemaDefaults.variant) as EncodeOptions['variant'],
    t9WordSeparator: block.t9WordSeparator,
    tapFormat: block.tapFormat,
    faces: block.faces ?? (schemaDefaults.faces as number | undefined),
    rails: block.rails ?? (schemaDefaults.rails as number | undefined),
    period: block.period ?? (schemaDefaults.period as number | undefined),
    preserveSpaces: block.preserveSpaces ?? (schemaDefaults.preserveSpaces as boolean | undefined),
    affineA: block.affineA ?? (schemaDefaults.affineA as number | undefined),
    affineB: block.affineB ?? (schemaDefaults.affineB as number | undefined),
    runesMode: block.runesMode,
    runeSeparator: block.runeSeparator,
    oghamMode: block.oghamMode,
    oghamFeathers: block.oghamFeathers,
    brailleNumericPrefix: block.brailleNumericPrefix,
    brailleFrenchAccents: block.brailleFrenchAccents,
    greekMode: block.greekMode,
    greekCase: block.greekCase,
    greekFont: block.greekFont,
    tengwarMode: block.tengwarMode ?? 'french_general',
    tengwarFont: block.tengwarFont as EncodeOptions['tengwarFont'],
    noirParlerMode: block.noirParlerMode ?? 'black_speech',
    cirthMode: block.cirthMode ?? 'angerthas_erebor',
    cirthFont: block.cirthFont ?? 'svg',
    cirthSeparator: block.cirthSeparator ?? 'dot',
    moonRuneMode: block.moonRuneMode ?? 'hobbit_phonetic',
    moonRunesFont: block.moonRunesFont ?? 'babelstone_runic',
    runesFont: block.runesFont ?? 'noto_runic',
    oghamFont: block.oghamFont ?? 'noto_ogham',
    brailleFont: block.brailleFont ?? 'noto_symbols2',
    cipherFont: block.cipherFont ?? 'default',
    romanDigits: Boolean(block.romanDigits),
    complementModuleId: block.complementModuleId || undefined,
    showSvgLabels: Boolean(block.showSvgLabels) || effectiveView === 'solution',
    decodeGuide: block.decodeGuide ?? 'none',
    transpositionMode:
      block.transpositionMode ?? (schemaDefaults.transpositionMode as EncodeOptions['transpositionMode']),
    routePattern: block.routePattern ?? (schemaDefaults.routePattern as EncodeOptions['routePattern']),
    spiralMode: block.spiralMode ?? (schemaDefaults.spiralMode as EncodeOptions['spiralMode']),
    keyboardLayout:
      block.keyboardLayout ?? (schemaDefaults.keyboardLayout as EncodeOptions['keyboardLayout']),
    pipeline: block.pipeline ?? (schemaDefaults.pipeline as string | undefined),
    bookText: block.bookText ?? (schemaDefaults.bookText as string | undefined),
    precision: block.precision ?? (schemaDefaults.precision as string | undefined),
    utmFormat: block.utmFormat,
    paceLengthCm: block.paceLengthCm,
    walkSpeedKmh: block.walkSpeedKmh,
    startTime: block.startTime,
    refPoint: block.refPoint,
    ...(normalizedStack ? { stack: normalizedStack } : {}),
  };
}

interface BlockEditorProps<T extends CarnetBlock> {
  block: T;
  viewMode: CarnetViewMode;
  isEditing: boolean;
  popupOpen: boolean;
  installedModuleIds?: ImplementedModuleId[];
  onStartEdit: () => void;
  onStopEdit: () => void;
  onClosePopup: () => void;
  onChange: (updated: T) => void;
  onOpenCatalogEntry?: (catalogId: string) => void;
  onConvertToPlain?: () => void;
  onOpenMenu?: (pos: { x: number; y: number }) => void;
  onDelete?: () => void;
  onRequestExport?: (target: CodeExportTarget) => void;
}

// ── 1. Cipher Block (Unified Result-Only by Default, Live Preview + Parameters) ─

export function CipherBlockEditor({
  block,
  viewMode,
  isEditing,
  installedModuleIds,
  onStartEdit,
  onStopEdit,
  onChange,
  onConvertToPlain,
  onOpenMenu,
  onDelete,
  onRequestExport,
}: BlockEditorProps<Extract<CarnetBlock, { type: 'cipher' }>>) {
  const [hoverTip, setHoverTip] = useState<HoverSolutionState | null>(null);
  const [hovered, setHovered] = useState(false);
  const blockWrapRef = useRef<HTMLDivElement>(null);
  const info = MODULE_INFO_MAP[block.moduleId];
  const effectiveView: Exclude<CarnetViewMode, 'raw'> =
    block.isSolutionOverride || viewMode === 'solution' ? 'solution' : 'participant';

  const settingsValues = useMemo(() => getBlockSettingsValues(block), [block]);

  const encodeOpts = useMemo(
    () => buildCipherBlockEncodeOpts(block, effectiveView),
    [block, effectiveView],
  );

  const effectiveStack = useMemo<CipherStackStepInput[]>(() => {
    if (block.cipherStack && block.cipherStack.length >= 2) {
      return normalizeCipherStackOrdering(block.cipherStack);
    }
    return [{ moduleId: block.moduleId, options: encodeOpts }];
  }, [block.cipherStack, block.moduleId, encodeOpts]);

  const stackChainLabel = useMemo(
    () =>
      effectiveStack.length >= 2
        ? effectiveStack
            .map((s) => (MODULE_INFO_MAP[s.moduleId]?.label || s.moduleId).split(' (')[0])
            .join(' → ')
        : info?.label || block.moduleId,
    [effectiveStack, info, block.moduleId],
  );

  const alignStyle = block.textAlign || 'left';
  const colorStyle = block.textColor || 'var(--text-primary)';

  const renderResultOnly = () => (
    <CipherEncodedOutput
      moduleId={block.moduleId}
      complementModuleId={block.complementModuleId || undefined}
      cipherStack={effectiveStack.length >= 2 ? effectiveStack : undefined}
      clearText={block.clearText}
      encodeOpts={encodeOpts}
      effectiveView={effectiveView}
      textAlign={alignStyle}
      textColor={colorStyle}
      emptyPlaceholder="Cliquer pour saisir un texte à chiffrer…"
    />
  );

  return (
    <>
      <div
        ref={blockWrapRef}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false);
          setHoverTip(null);
        }}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '6px',
          padding: 0,
          borderRadius: '6px',
          background: isEditing ? 'transparent' : hovered ? 'var(--surface-tint)' : 'transparent',
          boxShadow: isEditing
            ? '0 0 0 1.5px var(--accent-default)'
            : hovered
              ? '0 0 0 1px var(--border-subtle)'
              : undefined,
          transition: 'background-color 100ms ease, box-shadow 100ms ease',
          minHeight: '25px',
        }}
      >
        <div
          onClick={() => {
            setHoverTip(null);
            if (!isEditing) onStartEdit();
          }}
          onMouseMove={(e) => {
            if (!isEditing && effectiveView === 'participant' && block.clearText.trim()) {
              setHoverTip({
                solution: block.clearText,
                label: stackChainLabel,
                x: e.clientX,
                y: e.clientY,
              });
            }
          }}
          style={{
            flex: 1,
            minWidth: 0,
            cursor: 'text',
          }}
        >
          {renderResultOnly()}
        </div>
      </div>

      {isEditing && (
        <CipherEditPopup
          isOpen={true}
          anchorEl={blockWrapRef.current}
          moduleId={block.moduleId}
          complementModuleId={block.complementModuleId || undefined}
          cipherStack={effectiveStack}
          installedModuleIds={installedModuleIds}
          clearText={block.clearText}
          onChangeClearText={(next) => onChange({ ...block, clearText: next })}
          encodeOpts={encodeOpts}
          settingsValues={settingsValues}
          effectiveView={effectiveView}
          textAlign={alignStyle}
          textColor={colorStyle}
          defaultParamsOpen={false}
          extraSection={
            block.moduleId === 'langues_sennaar'
              ? (() => {
                  const langId = ((settingsValues.sennaarLanguage as SennaarLanguageId) || 'devotees') as SennaarLanguageId;
                  const meta = getSennaarLanguageMeta(langId);
                  const res = translateTextToSennaar(block.clearText, langId, {
                    grammarMode:
                      (settingsValues.sennaarGrammarMode as 'authentic' | 'literal') ?? 'authentic',
                    ignoreArticles:
                      settingsValues.sennaarIgnoreArticles !== undefined
                        ? Boolean(settingsValues.sennaarIgnoreArticles)
                        : true,
                  });
                  if (!meta || !res) return null;
                  return (
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: '6px',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                        <strong style={{ color: 'var(--text-primary)' }}>
                          {meta.nameFr} — lexique fermé ({meta.words.length} concepts, pas un alphabet A–Z)
                        </strong>
                        {' · '}
                        {res.recognizedCount}/{res.totalInputWords} mots reconnus
                        {res.unknownWords.length > 0 && (
                          <span> · hors lexique : {res.unknownWords.join(', ')}</span>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Exemples du jeu :</span>
                        {meta.examples.map((ex) => (
                          <button
                            key={ex.input}
                            type="button"
                            onClick={() => onChange({ ...block, clearText: ex.input })}
                            className="sr-btn-ghost"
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
                  );
                })()
              : undefined
          }
          onChangeSetting={(key, val) =>
            onChange(applyBlockSettingsPatch(block, key, val) as typeof block)
          }
          onChangeSettingBatch={(patch) =>
            onChange(applyBlockSettingsBatch(block, patch) as typeof block)
          }
          onAddStackStep={(nextModId, insertAfterIdx) => {
            const seedStack: CipherStackStepInput[] =
              block.cipherStack && block.cipherStack.length >= 2
                ? block.cipherStack
                : [{ moduleId: block.moduleId, options: { ...encodeOpts } }];
            if (insertAfterIdx !== undefined && insertAfterIdx < seedStack.length - 1) {
              const nextSteps = [
                ...seedStack.slice(0, insertAfterIdx + 1),
                { moduleId: nextModId, options: getDefaultOptionsForStackStep(nextModId) },
                ...seedStack.slice(insertAfterIdx + 1),
              ];
              const normalized = normalizeCipherStackOrdering(nextSteps);
              const lastStep = normalized[normalized.length - 1];
              onChange({
                ...block,
                moduleId: lastStep.moduleId,
                cipherStack: normalized.length >= 2 ? normalized : undefined,
              });
              return;
            }
            const inserted = insertCipherIntoStack(seedStack, nextModId);
            if (!inserted.ok) return;
            const lastStep = inserted.steps[inserted.steps.length - 1];
            onChange({
              ...block,
              moduleId: lastStep.moduleId,
              cipherStack: inserted.steps.length >= 2 ? inserted.steps : undefined,
            });
          }}
          onChangeStepModule={(idx, nextModId) => {
            if (!block.cipherStack || block.cipherStack.length < 2) {
              onChange({ ...block, moduleId: nextModId });
              return;
            }
            const baseStack = normalizeCipherStackOrdering(block.cipherStack);
            const updated = baseStack.map((st, i) =>
              i === idx ? { moduleId: nextModId, options: getDefaultOptionsForStackStep(nextModId) } : st,
            );
            const last = updated[updated.length - 1];
            onChange({
              ...block,
              moduleId: last.moduleId,
              cipherStack: updated,
            });
          }}
          onReorderStack={(nextStack) => {
            const normalized = normalizeCipherStackOrdering(nextStack);
            const last = normalized[normalized.length - 1] ?? { moduleId: block.moduleId };
            onChange({
              ...block,
              moduleId: last.moduleId,
              cipherStack: normalized.length >= 2 ? normalized : undefined,
            });
          }}
          onUpdateStackStep={(idx, patch) => {
            const baseStack: CipherStackStepInput[] =
              block.cipherStack && block.cipherStack.length >= 2
                ? [...normalizeCipherStackOrdering(block.cipherStack)]
                : [{ moduleId: block.moduleId, options: { ...encodeOpts } }];
            if (!baseStack[idx]) return;
            baseStack[idx] = {
              ...baseStack[idx],
              options: { ...(baseStack[idx].options ?? {}), ...patch } as EncodeOptions,
            };
            let nextBlock: typeof block = {
              ...block,
              cipherStack: baseStack.length >= 2 ? baseStack : undefined,
            };
            if (idx === baseStack.length - 1) {
              nextBlock = applyBlockSettingsBatch(nextBlock, patch) as typeof block;
            }
            onChange(nextBlock);
          }}
          onRemoveStackStep={(idx) => {
            const baseStack = normalizeCipherStackOrdering(
              block.cipherStack && block.cipherStack.length >= 2
                ? block.cipherStack
                : [{ moduleId: block.moduleId, options: { ...encodeOpts } }],
            );
            const remaining = baseStack.filter((_, i) => i !== idx);
            if (remaining.length === 0) {
              onConvertToPlain?.();
              return;
            }
            if (remaining.length === 1) {
              const only = remaining[0];
              const stepOpts: Record<string, string | number | boolean> = {};
              const defaults = getDefaultOptionsForStackStep(only.moduleId);
              for (const [k, v] of Object.entries({ ...defaults, ...(only.options ?? {}) })) {
                if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
                  stepOpts[k] = v;
                }
              }
              const resetBlock: typeof block = {
                ...block,
                moduleId: only.moduleId,
                cipherStack: undefined,
                pluginOptions: undefined,
              };
              onChange(applyBlockSettingsBatch(resetBlock, stepOpts) as typeof block);
              return;
            }
            const last = remaining[remaining.length - 1];
            onChange({
              ...block,
              moduleId: last.moduleId,
              cipherStack: remaining,
            });
          }}
          onOpenMenu={onOpenMenu}
          onConvertToPlain={onConvertToPlain}
          onDownloadSvg={
            block.clearText.trim()
              ? () => {
                  if (onRequestExport) {
                    onRequestExport({
                      kind: 'cipher',
                      title: stackChainLabel,
                      filenameBase: `${block.moduleId}-${block.id}`,
                      moduleId: block.moduleId,
                      complementModuleId: block.complementModuleId || undefined,
                      clearText: block.clearText,
                      encodeOpts,
                    });
                  } else {
                    // Encodage différé : l'aperçu SVG n'est produit qu'au
                    // moment où l'utilisateur demande le téléchargement.
                    const svg = extractCipherSvg(
                      block.moduleId,
                      block.complementModuleId || undefined,
                      block.clearText,
                      encodeOpts,
                    );
                    if (svg) {
                      downloadSvgString(svg, `${block.moduleId}-${block.id}.svg`);
                    }
                  }
                }
              : undefined
          }
          onDelete={onDelete}
          onClose={onStopEdit}
        />
      )}

      <SrSolutionTooltip state={!isEditing && effectiveView === 'participant' ? hoverTip : null} />
    </>
  );
}

// ── 2. Gilwell Block (Direct Inline Editing + Pion Menu + Context Settings) ─

const PION_PALETTE = [
  { id: 'default', label: 'Défaut', color: '' },
  { id: 'blue', label: 'Bleu', color: '#3B82F6' },
  { id: 'emerald', label: 'Émeraude', color: '#10B981' },
  { id: 'amber', label: 'Ambre', color: '#F59E0B' },
  { id: 'red', label: 'Rouge', color: '#EF4444' },
  { id: 'violet', label: 'Violet', color: '#8B5CF6' },
] as const;

type GilwellInlineEdit =
  | {
      kind: 'step-text';
      stepId: string;
      value: string;
      left: number;
      top: number;
      width: number;
      height: number;
    }
  | {
      kind: 'north-label';
      value: string;
      left: number;
      top: number;
      width: number;
      height: number;
    }
  | {
      kind: 'start-label';
      colKey: string;
      value: string;
      left: number;
      top: number;
      width: number;
      height: number;
    };

type GilwellElementMenu =
  | { kind: 'step-pion'; stepId: string; x: number; y: number }
  | { kind: 'step-badge'; stepId: string; x: number; y: number }
  | { kind: 'step-arrow'; stepId: string; x: number; y: number }
  | { kind: 'axis-line'; x: number; y: number }
  | { kind: 'north-arrow'; x: number; y: number }
  | { kind: 'start-toggle'; x: number; y: number }
  | { kind: 'flow-connector'; x: number; y: number }
  | { kind: 'col-divider'; x: number; y: number };

const GILWELL_ELEMENT_KEYS: Record<
  Exclude<GilwellElementMenu['kind'], 'step-pion' | 'step-arrow'>,
  { title: string; keys: string[] }
> = {
  'axis-line': {
    title: 'Axe & Points de terminaison',
    keys: ['axisVisible', 'axisLineStyle', 'nodeStyle', 'nodeSize', 'avoidCenterAxisText'],
  },
  'north-arrow': {
    title: 'Flèche du Nord / Vent',
    keys: ['showNorth', 'northLabel', 'readingDirection', 'fontFamily', 'fontSizeMode', 'fontSizeBase'],
  },
  'start-toggle': {
    title: 'Titre de départ & colonnes',
    keys: ['showStart', 'startLabel', 'subsequentStartMode', 'suiteTemplate', 'fontFamily', 'fontSizeBase'],
  },
  'step-badge': {
    title: 'Séparateurs & Badges',
    keys: [
      'badgeShape',
      'badgeFilled',
      'numberingEnabled',
      'numberingFormat',
      'numberingPosition',
      'numberingStartAt',
      'numberingPrefix',
      'numberingSuffix',
    ],
  },
  'flow-connector': {
    title: 'Connecteurs de flux',
    keys: [
      'flowConnectorEnabled',
      'flowConnectorShape',
      'flowConnectorLineStyle',
      'flowConnectorShowArrow',
      'flowConnectorShowLabel',
    ],
  },
  'col-divider': {
    title: 'Colonnes & Disposition',
    keys: [
      'pageFormat',
      'readingDirection',
      'columnsPerPage',
      'autoFitColumns',
      'showColumnDividers',
      'margin',
      'wrapWidth',
    ],
  },
};

export function GilwellBlockEditor({
  block,
  popupOpen,
  onClosePopup,
  onChange,
  onRequestExport,
}: BlockEditorProps<Extract<CarnetBlock, { type: 'gilwell' }>>) {
  const theme = useResolvedTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const inlineEditRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [inlineEdit, setInlineEdit] = useState<GilwellInlineEdit | null>(null);
  const [elementMenu, setElementMenu] = useState<GilwellElementMenu | null>(null);

  const previewOpts = useMemo(
    () => buildGilwellPreviewOptions(block, theme === 'dark'),
    [block, theme],
  );

  const svgPages = useMemo(
    () => renderGilwellSvgPages(block.steps, block.readingDirection, previewOpts),
    [block.steps, block.readingDirection, previewOpts],
  );

  const svgString = svgPages[0] || '';
  const schema = useMemo(() => getModuleSettingsSchema('gilwell'), []);
  const settingsValues = useMemo(() => getBlockSettingsValues(block), [block]);

  const focusedElementSchema = useMemo(() => {
    if (!elementMenu) return [];
    if (elementMenu.kind === 'step-pion') {
      const keys = new Set(['nodeStyle', 'nodeSize']);
      return schema.filter((f) => keys.has(f.key)).map(({ group: _g, ...rest }) => rest);
    }
    if (elementMenu.kind === 'step-arrow') {
      const keys = new Set(['arrowLength', 'avoidCenterAxisText']);
      return schema.filter((f) => keys.has(f.key)).map(({ group: _g, ...rest }) => rest);
    }
    const spec = GILWELL_ELEMENT_KEYS[elementMenu.kind];
    const keySet = new Set(spec.keys);
    return schema.filter((f) => keySet.has(f.key)).map(({ group: _g, ...rest }) => rest);
  }, [elementMenu, schema]);

  const updateStep = (idx: number, patch: Partial<typeof block.steps[number]>) => {
    const next = block.steps.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChange({ ...block, steps: next });
  };

  const updateStepById = (stepId: string, patch: Partial<typeof block.steps[number]>) => {
    const next = block.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s));
    onChange({ ...block, steps: next });
  };

  const addStep = () => {
    onChange({
      ...block,
      steps: [
        ...block.steps,
        {
          id: `g_${Date.now()}`,
          azimuth: 90,
          distanceM: 350,
          label: `Point ${block.steps.length + 1}`,
          text: 'Continuer sur le sentier principal',
        },
      ],
    });
  };

  const getDefaultStepText = (step: typeof block.steps[number]) => {
    if (step.customText !== undefined) return step.customText;
    if (step.label) return `${step.azimuth}° sur ${step.distanceM}m · ${step.label}`;
    const tpl = block.stepTextTemplate || '{azimut}° sur {distance}m';
    return tpl
      .replace(/\{azimut\}/gi, String(Math.round(step.azimuth)))
      .replace(/\{distance\}/gi, String(Math.round(step.distanceM)));
  };

  const commitInlineEdit = (edit: GilwellInlineEdit | null) => {
    if (!edit) return;
    if (edit.kind === 'step-text') {
      updateStepById(edit.stepId, { customText: edit.value });
    } else if (edit.kind === 'north-label') {
      onChange({ ...block, northLabel: edit.value || 'NORD' });
    } else if (edit.kind === 'start-label') {
      if (edit.colKey === 'p1-c1') {
        onChange({ ...block, startLabel: edit.value || 'DÉPART' });
      } else {
        onChange({
          ...block,
          pageStartOverrides: {
            ...(block.pageStartOverrides || {}),
            [edit.colKey]: edit.value,
          },
        });
      }
    }
    setInlineEdit(null);
  };

  useEffect(() => {
    if (!inlineEdit) return;
    const onOutside = (e: MouseEvent) => {
      if (inlineEditRef.current && !inlineEditRef.current.contains(e.target as Node)) {
        commitInlineEdit(inlineEdit);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  });

  const handleSvgClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = (e.target as Element | null)?.closest<Element>('[data-gw-role]');
    if (!target) {
      setElementMenu(null);
      if (inlineEdit) commitInlineEdit(inlineEdit);
      return;
    }

    const role = target.getAttribute('data-gw-role');
    const containerRect = containerRef.current?.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const clickX = Math.round(e.clientX || targetRect.right + 8);
    const clickY = Math.round(e.clientY || targetRect.top - 12);

    if (role === 'step-pion' || role === 'step-badge' || role === 'step-arrow') {
      e.stopPropagation();
      if (inlineEdit) commitInlineEdit(inlineEdit);
      const stepId = target.getAttribute('data-step-id');
      if (stepId) {
        setElementMenu({
          kind: role,
          stepId,
          x: role === 'step-pion' ? Math.round(targetRect.right + 8) : clickX,
          y: role === 'step-pion' ? Math.round(targetRect.top - 12) : clickY,
        });
      }
      return;
    }

    if (
      role === 'axis-line' ||
      role === 'north-arrow' ||
      role === 'start-toggle' ||
      role === 'flow-connector' ||
      role === 'col-divider'
    ) {
      e.stopPropagation();
      if (inlineEdit) commitInlineEdit(inlineEdit);
      setElementMenu({ kind: role, x: clickX, y: clickY });
      return;
    }

    if (role === 'step-text' && containerRect) {
      e.stopPropagation();
      setElementMenu(null);
      const stepId = target.getAttribute('data-step-id');
      const step = block.steps.find((s) => s.id === stepId);
      if (!step) return;
      const w = Math.max(150, targetRect.width + 24);
      const h = Math.max(28, targetRect.height + 8);
      setInlineEdit({
        kind: 'step-text',
        stepId: step.id,
        value: getDefaultStepText(step),
        left: Math.max(4, targetRect.left - containerRect.left - 6),
        top: Math.max(4, targetRect.top - containerRect.top - 4),
        width: Math.min(w, Math.max(160, containerRect.width - 12)),
        height: h,
      });
      return;
    }

    if (role === 'north-label' && containerRect) {
      e.stopPropagation();
      setElementMenu(null);
      const w = Math.max(120, targetRect.width + 36);
      setInlineEdit({
        kind: 'north-label',
        value: block.northLabel ?? 'NORD',
        left: Math.max(4, targetRect.left + targetRect.width / 2 - containerRect.left - w / 2),
        top: Math.max(2, targetRect.top - containerRect.top - 4),
        width: w,
        height: Math.max(26, targetRect.height + 6),
      });
      return;
    }

    if (role === 'start-label' && containerRect) {
      e.stopPropagation();
      setElementMenu(null);
      const colKey = target.getAttribute('data-col-key') || 'p1-c1';
      const currentValue =
        colKey === 'p1-c1'
          ? (block.startLabel ?? 'DÉPART')
          : (block.pageStartOverrides?.[colKey] ?? (target.textContent || 'DÉPART'));
      const w = Math.max(130, targetRect.width + 36);
      setInlineEdit({
        kind: 'start-label',
        colKey,
        value: currentValue,
        left: Math.max(4, targetRect.left + targetRect.width / 2 - containerRect.left - w / 2),
        top: Math.max(2, targetRect.top - containerRect.top - 4),
        width: w,
        height: Math.max(26, targetRect.height + 6),
      });
    }
  };

  const activeStepId =
    elementMenu && 'stepId' in elementMenu ? elementMenu.stepId : null;
  const activeElementStep = activeStepId
    ? block.steps.find((s) => s.id === activeStepId) || null
    : null;
  const activeElementIdx = activeElementStep
    ? block.steps.findIndex((s) => s.id === activeElementStep.id)
    : -1;

  return (
    <>
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}
      >
        <div
          ref={containerRef}
          onClick={handleSvgClick}
          className="w-full [&>svg]:max-w-full [&>svg]:h-auto"
          style={{
            position: 'relative',
            flex: 1,
            minWidth: 0,
            textAlign: block.textAlign || 'left',
            overflow: 'visible',
            padding: '4px 0',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
          title="Cliquer sur un texte ou titre pour l'éditer · Cliquer sur un pion pour ses paramètres · Clic droit pour tout configurer"
        >
          {svgPages.map((pgSvg, pIdx) => (
            <div key={pIdx} className="max-w-full [&>svg]:max-w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: pgSvg }} />
          ))}

        {/* Rappels discrets en place quand un élément est masqué pour pouvoir le réafficher en 1 clic */}
        {(block.showNorth === false || block.showStart === false || block.axisVisible === false) && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6px',
              alignItems: 'center',
              fontSize: '11px',
              color: 'var(--text-dim)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {block.showNorth === false && (
              <button
                type="button"
                className="sr-btn-ghost"
                style={{ height: '22px', padding: '0 7px', fontSize: '11px' }}
                onClick={() => onChange({ ...block, showNorth: true })}
              >
                + Afficher le Nord
              </button>
            )}
            {block.showStart === false && (
              <button
                type="button"
                className="sr-btn-ghost"
                style={{ height: '22px', padding: '0 7px', fontSize: '11px' }}
                onClick={() => onChange({ ...block, showStart: true })}
              >
                + Afficher Départ
              </button>
            )}
            {block.axisVisible === false && (
              <button
                type="button"
                className="sr-btn-ghost"
                style={{ height: '22px', padding: '0 7px', fontSize: '11px' }}
                onClick={() => onChange({ ...block, axisVisible: true })}
              >
                + Afficher l’axe central
              </button>
            )}
          </div>
        )}

        {/* Édition directe en place du texte de flèche ou des titres NORD / DÉPART / SUITE + paramètres directs du texte */}
        {inlineEdit && inlineEdit.kind === 'step-text' && (
          <div
            ref={inlineEditRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              left: `${inlineEdit.left}px`,
              top: `${inlineEdit.top}px`,
              zIndex: 30,
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <textarea
              autoFocus
              value={inlineEdit.value}
              onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  commitInlineEdit(inlineEdit);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setInlineEdit(null);
                }
              }}
              className="sr-input font-mono"
              style={{
                width: `${inlineEdit.width}px`,
                minHeight: `${inlineEdit.height}px`,
                fontSize: '12px',
                lineHeight: 1.3,
                padding: '3px 6px',
                boxShadow: 'var(--shadow-menu)',
                background: 'var(--bg-elevated)',
                resize: 'both',
              }}
            />
            <div
              className="sr-role-menu"
              style={{ flexDirection: 'row', alignItems: 'center', gap: '4px', padding: '3px 6px', width: 'fit-content' }}
            >
              <button
                type="button"
                className="sr-btn-ghost"
                style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                onClick={() =>
                  onChange({
                    ...block,
                    avoidCenterAxisText: !(block.avoidCenterAxisText ?? true),
                  })
                }
              >
                {(block.avoidCenterAxisText ?? true) ? 'Écart axe : Oui' : 'Écart axe : Non'}
              </button>
              <button
                type="button"
                className="sr-btn-ghost"
                style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                onClick={() => {
                  updateStepById(inlineEdit.stepId, { customText: undefined });
                  setInlineEdit(null);
                }}
              >
                Auto
              </button>
              <button
                type="button"
                className="sr-btn-ghost"
                style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                onClick={() => commitInlineEdit(inlineEdit)}
              >
                OK
              </button>
            </div>
          </div>
        )}

        {inlineEdit && (inlineEdit.kind === 'north-label' || inlineEdit.kind === 'start-label') && (
          <div
            ref={inlineEditRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              left: `${inlineEdit.left}px`,
              top: `${inlineEdit.top}px`,
              zIndex: 30,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <input
              type="text"
              autoFocus
              value={inlineEdit.value}
              onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitInlineEdit(inlineEdit);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setInlineEdit(null);
                }
              }}
              className="sr-input"
              style={{
                width: `${inlineEdit.width}px`,
                height: `${inlineEdit.height}px`,
                fontSize: '12.5px',
                fontWeight: 700,
                textAlign: 'center',
                padding: '2px 8px',
                boxShadow: 'var(--shadow-menu)',
                background: 'var(--bg-elevated)',
              }}
            />
            <div
              className="sr-role-menu"
              style={{ flexDirection: 'row', alignItems: 'center', gap: '4px', padding: '3px 6px' }}
            >
              {inlineEdit.kind === 'north-label' ? (
                <button
                  type="button"
                  className="sr-btn-ghost"
                  style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                  onClick={() => {
                    onChange({ ...block, showNorth: false });
                    setInlineEdit(null);
                  }}
                >
                  Masquer Nord
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="sr-btn-ghost"
                    style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                    onClick={() => {
                      onChange({ ...block, showStart: false });
                      setInlineEdit(null);
                    }}
                  >
                    Masquer Départ
                  </button>
                  <button
                    type="button"
                    className="sr-btn-ghost"
                    style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                    onClick={() =>
                      onChange({
                        ...block,
                        subsequentStartMode:
                          (block.subsequentStartMode ?? 'repeat-start') === 'repeat-start'
                            ? 'suite'
                            : 'repeat-start',
                      })
                    }
                  >
                    {(block.subsequentStartMode ?? 'repeat-start') === 'repeat-start'
                      ? 'Colonnes : Départ'
                      : 'Colonnes : Suite'}
                  </button>
                </>
              )}
              <button
                type="button"
                className="sr-btn-ghost"
                style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                onClick={() => commitInlineEdit(inlineEdit)}
              >
                OK
              </button>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Menu contextuel ciblé sur l'élément cliqué (axe, flèche du Nord, pion, badge, flèche d'étape, connecteur, colonnes) */}
      <SrMenuShell
        ariaLabel="Paramètres de l'élément Gilwell"
        position={elementMenu ? { x: elementMenu.x, y: elementMenu.y } : null}
        width={284}
        estimatedHeight={elementMenu?.kind === 'step-pion' ? 340 : 280}
        onClose={() => setElementMenu(null)}
      >
        {() => {
          if (!elementMenu) return null;

          // 1. Pion (point de terminaison + style individuel)
          if (elementMenu.kind === 'step-pion' && activeElementStep) {
            return (
              <div
                style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '4px' }}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--text-dim)',
                  }}
                >
                  <span>Pion #{activeElementIdx + 1} · {activeElementStep.azimuth}° · {activeElementStep.distanceM}m</span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                    {(activeElementStep.customNumber ||
                      activeElementStep.customColor ||
                      activeElementStep.customTextColor ||
                      activeElementStep.customText !== undefined) && (
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: '22px', height: '22px' }}
                        title="Réinitialiser tous les paramètres du pion"
                        onClick={() =>
                          updateStepById(activeElementStep.id, {
                            customNumber: undefined,
                            customColor: undefined,
                            customTextColor: undefined,
                            customText: undefined,
                          })
                        }
                      >
                        <RotateCcw size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="sr-role-iconbtn"
                      style={{ width: '22px', height: '22px', color: 'var(--text-secondary)' }}
                      title="Exporter Gilwell (PNG / SVG)"
                      aria-label="Exporter Gilwell"
                      onClick={() =>
                        onRequestExport
                          ? onRequestExport({
                              kind: 'svg',
                              title: block.title || 'Croquis Gilwell',
                              filenameBase: `gilwell-${block.id}`,
                              svg: svgString,
                            })
                          : downloadSvgString(svgString, `gilwell-${block.id}.svg`)
                      }
                    >
                      <Download size={12.5} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                    Numéro / repère du pion
                  </span>
                  <input
                    type="text"
                    value={activeElementStep.customNumber ?? ''}
                    placeholder={`Auto (${(block.numberingStartAt ?? 1) + activeElementIdx})`}
                    onChange={(e) =>
                      updateStepById(activeElementStep.id, {
                        customNumber: e.target.value || undefined,
                      })
                    }
                    className="sr-input font-mono"
                    style={{ fontSize: '12px', padding: '4px 8px' }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                    Couleur pion &amp; flèche
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {PION_PALETTE.map((p) => {
                      const active = (activeElementStep.customColor || '') === p.color;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          title={p.label}
                          onClick={() =>
                            updateStepById(activeElementStep.id, {
                              customColor: p.color || undefined,
                            })
                          }
                          style={{
                            width: '20px',
                            height: '20px',
                            borderRadius: '50%',
                            border: active
                              ? '2px solid var(--accent-primary)'
                              : '1px solid var(--border-strong)',
                            background: p.color || 'var(--text-primary)',
                            cursor: 'pointer',
                          }}
                        />
                      );
                    })}
                    <input
                      type="color"
                      title="Couleur personnalisée"
                      value={activeElementStep.customColor || '#ABF1BA'}
                      onChange={(e) =>
                        updateStepById(activeElementStep.id, { customColor: e.target.value })
                      }
                      style={{
                        width: '22px',
                        height: '22px',
                        padding: 0,
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                    Couleur du texte
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {PION_PALETTE.map((p) => {
                      const active = (activeElementStep.customTextColor || '') === p.color;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          title={p.label}
                          onClick={() =>
                            updateStepById(activeElementStep.id, {
                              customTextColor: p.color || undefined,
                            })
                          }
                          style={{
                            width: '20px',
                            height: '20px',
                            borderRadius: '50%',
                            border: active
                              ? '2px solid var(--accent-primary)'
                              : '1px solid var(--border-strong)',
                            background: p.color || 'var(--text-primary)',
                            cursor: 'pointer',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {focusedElementSchema.length > 0 && (
                  <>
                    <SrMenuDivider />
                    <SrModuleSettingsForm
                      schema={focusedElementSchema}
                      values={settingsValues}
                      onChange={(k, v) =>
                        onChange(applyBlockSettingsPatch(block, k, v) as typeof block)
                      }
                      compact
                    />
                  </>
                )}

                {block.steps.length > 1 && (
                  <>
                    <SrMenuDivider />
                    <button
                      role="menuitem"
                      type="button"
                      className="sr-role-menuitem"
                      data-danger="true"
                      style={{ minHeight: '28px', fontSize: '12px', color: 'var(--semantic-red)' }}
                      onClick={() => {
                        onChange({
                          ...block,
                          steps: block.steps.filter((s) => s.id !== activeElementStep.id),
                        });
                        setElementMenu(null);
                      }}
                    >
                      <span>Supprimer ce pion</span>
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            );
          }

          // 2. Flèche d'étape (azimut, distance, longueur flèche, couleur)
          if (elementMenu.kind === 'step-arrow' && activeElementStep) {
            return (
              <div
                style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '4px' }}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--text-dim)',
                  }}
                >
                  <span>Flèche #{activeElementIdx + 1} · Orientation &amp; Style</span>
                  <button
                    type="button"
                    className="sr-role-iconbtn"
                    style={{ width: '22px', height: '22px', color: 'var(--text-secondary)' }}
                    title="Exporter Gilwell (PNG / SVG)"
                    aria-label="Exporter Gilwell"
                    onClick={() =>
                      onRequestExport
                        ? onRequestExport({
                            kind: 'svg',
                            title: block.title || 'Croquis Gilwell',
                            filenameBase: `gilwell-${block.id}`,
                            svg: svgString,
                          })
                        : downloadSvgString(svgString, `gilwell-${block.id}.svg`)
                    }
                  >
                    <Download size={12.5} strokeWidth={1.5} />
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Azimut (°)</span>
                    <input
                      type="number"
                      min={0}
                      max={359}
                      value={activeElementStep.azimuth}
                      onChange={(e) =>
                        updateStepById(activeElementStep.id, {
                          azimuth: Number(e.target.value) || 0,
                        })
                      }
                      className="sr-input font-mono tabular-nums"
                      style={{ fontSize: '12px', padding: '4px 7px' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Distance (m)</span>
                    <input
                      type="number"
                      min={0}
                      step={10}
                      value={activeElementStep.distanceM}
                      onChange={(e) =>
                        updateStepById(activeElementStep.id, {
                          distanceM: Number(e.target.value) || 0,
                        })
                      }
                      className="sr-input font-mono tabular-nums"
                      style={{ fontSize: '12px', padding: '4px 7px' }}
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                    Couleur de cette flèche
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {PION_PALETTE.map((p) => {
                      const active = (activeElementStep.customColor || '') === p.color;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          title={p.label}
                          onClick={() =>
                            updateStepById(activeElementStep.id, {
                              customColor: p.color || undefined,
                            })
                          }
                          style={{
                            width: '19px',
                            height: '19px',
                            borderRadius: '50%',
                            border: active
                              ? '2px solid var(--accent-primary)'
                              : '1px solid var(--border-strong)',
                            background: p.color || 'var(--text-primary)',
                            cursor: 'pointer',
                          }}
                        />
                      );
                    })}
                    <input
                      type="color"
                      value={activeElementStep.customColor || '#ABF1BA'}
                      onChange={(e) =>
                        updateStepById(activeElementStep.id, { customColor: e.target.value })
                      }
                      style={{
                        width: '22px',
                        height: '22px',
                        padding: 0,
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                      }}
                    />
                  </div>
                </div>
                <SrMenuDivider />
                <SrModuleSettingsForm
                  schema={focusedElementSchema}
                  values={settingsValues}
                  onChange={(k, v) =>
                    onChange(applyBlockSettingsPatch(block, k, v) as typeof block)
                  }
                  compact
                />
              </div>
            );
          }

          // 3. Badge / Séparateur numéroté + autres éléments (axe, flèche du Nord, flux, colonnes)
          const title =
            elementMenu.kind === 'step-badge' && activeElementStep
              ? `Badge #${activeElementIdx + 1} · Séparateurs`
              : elementMenu.kind !== 'step-pion' && elementMenu.kind !== 'step-arrow'
                ? GILWELL_ELEMENT_KEYS[elementMenu.kind].title
                : 'Paramètres';

          return (
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '4px' }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--text-dim)',
                }}
              >
                <span>{title}</span>
                <button
                  type="button"
                  className="sr-role-iconbtn"
                  style={{ width: '22px', height: '22px', color: 'var(--text-secondary)' }}
                  title="Exporter Gilwell (PNG / SVG)"
                  aria-label="Exporter Gilwell"
                  onClick={() =>
                    onRequestExport
                      ? onRequestExport({
                          kind: 'svg',
                          title: block.title || 'Croquis Gilwell',
                          filenameBase: `gilwell-${block.id}`,
                          svg: svgString,
                        })
                      : downloadSvgString(svgString, `gilwell-${block.id}.svg`)
                  }
                >
                  <Download size={12.5} strokeWidth={1.5} />
                </button>
              </div>

              {elementMenu.kind === 'step-badge' && activeElementStep && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                    Numéro personnalisé de ce badge
                  </span>
                  <input
                    type="text"
                    value={activeElementStep.customNumber ?? ''}
                    placeholder={`Auto (${(block.numberingStartAt ?? 1) + activeElementIdx})`}
                    onChange={(e) =>
                      updateStepById(activeElementStep.id, {
                        customNumber: e.target.value || undefined,
                      })
                    }
                    className="sr-input font-mono"
                    style={{ fontSize: '12px', padding: '4px 8px' }}
                  />
                </div>
              )}

              <SrModuleSettingsForm
                schema={focusedElementSchema}
                values={settingsValues}
                onChange={(k, v) =>
                  onChange(applyBlockSettingsPatch(block, k, v) as typeof block)
                }
                compact
              />
            </div>
          );
        }}
      </SrMenuShell>

      <SrPopupModal
        isOpen={popupOpen}
        onClose={onClosePopup}
        title={block.title || 'Croquis Gilwell'}
        subtitle={`${block.steps.length} tronçons · ${block.steps.reduce((a, s) => a + s.distanceM, 0)} m cumulés`}
        maxWidth={720}
        footer={
          <>
            <button
              type="button"
              className="sr-btn-secondary"
              onClick={() =>
                onRequestExport
                  ? onRequestExport({
                      kind: 'svg',
                      title: block.title || 'Croquis Gilwell',
                      filenameBase: `gilwell-${block.id}`,
                      svg: svgString,
                    })
                  : downloadSvgString(svgString, `gilwell-${block.id}.svg`)
              }
            >
              <Download size={13} />
              <span>Télécharger / Exporter…</span>
            </button>
            <button type="button" className="sr-btn-primary" onClick={onClosePopup}>
              Fermer
            </button>
          </>
        }
      >
        <div>
          <div className="lbl">Titre (export Markdown)</div>
          <input
            type="text"
            value={block.title}
            onChange={(e) => onChange({ ...block, title: e.target.value })}
            className="sr-input w-full"
          />
        </div>

        <SrModuleSettingsForm
          schema={schema}
          values={settingsValues}
          onChange={(k, v) => onChange(applyBlockSettingsPatch(block, k, v) as typeof block)}
        />

        <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '10px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ background: 'var(--bg-dark)', color: 'var(--text-secondary)', textAlign: 'left' }}>
                <th style={{ padding: '7px 10px' }}>#</th>
                <th style={{ padding: '7px 10px' }}>Azimut (°)</th>
                <th style={{ padding: '7px 10px' }}>Distance (m)</th>
                <th style={{ padding: '7px 10px' }}>Repère</th>
                <th style={{ padding: '7px 10px' }}>Instruction</th>
                <th style={{ padding: '7px 6px' }} />
              </tr>
            </thead>
            <tbody>
              {block.steps.map((step, idx) => (
                <tr key={step.id} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                  <td className="font-mono tabular-nums" style={{ padding: '6px 10px', color: 'var(--text-dim)' }}>
                    {idx + 1}
                  </td>
                  <td style={{ padding: '6px 8px' }}>
                    <input
                      type="number"
                      min={0}
                      max={359}
                      value={step.azimuth}
                      onChange={(e) => updateStep(idx, { azimuth: Number(e.target.value) || 0 })}
                      className="sr-input font-mono tabular-nums"
                      style={{ width: '72px' }}
                    />
                  </td>
                  <td style={{ padding: '6px 8px' }}>
                    <input
                      type="number"
                      min={10}
                      step={10}
                      value={step.distanceM}
                      onChange={(e) => updateStep(idx, { distanceM: Number(e.target.value) || 0 })}
                      className="sr-input font-mono tabular-nums"
                      style={{ width: '84px' }}
                    />
                  </td>
                  <td style={{ padding: '6px 8px' }}>
                    <input
                      type="text"
                      value={step.label}
                      onChange={(e) => updateStep(idx, { label: e.target.value })}
                      className="sr-input w-full"
                    />
                  </td>
                  <td style={{ padding: '6px 8px' }}>
                    <input
                      type="text"
                      value={step.text}
                      onChange={(e) => updateStep(idx, { text: e.target.value })}
                      className="sr-input w-full"
                    />
                  </td>
                  <td style={{ padding: '6px 6px', textAlign: 'right' }}>
                    <button
                      type="button"
                      className="btn-icon"
                      disabled={block.steps.length <= 1}
                      onClick={() =>
                        onChange({
                          ...block,
                          steps: block.steps.filter((_, i) => i !== idx),
                        })
                      }
                      style={{ color: 'var(--semantic-red)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <button type="button" className="sr-btn-secondary" onClick={addStep}>
            <Plus size={13} />
            <span>Ajouter un tronçon</span>
          </button>
        </div>
      </SrPopupModal>
    </>
  );
}

// ── 3. Elevation Profile Block (Result-Only SVG + Points Popup) ─────────────

export function ElevationBlockEditor({
  block,
  popupOpen,
  onClosePopup,
  onChange,
  onRequestExport,
}: BlockEditorProps<Extract<CarnetBlock, { type: 'elevation' }>>) {
  const [hovered, setHovered] = useState(false);
  const [metricsMenuPos, setMetricsMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [inlinePointsOpen, setInlinePointsOpen] = useState(false);
  const { stats, svg } = useMemo(
    () => renderElevationPreview(block.points, 640, 160),
    [block.points],
  );
  const schema = useMemo(() => getModuleSettingsSchema('profil_altimetrique'), []);
  const settingsValues = useMemo(() => getBlockSettingsValues(block), [block]);

  const updatePoint = (idx: number, key: 'distance_m' | 'elevation_m', val: number) => {
    const next = block.points.map((p, i) => (i === idx ? { ...p, [key]: val } : p));
    onChange({ ...block, points: next });
  };

  const addPoint = () => {
    const last = block.points[block.points.length - 1] || { distance_m: 0, elevation_m: 500 };
    onChange({
      ...block,
      points: [
        ...block.points,
        { distance_m: last.distance_m + 400, elevation_m: last.elevation_m + 60 },
      ],
    });
  };

  return (
    <>
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          padding: '4px 0',
          textAlign: block.textAlign || 'left',
          color: block.textColor || 'var(--text-primary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
          <div
            className="max-w-full overflow-visible [&>svg]:max-w-full [&>svg]:h-auto"
            onClick={(e) => {
              e.stopPropagation();
              setInlinePointsOpen((v) => !v);
            }}
            style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
            title="Cliquer sur la courbe pour modifier les points d'altitude en place"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
        {block.showMetrics !== false ? (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setMetricsMenuPos({ x: e.clientX, y: e.clientY });
            }}
            className="font-mono tabular-nums"
            style={{
              marginTop: '4px',
              fontSize: '11.5px',
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              flexWrap: 'wrap',
              gap: '12px',
              cursor: 'pointer',
              padding: '2px 4px',
              borderRadius: '4px',
            }}
            title="Cliquer pour afficher/masquer les métriques D+ / D-"
          >
            <span>D+ : +{stats.gain_d_plus} m</span>
            <span>·</span>
            <span>D- : -{stats.loss_d_minus} m</span>
            <span>·</span>
            <span>Min : {stats.min_alt} m</span>
            <span>·</span>
            <span>Max : {stats.max_alt} m</span>
          </div>
        ) : (
          <button
            type="button"
            className="sr-btn-ghost"
            style={{ height: '22px', padding: '0 6px', fontSize: '11px', marginTop: '4px', color: 'var(--text-dim)' }}
            onClick={(e) => {
              e.stopPropagation();
              onChange({ ...block, showMetrics: true });
            }}
          >
            + Afficher métriques D+ / D-
          </button>
        )}

        {inlinePointsOpen && (
          <div
            className="sr-inline-panel"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)' }}>
                Points d’altitude ({block.points.length})
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  className="sr-role-iconbtn"
                  style={{ width: '22px', height: '22px', color: 'var(--text-secondary)' }}
                  title="Exporter le profil (PNG / SVG)"
                  aria-label="Exporter le profil"
                  onClick={() =>
                    onRequestExport
                      ? onRequestExport({
                          kind: 'svg',
                          title: block.title || 'Profil altimétrique',
                          filenameBase: `profil-${block.id}`,
                          svg,
                        })
                      : downloadSvgString(svg, `profil-${block.id}.svg`)
                  }
                >
                  <Download size={12.5} strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  className="sr-btn-ghost"
                  style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                  onClick={() => onChange({ ...block, showMetrics: !(block.showMetrics !== false) })}
                >
                  {block.showMetrics !== false ? 'Masquer D+/D-' : 'Afficher D+/D-'}
                </button>
                <button
                  type="button"
                  className="sr-btn-ghost"
                  style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                  onClick={addPoint}
                >
                  + Point
                </button>
                <button
                  type="button"
                  className="sr-btn-ghost"
                  style={{ height: '22px', padding: '0 6px', fontSize: '11px' }}
                  onClick={() => setInlinePointsOpen(false)}
                >
                  OK
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {block.points.map((pt, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11.5px',
                  }}
                  className="font-mono tabular-nums"
                >
                  <input
                    type="number"
                    value={pt.distance_m}
                    onChange={(e) => updatePoint(idx, 'distance_m', Number(e.target.value) || 0)}
                    className="sr-input"
                    style={{ width: '62px', padding: '2px 5px', fontSize: '11.5px' }}
                  />
                  <span style={{ color: 'var(--text-dim)' }}>m /</span>
                  <input
                    type="number"
                    value={pt.elevation_m}
                    onChange={(e) => updatePoint(idx, 'elevation_m', Number(e.target.value) || 0)}
                    className="sr-input"
                    style={{ width: '62px', padding: '2px 5px', fontSize: '11.5px' }}
                  />
                  <span style={{ color: 'var(--text-dim)' }}>m</span>
                  {block.points.length > 2 && (
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: '18px', height: '18px', color: 'var(--semantic-red)' }}
                      onClick={() =>
                        onChange({
                          ...block,
                          points: block.points.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <SrMenuShell
        ariaLabel="Paramètres des métriques altimétriques"
        position={metricsMenuPos}
        width={256}
        estimatedHeight={120}
        onClose={() => setMetricsMenuPos(null)}
      >
        {() => (
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '4px' }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '6px',
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--text-dim)',
              }}
            >
              <span>Métriques altimétriques</span>
              <button
                type="button"
                className="sr-role-iconbtn"
                style={{ width: '22px', height: '22px', color: 'var(--text-secondary)' }}
                title="Exporter le profil (PNG / SVG)"
                aria-label="Exporter le profil"
                onClick={() =>
                  onRequestExport
                    ? onRequestExport({
                        kind: 'svg',
                        title: block.title || 'Profil altimétrique',
                        filenameBase: `profil-${block.id}`,
                        svg,
                      })
                    : downloadSvgString(svg, `profil-${block.id}.svg`)
                }
              >
                <Download size={12.5} strokeWidth={1.5} />
              </button>
            </div>
            <SrModuleSettingsForm
              schema={schema}
              values={settingsValues}
              onChange={(k, v) => onChange(applyBlockSettingsPatch(block, k, v) as typeof block)}
              compact
            />
            <SrMenuDivider />
            <button
              role="menuitem"
              type="button"
              className="sr-role-menuitem"
              style={{ minHeight: '28px', fontSize: '12px' }}
              onClick={() => {
                setMetricsMenuPos(null);
                setInlinePointsOpen(true);
              }}
            >
              <span>Éditer les points d’altitude en place</span>
            </button>
          </div>
        )}
      </SrMenuShell>

      <SrPopupModal
        isOpen={popupOpen}
        onClose={onClosePopup}
        title={block.title || 'Profil altimétrique'}
        subtitle={`D+ +${stats.gain_d_plus} m · D- -${stats.loss_d_minus} m`}
        maxWidth={560}
        footer={
          <>
            <button
              type="button"
              className="sr-btn-secondary"
              onClick={() =>
                onRequestExport
                  ? onRequestExport({
                      kind: 'svg',
                      title: block.title || 'Profil altimétrique',
                      filenameBase: `profil-${block.id}`,
                      svg,
                    })
                  : downloadSvgString(svg, `profil-${block.id}.svg`)
              }
            >
              <Download size={13} />
              <span>Télécharger / Exporter…</span>
            </button>
            <button type="button" className="sr-btn-primary" onClick={onClosePopup}>
              Fermer
            </button>
          </>
        }
      >
        <div>
          <div className="lbl">Titre (export Markdown)</div>
          <input
            type="text"
            value={block.title}
            onChange={(e) => onChange({ ...block, title: e.target.value })}
            className="sr-input w-full"
          />
        </div>

        <SrModuleSettingsForm
          schema={schema}
          values={settingsValues}
          onChange={(k, v) => onChange(applyBlockSettingsPatch(block, k, v) as typeof block)}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {block.points.map((pt, idx) => (
            <div
              key={idx}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 8px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                fontSize: '12px',
              }}
              className="font-mono tabular-nums"
            >
              <input
                type="number"
                value={pt.distance_m}
                onChange={(e) => updatePoint(idx, 'distance_m', Number(e.target.value) || 0)}
                className="sr-input"
                style={{ width: '68px', padding: '3px 6px' }}
              />
              <span style={{ color: 'var(--text-dim)' }}>m /</span>
              <input
                type="number"
                value={pt.elevation_m}
                onChange={(e) => updatePoint(idx, 'elevation_m', Number(e.target.value) || 0)}
                className="sr-input"
                style={{ width: '68px', padding: '3px 6px' }}
              />
              <span style={{ color: 'var(--text-dim)' }}>m</span>
              {block.points.length > 2 && (
                <button
                  type="button"
                  className="btn-icon"
                  style={{ width: '20px', height: '20px', color: 'var(--semantic-red)' }}
                  onClick={() =>
                    onChange({
                      ...block,
                      points: block.points.filter((_, i) => i !== idx),
                    })
                  }
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>

        <div>
          <button type="button" className="sr-btn-secondary" onClick={addPoint}>
            <Plus size={13} />
            <span>Ajouter un point</span>
          </button>
        </div>
      </SrPopupModal>
    </>
  );
}

// ── 4. General Map Block (Carte générale pleine page) ───────────────────────

/**
 * Carte générale : même rendu qu'un extrait de carte du carnet, mais cadrée
 * automatiquement sur tout l'itinéraire. Elle ne respecte pas une échelle
 * stricte : le zoom est recalculé pour faire tenir le tracé dans la page.
 */
export function PrintZoneBlockEditor({
  block,
  onChange,
  onOpenMenu,
}: BlockEditorProps<Extract<CarnetBlock, { type: 'map_print_zone' }>>) {
  return (
    <div style={{ width: '100%' }}>
      <PrintZonePagesView
        stepId={`print-zone:${block.id}`}
        initialPersist={block.mapPersist}
        persist={(patch) =>
          onChange({
            ...block,
            mapPersist: {
              ...(block.mapPersist || {}),
              ...patch,
            },
          })
        }
        onOpenContextMenu={onOpenMenu}
      />
    </div>
  );
}

export function GeneralMapBlockEditor({
  block,
  onChange,
  onOpenMenu,
}: BlockEditorProps<Extract<CarnetBlock, { type: 'map_general' }>>) {
  const { state } = useApp();

  const coords = useMemo(() => {
    const normalize = (pt: [number, number]): [number, number] => {
      const [a, b] = pt;
      // Certaines sources stockent [lat, lon], d'autres [lon, lat].
      if (a >= 35 && a <= 55 && b > -25 && b < 35) return [b, a];
      return [a, b];
    };
    const points: [number, number][] = [];
    const push = (pt: [number, number]) => {
      const p = normalize(pt);
      const prev = points[points.length - 1];
      if (prev && Math.abs(prev[0] - p[0]) < 1e-9 && Math.abs(prev[1] - p[1]) < 1e-9) return;
      points.push(p);
    };

    for (const seg of state.polygonal_steps || []) {
      for (const pt of seg.coords || []) push(pt as [number, number]);
    }
    if (points.length < 2) {
      for (const step of state.carnet_steps || []) {
        if (step.isManual) continue;
        for (const pt of step.coords || []) push(pt as [number, number]);
      }
    }
    return points;
  }, [state.carnet_steps, state.polygonal_steps]);

  return (
    <div
      data-general-map-block="true"
      style={{
        width: '100%',
        minHeight: coords.length >= 2 ? '240px' : '120px',
        position: 'relative',
      }}
    >
      {coords.length >= 2 ? (
        <MiniMap
          stepId={`general-map:${block.id}`}
          moduleId="carte_ign"
          coords={coords}
          initialPersist={{
            ...(block.mapPersist || {}),
            autoFrame: true,
            splitMode: 'single',
            showScaleBadge: false,
          }}
          fitToPage
          persist={(patch) =>
            onChange({
              ...block,
              mapPersist: {
                ...(block.mapPersist || {}),
                ...patch,
              },
            })
          }
          onOpenContextMenu={onOpenMenu}
        />
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '120px',
            borderRadius: '8px',
            border: '1px dashed var(--border-subtle)',
            color: 'var(--text-dim)',
            fontSize: '12.5px',
            textAlign: 'center',
            padding: '16px',
          }}
        >
          La carte générale apparaîtra dès qu’un itinéraire sera tracé sur la carte.
        </div>
      )}
    </div>
  );
}

// ── 4. Map Overview Block (Result-Only Cartouche + Popup) ───────────────────

export function MapOverviewBlockEditor({
  block,
  popupOpen,
  onClosePopup,
  onChange,
  onRequestExport,
}: BlockEditorProps<Extract<CarnetBlock, { type: 'map_overview' }>>) {
  const [editingField, setEditingField] = useState<'title' | 'zoneNote' | 'contacts' | null>(null);
  const [elementMenu, setElementMenu] = useState<{
    kind: 'wind-rose' | 'scale';
    x: number;
    y: number;
  } | null>(null);
  const cartouche = useMemo(
    () =>
      renderCartouchePreview(block.title, {
        show_north_arrow: block.showNorthArrow,
        show_scale: block.showScale,
        emergency_contacts: block.emergencyContacts,
      }),
    [block.title, block.showNorthArrow, block.showScale, block.emergencyContacts],
  );
  const schema = useMemo(() => getModuleSettingsSchema('apercu_carte'), []);
  const settingsValues = useMemo(() => getBlockSettingsValues(block), [block]);

  const focusedCartoucheSchema = useMemo(() => {
    if (!elementMenu) return [];
    const targetKey = elementMenu.kind === 'wind-rose' ? 'showNorthArrow' : 'showScale';
    return schema.filter((f) => f.key === targetKey || f.key === 'showNorthArrow' || f.key === 'showScale');
  }, [elementMenu, schema]);

  return (
    <>
      <div
        style={{
          padding: '12px 14px',
          borderRadius: '10px',
          border: '1px solid var(--border-subtle)',
          background: 'var(--surface-tint)',
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          gap: '14px',
          alignItems: 'center',
        }}
        title="Cliquer sur chaque élément (titre, secteur, urgences, rose des vents, échelle) pour le modifier directement"
      >
        <div style={{ minWidth: 0 }}>
          {editingField === 'title' ? (
            <input
              type="text"
              autoFocus
              value={block.title}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onChange({ ...block, title: e.target.value })}
              onBlur={() => setEditingField(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  e.preventDefault();
                  setEditingField(null);
                }
              }}
              className="sr-input w-full"
              style={{ fontSize: '13px', fontWeight: 600, padding: '2px 6px' }}
            />
          ) : (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setElementMenu(null);
                setEditingField('title');
              }}
              style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', cursor: 'text' }}
              title="Cliquer pour renommer directement"
            >
              {cartouche.title}
            </div>
          )}

          {editingField === 'zoneNote' ? (
            <input
              type="text"
              autoFocus
              value={block.zoneNote}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onChange({ ...block, zoneNote: e.target.value })}
              onBlur={() => setEditingField(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  e.preventDefault();
                  setEditingField(null);
                }
              }}
              className="sr-input w-full"
              style={{ fontSize: '12px', marginTop: '3px', padding: '2px 6px' }}
            />
          ) : (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setElementMenu(null);
                setEditingField('zoneNote');
              }}
              style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px', cursor: 'text' }}
              title="Cliquer pour modifier la note de zone"
            >
              {block.zoneNote}
            </div>
          )}

          {editingField === 'contacts' ? (
            <input
              type="text"
              autoFocus
              value={block.emergencyContacts.join(', ')}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) =>
                onChange({
                  ...block,
                  emergencyContacts: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              onBlur={() => setEditingField(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  e.preventDefault();
                  setEditingField(null);
                }
              }}
              className="sr-input w-full font-mono"
              style={{ fontSize: '11.5px', marginTop: '6px', padding: '2px 6px' }}
              placeholder="112 (Urgences), 15 (SAMU)"
            />
          ) : (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setElementMenu(null);
                setEditingField('contacts');
              }}
              className="font-mono"
              style={{ fontSize: '11.5px', color: 'var(--text-default)', marginTop: '6px', cursor: 'text' }}
              title="Cliquer pour modifier les contacts d'urgence"
            >
              Urgences : {cartouche.emergency_box.join(' · ')}
            </div>
          )}
        </div>

        <div
          className="font-mono"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            fontSize: '11px',
            color: 'var(--text-secondary)',
          }}
        >
          {cartouche.has_north_arrow ? (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setEditingField(null);
                setElementMenu({ kind: 'wind-rose', x: e.clientX, y: e.clientY });
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                cursor: 'pointer',
                padding: '4px 6px',
                borderRadius: '6px',
              }}
              title="Cliquer pour régler la rose des vents / flèche du Nord"
            >
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>N</span>
              <span style={{ color: 'var(--text-dim)' }}>↑</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setElementMenu({ kind: 'wind-rose', x: e.clientX, y: e.clientY });
              }}
              className="sr-btn-ghost"
              style={{ fontSize: '10.5px', padding: '2px 6px', color: 'var(--text-dim)' }}
              title="Activer / régler la rose des vents"
            >
              + Nord
            </button>
          )}
          {cartouche.has_scale ? (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setEditingField(null);
                setElementMenu({ kind: 'scale', x: e.clientX, y: e.clientY });
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
                cursor: 'pointer',
                padding: '4px 6px',
                borderRadius: '6px',
              }}
              title="Cliquer pour régler l'échelle graphique"
            >
              <div
                style={{
                  width: '84px',
                  height: '5px',
                  border: '1px solid var(--border-strong)',
                  display: 'flex',
                }}
              >
                <span style={{ width: '50%', background: 'var(--text-primary)' }} />
                <span style={{ width: '50%', background: 'transparent' }} />
              </div>
              <div className="tabular-nums" style={{ textAlign: 'center', fontSize: '10.5px' }}>
                0 — 500 m
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setElementMenu({ kind: 'scale', x: e.clientX, y: e.clientY });
              }}
              className="sr-btn-ghost"
              style={{ fontSize: '10.5px', padding: '2px 6px', color: 'var(--text-dim)' }}
              title="Activer / régler l'échelle graphique"
            >
              + Échelle
            </button>
          )}
        </div>
      </div>

      <SrMenuShell
        ariaLabel="Paramètres de l'élément du cartouche"
        position={elementMenu ? { x: elementMenu.x, y: elementMenu.y } : null}
        width={256}
        estimatedHeight={140}
        onClose={() => setElementMenu(null)}
      >
        {() =>
          elementMenu ? (
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '4px' }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)' }}>
                {elementMenu.kind === 'wind-rose' ? 'Rose des vents / Flèche du Nord' : 'Échelle & repères'}
              </div>
              <SrModuleSettingsForm
                schema={focusedCartoucheSchema}
                values={settingsValues}
                onChange={(k, v) =>
                  onChange(applyBlockSettingsPatch(block, k, v) as typeof block)
                }
                compact
              />
            </div>
          ) : null
        }
      </SrMenuShell>

      <SrPopupModal
        isOpen={popupOpen}
        onClose={onClosePopup}
        title="Paramètres du cartouche synoptique"
        subtitle="Contacts d’urgence, référence IGN et éléments graphiques"
        maxWidth={520}
        footer={
          <>
            {onRequestExport && (
              <button
                type="button"
                className="sr-btn-secondary"
                onClick={() =>
                  onRequestExport({
                    kind: 'svg',
                    title: block.title || 'Cartouche synoptique',
                    filenameBase: `cartouche-${block.id}`,
                    svg: renderCartoucheExportSvg(block),
                  })
                }
              >
                <Download size={13} />
                <span>Télécharger / Exporter…</span>
              </button>
            )}
            <button type="button" className="sr-btn-primary" onClick={onClosePopup}>
              Fermer
            </button>
          </>
        }
      >
        <div>
          <div className="lbl">Titre</div>
          <input
            type="text"
            value={block.title}
            onChange={(e) => onChange({ ...block, title: e.target.value })}
            className="sr-input w-full"
          />
        </div>

        <SrModuleSettingsForm
          schema={schema}
          values={settingsValues}
          onChange={(k, v) => onChange(applyBlockSettingsPatch(block, k, v) as typeof block)}
        />

        <div>
          <div className="lbl">Contacts d’urgence (séparés par « , »)</div>
          <input
            type="text"
            value={block.emergencyContacts.join(', ')}
            onChange={(e) =>
              onChange({
                ...block,
                emergencyContacts: e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
            className="sr-input w-full font-mono"
          />
        </div>
      </SrPopupModal>
    </>
  );
}

// ── 5. Planned Module Stub Block (Minimal Result + Popup) ───────────────────

export function PlannedStubBlockEditor({
  block,
  popupOpen,
  onStartEdit,
  onClosePopup,
  onChange,
  onOpenCatalogEntry,
}: BlockEditorProps<Extract<CarnetBlock, { type: 'planned_stub' }>>) {
  const entry = CATALOG_MAP[block.catalogId];
  const manifestPreview = useMemo(
    () => (entry ? generateHubV2Manifest(entry) : ''),
    [entry],
  );

  return (
    <>
      <div
        onClick={onStartEdit}
        style={{
          cursor: 'pointer',
          padding: '8px 12px',
          borderRadius: '8px',
          border: '1px dashed var(--border-strong)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
        title="Cliquer pour configurer ce gabarit Scout"
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
            {entry ? entry.name : block.title}
          </div>
          <div className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
            {block.sampleInput}
          </div>
        </div>
        <span style={{ fontSize: '11px', color: 'var(--semantic-orange)', flexShrink: 0 }}>
          Gabarit à implémenter
        </span>
      </div>

      <SrPopupModal
        isOpen={popupOpen}
        onClose={onClosePopup}
        title={entry ? entry.name : block.title}
        subtitle={
          entry
            ? `${entry.section} · ${entry.subsection} · ${entry.dataCapability}`
            : 'Module préparatoire'
        }
        maxWidth={600}
        footer={
          <>
            {entry && onOpenCatalogEntry && (
              <button
                type="button"
                className="sr-btn-secondary"
                onClick={() => {
                  onClosePopup();
                  onOpenCatalogEntry(entry.id);
                }}
              >
                <Code2 size={13} />
                <span>Ouvrir Scaffold TS</span>
              </button>
            )}
            <button type="button" className="sr-btn-primary" onClick={onClosePopup}>
              Fermer
            </button>
          </>
        }
      >
        {entry && (
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: 0 }}>
            {entry.implementationNote}
          </p>
        )}

        <div>
          <div className="lbl">Jeu d’essai préparatoire</div>
          <input
            type="text"
            value={block.sampleInput}
            onChange={(e) => onChange({ ...block, sampleInput: e.target.value })}
            className="sr-input w-full font-mono"
          />
        </div>

        <div>
          <div className="lbl">Notes d’intégration</div>
          <input
            type="text"
            value={block.notes}
            onChange={(e) => onChange({ ...block, notes: e.target.value })}
            className="sr-input w-full"
          />
        </div>

        {entry && entry.links.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px' }}>
            {entry.links.map((lnk) => (
              <a
                key={lnk.url + lnk.label}
                href={lnk.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: 'var(--accent-hover)',
                }}
              >
                <span>{lnk.label}</span>
                <ExternalLink size={11} />
              </a>
            ))}
          </div>
        )}

        {manifestPreview && (
          <pre
            className="font-mono"
            style={{
              fontSize: '11px',
              background: 'var(--bg-dark)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '10px',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
              color: 'var(--text-default)',
            }}
          >
            {manifestPreview}
          </pre>
        )}
      </SrPopupModal>
    </>
  );
}
