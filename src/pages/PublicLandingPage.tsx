/**
 * PublicLandingPage.tsx — Vitrine publique affichée sur /projects pour un
 * visiteur non connecté. Permet d'essayer un carnet et les modèles sans compte.
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  Map as MapIcon,
} from 'lucide-react';
import AccountButton from '../components/layout/AccountButton';
import { useAuth } from '../AuthContext';
import { useApp } from '../AppContext';
import { useViewport, writeStoredLayout } from '../hooks';
import {
  IMPLEMENTED_MODULES,
  encodeWithModule,
  type CipherStackStepInput,
  type ImplementedModuleId,
  type ImplementedModuleInfo,
} from '../logic/ModuleEngine';
import { CipherEncodedOutput } from '../components/editor/UnifiedCipherEditor';
import CipherEditPopup from '../components/editor/CipherEditPopup';
import MapComponent, { mapRef } from '../components/map/MapComponent';
import FloatingToolbar from '../components/map/FloatingToolbar';
import { backgroundEngine } from '../logic/BackgroundEngine';
import MarketplaceLogoIcon from '../components/marketplace/MarketplaceLogoIcon';
import ProjectVisualPreview from '../components/preview/ProjectVisualPreview';
import { withCopySuffix, type ProjectPreviewData } from '../logic/projectPreview';

export interface LandingTemplateInsert {
  kind: 'cipher' | 'tool';
  moduleId: string;
  sampleText?: string;
  vigenereKey?: string;
}

export interface LandingTemplate {
  id: string;
  badge: string;
  title: string;
  meta: string;
  description: string;
  inserts: LandingTemplateInsert[];
}

interface PublicLandingPageProps {
  templates: Array<{ template: LandingTemplate; previewData: ProjectPreviewData }>;
}

const EXCLUDED_DEMO_IDS = new Set([
  'texte_clair',
  'carte_simple',
  'apercu_carte',
  'gilwell',
  'profil_altimetrique',
]);

const DEMO_MODULES: ImplementedModuleInfo[] = IMPLEMENTED_MODULES
  .filter((mod) => {
    if (EXCLUDED_DEMO_IDS.has(mod.id)) return false;
    if (mod.cipherNature === 'tool') return false;
    if (
      mod.dataCapability === 'map_overview' ||
      mod.dataCapability === 'map_path' ||
      mod.dataCapability === 'elevation_profile'
    ) {
      return false;
    }
    return true;
  })
  .sort((a, b) => a.label.localeCompare(b.label, 'fr'));

function normalizeSearch(value: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function getDemoSample(mod: ImplementedModuleInfo | undefined, rawInput: string): string {
  const raw = rawInput.trim();
  if (!mod || !raw) return '';
  const normalized = raw.slice(0, 64);
  if (mod.dataCapability === 'numeric') {
    const digits = normalized.replace(/[^\d\s]/g, '').trim();
    return digits || '1420';
  }
  return normalized;
}

const STREAM_PHRASE = 'RENDEZ VOUS AU CHENE';

function shuffleModules(mods: ImplementedModuleInfo[]): ImplementedModuleInfo[] {
  const arr = [...mods];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const TARGET_STREAM_HEIGHT = 170;

const STREAM_MODULES = DEMO_MODULES.filter((mod) => mod.dataCapability !== 'numeric');

function CipherStreamWall() {
  const [shuffledMods] = useState<ImplementedModuleInfo[]>(() => shuffleModules(STREAM_MODULES));
  const [cursor, setCursor] = useState(STREAM_PHRASE.length);
  const [modIndex, setModIndex] = useState(0);
  const [fittedFontSize, setFittedFontSize] = useState(32);
  const [stageWidth, setStageWidth] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => setStageWidth(el.clientWidth);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || shuffledMods.length === 0) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let step = 4;
    const timer = window.setInterval(() => {
      step += 1;
      if (step > STREAM_PHRASE.length + 6) {
        step = 1;
        setModIndex((prev) => (prev + 1) % shuffledMods.length);
      }
      setCursor(Math.min(STREAM_PHRASE.length, step));
    }, 100);
    return () => window.clearInterval(timer);
  }, [shuffledMods.length]);

  const mod = shuffledMods[modIndex % Math.max(1, shuffledMods.length)];
  const partial = STREAM_PHRASE.slice(0, Math.max(1, cursor));
  const sample = getDemoSample(mod, partial) || '1420';
  const fullSample = getDemoSample(mod, STREAM_PHRASE) || '1420';

  // Calcul préalable de la taille de police pour que la phrase finale complète
  // tienne dans la hauteur cible, en tenant compte du retour à la ligne multi-lignes.
  useLayoutEffect(() => {
    const mEl = measureRef.current;
    const sEl = stageRef.current;
    if (!mEl || !sEl) return;
    const maxW = sEl.clientWidth;
    if (maxW <= 0) return;

    let lo = 14;
    let hi = 56;
    let best = lo;
    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      mEl.style.fontSize = `${mid}px`;
      if (mEl.scrollHeight <= TARGET_STREAM_HEIGHT && mEl.scrollWidth <= maxW + 1) {
        best = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    setFittedFontSize(Math.floor(best));
  }, [mod?.id, fullSample, stageWidth]);

  if (!mod) return null;

  return (
    <div className="sr-landing-cipher-wall" aria-hidden="true">
      <div className="sr-landing-cipher-stage" ref={stageRef} style={{ position: 'relative' }}>
        <span className="sr-landing-cipher-row-label">{mod.label.split(' (')[0]}</span>
        <div
          className="sr-landing-cipher-row-val"
          style={{ fontSize: `${fittedFontSize}px`, height: `${TARGET_STREAM_HEIGHT}px` }}
        >
          <DemoErrorBoundary key={`${mod.id}:${sample}`} fallback={sample}>
            <CipherEncodedOutput
              moduleId={mod.id}
              clearText={sample}
              encodeOpts={{ templierMode: 'svg', key: 'MOUSTACHE' }}
              effectiveView="participant"
              textAlign="left"
              textColor="#e4e4e7"
            />
          </DemoErrorBoundary>
        </div>

        {/* Mesure invisible de la phrase complète pour calibrer la taille avant l'animation */}
        <div
          ref={measureRef}
          className="sr-landing-cipher-row-val"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            minHeight: 0,
            height: 'auto',
            visibility: 'hidden',
            pointerEvents: 'none',
          }}
        >
          <DemoErrorBoundary key={`m:${mod.id}:${fullSample}`} fallback={fullSample}>
            <CipherEncodedOutput
              moduleId={mod.id}
              clearText={fullSample}
              encodeOpts={{ templierMode: 'svg', key: 'MOUSTACHE' }}
              effectiveView="participant"
              textAlign="left"
              textColor="#e4e4e7"
            />
          </DemoErrorBoundary>
        </div>
      </div>
    </div>
  );
}

