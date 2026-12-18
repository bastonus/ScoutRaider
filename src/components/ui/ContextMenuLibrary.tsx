import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Code,
  Code2,
  Copy,
  Download,
  Edit2,
  Eye,
  EyeOff,
  GripVertical,
  Hash,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  Lock,
  Plus,
  Quote,
  RotateCcw,
  Search,
  Shapes,
  SlidersHorizontal,
  Trash2,
  Type,
  Underline,
  Upload,
  X,
} from 'lucide-react';
import { BEALE_PRESET_TEXTS, DEFAULT_BEALE_TEXT, getBealeAlphabetCoverage } from '../../modules/beale';
import {
  IMPLEMENTED_MODULES,
  canAddCipherToStack,
  getCipherNature,
  getModuleSettingsSchema,
  hasGraphicCipherInStack,
  resolvePluginFontClass,
  type CipherStackStepInput,
  type ImplementedModuleId,
  type ModuleSettingField,
  type ModuleSettingOption,
  type ModuleSettingsValues,
} from '../../logic/ModuleEngine';
import type { AnnexeConfigInput, AnnexeDefinition } from '../../logic/annexeRegistry';
import type { AnnexeHelpLevel } from '../../logic/carnetTypes';
import { useViewport, useBottomSheetDrag } from '../../hooks';

// ── 0. Theme Observer Hook (Dark / Light reactivity across components & SVGs) ─