function HeroFloatingCipherCard({
  moduleId,
  phrase,
  className,
}: {
  moduleId: string;
  phrase: string;
  className: string;
}) {
  return (
    <div className={`sr-landing-hero-cipher ${className}`} aria-hidden="true">
      <div className="sr-landing-hero-cipher-encoded">
        <DemoErrorBoundary key={`${moduleId}:${phrase}`} fallback={phrase}>
          <CipherEncodedOutput
            moduleId={moduleId}
            clearText={phrase}
            encodeOpts={{ templierMode: 'svg', key: 'SCOUT' }}
            effectiveView="participant"
            textAlign="left"
            textColor="#ffffff"
          />
        </DemoErrorBoundary>
      </div>
    </div>
  );
}

class DemoErrorBoundary extends React.Component<
  { fallback: string; children: React.ReactNode },
  { failed: boolean }
> {
  constructor(props: { fallback: string; children: React.ReactNode }) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(): void {
    // Le repli texte encodé prend le relais sans interrompre la démo.
  }

  render() {
    if (this.state.failed) {
      return (
        <pre className="sr-landing-demo-fallback" aria-label="Rendu encodé en texte">
          {this.props.fallback}
        </pre>
      );
    }
    return this.props.children;
  }
}

// Attente du carnet monté avant d'injecter les blocs du modèle (même protocole
// que l'accueil connecté).
let cancelLandingHandoff: (() => void) | null = null;

function handoffStarterWhenCarnetReady(run: () => void): void {
  if (typeof window === 'undefined') return;
  cancelLandingHandoff?.();
  let cancelled = false;
  let timer: number | null = null;
  const cancel = () => {
    cancelled = true;
    window.removeEventListener('scoutraider:carnet-export-root-ready', onReady as EventListener);
    if (timer !== null) window.clearTimeout(timer);
    if (cancelLandingHandoff === cancel) cancelLandingHandoff = null;
  };
  const onReady = (event: Event) => {
    const detail = (event as CustomEvent)?.detail as { root?: HTMLElement | null } | undefined;
    const root = detail?.root;
    if (root && (!root.isConnected || !root.closest('[data-textual-pane="true"]'))) return;
    if (!root && !document.querySelector('[data-textual-pane="true"]')) return;
    window.removeEventListener('scoutraider:carnet-export-root-ready', onReady as EventListener);
    timer = window.setTimeout(() => {
      timer = null;
      if (cancelled) return;
      cancelled = true;
      if (cancelLandingHandoff === cancel) cancelLandingHandoff = null;
      run();
    }, 0);
  };
  cancelLandingHandoff = cancel;
  window.addEventListener('scoutraider:carnet-export-root-ready', onReady as EventListener);
}