export function useResolvedTheme(): 'dark' | 'light' {
  const getInitial = (): 'dark' | 'light' => {
    if (typeof document === 'undefined') return 'dark';
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  };

  const [theme, setTheme] = useState<'dark' | 'light'>(getInitial);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const target = document.documentElement;
    const sync = () => {
      setTheme(target.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(target, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  return theme;
}

// ── Shared Text Colors (Theme-Sensitive) ─────────────────────────────────────

export const SR_TEXT_COLORS = [
  { id: 'default', label: 'Par défaut', color: '' },
  { id: 'muted', label: 'Gris', color: 'var(--text-secondary)' },
  { id: 'blue', label: 'Bleu', color: '#3B82F6' },
  { id: 'green', label: 'Vert', color: '#22C55E' },
  { id: 'amber', label: 'Ambre', color: '#F59E0B' },
  { id: 'red', label: 'Rouge', color: '#EF4444' },
] as const;

const STANDARD_CIPHER_IDS = new Set<string>([
  'morse',
  'vigenere',
  'polybe',
  'avocat',
  'cassis',
  'templier',
  'sceau_templiers',
  'pigpen',
  'rosicrucien',
  'wizpen',
  'maritime',
]);

export const ANNEXE_ACCENT_SWATCHES = [
  { label: 'Rouge Templier', value: '#c8102e' },
  { label: 'Bleu Scout', value: '#2563EB' },
  { label: 'Émeraude', value: '#059669' },
  { label: 'Ambre', value: '#D97706' },
  { label: 'Indigo', value: '#4F46E5' },
  { label: 'Neutre', value: 'currentColor' },
];

export function BealeBookTextControl({
  value,
  onChange,
  rows = 7,
  label = 'Texte de référence (mots numérotés)',
  placeholder = 'Saisissez, collez ou importez un texte de référence (.txt)…',
  allowFileImport = true,
  fileAccept = '.txt,.md,.text,text/plain',
  autoFocus = false,
}: {
  value: string;
  onChange: (nextText: string) => void;
  rows?: number;
  label?: string;
  placeholder?: string;
  allowFileImport?: boolean;
  fileAccept?: string;
  autoFocus?: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const effectiveValue = value ?? DEFAULT_BEALE_TEXT;
  const coverage = useMemo(() => getBealeAlphabetCoverage(effectiveValue), [effectiveValue]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const content = await file.text();
      if (content.trim()) {
        onChange(content.trim());
      }
    } catch {
      // ignore unreadable file
    }
  };

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        {label && (
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
            {label}
          </span>
        )}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginLeft: 'auto' }}>
          {allowFileImport && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept={fileAccept}
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />
              <button
                type="button"
                className="sr-btn-ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                style={{
                  height: '24px',
                  padding: '0 8px',
                  fontSize: '11.5px',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                title="Charger un fichier texte (.txt, .md) comme texte de base"
              >
                <Upload size={12} />
                <span>Importer .txt…</span>
              </button>
            </>
          )}
          {effectiveValue !== DEFAULT_BEALE_TEXT && (
            <button
              type="button"
              className="sr-btn-ghost"
              onClick={(e) => {
                e.stopPropagation();
                onChange(DEFAULT_BEALE_TEXT);
              }}
              style={{
                height: '24px',
                padding: '0 7px',
                fontSize: '11px',
                color: 'var(--text-dim)',
              }}
              title="Revenir à la charte scoute pangrammatique par défaut"
            >
              <RotateCcw size={11.5} />
              <span>Défaut</span>
            </button>
          )}
        </div>
      </div>

      {/* Textes de base prédéfinis */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
        {BEALE_PRESET_TEXTS.map((preset) => {
          const isActive = effectiveValue.trim() === preset.text.trim();
          return (
            <button
              key={preset.id}
              type="button"
              title={preset.description}
              onClick={(e) => {
                e.stopPropagation();
                onChange(preset.text);
              }}
              className="sr-btn-ghost"
              style={{
                height: '24px',
                padding: '0 8px',
                fontSize: '11px',
                borderRadius: '6px',
                border: isActive ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                background: isActive ? 'var(--accent-transparent)' : 'var(--surface-tint)',
                color: isActive ? 'var(--accent-hover)' : 'var(--text-secondary)',
              }}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Zone d'édition agrandie pour une lecture & saisie confortables */}
      <textarea
        data-doc-undoable="true"
        autoFocus={autoFocus}
        rows={rows}
        value={effectiveValue}
        placeholder={placeholder}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onChange={(e) => onChange(e.target.value)}
        className="sr-input"
        style={{
          width: '100%',
          minHeight: '148px',
          maxHeight: '340px',
          resize: 'vertical',
          fontFamily: 'var(--font-ui)',
          fontSize: '14px',
          lineHeight: 1.6,
          padding: '10px 12px',
          color: 'var(--text-primary)',
          background: 'var(--bg-dark)',
        }}
      />

      {/* Indicateur mots & couverture alphabétique */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '6px',
          fontSize: '11px',
          color: coverage.missing.length === 0 ? 'var(--text-dim)' : 'var(--semantic-orange)',
        }}
      >
        <span>
          {coverage.wordCount} mots · {coverage.covered.length}/26 lettres A–Z couvertes
        </span>
        {coverage.missing.length > 0 && (
          <span>Manquantes : {coverage.missing.join(' ')}</span>
        )}
      </div>
    </div>
  );
}

export function AnnexeSettingsPanel({
  def,
  config,
  onChange,
  onApplyColorToAll,
}: {
  def: AnnexeDefinition;
  config: AnnexeConfigInput;
  onChange: (patch: AnnexeConfigInput) => void;
  onApplyColorToAll?: (color: string) => void;
}) {
  const helpLevel: AnnexeHelpLevel =
    config.helpLevel ?? def.defaultHelpLevel ?? 'all';
  const hasSchemasMode = Boolean(
    def.supportsSchemasOnly ||
      def.diagramSvg ||
      (def.diagramSvgs && def.diagramSvgs.length > 0),
  );
  const accentColor = config.accentColor ?? def.defaultAccentColor ?? '#c8102e';
  const showDigits = config.showDigits ?? Boolean(def.defaultShowDigits);
  const showLetterTable =
    helpLevel !== 'schemas' && (config.showLetterTable ?? (helpLevel === 'all'));
  const showExplanation = config.showExplanation !== false;
  const dotRadius = config.dotRadius ?? def.defaultDotRadius ?? 3.4;
  const strokeWidth = config.strokeWidth ?? def.defaultStrokeWidth ?? 2.6;
  const skeletonWidth = config.skeletonWidth ?? def.defaultSkeletonWidth ?? 1.85;
  const skeletonOpacity = config.skeletonOpacity ?? def.defaultSkeletonOpacity ?? 0.58;
  const hasCustomLabels = Boolean(config.customLabels && Object.keys(config.customLabels).length > 0);
  const customColors = config.customColors || {};
  const hasCustomColors = Object.keys(customColors).length > 0;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '4px 6px',
        fontSize: '11.5px',
      }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {def.supportsHelpLevel && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ color: 'var(--text-secondary)' }}>Afficher</span>
          <div className="sr-chip-tabs" style={{ padding: '2px' }}>
            {hasSchemasMode && (
              <button
                type="button"
                data-active={helpLevel === 'schemas'}
                onClick={() => onChange({ helpLevel: 'schemas' })}
                className="sr-chip-tab"
                style={{ fontSize: '10.5px', padding: '2px 7px' }}
              >
                Schémas
              </button>
            )}
            <button
              type="button"
              data-active={helpLevel === 'all'}
              onClick={() => onChange({ helpLevel: 'all' })}
              className="sr-chip-tab"
              style={{ fontSize: '10.5px', padding: '2px 7px' }}
            >
              Tout
            </button>
            <button
              type="button"
              data-active={helpLevel === 'half'}
              onClick={() => onChange({ helpLevel: 'half' })}
              className="sr-chip-tab"
              style={{ fontSize: '10.5px', padding: '2px 7px' }}
            >
              Moitié
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span style={{ color: 'var(--text-secondary)' }}>« Comment ça marche »</span>
        <SrToggleSwitch
          size="sm"
          checked={showExplanation}
          ariaLabel="Afficher l’explication"
          onToggle={() => onChange({ showExplanation: !showExplanation })}
        />
      </div>

      {def.supportsDigitsToggle && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ color: 'var(--text-secondary)' }}>Chiffres (0–9)</span>
          <SrToggleSwitch
            size="sm"
            checked={showDigits}
            ariaLabel="Afficher les chiffres compatibles"
            onToggle={() => onChange({ showDigits: !showDigits })}
          />
        </div>
      )}

      {def.supportsLetterTableToggle && helpLevel !== 'schemas' && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ color: 'var(--text-secondary)' }}>Suite A–Z détaillée</span>
          <SrToggleSwitch
            size="sm"
            checked={showLetterTable}
            ariaLabel="Afficher la suite A–Z détaillée"
            onToggle={() => onChange({ showLetterTable: !showLetterTable })}
          />
        </div>
      )}

      {def.supportsAccentColor && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ color: 'var(--text-secondary)' }}>
              {def.colorFields && def.colorFields.length > 0 ? 'Résultat / Accent' : 'Couleur'}
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              {ANNEXE_ACCENT_SWATCHES.map((sw) => {
                const isCur = accentColor.toLowerCase() === sw.value.toLowerCase();
                return (
                  <button
                    key={sw.value}
                    type="button"
                    title={sw.label}
                    onClick={() => onChange({ accentColor: sw.value })}
                    style={{
                      width: '13px',
                      height: '13px',
                      borderRadius: '50%',
                      background: sw.value === 'currentColor' ? 'var(--text-primary)' : sw.value,
                      border: isCur
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-strong)',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  />
                );
              })}
              <input
                type="color"
                aria-label="Couleur personnalisée"
                value={accentColor.startsWith('#') ? accentColor : '#c8102e'}
                onChange={(e) => onChange({ accentColor: e.target.value })}
                style={{
                  width: '18px',
                  height: '16px',
                  padding: 0,
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '4px',
                  background: 'transparent',
                  cursor: 'pointer',
                }}
              />
            </div>
          </div>
          {(config.accentColor !== undefined || onApplyColorToAll) && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
              {config.accentColor !== undefined && (
                <button
                  type="button"
                  className="sr-btn-ghost"
                  style={{ height: '20px', padding: '0 6px', fontSize: '10.5px', color: 'var(--text-dim)' }}
                  onClick={() => onChange({ accentColor: undefined })}
                >
                  Couleur par défaut
                </button>
              )}
              {onApplyColorToAll && (
                <button
                  type="button"
                  className="sr-btn-ghost"
                  style={{ height: '20px', padding: '0 6px', fontSize: '10.5px', color: 'var(--accent-hover)' }}
                  onClick={() => onApplyColorToAll(accentColor)}
                >
                  Appliquer à tout le document
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {def.colorFields && def.colorFields.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', paddingTop: '2px' }}>
          {def.colorFields.map((field) => {
            const val = customColors[field.key] ?? field.defaultValue;
            const updateFieldColor = (nextVal?: string) => {
              const next = { ...customColors };
              if (!nextVal) delete next[field.key];
              else next[field.key] = nextVal;
              onChange({ customColors: next });
            };
            return (
              <div
                key={field.key}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}
              >
                <span style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>{field.label}</span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  {field.key.startsWith('tr_zebra') && (
                    <button
                      type="button"
                      title="Aucune alternance"
                      onClick={() => updateFieldColor('transparent')}
                      style={{
                        width: '13px',
                        height: '13px',
                        borderRadius: '50%',
                        background: 'transparent',
                        border: val === 'transparent'
                          ? '2px solid var(--accent-primary)'
                          : '1px dashed var(--border-strong)',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    />
                  )}
                  {ANNEXE_ACCENT_SWATCHES.slice(0, 5).map((sw) => {
                    const isCur = val.toLowerCase() === sw.value.toLowerCase();
                    return (
                      <button
                        key={sw.value}
                        type="button"
                        title={sw.label}
                        onClick={() => updateFieldColor(sw.value)}
                        style={{
                          width: '12px',
                          height: '12px',
                          borderRadius: '50%',
                          background: sw.value === 'currentColor' ? 'var(--text-primary)' : sw.value,
                          border: isCur
                            ? '2px solid var(--accent-primary)'
                            : '1px solid var(--border-strong)',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      />
                    );
                  })}
                  <input
                    type="color"
                    aria-label={field.label}
                    value={val.startsWith('#') ? val : field.defaultValue}
                    onChange={(e) => updateFieldColor(e.target.value)}
                    style={{
                      width: '18px',
                      height: '16px',
                      padding: 0,
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '4px',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                </div>
              </div>
            );
          })}
          {hasCustomColors && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="sr-btn-ghost"
                style={{ height: '20px', padding: '0 6px', fontSize: '10.5px', color: 'var(--text-dim)' }}
                onClick={() => onChange({ customColors: {} })}
              >
                Couleurs du schéma par défaut
              </button>
            </div>
          )}
        </div>
      )}

      {def.supportsSizing && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '2px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
              <span>Taille des points</span>
              <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                {dotRadius.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={10}
              step={0.2}
              value={dotRadius}
              onChange={(e) => onChange({ dotRadius: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
              <span>Épaisseur des traits</span>
              <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                {strokeWidth.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={1.5}
              max={6}
              step={0.2}
              value={strokeWidth}
              onChange={(e) => onChange({ strokeWidth: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
            />
          </label>

          {def.supportsConstructionLines && (
            <>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                  <span>Traits de construction</span>
                  <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                    {skeletonWidth.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={4.5}
                  step={0.15}
                  value={skeletonWidth}
                  onChange={(e) => onChange({ skeletonWidth: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                  <span>Opacité construction</span>
                  <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                    {Math.round(skeletonOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={skeletonOpacity}
                  onChange={(e) => onChange({ skeletonOpacity: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                />
              </label>
            </>
          )}
        </div>
      )}

      {def.moduleId === 'beale_cipher' && (
        <>
          <div style={{ height: '1px', background: 'var(--border-subtle)', opacity: 0.6, margin: '2px 0' }} />
          <BealeBookTextControl
            value={config.bookText ?? def.bookText ?? DEFAULT_BEALE_TEXT}
            onChange={(nextText) => onChange({ bookText: nextText })}
            rows={6}
            label="Fichiers & texte de base (Beale)"
          />
        </>
      )}

      {hasCustomLabels && (
        <button
          type="button"
          className="sr-role-menuitem"
          style={{ minHeight: '26px', fontSize: '11.5px', color: 'var(--text-secondary)' }}
          onClick={() => onChange({ customLabels: {} })}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <RotateCcw size={12} />
            <span>Réinitialiser les textes</span>
          </span>
        </button>
      )}
    </div>
  );
}

// ── 1. Unified role="menu" Primitive Library (ScoutRaider Standard) ─────────

interface SrMenuShellProps {
  ariaLabel: string;
  position: { x: number; y: number } | null;
  width?: number;
  estimatedHeight?: number;
  offsetY?: number;
  preserveSelection?: boolean;
  closeOnScroll?: boolean;
  onClose: () => void;
  children: (ctx: { openSubmenuLeft: boolean }) => React.ReactNode;
}

export function SrMenuShell({
  ariaLabel,
  position,
  width = 248,
  estimatedHeight = 240,
  offsetY = 0,
  preserveSelection = false,
  closeOnScroll = false,
  onClose,
  children,
}: SrMenuShellProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const instanceId = useRef(`sr-menu-${Math.random().toString(36).slice(2)}`);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const { isMobile } = useViewport();
  const sheetDrag = useBottomSheetDrag(onClose);
  const isOpen = Boolean(position);
  const posX = position?.x ?? 0;
  const posY = position?.y ?? 0;
  const [coords, setCoords] = useState<{
    left: number;
    top: number;
    openSubmenuLeft: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    window.dispatchEvent(
      new CustomEvent('textual:close-menus', { detail: { except: instanceId.current } }),
    );
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (e instanceof MouseEvent && preserveSelection && e.button === 2) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-sr-font-picker-menu="true"]')) return;
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onCloseRef.current();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    const onScroll = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-sr-font-picker-menu="true"]')) return;
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      onCloseRef.current();
    };
    const onCloseOthers = (e: Event) => {
      if ((e as CustomEvent).detail?.except !== instanceId.current) onCloseRef.current();
    };
    const raf = requestAnimationFrame(() => {
      document.addEventListener('mousedown', onOutside);
      document.addEventListener('touchstart', onOutside);
    });
    document.addEventListener('keydown', onKey);
    if (closeOnScroll) {
      window.addEventListener('scroll', onScroll, true);
    }
    window.addEventListener('textual:close-menus', onCloseOthers);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      document.removeEventListener('keydown', onKey);
      if (closeOnScroll) {
        window.removeEventListener('scroll', onScroll, true);
      }
      window.removeEventListener('textual:close-menus', onCloseOthers);
    };
  }, [isOpen, preserveSelection, closeOnScroll]);

  useLayoutEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      setCoords(null);
      return;
    }

    const compute = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const el = menuRef.current;
      const measuredW = el ? el.offsetWidth || width : width;
      const measuredH = el ? el.offsetHeight || estimatedHeight : estimatedHeight;

      const left = Math.max(10, Math.min(posX, vw - measuredW - 10));
      const belowTop = posY + offsetY;
      const aboveTop = posY - measuredH - (offsetY ? 8 : 6);

      let top: number;
      if (belowTop + measuredH <= vh - 10) {
        top = Math.max(10, belowTop);
      } else if (aboveTop >= 10) {
        top = aboveTop;
      } else {
        const spaceBelow = vh - 10 - belowTop;
        const spaceAbove = posY - 10;
        if (spaceAbove > spaceBelow) {
          top = Math.max(10, Math.min(aboveTop, vh - measuredH - 10));
        } else {
          top = Math.max(10, vh - measuredH - 10);
        }
      }

      const openSubmenuLeft = left + measuredW + 285 > vw;
      setCoords((prev) =>
        prev &&
        prev.left === left &&
        prev.top === top &&
        prev.openSubmenuLeft === openSubmenuLeft
          ? prev
          : { left, top, openSubmenuLeft },
      );
    };

    compute();

    const el = menuRef.current;
    let ro: ResizeObserver | undefined;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(compute);
      ro.observe(el);
    }
    window.addEventListener('resize', compute);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, [isOpen, posX, posY, width, estimatedHeight, offsetY]);

  if (!position || typeof document === 'undefined') return null;

  const fallbackLeft =
    typeof window !== 'undefined'
      ? Math.max(10, Math.min(position.x, window.innerWidth - width - 10))
      : position.x;
  const fallbackTop =
    typeof window !== 'undefined'
      ? Math.max(
          10,
          position.y + offsetY + estimatedHeight > window.innerHeight - 10
            ? position.y - estimatedHeight - 6
            : position.y + offsetY,
        )
      : position.y + offsetY;
  const effectiveLeft = coords?.left ?? fallbackLeft;
  const effectiveTop = coords?.top ?? fallbackTop;
  const openSubmenuLeft =
    coords?.openSubmenuLeft ??
    (typeof window !== 'undefined' && effectiveLeft + width + 285 > window.innerWidth);

  return createPortal(
    <>
      {isMobile && (
        <div
          className="bottom-sheet-backdrop"
          style={{ zIndex: 99989 }}
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <div
        ref={menuRef}
        role="menu"
        aria-label={ariaLabel}
        className={`sr-role-menu${isMobile ? ' sr-role-menu--sheet' : ''}`}
        style={isMobile ? {
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 'var(--sr-vv-bottom, 0px)',
          width: '100%',
          maxHeight: 'min(86dvh, calc(var(--sr-vvh, 100dvh) - 12px))',
          overflowY: 'auto',
          zIndex: 99990,
          borderRadius: '20px 20px 0 0',
          border: 'none',
          padding: '10px 12px calc(12px + env(safe-area-inset-bottom, 0px))',
          boxShadow: 'var(--shadow-lg)',
          animation: 'slideUpSheet 220ms cubic-bezier(0.16, 1, 0.3, 1)',
          ...sheetDrag.sheetStyle,
        } : {
          position: 'fixed',
          left: `${effectiveLeft}px`,
          top: `${effectiveTop}px`,
          width: `${width}px`,
          maxHeight: 'calc(100vh - 20px)',
          zIndex: 99990,
        }}
        onMouseDown={preserveSelection ? (e) => e.preventDefault() : undefined}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {isMobile && (
          <div className="sr-context-sheet-head">
            <button
              type="button"
              className="bottom-sheet-handle-zone"
              onClick={onClose}
              aria-label="Fermer le menu"
              style={{ width: '100%', background: 'transparent', border: 'none' }}
              {...sheetDrag.handleProps}
            >
              <div className="bottom-sheet-handle-bar" aria-hidden="true" />
            </button>
            <div className="sr-context-sheet-title-row">
              <span className="sr-context-sheet-title">{ariaLabel}</span>
              <button
                type="button"
                className="sr-cipher-sheet-close"
                onClick={onClose}
                aria-label="Fermer le menu"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}
        {children({ openSubmenuLeft: isMobile ? false : openSubmenuLeft })}
      </div>
    </>,
    document.body,
  );
}

interface SrMenuRowProps {
  icon?: React.ReactNode;
  label: string;
  detail?: string;
  highlighted?: boolean;
  active?: boolean;
  danger?: boolean;
  hasSubmenu?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export function SrMenuRow({
  icon,
  label,
  detail,
  highlighted = false,
  active = false,
  danger = false,
  hasSubmenu = false,
  disabled = false,
  onClick,
}: SrMenuRowProps) {
  return (
    <button
      role="menuitem"
      type="button"
      disabled={disabled}
      data-highlighted={highlighted || undefined}
      data-active={active || undefined}
      data-danger={danger || undefined}
      onClick={onClick}
      className="sr-role-menuitem"
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          minWidth: 0,
          flex: 1,
        }}
      >
        {icon && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              color: highlighted
                ? 'var(--accent-hover)'
                : danger
                  ? 'var(--semantic-red)'
                  : 'var(--text-secondary)',
              flexShrink: 0,
            }}
          >
            {icon}
          </span>
        )}
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      </span>

      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
        {detail && (
          <span
            className="font-mono"
            style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}
          >
            {detail}
          </span>
        )}
        {hasSubmenu && <ChevronRight size={13} strokeWidth={1.25} style={{ color: 'var(--text-dim)' }} />}
      </span>
    </button>
  );
}

interface SrMenuSubmenuProps {
  ariaLabel: string;
  openLeft?: boolean;
  placement?: 'side' | 'bottom-left' | 'bottom-right';
  minWidth?: number;
  maxWidth?: number;
  maxHeight?: number;
  padding?: number;
  children: React.ReactNode;
}

export function SrMenuSubmenu({
  ariaLabel,
  openLeft = false,
  placement = 'side',
  minWidth = 210,
  maxWidth = 280,
  maxHeight = 320,
  padding = 5,
  forceFlipUp,
  children,
}: SrMenuSubmenuProps & { forceFlipUp?: boolean }) {
  const submenuRef = useRef<HTMLDivElement>(null);
  const [adj, setAdj] = useState<{
    topOffset: number;
    flipUp: boolean;
    flipHoriz: boolean;
    computedMaxH: number;
  }>({
    topOffset: 0,
    flipUp: false,
    flipHoriz: openLeft,
    computedMaxH: maxHeight,
  });

  useLayoutEffect(() => {
    setAdj({ topOffset: 0, flipUp: false, flipHoriz: openLeft, computedMaxH: maxHeight });
  }, [openLeft, placement, maxHeight]);

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const adjust = () => {
      const el = submenuRef.current;
      if (!el) return;
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const rect = el.getBoundingClientRect();
      const parentRect = el.parentElement?.getBoundingClientRect();
      const cappedMaxH = Math.min(maxHeight, vh - 24);

      if (placement === 'side') {
        const baseTop = parentRect ? parentRect.top : rect.top;
        const overflowBottom = baseTop + rect.height - (vh - 10);
        let nextTopOffset = 0;
        if (overflowBottom > 0) {
          nextTopOffset = -overflowBottom;
          if (baseTop + nextTopOffset < 10) {
            nextTopOffset = 10 - baseTop;
          }
        }
        let nextFlipHoriz = openLeft;
        if (!openLeft && rect.right > vw - 10) {
          nextFlipHoriz = true;
        } else if (openLeft && rect.left < 10) {
          nextFlipHoriz = false;
        }
        setAdj((prev) =>
          prev.topOffset === Math.round(nextTopOffset) &&
          prev.flipHoriz === nextFlipHoriz &&
          prev.computedMaxH === cappedMaxH
            ? prev
            : {
                topOffset: Math.round(nextTopOffset),
                flipUp: false,
                flipHoriz: nextFlipHoriz,
                computedMaxH: cappedMaxH,
              },
        );
      } else {
        const shouldFlipUp = parentRect
          ? parentRect.bottom + 6 + rect.height > vh - 10 && parentRect.top - 6 - rect.height >= 10
          : rect.bottom > vh - 10;
        setAdj((prev) =>
          prev.flipUp === shouldFlipUp && prev.computedMaxH === cappedMaxH
            ? prev
            : { ...prev, flipUp: shouldFlipUp, computedMaxH: cappedMaxH },
        );
      }
    };

    const raf = requestAnimationFrame(adjust);
    let ro: ResizeObserver | undefined;
    if (submenuRef.current && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(adjust);
      ro.observe(submenuRef.current);
    }
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [openLeft, placement, maxHeight]);

  const posStyle: React.CSSProperties =
    placement === 'bottom-left'
      ? (forceFlipUp ?? adj.flipUp)
        ? { bottom: '0', top: 'auto', left: 0, right: 'auto' }
        : { top: '0', left: 0, right: 'auto' }
      : placement === 'bottom-right'
        ? (forceFlipUp ?? adj.flipUp)
          ? { bottom: '0', top: 'auto', right: 0, left: 'auto' }
          : { top: '0', right: 0, left: 'auto' }
        : {
            top: `${adj.topOffset}px`,
            left: adj.flipHoriz ? 'auto' : 'calc(100% + 6px)',
            right: adj.flipHoriz ? 'calc(100% + 6px)' : 'auto',
          };

  return (
    <div
      ref={submenuRef}
      role="menu"
      aria-label={ariaLabel}
      className="sr-role-submenu"
      style={{
        position: 'absolute',
        ...posStyle,
        minWidth: `${minWidth}px`,
        maxWidth: `${maxWidth}px`,
        maxHeight: `${adj.computedMaxH}px`,
        overflowY: 'auto',
        padding: `${padding}px`,
        zIndex: 99999,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
}

export function SrMenuDivider() {
  return <div className="sr-menu-divider" />;
}

interface SrMenuIconBarProps {
  children: React.ReactNode;
  align?: 'between' | 'start';
}

export function SrMenuIconBar({ children, align = 'between' }: SrMenuIconBarProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: align === 'between' ? 'space-between' : 'flex-start',
        gap: '2px',
        padding: '1px 2px',
        position: 'relative',
      }}
    >
      {children}
    </div>
  );
}

interface SrMenuIconBtnProps {
  icon: React.ReactNode;
  title: string;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export function SrMenuIconBtn({
  icon,
  title,
  active = false,
  danger = false,
  disabled = false,
  onClick,
}: SrMenuIconBtnProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      data-active={active || undefined}
      data-danger={danger || undefined}
      onClick={onClick}
      className="sr-role-iconbtn"
    >
      {icon}
    </button>
  );
}

// ── 2. SrPopupModal (Shared ScoutRaider Popup) ──────────────────────────────

interface SrPopupModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: number;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function SrPopupModal({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidth = 640,
  children,
  footer,
}: SrPopupModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className="sr-popup-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="sr-popup-modal"
        style={{ maxWidth: `${maxWidth}px` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '18px 22px 6px',
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
              {title}
            </h2>
            {subtitle && (
              <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon"
            aria-label="Fermer la fenêtre"
          >
            <X size={15} strokeWidth={1.35} />
          </button>
        </div>

        <div
          className="sr-dialog-scroll"
          style={{
            padding: '12px 22px 18px',
            overflowY: 'auto',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          {children}
        </div>

        {footer && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '8px',
              padding: '6px 22px 18px',
              flexShrink: 0,
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

// ── 3. SrModuleSettingsForm (Declarative Module Settings Renderer) ──────────

const DEFAULT_SPECIAL_CHAR_GROUPS = [
  {
    label: 'Séparateurs & Ponctuation',
    chars: ['/', '//', '|', '·', '•', '—', '–', '−', '→', '(', ')', '°'],
  },
  {
    label: 'Symboles Scout & Repères',
    chars: ['★', '✦', '▲', '●', '◦', '▪', '⚑', '⌖', '⇧', '▶', '§', '#'],
  },
];

// Responsive rules scoped to the module settings form. Kept here (instead of
// the global stylesheet) so the component stays self-contained; desktop is
// untouched because everything is gated behind a mobile viewport query.
const SR_MODULE_SETTINGS_MOBILE_CSS = `
@media (max-width: 640px) {
  .sr-module-settings .sr-setting-row {
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 4px !important;
  }
  .sr-module-settings .sr-setting-label {
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: clip !important;
    line-height: 1.35;
  }
  .sr-module-settings select.sr-setting-select,
  .sr-module-settings .sr-setting-number,
  .sr-module-settings .sr-font-picker-trigger,
  .sr-module-settings .sr-decode-guide-trigger {
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    box-sizing: border-box;
  }
  .sr-module-settings select.sr-setting-select,
  .sr-module-settings .sr-setting-number,
  .sr-module-settings .sr-font-picker-trigger,
  .sr-module-settings .sr-decode-guide-trigger {
    min-height: 44px !important;
    height: auto !important;
    padding-top: 8px !important;
    padding-bottom: 8px !important;
  }
  .sr-module-settings .sr-font-picker-content {
    flex-wrap: wrap !important;
    row-gap: 2px !important;
  }
  .sr-module-settings .sr-font-picker-value,
  .sr-module-settings .sr-decode-guide-value {
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: clip !important;
    overflow-wrap: anywhere;
    line-height: 1.3;
  }
  .sr-module-settings .sr-font-picker-preview {
    max-width: none !important;
    overflow: visible !important;
    text-overflow: clip !important;
    white-space: nowrap;
  }
  [data-sr-font-picker-menu="true"] button[role="option"],
  [data-sr-decode-guide-menu="true"] button[role="option"] {
    min-height: 44px !important;
  }
  [data-sr-font-picker-menu="true"] .sr-font-option-label,
  [data-sr-decode-guide-menu="true"] .sr-decode-guide-option-label {
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: clip !important;
    overflow-wrap: anywhere;
    line-height: 1.3;
  }
}
`;

export function SrToggleSwitch({
  checked,
  onToggle,
  ariaLabel,
  size = 'default',
}: {
  checked: boolean;
  onToggle: () => void;
  ariaLabel?: string;
  size?: 'default' | 'sm';
}) {
  const isSm = size === 'sm';
  const w = isSm ? 26 : 32;
  const h = isSm ? 15 : 18;
  const knob = isSm ? 11 : 13;
  const pad = isSm ? 2 : 2.5;
  const activeLeft = w - knob - pad;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      style={{
        width: `${w}px`,
        height: `${h}px`,
        borderRadius: '9999px',
        border: 'none',
        cursor: 'pointer',
        background: checked ? 'var(--accent-primary)' : 'var(--bg-hover)',
        position: 'relative',
        transition: 'background 150ms ease',
        flexShrink: 0,
        padding: 0,
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: `${pad}px`,
          left: checked ? `${activeLeft}px` : `${pad}px`,
          width: `${knob}px`,
          height: `${knob}px`,
          borderRadius: '50%',
          background: checked ? '#FFFFFF' : 'var(--text-dim)',
          transition: 'left 150ms ease',
        }}
      />
    </button>
  );
}

interface SrFontSelectDropdownProps {
  label: string;
  value: string | number;
  options: ModuleSettingOption[];
  compact?: boolean;
  isInline?: boolean;
  onSelect: (val: string | number) => void;
}

function SrFontSelectDropdown({
  label,
  value,
  options,
  compact = false,
  isInline = false,
  onSelect,
}: SrFontSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [coords, setCoords] = useState<{
    left: number;
    top: number;
    width: number;
    maxH: number;
  } | null>(null);

  const activeOpt =
    options.find((o) => String(o.value) === String(value)) ?? options[0];

  const showSearch = options.length > 6;
  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        String(o.value).toLowerCase().includes(q) ||
        (o.previewNote && o.previewNote.toLowerCase().includes(q)),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    if (showSearch) {
      const raf = requestAnimationFrame(() => searchRef.current?.focus());
      return () => cancelAnimationFrame(raf);
    }
  }, [open, showSearch]);

  useLayoutEffect(() => {
    if (!open || typeof window === 'undefined') {
      setCoords(null);
      return;
    }
    const compute = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const popWidth = Math.min(340, Math.max(270, rect.width + 64), vw - 20);
      const measuredH = listRef.current ? Math.min(listRef.current.offsetHeight, 360) : 280;
      const spaceBelow = vh - rect.bottom - 12;
      const spaceAbove = rect.top - 12;

      let top: number;
      let maxH: number;
      if (spaceBelow >= 200 || spaceBelow >= spaceAbove) {
        top = rect.bottom + 6;
        maxH = Math.max(160, Math.min(360, spaceBelow));
      } else {
        maxH = Math.max(160, Math.min(360, spaceAbove));
        top = Math.max(10, rect.top - Math.min(measuredH, maxH) - 6);
      }

      const left = Math.max(10, Math.min(rect.right - popWidth, vw - popWidth - 10));
      setCoords({ left, top, width: popWidth, maxH });
    };

    compute();
    const el = listRef.current;
    let ro: ResizeObserver | undefined;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(compute);
      ro.observe(el);
    }
    window.addEventListener('resize', compute);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, [open, filteredOptions.length]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (triggerRef.current?.contains(target)) return;
      if (listRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (listRef.current?.contains(target)) return;
      setOpen(false);
    };
    const raf = requestAnimationFrame(() => {
      document.addEventListener('mousedown', onOutside);
      document.addEventListener('touchstart', onOutside);
    });
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  const activePreview = activeOpt?.previewText ?? 'SCOUT';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        className="sr-input sr-font-picker-trigger"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: '11.5px',
          padding: isInline || compact ? '3px 8px' : '5px 10px',
          maxWidth: isInline ? '195px' : compact ? '190px' : '240px',
          minWidth: isInline ? '130px' : '155px',
          cursor: 'pointer',
          textAlign: 'left',
          background: 'var(--bg-surface)',
          borderColor: open ? 'var(--accent-primary)' : undefined,
        }}
      >
        <span
          className="sr-font-picker-content"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            minWidth: 0,
            flex: 1,
          }}
        >
          <span
            className="sr-font-picker-value"
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: 'var(--text-primary)',
              fontWeight: 500,
            }}
          >
            {activeOpt?.label ?? String(value)}
          </span>
          {activeOpt?.fontClass && (
            <span
              className={`${activeOpt.fontClass} sr-font-picker-preview`}
              style={{
                fontSize: '12px',
                lineHeight: 1.15,
                color: 'var(--accent-hover)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '64px',
                flexShrink: 0,
              }}
            >
              {activePreview}
            </span>
          )}
        </span>
        <ChevronDown
          size={13}
          strokeWidth={1.35}
          style={{
            color: 'var(--text-dim)',
            flexShrink: 0,
            transform: open ? 'rotate(180deg)' : undefined,
            transition: 'transform 120ms ease',
          }}
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={listRef}
            role="listbox"
            aria-label={label}
            data-sr-font-picker-menu="true"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${coords?.left ?? 16}px`,
              top: `${coords?.top ?? 16}px`,
              width: `${coords?.width ?? 310}px`,
              maxHeight: `${coords?.maxH ?? 340}px`,
              zIndex: 99998,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              borderRadius: '10px',
              boxShadow: 'var(--shadow-menu)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {showSearch && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 10px',
                  borderBottom: '1px solid var(--border-subtle)',
                  background: 'var(--bg-elevated)',
                  flexShrink: 0,
                }}
              >
                <Search size={13} strokeWidth={1.4} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrer une police…"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Effacer le filtre"
                    onClick={() => setQuery('')}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      color: 'var(--text-dim)',
                      display: 'inline-flex',
                    }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}

            <div
              className="sr-dialog-scroll"
              style={{
                overflowY: 'auto',
                padding: '5px',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
              }}
            >
              {filteredOptions.length === 0 ? (
                <div
                  style={{
                    padding: '14px 10px',
                    fontSize: '12px',
                    color: 'var(--text-dim)',
                    textAlign: 'center',
                  }}
                >
                  Aucune police correspondante
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = String(opt.value) === String(value);
                  const specimen = opt.previewText ?? 'SCOUT RAIDER 123';
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(opt.value);
                        setOpen(false);
                      }}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        gap: '4px',
                        padding: '8px 10px',
                        borderRadius: '7px',
                        border: 'none',
                        cursor: 'pointer',
                        textAlign: 'left',
                        background: isSelected ? 'var(--accent-transparent)' : 'transparent',
                        transition: 'background-color 90ms ease',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) e.currentTarget.style.background = 'var(--bg-hover)';
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                        }}
                      >
                        <span
                          className="sr-font-option-label"
                          style={{
                            fontSize: '12px',
                            fontWeight: isSelected ? 600 : 500,
                            color: isSelected ? 'var(--accent-hover)' : 'var(--text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {opt.label}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                          {opt.previewNote && (
                            <span style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                              {opt.previewNote}
                            </span>
                          )}
                          {isSelected && (
                            <Check size={13} strokeWidth={2} style={{ color: 'var(--accent-hover)' }} />
                          )}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: '12.5px',
                          padding: '3px 7px',
                          borderRadius: '5px',
                          background: 'var(--surface-tint)',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          minHeight: '28px',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <span
                          className={opt.fontClass || 'font-mono'}
                          style={{
                            lineHeight: 1.25,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            display: 'inline-block',
                            maxWidth: '100%',
                          }}
                        >
                          {specimen}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function DecodeGuidePreview({ mode }: { mode: string }) {
  const borderBottom =
    mode === 'underline'
      ? '1px solid var(--border-strong)'
      : mode === 'dashed'
        ? '1px dashed var(--border-strong)'
        : 'none';
  const gap = mode === 'space' ? 7 : 2;
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        gap: `${gap}px`,
        fontFamily: 'var(--font-mono)',
        fontSize: '10px',
        lineHeight: 1,
        color: 'var(--text-secondary)',
        minWidth: '72px',
        flexShrink: 0,
      }}
    >
      <span style={{ paddingBottom: borderBottom !== 'none' ? '2px' : 0, borderBottom }}>−··− ·−</span>
      <span style={{ paddingBottom: borderBottom !== 'none' ? '2px' : 0, borderBottom }}>·− −··</span>
    </span>
  );
}

interface SrDecodeGuideDropdownProps {
  value: string | number;
  options: Array<{ value: string | number; label: string }>;
  compact?: boolean;
  isInline?: boolean;
  onSelect: (value: string | number) => void;
}

function SrDecodeGuideDropdown({
  value,
  options,
  compact = false,
  isInline = false,
  onSelect,
}: SrDecodeGuideDropdownProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{
    left: number;
    top: number;
    width: number;
    maxH: number;
  } | null>(null);
  const activeOpt =
    options.find((o) => String(o.value) === String(value)) ?? options[0];

  useLayoutEffect(() => {
    if (!open || typeof window === 'undefined') {
      setCoords(null);
      return;
    }
    const update = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(320, Math.max(240, r.width + 48), vw - 20);
      const estimatedH = options.length * 56 + 12;
      const spaceBelow = vh - r.bottom - 12;
      const spaceAbove = r.top - 12;
      const openAbove = spaceBelow < estimatedH && spaceAbove > spaceBelow;
      const maxH = Math.max(160, Math.min(320, (openAbove ? spaceAbove : spaceBelow) - 12));
      const top = openAbove
        ? Math.max(10, r.top - Math.min(estimatedH, maxH) - 6)
        : r.bottom + 6;
      const left = Math.max(10, Math.min(r.right - width, vw - width - 10));
      setCoords({ left, top, width, maxH });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (triggerRef.current?.contains(target)) return;
      if (listRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        className="sr-decode-guide-trigger"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: '11.5px',
          padding: isInline || compact ? '3px 7px' : '5px 9px',
          maxWidth: isInline ? '164px' : compact ? '156px' : '210px',
          minWidth: 0,
          borderRadius: '6px',
          border: '1px solid var(--border-strong)',
          background: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          cursor: 'pointer',
        }}
      >
        <span
          className="sr-decode-guide-value"
          style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
        >
          {activeOpt?.label ?? String(value)}
        </span>
        <ChevronDown
          size={12}
          style={{
            flexShrink: 0,
            transform: open ? 'rotate(180deg)' : undefined,
            transition: 'transform 120ms ease',
          }}
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={listRef}
            role="listbox"
            aria-label="Espace / ligne de décodage"
            data-sr-decode-guide-menu="true"
            data-sr-cipher-edit-portal="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${coords?.left ?? 16}px`,
              top: `${coords?.top ?? 16}px`,
              width: `${coords?.width ?? 280}px`,
              maxHeight: `${coords?.maxH ?? 300}px`,
              overflowY: 'auto',
              zIndex: 99998,
              padding: '5px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              borderRadius: '10px',
              boxShadow: '0 12px 34px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
            }}
          >
            {options.map((opt) => {
              const isSelected = String(opt.value) === String(value);
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelect(opt.value);
                    setOpen(false);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    width: '100%',
                    textAlign: 'left',
                    padding: '7px 9px',
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    background: isSelected ? 'var(--accent-transparent)' : 'transparent',
                    color: isSelected ? 'var(--accent-hover)' : 'var(--text-primary)',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'var(--bg-hover)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <span
                    className="sr-decode-guide-option-label"
                    style={{
                      fontSize: '12px',
                      fontWeight: isSelected ? 600 : 500,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {opt.label}
                  </span>
                  <DecodeGuidePreview mode={String(opt.value)} />
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

interface SrModuleSettingsFormProps {
  schema: ModuleSettingField[];
  values: ModuleSettingsValues;
  onChange: (key: string, value: string | number | boolean) => void;
  onBatchChange?: (patch: Record<string, string | number | boolean>) => void;
  compact?: boolean;
  layout?: 'stack' | 'inline';
}

export function SrModuleSettingsForm({
  schema,
  values,
  onChange,
  onBatchChange,
  compact = false,
  layout = 'stack',
}: SrModuleSettingsFormProps) {
  const [openCharKey, setOpenCharKey] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const textInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const isInline = layout === 'inline';

  const groups = useMemo(() => {
    const out: Array<{ name: string; fields: ModuleSettingField[] }> = [];
    for (const field of schema) {
      const gName = field.group || 'Général';
      const existing = out.find((g) => g.name === gName);
      if (existing) existing.fields.push(field);
      else out.push({ name: gName, fields: [field] });
    }
    return out;
  }, [schema]);

  useEffect(() => {
    if (groups.length >= 2) {
      setOpenGroups((prev) => {
        const hasAny = groups.some((g) => prev[g.name] !== undefined);
        if (hasAny) return prev;
        return { [groups[0].name]: true };
      });
    }
  }, [groups]);

  if (!schema || schema.length === 0) return null;

  const applyBatch = (patch: Record<string, string | number | boolean>) => {
    if (onBatchChange) {
      onBatchChange(patch);
    } else {
      for (const [k, v] of Object.entries(patch)) {
        onChange(k, v);
      }
    }
  };

  const applyTextChar = (field: ModuleSettingField, charVal: string, currentVal: string) => {
    if (field.charClickMode === 'replace') {
      onChange(field.key, field.uppercase ? charVal.toUpperCase() : charVal);
      return;
    }
    const input = textInputRefs.current[field.key];
    const start = input?.selectionStart ?? currentVal.length;
    const end = input?.selectionEnd ?? currentVal.length;
    const rawNext = currentVal.slice(0, start) + charVal + currentVal.slice(end);
    onChange(field.key, field.uppercase ? rawNext.toUpperCase() : rawNext);
    setTimeout(() => {
      if (input) {
        input.focus();
        const caret = start + charVal.length;
        input.setSelectionRange(caret, caret);
      }
    }, 0);
  };

  const renderField = (field: ModuleSettingField) => {
    const rawVal = values[field.key];
    const value = rawVal !== undefined ? rawVal : field.defaultValue;

    if (field.type === 'toggle') {
      const checked = Boolean(value);
      return (
        <div
          key={field.key}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: isInline ? 'flex-start' : 'space-between',
            gap: isInline ? '6px' : '10px',
            padding: isInline ? '1px 0' : compact ? '2px 0' : '3px 0',
          }}
        >
          <span
            style={{
              fontSize: isInline ? '11.5px' : '12px',
              color: 'var(--text-secondary)',
              whiteSpace: isInline ? 'nowrap' : undefined,
            }}
          >
            {field.label}
          </span>
          <SrToggleSwitch
            checked={checked}
            ariaLabel={field.label}
            onToggle={() => onChange(field.key, !checked)}
          />
        </div>
      );
    }

    if (field.type === 'select' && field.options) {
      const useFontPicker = Boolean(
        field.renderAsFontPicker ||
          field.options.some((o) => o.fontClass || o.previewText || o.previewNote),
      );
      return (
        <div
          key={field.key}
          className="sr-setting-row"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: isInline ? 'flex-start' : 'space-between',
            gap: isInline ? '6px' : '8px',
            padding: isInline ? '1px 0' : '2px 0',
          }}
        >
          <span
            className="sr-setting-label"
            style={{
              fontSize: isInline ? '11.5px' : '12px',
              color: 'var(--text-secondary)',
              whiteSpace: isInline ? 'nowrap' : undefined,
            }}
          >
            {field.label}
          </span>
          {field.key === 'decodeGuide' ? (
            <SrDecodeGuideDropdown
              value={value as string | number}
              options={field.options}
              compact={compact}
              isInline={isInline}
              onSelect={(nextVal) => onChange(field.key, nextVal)}
            />
          ) : useFontPicker ? (
            <SrFontSelectDropdown
              label={field.label}
              value={value as string | number}
              options={field.options}
              compact={compact}
              isInline={isInline}
              onSelect={(nextVal) => onChange(field.key, nextVal)}
            />
          ) : (
            <select
              value={String(value)}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onChange={(e) => {
                const opt = field.options?.find(
                  (o) => String(o.value) === e.target.value,
                );
                onChange(
                  field.key,
                  typeof opt?.value === 'number'
                    ? Number(e.target.value)
                    : e.target.value,
                );
              }}
              className="sr-input sr-setting-select"
              style={{
                fontSize: '11.5px',
                padding: isInline || compact ? '3px 7px' : '5px 9px',
                maxWidth: isInline ? '164px' : compact ? '156px' : '210px',
              }}
            >
              {field.options.map((opt) => (
                <option key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>
      );
    }

    if (field.type === 'number') {
      const rawNum = Number(value ?? field.defaultValue ?? 0);
      const numVal = Number.isFinite(rawNum) ? rawNum : Number(field.defaultValue ?? 0);
      return (
        <div
          key={field.key}
          className="sr-setting-row"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: isInline ? 'flex-start' : 'space-between',
            gap: isInline ? '6px' : '8px',
            padding: isInline ? '1px 0' : '2px 0',
          }}
        >
          <span
            className="sr-setting-label"
            style={{
              fontSize: isInline ? '11.5px' : '12px',
              color: 'var(--text-secondary)',
              whiteSpace: isInline ? 'nowrap' : undefined,
            }}
          >
            {field.label}
          </span>
          <input
            type="number"
            min={field.min}
            max={field.max}
            step={field.step}
            value={numVal}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onChange={(e) => {
              let next = Number(e.target.value);
              if (Number.isNaN(next)) next = Number(field.defaultValue);
              if (field.min !== undefined) next = Math.max(field.min, next);
              if (field.max !== undefined) next = Math.min(field.max, next);
              onChange(field.key, next);
            }}
            className="sr-input sr-setting-number font-mono tabular-nums"
            style={{
              width: isInline ? '58px' : compact ? '72px' : '88px',
              fontSize: '11.5px',
              padding: isInline || compact ? '3px 6px' : '5px 9px',
              textAlign: 'right',
            }}
          />
        </div>
      );
    }

    const strVal = String(value ?? '');
    if (field.multiline || field.key === 'bookText') {
      return (
        <div
          key={field.key}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            padding: '4px 0',
            width: '100%',
          }}
        >
          <BealeBookTextControl
            value={strVal}
            onChange={(nextText) => onChange(field.key, nextText)}
            rows={field.rows ?? 7}
            label={field.label}
            placeholder={field.placeholder}
            allowFileImport={field.allowFileImport ?? true}
            fileAccept={field.fileAccept ?? '.txt,.md,.text,text/plain'}
          />
        </div>
      );
    }

    const hasPicker = Boolean(
      field.allowSpecialChars || field.presets?.length || field.specialChars?.length,
    );
    const pickerOpen = openCharKey === field.key;
    const charGroups =
      field.specialChars && field.specialChars.length > 0
        ? field.specialChars
        : DEFAULT_SPECIAL_CHAR_GROUPS;

    return (
      <div
        key={field.key}
        style={{
          position: isInline ? 'relative' : undefined,
          display: 'flex',
          flexDirection: isInline ? 'row' : 'column',
          alignItems: isInline ? 'center' : undefined,
          gap: isInline ? '6px' : '4px',
          padding: isInline ? '1px 0' : '2px 0',
        }}
      >
        <span
          style={{
            fontSize: isInline ? '11.5px' : '12px',
            color: 'var(--text-secondary)',
            flexShrink: 0,
            whiteSpace: isInline ? 'nowrap' : undefined,
          }}
        >
          {field.label}
        </span>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            flex: isInline ? undefined : 1,
          }}
        >
          <input
            ref={(el) => {
              textInputRefs.current[field.key] = el;
            }}
            type="text"
            value={strVal}
            placeholder={field.placeholder}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onChange={(e) =>
              onChange(
                field.key,
                field.uppercase ? e.target.value.toUpperCase() : e.target.value,
              )
            }
            className={`sr-input font-mono ${field.uppercase ? 'uppercase' : ''}`}
            style={{
              fontSize: '11.5px',
              padding: isInline ? '3px 7px' : compact ? '4px 8px' : '6px 9px',
              width: isInline
                ? field.key === 'key'
                  ? '110px'
                  : '64px'
                : '100%',
              flex: isInline ? undefined : 1,
              minWidth: isInline ? '52px' : 0,
            }}
          />
          {hasPicker && (
            <button
              type="button"
              title={pickerOpen ? 'Fermer les caractères spéciaux' : 'Préréglages & caractères spéciaux'}
              aria-label={pickerOpen ? 'Fermer les caractères spéciaux' : 'Ouvrir les caractères spéciaux'}
              aria-expanded={pickerOpen}
              onClick={(e) => {
                e.stopPropagation();
                setOpenCharKey((prev) => (prev === field.key ? null : field.key));
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="sr-role-iconbtn"
              data-active={pickerOpen || undefined}
              style={{
                width: isInline ? '24px' : compact ? '26px' : '30px',
                height: isInline ? '24px' : compact ? '26px' : '30px',
                fontSize: '12px',
                border: '1px solid var(--border-subtle)',
                background: pickerOpen ? 'var(--accent-transparent)' : 'transparent',
                color: pickerOpen ? 'var(--accent-hover)' : 'var(--text-secondary)',
              }}
            >
              {pickerOpen ? <ChevronUp size={13} strokeWidth={1.25} /> : 'Ω'}
            </button>
          )}
        </div>

        {hasPicker && pickerOpen && (
          <div
            className="sr-specialchar-popover"
            style={
              isInline
                ? {
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    left: 0,
                    zIndex: 99980,
                    minWidth: '230px',
                    maxWidth: '300px',
                  }
                : undefined
            }
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '10.5px', fontWeight: 600, color: 'var(--text-dim)' }}>
                {field.presets?.length ? 'Préréglages & caractères' : 'Caractères spéciaux'}
              </span>
              <button
                type="button"
                className="btn-icon"
                style={{ width: '20px', height: '20px' }}
                title="Fermer"
                aria-label="Fermer le sélecteur"
                onClick={() => setOpenCharKey(null)}
              >
                <ChevronUp size={13} strokeWidth={1.25} />
              </button>
            </div>

            {field.presets && field.presets.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {field.presets.map((preset) => {
                  const isActive = strVal === preset.value;
                  return (
                    <button
                      key={preset.label + preset.value}
                      type="button"
                      onClick={() => {
                        if (preset.applyValues) {
                          applyBatch(preset.applyValues);
                        } else {
                          onChange(field.key, preset.value);
                        }
                      }}
                      className="sr-btn-ghost font-mono"
                      style={{
                        height: '24px',
                        padding: '0 7px',
                        fontSize: '11px',
                        borderRadius: '6px',
                        background: isActive ? 'var(--accent-transparent)' : 'var(--surface-tint)',
                        color: isActive ? 'var(--accent-hover)' : 'var(--text-primary)',
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            )}

            {charGroups.map((cg) => (
              <div key={cg.label} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                  {cg.label}
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {cg.chars.map((item, cIdx) => {
                    const chLabel = typeof item === 'string' ? item : item.label;
                    const chVal = typeof item === 'string' ? item : item.value;
                    return (
                      <button
                        key={`${cg.label}-${cIdx}-${chVal}`}
                        type="button"
                        title={`Insérer ${chLabel}`}
                        onClick={() => applyTextChar(field, chVal, strVal)}
                        className="sr-btn-ghost font-mono"
                        style={{
                          minWidth: '26px',
                          height: '24px',
                          padding: '0 6px',
                          fontSize: '12px',
                          borderRadius: '6px',
                          background: 'var(--surface-tint)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {chLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderFieldsAutoLayout = (fieldList: ModuleSettingField[]) => {
    if (isInline) {
      return (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px 12px',
          }}
        >
          {fieldList.map(renderField)}
        </div>
      );
    }
    const toggleFields = fieldList.filter((f) => f.type === 'toggle');
    const otherFields = fieldList.filter((f) => f.type !== 'toggle');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '7px' : '10px' }}>
        {otherFields.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '6px' : '8px' }}>
            {otherFields.map(renderField)}
          </div>
        )}
        {toggleFields.length >= 2 ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
              gap: '6px',
              paddingTop: otherFields.length > 0 ? '6px' : 0,
              borderTop: otherFields.length > 0 ? '1px solid var(--border-subtle)' : undefined,
            }}
          >
            {toggleFields.map((tf) => (
              <div
                key={tf.key}
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {renderField(tf)}
              </div>
            ))}
          </div>
        ) : (
          toggleFields.map(renderField)
        )}
      </div>
    );
  };

  if (groups.length <= 1) {
    return (
      <>
        <style>{SR_MODULE_SETTINGS_MOBILE_CSS}</style>
        <div
          className="sr-module-settings"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {renderFieldsAutoLayout(schema)}
        </div>
      </>
    );
  }

  return (
    <>
      <style>{SR_MODULE_SETTINGS_MOBILE_CSS}</style>
      <div className="sr-accordion-list sr-module-settings">
      {groups.map((grp, idx) => {
        const isOpen = openGroups[grp.name] ?? idx === 0;
        return (
          <div key={grp.name} className="sr-accordion-item">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={(e) => {
                e.stopPropagation();
                setOpenGroups((prev) => ({ ...prev, [grp.name]: !isOpen }));
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="sr-accordion-trigger"
            >
              <span>{grp.name}</span>
              <ChevronDown
                size={13}
                strokeWidth={1.25}
                style={{
                  color: 'var(--text-dim)',
                  transform: isOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                  transition: 'transform 120ms ease',
                  flexShrink: 0,
                }}
              />
            </button>
            {isOpen && (
              <div
                className="sr-accordion-body"
                style={
                  isInline
                    ? {
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: '6px 12px',
                      }
                    : undefined
                }
              >
                {grp.fields.map(renderField)}
              </div>
            )}
          </div>
        );
      })}
      </div>
    </>
  );
}

// ── 4. Shared Cipher Picker Submenu (used by BOTH SelectionBubble & ContextMenu) ─

function getCapTooltip(cap: string): string {
  switch (cap) {
    case 'alphabetic':
      return 'Alphabétique';
    case 'numeric':
      return 'Numérique';
    case 'alphanumeric':
      return 'Alphanumérique';
    case 'symbolic_visual':
      return 'Symboles / Visuel';
    default:
      return '';
  }
}

function renderCapIcon(cap: string): React.ReactNode {
  const tip = getCapTooltip(cap);
  const wrapStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1px',
    color: 'var(--text-dim)',
    flexShrink: 0,
    opacity: 0.78,
  };
  switch (cap) {
    case 'alphabetic':
      return (
        <span title={tip} style={wrapStyle}>
          <Type size={11} />
        </span>
      );
    case 'numeric':
      return (
        <span title={tip} style={wrapStyle}>
          <Hash size={11} />
        </span>
      );
    case 'alphanumeric':
      return (
        <span title={tip} style={wrapStyle}>
          <Type size={10.5} />
          <Hash size={10} />
        </span>
      );
    case 'symbolic_visual':
      return (
        <span title={tip} style={wrapStyle}>
          <Shapes size={11} />
        </span>
      );
    default:
      return null;
  }
}

export function CipherPickerSubmenu({
  openLeft = false,
  placement = 'side',
  currentCipher,
  activeStack,
  installedModuleIds,
  maxHeight,
  width,
  openAbove,
  onSelectCipher,
  onConvertToMarkdown,
}: {
  openLeft?: boolean;
  placement?: 'side' | 'bottom-left' | 'bottom-right';
  currentCipher?: ImplementedModuleId;
  activeStack?: CipherStackStepInput[];
  installedModuleIds?: ImplementedModuleId[];
  maxHeight?: number;
  width?: number;
  openAbove?: boolean;
  onSelectCipher: (id: ImplementedModuleId) => void;
  onConvertToMarkdown?: () => void;
}) {
  const [filter, setFilter] = useState('');
  const [natureFilter, setNatureFilter] = useState<'all' | 'algorithmic' | 'graphic'>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const stackHasGraphic = Boolean(
    activeStack && activeStack.length > 0 && hasGraphicCipherInStack(activeStack),
  );

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.activeElement === searchInputRef.current) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setFilter((prev) => prev.slice(0, -1));
      } else if (e.key.length === 1) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setFilter((prev) => prev + e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const { standardList, otherList } = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const installedSet = installedModuleIds ? new Set<string>(installedModuleIds) : null;
    const textual = IMPLEMENTED_MODULES.filter(
      (m) => {
        if (
          ['gilwell', 'profil_altimetrique', 'apercu_carte', 'carte_simple', 'texte_clair'].includes(
            m.id,
          )
        ) {
          return false;
        }
        if (installedSet && !installedSet.has(m.id)) return false;
        const nature = getCipherNature(m.id);
        if (natureFilter !== 'all' && nature !== natureFilter) return false;
        if (!q) return true;
        return (
          m.label.toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q) ||
          m.dataCapability.toLowerCase().includes(q) ||
          (nature === 'graphic' ? 'graphique' : 'algorithmique').includes(q)
        );
      },
    );
    return {
      standardList: textual.filter((m) => STANDARD_CIPHER_IDS.has(m.id)),
      otherList: textual.filter((m) => !STANDARD_CIPHER_IDS.has(m.id)),
    };
  }, [filter, natureFilter, installedModuleIds]);

  const renderCipherOption = (m: (typeof IMPLEMENTED_MODULES)[number]) => {
    const isCurrent = currentCipher === m.id;
    const nature = getCipherNature(m.id);
    const capTooltip = getCapTooltip(m.dataCapability);
    const capIcon = renderCapIcon(m.dataCapability);
    const stackCheck =
      activeStack && activeStack.length > 0
        ? canAddCipherToStack(activeStack, m.id)
        : { allowed: true as const };
    const customFontClass =
      nature === 'graphic' ? resolvePluginFontClass(m.id) || (m as { fontClass?: string }).fontClass : null;

    return (
      <button
        key={m.id}
        role="menuitem"
        type="button"
        aria-disabled={!stackCheck.allowed}
        title={!stackCheck.allowed ? stackCheck.reason : capTooltip ? `${m.label} (${capTooltip})` : m.label}
        onClick={() => {
          if (!stackCheck.allowed) return;
          onSelectCipher(m.id);
        }}
        className="sr-role-menuitem"
        style={{
          minHeight: '28px',
          fontSize: '12.5px',
          background: isCurrent ? 'rgba(171, 241, 186, 0.22)' : undefined,
          border: isCurrent ? '1px solid rgba(171, 241, 186, 0.45)' : undefined,
          color: isCurrent ? '#ABF1BA' : undefined,
          fontWeight: isCurrent ? 600 : 500,
          opacity: stackCheck.allowed ? 1 : 0.4,
          cursor: stackCheck.allowed ? 'pointer' : 'not-allowed',
          gap: '8px',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, flex: 1 }}>
          {m.label}
        </span>
        {customFontClass && (
          <span
            className={customFontClass}
            aria-hidden="true"
            style={{
              fontSize: '13px',
              lineHeight: 1,
              maxHeight: '18px',
              overflow: 'hidden',
              display: 'inline-flex',
              alignItems: 'center',
              flexShrink: 0,
              opacity: 0.85,
            }}
          >
            ABC
          </span>
        )}
        <span
          style={{
            width: '24px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '2px',
            flexShrink: 0,
          }}
        >
          {capIcon}
          {isCurrent && <Check size={12} style={{ flexShrink: 0, color: '#ABF1BA' }} />}
        </span>
      </button>
    );
  };

  return (
    <SrMenuSubmenu
      ariaLabel="Choisir un code"
      openLeft={openLeft}
      placement={placement}
      minWidth={width ?? 305}
      maxWidth={width ?? 305}
      maxHeight={maxHeight ?? 360}
      forceFlipUp={openAbove}
    >
      <div
        style={{
          position: 'sticky',
          top: '-5px',
          zIndex: 4,
          background: 'var(--bg-elevated)',
          paddingTop: '5px',
          paddingBottom: '6px',
          marginTop: '-5px',
          marginBottom: '4px',
          borderBottom: '1px solid var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 7px',
            marginBottom: '5px',
            borderRadius: '6px',
            background: 'var(--bg-dark)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <Search size={12} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
          <input
            ref={searchInputRef}
            autoFocus
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filtrer un code…"
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
          />
        </div>

        {/* Nature filter tabs (Algorithmiques vs Graphiques) */}
        <div
          className="sr-chip-tabs"
          style={{
            display: 'flex',
            gap: '2px',
            padding: '2px',
          }}
        >
          {(
            [
              { id: 'all', label: 'Tous' },
              { id: 'algorithmic', label: 'Algorithmiques' },
              { id: 'graphic', label: 'Graphiques' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-active={natureFilter === tab.id}
              onClick={() => setNatureFilter(tab.id)}
              className="sr-chip-tab"
              style={{
                flex: 1,
                fontSize: '10.5px',
                padding: '2px 5px',
                textAlign: 'center',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {stackHasGraphic && (
        <div
          style={{
            fontSize: '10.5px',
            lineHeight: 1.35,
            color: 'var(--text-dim)',
            padding: '2px 6px 5px',
          }}
        >
          Le code graphique reste en dernier : ajoutez un code algorithmique avant.
        </div>
      )}

      {onConvertToMarkdown && (
        <>
          <button
            role="menuitem"
            type="button"
            className="sr-role-menuitem"
            style={{ minHeight: '28px', fontSize: '12px', color: 'var(--text-secondary)' }}
            onClick={onConvertToMarkdown}
          >
            <span>Revenir en Texte / Markdown</span>
          </button>
          <SrMenuDivider />
        </>
      )}

      {standardList.length > 0 && (
        <div style={{ padding: '2px 6px', fontSize: '10.5px', fontWeight: 600, color: 'var(--text-dim)' }}>
          Standards ScoutRaider
        </div>
      )}
      {standardList.map(renderCipherOption)}

      {otherList.length > 0 && (
        <>
          {standardList.length > 0 && <SrMenuDivider />}
          <div style={{ padding: '2px 6px', fontSize: '10.5px', fontWeight: 600, color: 'var(--text-dim)' }}>
            Catalogue complet ({otherList.length})
          </div>
          {otherList.map(renderCipherOption)}
        </>
      )}

      {standardList.length === 0 && otherList.length === 0 && (
        <div style={{ padding: '12px 8px', textAlign: 'center', fontSize: '12px', color: 'var(--text-dim)' }}>
          Aucun code correspondant
        </div>
      )}
    </SrMenuSubmenu>
  );
}

// ── 5. SrContextMenu (Unified with SelectionBubble role="menu" Standard) ────

export interface SrContextMenuAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}

export interface SrContextMenuProps {
  blockType:
    | 'markdown'
    | 'cipher'
    | 'gilwell'
    | 'elevation'
    | 'map_overview'
    | 'map_general'
    | 'map_print_zone'
    | 'planned_stub'
    | 'annexe'
    | 'page_break';
  blockLabel: string;
  moduleId?: string;
  settingsValues?: ModuleSettingsValues;
  onChangeSetting?: (key: string, value: string | number | boolean) => void;
  onChangeSettingBatch?: (patch: Record<string, string | number | boolean>) => void;
  anchorPosition: { x: number; y: number } | null;
  onClose: () => void;

  // Quick actions bar
  onEdit?: () => void;
  onDuplicate?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onCopyTag?: () => void;
  onOpenPopupSettings?: () => void;
  onDelete?: () => void;
  canDelete?: boolean;

  // Style & visibility
  textAlign?: 'left' | 'center' | 'right';
  onChangeTextAlign?: (align: 'left' | 'center' | 'right') => void;
  textColor?: string;
  onChangeTextColor?: (color: string) => void;
  isSolutionView?: boolean;
  onToggleSolutionView?: () => void;

  // Cipher switching / conversion
  currentCipher?: ImplementedModuleId;
  installedModuleIds?: ImplementedModuleId[];
  onChangeCipher?: (cipher: ImplementedModuleId) => void;
  onConvertToMarkdown?: () => void;

  // Download corner action (for SVG / Markdown / downloadable nodes)
  onDownload?: () => void;
  downloadTitle?: string;

  // Annexe toggle for this module
  annexeEnabled?: boolean;
  onToggleAnnexe?: () => void;

  // Annexe block settings (only in right-click context menu)
  annexeConfig?: AnnexeConfigInput;
  annexeDef?: AnnexeDefinition | null;
  onChangeAnnexeConfig?: (patch: AnnexeConfigInput) => void;
  onApplyAnnexeColorToAll?: (color: string) => void;

  // Extra block-specific actions
  extraActions?: SrContextMenuAction[];
  /** Contenu additionnel rendu dans le menu (ex. paramètres de la carte). */
  extraContent?: React.ReactNode;
}

export function SrContextMenu({
  blockType,
  blockLabel,
  moduleId,
  settingsValues = {},
  onChangeSetting,
  onChangeSettingBatch,
  anchorPosition,
  onClose,
  onEdit,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  canMoveUp = true,
  canMoveDown = true,
  onCopyTag,
  onOpenPopupSettings,
  onDelete,
  canDelete = true,
  textAlign = 'left',
  onChangeTextAlign,
  textColor,
  onChangeTextColor,
  isSolutionView,
  onToggleSolutionView,
  currentCipher,
  installedModuleIds,
  onChangeCipher,
  onConvertToMarkdown,
  onDownload,
  downloadTitle = 'Télécharger',
  annexeEnabled,
  onToggleAnnexe,
  annexeConfig,
  annexeDef,
  onChangeAnnexeConfig,
  onApplyAnnexeColorToAll,
  extraActions = [],
  extraContent,
}: SrContextMenuProps) {
  const { isMobile } = useViewport();
  const [activeSubmenu, setActiveSubmenu] = useState<'crypto' | 'params' | null>(null);
  const hasAnchor = Boolean(anchorPosition);
  const anchorX = anchorPosition?.x;
  const anchorY = anchorPosition?.y;

  useEffect(() => {
    setActiveSubmenu(null);
  }, [hasAnchor, anchorX, anchorY]);

  const schema = useMemo(
    () => (moduleId ? getModuleSettingsSchema(moduleId) : []),
    [moduleId],
  );

  const shortModuleLabel = blockLabel.split(' (')[0];
  const isRichSchema = schema.length > 8;
  const hasLargeTextField = schema.some((f) => f.multiline || f.key === 'bookText');
  const isBealeAnnexe = blockType === 'annexe' && moduleId === 'beale_cipher';

  return (
    <SrMenuShell
      ariaLabel={`Actions du bloc ${shortModuleLabel}`}
      position={anchorPosition}
      width={isBealeAnnexe ? 420 : 244}
      estimatedHeight={isBealeAnnexe ? 430 : 190}
      onClose={onClose}
    >
      {({ openSubmenuLeft }) => (
        <>
          {/* Compact header with non-overlapping top-right download button */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '2px 6px 4px',
            }}
          >
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--text-dim)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                minWidth: 0,
                flex: 1,
              }}
            >
              {shortModuleLabel}
            </span>
            {onDownload && (
              <button
                type="button"
                title={downloadTitle}
                aria-label={downloadTitle}
                onClick={() => {
                  onDownload();
                  onClose();
                }}
                className="sr-role-iconbtn"
                style={{ width: '24px', height: '24px', color: 'var(--text-secondary)' }}
              >
                <Download size={13} strokeWidth={1.5} />
              </button>
            )}
          </div>

          {/* 1. PRIORITÉ : Code / Chiffrement */}
          {onChangeCipher && (blockType === 'cipher' || blockType === 'markdown') && (
            <div style={{ position: 'relative' }}>
              <SrMenuRow
                highlighted
                active={activeSubmenu === 'crypto'}
                hasSubmenu
                icon={<Lock size={14} />}
                label={blockType === 'markdown' ? 'Chiffrer avec un code' : `Code · ${shortModuleLabel}`}
                onClick={() => setActiveSubmenu((s) => (s === 'crypto' ? null : 'crypto'))}
              />
              {activeSubmenu === 'crypto' && (
                <CipherPickerSubmenu
                  openLeft={openSubmenuLeft}
                  currentCipher={currentCipher}
                  installedModuleIds={installedModuleIds}
                  onSelectCipher={(cId) => {
                    onChangeCipher(cId);
                  }}
                  onConvertToMarkdown={
                    blockType === 'cipher' && onConvertToMarkdown
                      ? () => {
                          onConvertToMarkdown();
                          setActiveSubmenu(null);
                          onClose();
                        }
                      : undefined
                  }
                />
              )}
            </div>
          )}

          {/* 2. PARAMÈTRES ADAPTÉS AU MODULE */}
          {schema.length > 0 && onChangeSetting && (
            <div style={{ position: 'relative' }}>
              <SrMenuRow
                active={activeSubmenu === 'params'}
                hasSubmenu
                icon={<SlidersHorizontal size={14} />}
                label="Paramètres"
                detail={String(schema.length)}
                onClick={() => setActiveSubmenu((s) => (s === 'params' ? null : 'params'))}
              />
              {activeSubmenu === 'params' && (
                <SrMenuSubmenu
                  ariaLabel={`Paramètres ${moduleId}`}
                  openLeft={openSubmenuLeft}
                  minWidth={hasLargeTextField ? 460 : isRichSchema ? 286 : 254}
                  maxWidth={hasLargeTextField ? 560 : isRichSchema ? 326 : 296}
                  maxHeight={hasLargeTextField ? 580 : isRichSchema ? 420 : 360}
                  padding={hasLargeTextField ? 10 : 8}
                >
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: 'var(--text-dim)',
                      marginBottom: '6px',
                      padding: '0 2px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <span>Paramètres · {shortModuleLabel}</span>
                    {onDownload && (
                      <button
                        type="button"
                        title={downloadTitle}
                        aria-label={downloadTitle}
                        onClick={() => {
                          onDownload();
                          setActiveSubmenu(null);
                          onClose();
                        }}
                        className="sr-role-iconbtn"
                        style={{ width: '22px', height: '22px', color: 'var(--text-secondary)' }}
                      >
                        <Download size={12.5} strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                  <SrModuleSettingsForm
                    schema={schema}
                    values={settingsValues}
                    onChange={onChangeSetting}
                    onBatchChange={onChangeSettingBatch}
                    compact
                  />
                  {onOpenPopupSettings && (
                    <>
                      <SrMenuDivider />
                      <button
                        role="menuitem"
                        type="button"
                        className="sr-role-menuitem"
                        style={{ minHeight: '26px', fontSize: '11.5px', marginTop: '2px' }}
                        onClick={() => {
                          onOpenPopupSettings();
                          setActiveSubmenu(null);
                          onClose();
                        }}
                      >
                        <span>Éditeur complet (popup)…</span>
                      </button>
                    </>
                  )}
                </SrMenuSubmenu>
              )}
            </div>
          )}

          {/* Si pas de schéma déclaratif mais popup disponible (ex: planned_stub) */}
          {schema.length === 0 && onOpenPopupSettings && (
            <SrMenuRow
              icon={<SlidersHorizontal size={14} />}
              label="Configurer en popup…"
              onClick={() => {
                onOpenPopupSettings();
                onClose();
              }}
            />
          )}

          {/* 2B. PARAMÈTRES D'ANNEXE (uniquement au clic droit) */}
          {blockType === 'annexe' && annexeDef && annexeConfig && onChangeAnnexeConfig && (
            <AnnexeSettingsPanel
              def={annexeDef}
              config={annexeConfig}
              onChange={onChangeAnnexeConfig}
              onApplyColorToAll={onApplyAnnexeColorToAll}
            />
          )}

          {/* 3. VUE SOLUTION LOCALE */}
          {onToggleSolutionView && (
            <SrMenuRow
              icon={isSolutionView ? <EyeOff size={14} /> : <Eye size={14} />}
              label={isSolutionView ? 'Revenir à l’aperçu' : 'Afficher en clair'}
              onClick={() => {
                onToggleSolutionView();
              }}
            />
          )}

          {/* 4. ANNEXE DU CODE (toggle direct en place) */}
          {onToggleAnnexe && (
            <div
              className="sr-role-menuitem"
              style={{ cursor: 'pointer', minHeight: '28px' }}
              onClick={onToggleAnnexe}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <BookOpen size={14} style={{ color: 'var(--text-secondary)' }} />
                <span>Annexe dans le carnet</span>
              </span>
              <SrToggleSwitch
                checked={Boolean(annexeEnabled)}
                ariaLabel="Inclure l’annexe de ce code"
                onToggle={onToggleAnnexe}
              />
            </div>
          )}

          {/* 4B. CONTENU SPÉCIFIQUE AU BLOC (ex. paramètres de la carte) */}
          {extraContent && (
            <>
              <SrMenuDivider />
              {extraContent}
            </>
          )}

          {/* 5. ACTIONS SPÉCIFIQUES */}
          {extraActions.map((act) => (
            <SrMenuRow
              key={act.id}
              icon={act.icon}
              label={act.label}
              danger={act.danger}
              onClick={() => {
                act.onClick();
                onClose();
              }}
            />
          ))}

          {/* 6. ALIGNEMENT & COULEUR INLINE (sans sous-menu imbriqué) */}
          {(onChangeTextAlign || onChangeTextColor) && (
            <>
              <SrMenuDivider />
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  padding: '2px 4px',
                }}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
                {onChangeTextAlign && (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                    {(
                      [
                        { id: 'left', label: 'Gauche', icon: <AlignLeft size={13} /> },
                        { id: 'center', label: 'Centré', icon: <AlignCenter size={13} /> },
                        { id: 'right', label: 'Droite', icon: <AlignRight size={13} /> },
                      ] as const
                    ).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        title={a.label}
                        data-active={textAlign === a.id || undefined}
                        onClick={() => onChangeTextAlign(a.id)}
                        className="sr-role-iconbtn"
                        style={{ width: '24px', height: '24px' }}
                      >
                        {a.icon}
                      </button>
                    ))}
                  </div>
                )}

                {onChangeTextColor && (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    {SR_TEXT_COLORS.map((c) => {
                      const isCur = (textColor || '') === c.color;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          title={`Couleur : ${c.label}`}
                          onClick={() => onChangeTextColor(c.color)}
                          style={{
                            width: '13px',
                            height: '13px',
                            borderRadius: '50%',
                            background: c.id === 'default' ? 'var(--text-primary)' : c.color,
                            border: isCur
                              ? '2px solid var(--accent-primary)'
                              : '1px solid var(--border-strong)',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {onDownload && (
            <>
              <SrMenuDivider />
              <SrMenuRow
                icon={<Download size={14} />}
                label={downloadTitle}
                onClick={() => {
                  onDownload();
                  onClose();
                }}
              />
            </>
          )}

          {/* Sur mobile, le glisser-déposer HTML5 ne fonctionne pas au doigt.
              On expose donc des boutons de déplacement explicites, lisibles
              et accessibles dans la feuille du menu. */}
          {isMobile && (onMoveUp || onMoveDown) && (
            <div style={{ display: 'flex', gap: '6px', padding: '2px 0' }}>
              {onMoveUp && (
                <button
                  type="button"
                  disabled={!canMoveUp}
                  onClick={() => onMoveUp()}
                  style={{
                    flex: 1,
                    height: '40px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-subtle)',
                    background: 'rgba(255, 255, 255, 0.04)',
                    color: 'var(--text-primary)',
                    fontFamily: 'inherit',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: canMoveUp ? 'pointer' : 'not-allowed',
                    opacity: canMoveUp ? 1 : 0.4,
                  }}
                >
                  <ArrowUp size={15} /> Monter
                </button>
              )}
              {onMoveDown && (
                <button
                  type="button"
                  disabled={!canMoveDown}
                  onClick={() => onMoveDown()}
                  style={{
                    flex: 1,
                    height: '40px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-subtle)',
                    background: 'rgba(255, 255, 255, 0.04)',
                    color: 'var(--text-primary)',
                    fontFamily: 'inherit',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: canMoveDown ? 'pointer' : 'not-allowed',
                    opacity: canMoveDown ? 1 : 0.4,
                  }}
                >
                  <ArrowDown size={15} /> Descendre
                </button>
              )}
            </div>
          )}

          <SrMenuDivider />

          {/* 7. BARRE D'ICÔNES RAPIDES */}
          <SrMenuIconBar align="between">
            {onEdit && (
              <SrMenuIconBtn
                icon={<Edit2 size={14} />}
                title="Éditer le contenu"
                onClick={() => {
                  onEdit();
                  onClose();
                }}
              />
            )}
            {onOpenPopupSettings && (
              <SrMenuIconBtn
                icon={<SlidersHorizontal size={14} />}
                title="Paramètres complets (popup)"
                onClick={() => {
                  onOpenPopupSettings();
                  onClose();
                }}
              />
            )}
            {onDuplicate && (
              <SrMenuIconBtn
                icon={<Copy size={14} />}
                title="Dupliquer le bloc"
                onClick={() => {
                  onDuplicate();
                  onClose();
                }}
              />
            )}
            {onMoveUp && (
              <SrMenuIconBtn
                icon={<ArrowUp size={14} />}
                title="Monter le bloc"
                disabled={!canMoveUp}
                onClick={() => {
                  onMoveUp();
                }}
              />
            )}
            {onMoveDown && (
              <SrMenuIconBtn
                icon={<ArrowDown size={14} />}
                title="Descendre le bloc"
                disabled={!canMoveDown}
                onClick={() => {
                  onMoveDown();
                }}
              />
            )}
            {onCopyTag && (
              <SrMenuIconBtn
                icon={<Code2 size={14} />}
                title="Copier la balise Markdown"
                onClick={() => {
                  onCopyTag();
                  onClose();
                }}
              />
            )}
            {onDelete && (
              <SrMenuIconBtn
                icon={<Trash2 size={14} />}
                title="Supprimer le bloc"
                danger
                disabled={!canDelete}
                onClick={() => {
                  onDelete();
                  onClose();
                }}
              />
            )}
          </SrMenuIconBar>
        </>
      )}
    </SrMenuShell>
  );
}

// ── 6. SrBlockGutter (ScoutRaider 40px Hover Gutter) ─────────────────────────

export const SR_GUTTER_WIDTH = 44;

interface SrBlockGutterProps {
  visible: boolean;
  onAddBelow: () => void;
  onOpenMenu: (pos: { x: number; y: number }) => void;
  leadingControl?: React.ReactNode;
}

export function SrBlockGutter({
  visible,
  onAddBelow,
  onOpenMenu,
  leadingControl,
}: SrBlockGutterProps) {
  const gripRef = useRef<HTMLButtonElement>(null);

  if (leadingControl) {
    return (
      <div
        className="block-gutter"
        data-gutter-visible={visible ? 'true' : 'false'}
        style={{
          width: `${SR_GUTTER_WIDTH}px`,
          flexShrink: 0,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingTop: '4px',
          paddingRight: '4px',
          userSelect: 'none',
        }}
      >
        <div
          style={{
            position: 'absolute',
            right: '33px',
            top: '1px',
            display: 'flex',
            alignItems: 'center',
            gap: '1px',
            opacity: visible ? 1 : 0,
            pointerEvents: visible ? 'auto' : 'none',
            transition: 'opacity 120ms ease',
          }}
        >
          <button
            type="button"
            className="btn-icon hidden sm:inline-flex sr-add-block-btn"
            style={{ width: '18px', height: '22px' }}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.stopPropagation();
              onAddBelow();
            }}
            title="Insérer un bloc en dessous (/)"
            aria-label="Insérer un bloc en dessous"
          >
            <Plus size={13} />
          </button>
          <button
            ref={gripRef}
            type="button"
            className="btn-icon"
            style={{ width: '18px', height: '22px', cursor: 'grab' }}
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              onOpenMenu({ x: rect.right + 6, y: rect.top });
            }}
            title="Menu contextuel du bloc (clic droit)"
            aria-label="Options du bloc"
          >
            <GripVertical size={13} />
          </button>
        </div>
        {leadingControl}
      </div>
    );
  }

  return (
    <div
      className="block-gutter"
      data-gutter-visible={visible ? 'true' : 'false'}
      style={{
        width: `${SR_GUTTER_WIDTH}px`,
        height: '25px',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: '2px',
        paddingRight: '4px',
        opacity: visible ? 1 : 0,
        transition: 'opacity 120ms ease',
        userSelect: 'none',
      }}
    >
      <button
        type="button"
        className="btn-icon sr-add-block-btn"
        style={{ width: '20px', height: '22px' }}
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          onAddBelow();
        }}
        title="Insérer un bloc en dessous (/)"
        aria-label="Insérer un bloc en dessous"
      >
        <Plus size={14} />
      </button>
      <button
        ref={gripRef}
        type="button"
        className="btn-icon"
        style={{ width: '20px', height: '22px', cursor: 'grab' }}
        onClick={(e) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          onOpenMenu({ x: rect.right + 6, y: rect.top });
        }}
        title="Menu contextuel du bloc (clic droit)"
        aria-label="Options du bloc"
      >
        <GripVertical size={14} />
      </button>
    </div>
  );
}

// ── 7. SrSelectionBubble (Standard div[role="menu"] Actions sur texte sélectionné) ─

export type InlineFormatAction = 'bold' | 'italic' | 'underline' | 'code';
export type TextTypeTransform =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet'
  | 'quote'
  | 'codeblock';

export interface SelectionFormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  code: boolean;
  blockType: TextTypeTransform;
  cipher?: {
    moduleId: ImplementedModuleId;
    stack: CipherStackStepInput[];
    isSolution: boolean;
  };
}

const TEXT_TYPE_LABELS: Record<TextTypeTransform, string> = {
  paragraph: 'Texte normal',
  h1: 'Titre 1 (#)',
  h2: 'Titre 2 (##)',
  h3: 'Titre 3 (###)',
  bullet: 'Liste à puces',
  quote: 'Citation',
  codeblock: 'Bloc de code',
};

interface SrSelectionBubbleProps {
  visible: boolean;
  position: { x: number; y: number } | null;
  formatState?: SelectionFormatState;
  installedModuleIds?: ImplementedModuleId[];
  onFormat: (action: InlineFormatAction) => void;
  onTransformTextType: (type: TextTypeTransform) => void;
  onWrapInlineCipher: (moduleId: ImplementedModuleId) => void;
  onUnwrapCipher?: () => void;
  onToggleCipherSolution?: () => void;
  onChangeAlign: (align: 'left' | 'center' | 'right') => void;
  currentAlign?: 'left' | 'center' | 'right';
  onClose: () => void;
}

export function SrSelectionBubble({
  visible,
  position,
  formatState,
  installedModuleIds,
  onFormat,
  onTransformTextType,
  onWrapInlineCipher,
  onUnwrapCipher,
  onToggleCipherSolution,
  onChangeAlign,
  currentAlign = 'left',
  onClose,
}: SrSelectionBubbleProps) {
  const [submenu, setSubmenu] = useState<'cipher' | 'type' | 'align' | null>(null);

  useEffect(() => {
    if (!visible) setSubmenu(null);
  }, [visible]);

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform);
  const mod = isMac ? '⌘' : 'Ctrl+';
  const activeBlockType = formatState?.blockType ?? 'paragraph';
  const activeCipher = formatState?.cipher;

  return (
    <SrMenuShell
      ariaLabel="Actions sur le texte sélectionné"
      position={visible ? position : null}
      width={244}
      estimatedHeight={activeCipher ? 176 : 154}
      offsetY={10}
      preserveSelection
      onClose={() => {
        setSubmenu(null);
        onClose();
      }}
    >
      {({ openSubmenuLeft }) => (
        <>
          {/* 1. PRIORITÉ : Code / Chiffrement ou Empiler un code */}
          <div style={{ position: 'relative' }}>
            <SrMenuRow
              highlighted
              active={submenu === 'cipher'}
              hasSubmenu
              icon={<Lock size={14} />}
              label={activeCipher ? 'Empiler un code' : 'Code / Chiffrement'}
              onClick={() => setSubmenu((s) => (s === 'cipher' ? null : 'cipher'))}
            />
            {submenu === 'cipher' && (
              <CipherPickerSubmenu
                openLeft={openSubmenuLeft}
                installedModuleIds={installedModuleIds}
                activeStack={activeCipher?.stack}
                onSelectCipher={(cId) => {
                  onWrapInlineCipher(cId);
                  setSubmenu(null);
                  onClose();
                }}
              />
            )}
          </div>

          {/* 2. ACTION DIRECTE TEXTE NORMAL (si un code est dans la sélection) ou TYPE DE TEXTE */}
          {activeCipher && onUnwrapCipher && (
            <SrMenuRow
              icon={<Type size={14} />}
              label="Texte normal"
              onClick={() => {
                onUnwrapCipher();
                setSubmenu(null);
                onClose();
              }}
            />
          )}

          {activeCipher && onToggleCipherSolution && (
            <SrMenuRow
              icon={activeCipher.isSolution ? <EyeOff size={14} /> : <Eye size={14} />}
              label={activeCipher.isSolution ? 'Revenir à l’aperçu' : 'Afficher en clair'}
              onClick={() => {
                onToggleCipherSolution();
              }}
            />
          )}

          {!activeCipher && (
            <div style={{ position: 'relative' }}>
              <SrMenuRow
                active={submenu === 'type'}
                hasSubmenu
                icon={<Type size={14} />}
                label={TEXT_TYPE_LABELS[activeBlockType]}
                onClick={() => setSubmenu((s) => (s === 'type' ? null : 'type'))}
              />
              {submenu === 'type' && (
                <SrMenuSubmenu ariaLabel="Type de texte" openLeft={openSubmenuLeft} minWidth={198}>
                  {(
                    [
                      { id: 'paragraph', label: 'Texte normal', icon: <Type size={13} /> },
                      { id: 'h1', label: 'Titre 1 (#)', icon: <Heading1 size={13} /> },
                      { id: 'h2', label: 'Titre 2 (##)', icon: <Heading2 size={13} /> },
                      { id: 'h3', label: 'Titre 3 (###)', icon: <Heading3 size={13} /> },
                      { id: 'bullet', label: 'Liste à puces', icon: <List size={13} /> },
                      { id: 'quote', label: 'Citation', icon: <Quote size={13} /> },
                      { id: 'codeblock', label: 'Bloc de code (```)', icon: <Code2 size={13} /> },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      role="menuitem"
                      type="button"
                      data-active={activeBlockType === opt.id || undefined}
                      className="sr-role-menuitem"
                      style={{ minHeight: '28px', fontSize: '12.5px' }}
                      onClick={() => {
                        onTransformTextType(opt.id);
                        setSubmenu(null);
                        onClose();
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        {opt.icon}
                        <span>{opt.label}</span>
                      </span>
                    </button>
                  ))}
                </SrMenuSubmenu>
              )}
            </div>
          )}

          <SrMenuDivider />

          {/* 3. BARRE DE FORMATAGE COMPACTE (Gras, Italique, Souligné, Code, Alignement) */}
          <SrMenuIconBar align="between">
            <SrMenuIconBtn
              icon={<Bold size={14} strokeWidth={2.5} />}
              title={`Gras (${mod}B)`}
              active={Boolean(formatState?.bold)}
              onClick={() => onFormat('bold')}
            />
            <SrMenuIconBtn
              icon={<Italic size={14} strokeWidth={2.4} />}
              title={`Italique (${mod}I)`}
              active={Boolean(formatState?.italic)}
              onClick={() => onFormat('italic')}
            />
            <SrMenuIconBtn
              icon={<Underline size={14} strokeWidth={2.4} />}
              title={`Souligné (${mod}U)`}
              active={Boolean(formatState?.underline)}
              onClick={() => onFormat('underline')}
            />
            <SrMenuIconBtn
              icon={<Code size={14} strokeWidth={2.2} />}
              title={formatState?.code ? 'Retirer le code en ligne' : 'Code en ligne'}
              active={Boolean(formatState?.code)}
              onClick={() => onFormat('code')}
            />
            <SrMenuIconBtn
              icon={<AlignLeft size={14} />}
              title="Alignement"
              active={submenu === 'align'}
              onClick={() => setSubmenu((s) => (s === 'align' ? null : 'align'))}
            />

            {submenu === 'align' && (
              <SrMenuSubmenu
                ariaLabel="Alignement du bloc"
                placement="bottom-right"
                minWidth={128}
                padding={5}
              >
                <div style={{ display: 'flex', gap: '4px' }}>
                  {(
                    [
                      { id: 'left', label: 'Gauche', icon: <AlignLeft size={14} /> },
                      { id: 'center', label: 'Centré', icon: <AlignCenter size={14} /> },
                      { id: 'right', label: 'Droite', icon: <AlignRight size={14} /> },
                    ] as const
                  ).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      title={a.label}
                      data-active={currentAlign === a.id || undefined}
                      onClick={() => {
                        onChangeAlign(a.id);
                      }}
                      className="sr-role-iconbtn"
                      style={{ flex: 1 }}
                    >
                      {a.icon}
                    </button>
                  ))}
                </div>
              </SrMenuSubmenu>
            )}
          </SrMenuIconBar>
        </>
      )}
    </SrMenuShell>
  );
}

// ── 8. SrSolutionTooltip (Theme-Sensitive Hover Infobulle with Solution) ─────

export interface HoverSolutionState {
  solution: string;
  label?: string;
  x: number;
  y: number;
}

export function SrSolutionTooltip({ state }: { state: HoverSolutionState | null }) {
  if (!state || !state.solution.trim() || typeof document === 'undefined') return null;

  const estW = 280;
  const estH = 68;
  let left = state.x + 12;
  let top = state.y + 14;
  if (typeof window !== 'undefined') {
    if (left + estW > window.innerWidth - 10) {
      left = Math.max(10, state.x - estW - 10);
    }
    if (top + estH > window.innerHeight - 10) {
      top = Math.max(10, state.y - estH - 12);
    }
  }

  return createPortal(
    <div
      role="tooltip"
      className="sr-solution-tooltip"
      style={{ left: `${left}px`, top: `${top}px` }}
    >
      <div
        style={{
          fontSize: '10px',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          color: '#ABF1BA',
          marginBottom: '2px',
        }}
      >
        Solution{state.label ? ` · ${state.label}` : ''}
      </div>
      <div
        className="font-mono"
        style={{
          fontSize: '12px',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {state.solution}
      </div>
    </div>,
    document.body,
  );
}