export default function PublicLandingPage({ templates }: PublicLandingPageProps) {
  const navigate = useNavigate();
  const { user, isGuest, newProject } = useAuth();
  const isAuthenticatedUser = Boolean(!isGuest && user);
  const { state, dispatch } = useApp();
  const { isMobile } = useViewport();

  const [demoText, setDemoText] = useState('Rendez-vous au vieux chêne à 18h');
  const [cipherStack, setCipherStack] = useState<CipherStackStepInput[]>([
    { moduleId: 'vigenere', options: { key: 'MOUSTACHE' } },
    { moduleId: 'morse', options: {} },
  ]);
  const [showHeaderBrand, setShowHeaderBrand] = useState(false);
  const heroBrandRef = useRef<HTMLDivElement | null>(null);
  const landingRootRef = useRef<HTMLDivElement | null>(null);
  const demoSectionRef = useRef<HTMLDivElement | null>(null);
  const seededMapRef = useRef(false);

  useEffect(() => {
    const root = landingRootRef.current;
    if (!root || isMobile) {
      root?.style.setProperty('--px', '0');
      root?.style.setProperty('--py', '0');
      return;
    }
    const onMove = (e: MouseEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      const px = (e.clientX / w - 0.5) * 2;
      const py = (e.clientY / h - 0.5) * 2;
      root.style.setProperty('--px', px.toFixed(3));
      root.style.setProperty('--py', py.toFixed(3));
    };
    const onLeave = () => {
      root.style.setProperty('--px', '0');
      root.style.setProperty('--py', '0');
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
    };
  }, [isMobile]);

  useEffect(() => {
    const el = heroBrandRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowHeaderBrand(!entry.isIntersecting && entry.boundingClientRect.top < 56);
      },
      { threshold: 0, rootMargin: '-52px 0px 0px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Initialise la carte de démonstration avec un itinéraire réel en forêt de Marly
  // et l'outil de tracé actif, sans écraser un tracé déjà modifié par le visiteur.
  useEffect(() => {
    if (seededMapRef.current) return;
    seededMapRef.current = true;
    dispatch({ type: 'SET_ACTIVE_TOOL', tool: 'route' });
    if (state.stages.length === 0 && state.routes.length === 0) {
      const demoPoints: Array<[number, number]> = [
        [48.8679, 2.0962],
        [48.8625, 2.0912],
        [48.8585, 2.0835],
      ];
      demoPoints.forEach(([lat, lon], idx) => {
        dispatch({ type: 'ADD_STAGE', id: `landing-stage-${idx}`, lat, lon, label: String.fromCharCode(65 + idx) });
      });
      for (let i = 0; i < demoPoints.length - 1; i++) {
        backgroundEngine.enqueue('route_leg', 0, `landing-route-${Date.now()}-${i}`, {
          p1: demoPoints[i],
          p2: demoPoints[i + 1],
          profile: 'pedestrian',
          small_roads: true,
          insertIdx: i,
        });
      }
    }
    let attempts = 0;
    const centerTimer = window.setInterval(() => {
      attempts += 1;
      if (mapRef.current) {
        mapRef.current.fitBounds(
          [
            [48.8585, 2.0835],
            [48.8679, 2.0962],
          ],
          {
            paddingTopLeft: isMobile ? [24, 24] : [140, 40],
            paddingBottomRight: isMobile ? [24, 40] : [48, 56],
            maxZoom: 14,
            animate: false,
          },
        );
        window.clearInterval(centerTimer);
      } else if (attempts > 30) {
        window.clearInterval(centerTimer);
      }
    }, 80);
    return () => window.clearInterval(centerTimer);
  }, [dispatch, isMobile, state.stages.length, state.routes.length]);

  const selectedCodeId = cipherStack[cipherStack.length - 1]?.moduleId || 'morse';

  const selectedModule = useMemo(
    () => DEMO_MODULES.find((mod) => mod.id === selectedCodeId) || DEMO_MODULES.find((mod) => mod.id === 'morse') || DEMO_MODULES[0],
    [selectedCodeId],
  );

  const effectiveSample = useMemo(
    () => getDemoSample(selectedModule, demoText),
    [selectedModule, demoText],
  );

  const fallbackEncoded = useMemo(() => {
    if (!selectedModule || !effectiveSample) return '';
    try {
      const encoded = encodeWithModule(selectedModule.id, effectiveSample, {
        ...(selectedModule.id === 'vigenere' ? { key: 'MOUSTACHE' } : {}),
        templierMode: 'svg',
      });
      return encoded || effectiveSample;
    } catch {
      return effectiveSample;
    }
  }, [selectedModule, effectiveSample]);

  const prepareEditorView = useCallback(() => {
    writeStoredLayout('sr-view-mode-v1', 'text');
    if (isMobile) writeStoredLayout('sr-mobile-pane-v1', 'text');
    writeStoredLayout('sr-last-single-view-v1', 'text');
    window.dispatchEvent(new CustomEvent('scoutraider:set-view-mode', { detail: { mode: 'text' } }));
  }, [isMobile]);

  const openBlankCarnet = useCallback(() => {
    cancelLandingHandoff?.();
    newProject();
    prepareEditorView();
    navigate('/d/new');
  }, [newProject, navigate, prepareEditorView]);

  const openTemplate = useCallback((template: LandingTemplate) => {
    cancelLandingHandoff?.();
    newProject();
    prepareEditorView();
    const title = withCopySuffix(template.title);
    handoffStarterWhenCarnetReady(() => {
      dispatch({ type: 'SET_DOCUMENT_TITLE', title });
      template.inserts.forEach((detail) => {
        window.dispatchEvent(new CustomEvent('scoutraider:insert-carnet-block', { detail }));
      });
    });
    navigate('/d/new');
  }, [newProject, navigate, prepareEditorView, dispatch]);

  const handleAddStackStep = useCallback((modId: ImplementedModuleId, insertAfterIdx?: number) => {
    setCipherStack((prev) => {
      const next = [...prev];
      const idx = insertAfterIdx !== undefined ? insertAfterIdx + 1 : next.length;
      next.splice(idx, 0, { moduleId: modId, options: {} });
      return next;
    });
  }, []);

  const handleChangeStepModule = useCallback((index: number, modId: ImplementedModuleId) => {
    setCipherStack((prev) => prev.map((step, i) => (i === index ? { moduleId: modId, options: {} } : step)));
  }, []);

  const handleUpdateStackStep = useCallback((index: number, patch: Record<string, string | number | boolean>) => {
    setCipherStack((prev) =>
      prev.map((step, i) => (i === index ? { ...step, options: { ...(step.options || {}), ...patch } } : step)),
    );
  }, []);

  const handleRemoveStackStep = useCallback((index: number) => {
    setCipherStack((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }, []);

  const primaryStepOptions = useMemo(
    () => (cipherStack[cipherStack.length - 1]?.options || {}) as Record<string, any>,
    [cipherStack],
  );

  return (
    <div ref={landingRootRef} className="sr-landing">
      <style>{`
        .sr-landing {
          min-height: 100dvh;
          background: #09090b;
          color: #f4f4f5;
          font-family: var(--font-ui, 'Adwaita Sans', Cantarell, system-ui, sans-serif);
          overflow-x: clip;
          padding-top: calc(52px + env(safe-area-inset-top, 0px));
          box-sizing: border-box;
        }
        .sr-landing *, .sr-landing *::before, .sr-landing *::after { box-sizing: border-box; }
        .sr-landing-header {
          position: fixed; top: 0; left: 0; right: 0; z-index: 300;
          height: calc(52px + env(safe-area-inset-top, 0px));
          padding-top: env(safe-area-inset-top, 0px);
          background: #0b0c0f;
        }
        .sr-landing-header-inner {
          max-width: 1180px; height: 100%; margin: 0 auto;
          padding-left: max(clamp(16px, 4vw, 32px), env(safe-area-inset-left, 0px));
          padding-right: max(clamp(16px, 4vw, 32px), env(safe-area-inset-right, 0px));
          display: flex; align-items: center; justify-content: space-between; gap: 12px;
        }
        .sr-landing-brand { display: flex; align-items: center; gap: 8px; min-width: 0; }
        .sr-landing-brand-name { font-size: 14px; font-weight: 700; letter-spacing: -0.02em; white-space: nowrap; }
        .sr-landing-header-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
        @media (hover: hover) {
          .sr-landing-primary:hover { background: #c4f7cd; }
          .sr-landing-secondary:hover { background: #242832; }
          .sr-landing-footer-link:hover { color: #f4f4f5; }
        }
        .sr-landing-main {
          max-width: 1180px; margin: 0 auto;
          padding: clamp(52px, 7vw, 96px) clamp(16px, 4vw, 32px) clamp(56px, 7vw, 84px);
          display: flex; flex-direction: column; gap: clamp(92px, 11vw, 136px);
        }
        .sr-landing-hero {
          position: relative;
          display: flex;
          align-items: center;
          min-height: clamp(460px, 58vh, 580px);
        }
        .sr-landing-hero-left {
          position: relative;
          z-index: 15;
          max-width: 525px;
          margin-top: -36px;
        }
        .sr-landing-hero-copy {
          position: relative;
          z-index: 15;
          padding: clamp(24px, 3vw, 34px);
          background: #12141a;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 24px;
          box-shadow: 0 18px 44px rgba(0, 0, 0, 0.42);
          transform: translate3d(calc(var(--px, 0) * 4px), calc(var(--py, 0) * 3px), 0);
          transition: transform 220ms ease-out;
          will-change: transform;
        }
        .sr-landing-actions--hero {
          position: relative;
          z-index: 20;
          margin-top: -16px;
          padding-left: 22px;
          transform: translate3d(calc(var(--px, 0) * 6px), calc(var(--py, 0) * 4px), 0);
          transition: transform 220ms ease-out;
          will-change: transform;
        }
        .sr-landing-hero-brand {
          display: inline-flex; align-items: center; gap: 0.2em;
          vertical-align: -0.11em;
          white-space: nowrap;
        }
        .sr-landing-hero-brand svg,
        .sr-landing-hero-brand img {
          width: 0.9em;
          height: 0.9em;
        }
        .sr-landing-eyebrow {
          display: inline-flex; align-items: center; width: fit-content;
          padding: 5px 10px; border-radius: 999px;
          background: rgba(171, 241, 186, 0.13); color: #ABF1BA;
          font-size: 11px; font-weight: 650; letter-spacing: 0.01em;
        }
        .sr-landing-h1 {
          margin: 0; font-size: clamp(23px, 2.35vw, 31px);
          line-height: 1.26; letter-spacing: -0.025em; font-weight: 700;
          color: #f4f4f5; text-wrap: balance;
        }
        .sr-landing-h1 em { font-style: normal; color: #ABF1BA; }
        .sr-landing-lead {
          margin: 0; max-width: 520px; font-size: clamp(15px, 1.4vw, 17px);
          line-height: 1.55; color: #b9bac3;
        }
        .sr-landing-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
        .sr-landing-primary, .sr-landing-secondary {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          height: 50px; padding: 0 22px; border: none; border-radius: 12px;
          font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; white-space: nowrap;
          transition: background-color 120ms ease, transform 150ms ease-out;
        }
        .sr-landing-primary { background: #ABF1BA; color: #0d2417; }
        .sr-landing-secondary { background: #1b1e25; color: #f4f4f5; }
        .sr-landing-primary:active, .sr-landing-secondary:active { transform: scale(0.98); }
        .sr-landing-note {
          margin: 14px 0 0; font-size: 12.5px; line-height: 1.5; color: #a1a3ad; max-width: 480px;
        }
        .sr-landing-cipher-section {
          position: relative;
          display: grid;
          grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
          gap: clamp(28px, 5vw, 56px);
          align-items: center;
        }
        .sr-landing-cipher-wall {
          position: relative;
          min-height: 220px;
          background: transparent;
          min-width: 0;
        }
        .sr-landing-cipher-stage {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 12px;
          padding: 8px 0;
        }
        .sr-landing-cipher-row-label {
          font-size: 11px;
          font-weight: 650;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: #ABF1BA;
        }
        .sr-landing-cipher-row-val {
          font-family: var(--font-ui, 'Adwaita Sans', Cantarell, system-ui, sans-serif);
          font-size: clamp(26px, 3vw, 38px);
          font-weight: 700;
          line-height: 1.3;
          letter-spacing: -0.02em;
          color: #e4e4e7;
          min-height: 110px;
          overflow-wrap: anywhere;
        }
        .sr-landing-cipher-row-val > *,
        .sr-landing-cipher-row-val span,
        .sr-landing-cipher-row-val pre,
        .sr-landing-cipher-row-val div {
          font-size: inherit !important;
          line-height: inherit !important;
        }
        .sr-landing-cipher-row-val svg {
          height: 1.15em !important;
          width: auto !important;
          vertical-align: middle;
        }
        .sr-landing-cipher-main {
          display: flex;
          flex-direction: column;
          gap: 22px;
          min-width: 0;
        }
        .sr-landing-demo {
          display: flex; flex-direction: column; gap: 0; min-width: 0;
        }
        .sr-landing-cipher-output {
          width: 100%;
          min-width: 0;
          font-family: var(--font-ui, 'Adwaita Sans', Cantarell, system-ui, sans-serif);
          font-size: clamp(20px, 2.3vw, 28px);
          font-weight: 700;
          line-height: 1.35;
          letter-spacing: -0.02em;
          color: #ABF1BA;
          overflow-wrap: anywhere;
        }
        .sr-landing-demo-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
        .sr-landing-demo-title { font-size: 12px; font-weight: 650; color: #ABF1BA; }
        .sr-landing-demo-hint { font-size: 10.5px; color: #9a9ca6; text-align: right; }
        .sr-landing-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
        .sr-landing-label { font-size: 11.5px; font-weight: 550; color: #c5c6cf; }
        .sr-landing-input, .sr-landing-select {
          width: 100%; height: 42px; border: none; border-radius: 10px;
          background: #1c1f27; color: #f4f4f5; font-family: inherit;
          font-size: 15px; padding: 0 12px; outline: none;
        }
        .sr-landing-input::placeholder { color: #9a9ca6; }
        .sr-landing-select { font-size: 12.5px; padding: 0 8px; }
        .sr-landing-select option { background: #181b22; color: #f4f4f5; }
        .sr-landing-demo-controls {
          display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); gap: 8px;
        }
        .sr-landing-demo-result-head {
          display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
          font-size: 11px; color: #a1a3ad; min-width: 0;
        }
        .sr-landing-demo-result-name { color: #f4f4f5; font-weight: 650; overflow-wrap: anywhere; }
        .sr-landing-demo-paper {
          height: 170px; border-radius: 14px; background: #f1ede4; color: #1f1c16;
          padding: 14px 16px; display: flex; align-items: center; justify-content: center;
          overflow: hidden; min-width: 0;
        }
        .sr-landing-demo-canvas { width: 100%; height: 100%; min-width: 0; }
        .sr-landing-demo-empty { color: #6b6354; font-size: 12.5px; font-style: italic; }
        .sr-landing-demo-fallback {
          margin: 0; max-width: 100%; max-height: 100%; overflow: hidden;
          font-family: var(--font-mono, 'JetBrains Mono', monospace);
          font-size: 13px; line-height: 1.5; color: #1f1c16;
          white-space: pre-wrap; overflow-wrap: anywhere; text-align: center;
        }
        .sr-landing-demo-numeric-note { margin: 0; font-size: 10.5px; line-height: 1.4; color: #9a9ca6; }
        .sr-landing-section-head { display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px; }
        .sr-landing-h2 {
          margin: 0; font-size: clamp(25px, 3.2vw, 38px); line-height: 1.12;
          letter-spacing: -0.03em; font-weight: 700; color: #f4f4f5; text-wrap: balance;
        }
        .sr-landing-sub { margin: 0; font-size: 14px; line-height: 1.55; color: #a9abb5; max-width: 620px; }
        .sr-landing-steps {
          display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px;
        }
        .sr-landing-step {
          background: #12141a; border-radius: 16px; padding: 14px;
          display: flex; flex-direction: column; align-items: stretch; gap: 12px; min-width: 0;
          border: none; text-align: left; cursor: pointer; font: inherit;
          transition: background-color 120ms ease;
        }
        @media (hover: hover) {
          .sr-landing-step:hover { background: #191c24; }
        }
        .sr-landing-step-media {
          aspect-ratio: 16 / 10;
          width: 100%;
          border-radius: 10px;
          overflow: hidden;
          background: #0b0c0f;
        }
        .sr-landing-step-media img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: top center;
        }
        .sr-landing-step-head {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
        }
        .sr-landing-step-num {
          width: 22px;
          height: 22px;
          border-radius: 999px;
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: rgba(171, 241, 186, 0.14);
          color: #ABF1BA;
          font-size: 11px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .sr-landing-step h3 { margin: 0; font-size: 15.5px; line-height: 1.25; font-weight: 650; color: #f4f4f5; }
        .sr-landing-step p { margin: 0; font-size: 13px; line-height: 1.55; color: #b2b4be; }
        .sr-landing-map {
          display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
          gap: clamp(26px, 4vw, 48px); align-items: center;
        }
        .sr-landing-map-copy { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
        .sr-landing-map-copy .sr-landing-h2 { margin: 0; }
        .sr-landing-chips { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 4px; }
        .sr-landing-chip {
          display: inline-flex; align-items: center; padding: 5px 10px; border-radius: 999px;
          background: #1b1e25; color: #d7d8df; font-size: 11.5px; font-weight: 550;
        }
        .sr-landing-map-visual {
          position: absolute;
          top: 8px;
          right: 0;
          bottom: 24px;
          left: 34%;
          z-index: 1;
          display: flex;
          flex-direction: column;
          min-width: 0;
          transform: translate3d(calc(var(--px, 0) * -4px), calc(var(--py, 0) * -3px), 0);
          transition: transform 220ms ease-out;
          will-change: transform;
        }
        .sr-landing-map-canvas {
          position: relative;
          width: 100%;
          height: 100%;
          overflow: visible;
          background: transparent;
        }
        .sr-landing-map-stage {
          position: relative;
          z-index: 1;
          isolation: isolate;
          width: 100%;
          height: 100%;
          border-radius: 24px;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: 0 22px 54px rgba(0, 0, 0, 0.55);
          background: #14161b;
        }
        .sr-landing-map-canvas #toolbar-container {
          bottom: 0 !important;
          left: 50% !important;
          transform: translate3d(calc(-50% + var(--px, 0) * 6px), calc(50% + var(--py, 0) * 3px), 0) !important;
          transition: transform 220ms ease-out;
          z-index: 2000 !important;
        }
        .sr-landing-hero-cipher {
          position: absolute;
          width: max-content;
          max-width: 360px;
          padding: 9px 14px;
          border-radius: 16px;
          background: #12141a;
          border: 1px solid rgba(255, 255, 255, 0.09);
          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.48);
          pointer-events: none;
          transition: transform 220ms ease-out;
          will-change: transform;
        }
        .sr-landing-hero-cipher--tr {
          top: -16px;
          right: 110px;
          z-index: 25;
          transform: translate3d(calc(var(--px, 0) * 5px), calc(var(--py, 0) * 4px), 0);
        }
        .sr-landing-hero-cipher--bl {
          top: calc(100% - 12px);
          left: 310px;
          z-index: 5;
          transform: translate3d(calc(var(--px, 0) * 3px), calc(var(--py, 0) * 2px), 0);
        }
        .sr-landing-hero-cipher-encoded {
          font-size: 13px;
          font-weight: 600;
          line-height: 1.35;
          color: #ffffff;
          overflow: hidden;
        }
        .sr-landing-hero-cipher-encoded > *,
        .sr-landing-hero-cipher-encoded span,
        .sr-landing-hero-cipher-encoded pre,
        .sr-landing-hero-cipher-encoded div {
          font-size: inherit !important;
          line-height: inherit !important;
        }
        .sr-landing-hero-cipher-encoded svg {
          height: 1.15em !important;
          width: auto !important;
          vertical-align: middle;
        }
        .sr-landing-map-paper {
          width: 100%;
          background: #f1ede4;
          color: #1f1c16;
          border-radius: 10px;
          padding: 12px 14px;
          font-size: 12.5px;
          line-height: 1.5;
          font-weight: 500;
          margin-top: 2px;
        }
        .sr-landing-map-paper-label {
          display: block;
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: #5c564b;
          margin-bottom: 6px;
        }
        .sr-landing-map-steps {
          margin: 0;
          padding: 0;
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 5px;
          font-variant-numeric: tabular-nums;
        }
        .sr-landing-map-steps li {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 10px;
          border-bottom: 1px solid rgba(31, 28, 22, 0.08);
          padding-bottom: 4px;
        }
        .sr-landing-map-steps li:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }
        .sr-landing-map-steps strong {
          font-weight: 700;
          color: #11100c;
        }
        .sr-landing-map-steps span {
          color: #3f3a30;
          white-space: nowrap;
        }
        .sr-landing-map-img {
          display: block; width: 100%; height: auto; border-radius: 10px;
          object-fit: cover; background: #1c1f27;
        }
        .sr-landing-templates {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
          gap: 14px; align-items: stretch;
        }
        .sr-landing-tpl {
          min-width: 0; display: flex; flex-direction: column; overflow: hidden;
          background: var(--bg-surface); border: none; border-radius: 12px; cursor: pointer;
          transition: background-color 120ms ease;
        }
        .sr-landing-tpl-preview { position: relative; height: 176px; width: 100%; overflow: hidden; background: #f1ede4; }
        .sr-landing-tpl-meta {
          display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 40px; padding: 10px;
          font-size: 11.5px; font-weight: 500; color: var(--text-secondary);
          font-variant-numeric: tabular-nums;
        }
        .sr-landing-badge {
          display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 999px;
          background: rgba(171, 241, 186, 0.14); color: #ABF1BA; font-size: 10px; font-weight: 700; line-height: 1.2;
          white-space: nowrap;
        }
        .sr-landing .sr-template-card--clickable:focus-visible,
        .sr-landing button:focus-visible,
        .sr-landing input:focus-visible,
        .sr-landing select:focus-visible,
        .sr-landing a:focus-visible {
          outline: 2px solid #ABF1BA; outline-offset: 2px;
        }
        .sr-landing-final {
          background: #12141a; border-radius: 22px; padding: clamp(26px, 5vw, 48px);
          display: flex; flex-direction: column; align-items: center; text-align: center; gap: 12px;
        }
        .sr-landing-final .sr-landing-sub { max-width: 520px; }
        .sr-landing-final .sr-landing-actions { justify-content: center; margin-top: 8px; }
        .sr-landing-footer {
          max-width: 1180px; margin: 0 auto; width: 100%;
          padding: 0 clamp(16px, 4vw, 32px) calc(26px + env(safe-area-inset-bottom, 0px));
          display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;
          color: #8f919b; font-size: 11.5px;
        }
        .sr-landing-footer-brand { display: flex; align-items: center; gap: 7px; }
        .sr-landing-footer-links { display: flex; align-items: center; gap: 4px; }
        .sr-landing-footer-link {
          background: transparent; border: none; color: #a9abb5; font: inherit;
          font-size: 11.5px; padding: 8px 9px; border-radius: 8px; cursor: pointer;
          display: inline-flex; align-items: center; gap: 5px;
        }
        @media (max-width: 900px) {
          .sr-landing-hero {
            flex-direction: column;
            align-items: stretch;
            gap: 20px;
            min-height: 0;
          }
          .sr-landing-hero-left { max-width: none; margin-top: 0; }
          .sr-landing-hero-copy { max-width: none; padding: 20px; transform: none; }
          .sr-landing-actions--hero { margin-top: -14px; padding-left: 16px; padding-right: 16px; transform: none; }
          .sr-landing-map-visual {
            position: relative;
            inset: auto;
            height: 360px;
            margin: 0 0 18px;
            transform: none;
          }
          .sr-landing-map-canvas #toolbar-container {
            bottom: 0 !important;
            left: 50% !important;
            transform: translate(-50%, 50%) !important;
          }
          .sr-landing-hero-cipher { display: none; }
          .sr-landing-map { grid-template-columns: minmax(0, 1fr); gap: 22px; }
          .sr-landing-cipher-section { grid-template-columns: minmax(0, 1fr); gap: 24px; }
          .sr-landing-cipher-wall { order: 2; height: auto; min-height: 120px; }
          .sr-landing-cipher-main { order: 1; }
        }
        @media (max-width: 640px) {
          .sr-landing-brand { min-width: 44px; min-height: 44px; }
          .sr-landing-brand-name { font-size: 13px; }
          .sr-landing-header-actions { gap: 6px; }
          .sr-landing-main { padding-top: 28px; padding-bottom: 36px; gap: 54px; }
          .sr-landing-actions { gap: 8px; }
          .sr-landing-primary, .sr-landing-secondary { height: 52px; padding: 0 16px; font-size: 13px; flex: 1 1 auto; }
          .sr-landing-input, .sr-landing-select { height: 44px; font-size: 16px; }
          .sr-landing-select { font-size: 13px; }
          .sr-landing-demo { padding: 12px; border-radius: 16px; }
          .sr-landing-demo-paper { height: 160px; padding: 12px; }
          .sr-landing-demo-controls { grid-template-columns: minmax(0, 1fr); }
          .sr-landing-step { padding: 16px; }
          .sr-landing-templates {
            display: flex;
            flex-direction: row;
            gap: 12px;
            overflow-x: auto;
            scroll-snap-type: x mandatory;
            -webkit-overflow-scrolling: touch;
            scrollbar-width: none;
            margin: 0 -16px;
            padding: 0 16px 4px;
          }
          .sr-landing-templates::-webkit-scrollbar { display: none; }
          .sr-landing-tpl {
            flex: 0 0 68%;
            scroll-snap-align: start;
          }
          .sr-landing-tpl-preview { height: 168px; }
          .sr-landing-tpl-meta { min-height: 44px; }
          .sr-landing-footer-link { min-height: 44px; }
        }
        @media (max-width: 360px) {
          .sr-landing-brand-name { display: none; }
          .sr-landing-demo-hint { display: none; }
        }
        @supports (corner-shape: superellipse(2)) {
          .sr-landing-primary, .sr-landing-secondary { border-radius: 24px; }
          .sr-landing-input, .sr-landing-select { border-radius: 18px; }
          .sr-landing-demo-paper { border-radius: 24px; }
          .sr-landing-step { border-radius: 30px; }
          .sr-landing-step-media { border-radius: 16px; }
          .sr-landing-hero-copy { border-radius: 34px; }
          .sr-landing-map-stage { border-radius: 34px; }
          .sr-landing-map-paper, .sr-landing-map-img { border-radius: 18px; }
          .sr-landing-tpl { border-radius: 22px; }
          .sr-landing-badge { border-radius: 12px; corner-shape: var(--corner-squircle, superellipse(1.819)); }
          .sr-landing-final { border-radius: 36px; }
          .sr-landing-footer-link { border-radius: 14px; }
          @media (max-width: 900px) {
            .sr-landing-demo { border-radius: 26px; }
            .sr-landing-step { border-radius: 32px; }
          }
        }
      `}</style>

      <header className="sr-landing-header">
        <div className="sr-landing-header-inner">
          <button
            type="button"
            className="sr-landing-brand"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: 'transparent',
              border: 'none',
              padding: 0,
              color: 'inherit',
              cursor: showHeaderBrand ? 'pointer' : 'default',
              opacity: showHeaderBrand ? 1 : 0,
              pointerEvents: showHeaderBrand ? 'auto' : 'none',
              transition: 'opacity 160ms ease',
            }}
            tabIndex={showHeaderBrand ? 0 : -1}
            aria-hidden={!showHeaderBrand}
            aria-label="ScoutRaider — retour en haut"
          >
            <MarketplaceLogoIcon size={22} />
            <span className="sr-landing-brand-name">ScoutRaider</span>
          </button>
          <nav className="sr-landing-header-actions" aria-label="Navigation principale">
            <button
              type="button"
              className="sr-btn-neutral sr-home-marketplace-btn"
              onClick={() => navigate('/marketplace')}
              aria-label="Ressources"
              title="Ressources pour vos jeux"
              style={{ height: '30px' }}
            >
              <Boxes size={13} aria-hidden="true" />
              <span className="sr-home-marketplace-label">Ressources</span>
            </button>
            <AccountButton />
          </nav>
        </div>
      </header>

      <main className="sr-landing-main">
        <section className="sr-landing-hero" aria-labelledby="sr-landing-title">
          <div className="sr-landing-hero-left">
            <div className="sr-landing-hero-copy">
              <h1 id="sr-landing-title" className="sr-landing-h1">
                Avec{' '}
                <span style={{ whiteSpace: 'nowrap' }}>
                  <span ref={heroBrandRef} className="sr-landing-hero-brand">
                    <MarketplaceLogoIcon size={30} />
                    <span>ScoutRaider</span>
                  </span>,
                </span>{' '}
                préparez vos raids et vos <em>messages codés</em> en quelques minutes.
              </h1>
            </div>
            <HeroFloatingCipherCard
              moduleId="templier"
              phrase="FEU SANS BRIQUET"
              className="sr-landing-hero-cipher--bl"
            />
            <div className="sr-landing-actions sr-landing-actions--hero">
              <button type="button" className="sr-landing-primary" onClick={openBlankCarnet}>
                Ouvrir un carnet
              </button>
              <button
                type="button"
                className="sr-landing-secondary"
                onClick={() => document.getElementById('sr-landing-modeles')?.scrollIntoView({ behavior: 'smooth' })}
              >
                Voir un exemple
              </button>
            </div>
          </div>

          <div className="sr-landing-map-visual">
            <div className="sr-landing-map-canvas" aria-label="Carte interactive ScoutRaider avec outil de tracé">
              <div className="sr-landing-map-stage">
                <MapComponent initialCenter={[48.8632, 2.0835]} initialZoom={14} lockViewport basemapId="SAT.IGN" />
              </div>
              <HeroFloatingCipherCard
                moduleId="morse"
                phrase="PAS DE RESEAU"
                className="sr-landing-hero-cipher--tr"
              />
              <FloatingToolbar
                activeTool={state.active_tool}
                onToolChange={(tool) => dispatch({ type: 'SET_ACTIVE_TOOL', tool })}
              />
            </div>
          </div>
        </section>

        <section id="sr-landing-modeles" aria-labelledby="sr-landing-models-title">
          <div className="sr-landing-section-head">
            <h2 id="sr-landing-models-title" className="sr-landing-h2">Trois raids prêts à ouvrir</h2>
          </div>
          <div className="sr-landing-templates">
            {templates.slice(0, 3).map(({ template, previewData }) => (
              <article
                key={template.id}
                className="sr-landing-tpl sr-template-card--clickable"
                role="button"
                tabIndex={0}
                aria-label={`Ouvrir le modèle : ${template.title}`}
                onClick={() => openTemplate(template)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openTemplate(template);
                  }
                }}
              >
                <div className="sr-landing-tpl-preview">
                  <ProjectVisualPreview
                    preview={previewData}
                    title={template.title}
                    compact
                    maxCodes={3}
                  />
                </div>
                <div className="sr-landing-tpl-meta">
                  <span>{template.meta}</span>
                  <span className="sr-landing-badge" aria-label={`Catégorie : ${template.badge}`} title={template.badge}>
                    {template.badge}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="sr-landing-cipher-section" aria-labelledby="sr-landing-cipher-title">
          <CipherStreamWall />

          <div className="sr-landing-cipher-main">
            <h2 id="sr-landing-cipher-title" className="sr-landing-h2">Codez et chaînez vos messages.</h2>
            <div className="sr-landing-demo" aria-label="Chaîne de chiffrement en direct" ref={demoSectionRef}>
              <CipherEditPopup
                inline
                isOpen
                anchorEl={null}
                moduleId={selectedCodeId as ImplementedModuleId}
                cipherStack={cipherStack}
                clearText={demoText}
                onChangeClearText={setDemoText}
                encodeOpts={{
                  templierMode: 'svg',
                  ...primaryStepOptions,
                }}
                settingsValues={primaryStepOptions}
                effectiveView="participant"
                onChangeSetting={(k, v) => handleUpdateStackStep(cipherStack.length - 1, { [k]: v })}
                onChangeSettingBatch={(patch) => handleUpdateStackStep(cipherStack.length - 1, patch)}
                onAddStackStep={handleAddStackStep}
                onChangeStepModule={handleChangeStepModule}
                onUpdateStackStep={handleUpdateStackStep}
                onRemoveStackStep={handleRemoveStackStep}
                onReorderStack={setCipherStack}
                onClose={() => {}}
              />
            </div>

            <div className="sr-landing-cipher-output" aria-live="polite" aria-atomic="true">
              {effectiveSample ? (
                <DemoErrorBoundary key={`${selectedCodeId}:${effectiveSample}:${cipherStack.length}`} fallback={fallbackEncoded}>
                  <CipherEncodedOutput
                    moduleId={selectedCodeId as ImplementedModuleId}
                    cipherStack={cipherStack.length > 1 ? cipherStack : undefined}
                    clearText={effectiveSample}
                    encodeOpts={{
                      templierMode: 'svg',
                      ...primaryStepOptions,
                    }}
                    effectiveView="participant"
                    textAlign="left"
                    textColor="#ABF1BA"
                  />
                </DemoErrorBoundary>
              ) : (
                <span style={{ color: '#6b6354', fontStyle: 'italic', fontWeight: 500 }}>Le rendu apparaît ici…</span>
              )}
            </div>
          </div>
        </section>

        <section className="sr-landing-final" aria-labelledby="sr-landing-final-title">
          <span className="sr-landing-eyebrow">Pour les chefs scouts</span>
          <h2 id="sr-landing-final-title" className="sr-landing-h2">Ouvrez un carnet et voyez le résultat.</h2>
          <div className="sr-landing-actions">
            <button type="button" className="sr-landing-primary" onClick={openBlankCarnet}>
              Ouvrir un carnet
              <ArrowRight size={16} aria-hidden="true" />
            </button>
            {isAuthenticatedUser ? (
              <button type="button" className="sr-landing-secondary" onClick={() => navigate('/projects')}>
                Mes carnets
              </button>
            ) : (
              <button type="button" className="sr-landing-secondary" onClick={() => navigate('/login')}>
                Se connecter
              </button>
            )}
          </div>
        </section>
      </main>

      <footer className="sr-landing-footer">
        <div className="sr-landing-footer-brand">
          <MarketplaceLogoIcon size={16} />
          <span>ScoutRaider · outils pour les chefs scouts</span>
        </div>
        <div className="sr-landing-footer-links">
          <button type="button" className="sr-landing-footer-link" onClick={() => navigate('/marketplace')}>
            Ressources
          </button>
          {isAuthenticatedUser ? (
            <button type="button" className="sr-landing-footer-link" onClick={() => navigate('/projects')}>
              Mes carnets
            </button>
          ) : (
            <button type="button" className="sr-landing-footer-link" onClick={() => navigate('/login')}>
              Se connecter
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
