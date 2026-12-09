import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import { type ManifestFamilyId } from '../../logic/manifestAffinity';

export interface OverflowBarOption<T extends string = string> {
  id: T;
  label: string;
  shortDesc: string;
}

interface FamiliesOverflowBarProps<T extends string = ManifestFamilyId | 'all'> {
  families: OverflowBarOption<T>[];
  activeFamily: T;
  onSelectFamily: (id: T) => void;
  tabClassName?: string;
  tabHeight?: number;
  gap?: number;
  maxWidth?: number;
}

export default function FamiliesOverflowBar<T extends string = ManifestFamilyId | 'all'>({
  families,
  activeFamily,
  onSelectFamily,
  tabClassName = 'sr-mkt-tab sr-mkt-subtab',
  tabHeight = 30,
  gap = 4,
  maxWidth,
}: FamiliesOverflowBarProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const measureRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const plusMeasureRef = useRef<HTMLButtonElement | null>(null);
  const plusBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [visibleCount, setVisibleCount] = useState<number>(Math.min(2, families.length));
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; minWidth: number }>({
    top: 0,
    left: 0,
    minWidth: 220,
  });

  const visibleFamilies = families.slice(0, visibleCount);
  const overflowFamilies = families.slice(visibleCount);
  const activeOverflowFamily =
    overflowFamilies.find((f) => f.id === activeFamily) ?? null;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const recompute = () => {
      const available = container.clientWidth;
      if (available <= 0) return;

      const widths = families.map((f) => {
        const el = measureRefs.current[f.id];
        return el ? Math.ceil(el.getBoundingClientRect().width) : 92;
      });

      const plusWidth = plusMeasureRef.current
        ? Math.ceil(plusMeasureRef.current.getBoundingClientRect().width)
        : 64;

      // Check if every family fits cleanly on one line without any overflow button
      const totalAllWidth =
        widths.reduce((sum, w) => sum + w, 0) +
        Math.max(0, families.length - 1) * gap;

      if (totalAllWidth <= available) {
        setVisibleCount(families.length);
        return;
      }

      // Reserve enough width for `Plus ⌄` OR `<ActiveFamily> ✕` if selected item overflows
      let reservedOverflowTriggerWidth = plusWidth;
      const activeIdx = families.findIndex((f) => f.id === activeFamily);
      if (activeIdx >= 1) {
        const activeTabW = widths[activeIdx] ?? plusWidth;
        reservedOverflowTriggerWidth = Math.max(plusWidth, activeTabW + 24);
      }

      let used = 0;
      let count = 0;

      for (let i = 0; i < families.length - 1; i++) {
        const itemW = widths[i];
        const nextUsed = count === 0 ? itemW : used + gap + itemW;
        const triggerWidthNeeded =
          i === activeIdx ? plusWidth : reservedOverflowTriggerWidth;

        if (nextUsed + gap + triggerWidthNeeded <= available) {
          used = nextUsed;
          count = i + 1;
        } else {
          break;
        }
      }

      setVisibleCount(Math.max(1, count));
    };

    recompute();
    const raf = requestAnimationFrame(recompute);
    const ro = new ResizeObserver(recompute);
    ro.observe(container);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [families, activeFamily, gap]);

  useEffect(() => {
    if (overflowFamilies.length === 0 && menuOpen) {
      setMenuOpen(false);
    }
  }, [overflowFamilies.length, menuOpen]);

  const updateMenuPosition = () => {
    const btn = plusBtnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 236;
    const clampedLeft = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - menuWidth - 8),
    );
    setMenuPos({
      top: rect.bottom + 6,
      left: clampedLeft,
      minWidth: Math.max(216, Math.round(rect.width)),
    });
  };

  useEffect(() => {
    if (!menuOpen) return;
    updateMenuPosition();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
        plusBtnRef.current?.focus();
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        plusBtnRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };
    const onScrollOrResize = () => updateMenuPosition();

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onPointerDown, true);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onPointerDown, true);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [menuOpen]);

  const tabBaseStyle: React.CSSProperties = {
    height: `${tabHeight}px`,
    padding: '0 10px',
    fontSize: '12px',
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: maxWidth ? `${maxWidth}px` : undefined,
        margin: maxWidth ? '0 auto' : undefined,
        minWidth: 0,
      }}
    >
      {/* Hidden exact-width measurement strip (single row, no wrap) */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          visibility: 'hidden',
          pointerEvents: 'none',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'nowrap',
          gap: `${gap}px`,
          whiteSpace: 'nowrap',
        }}
      >
        {families.map((fam) => (
          <button
            key={fam.id}
            ref={(el) => {
              measureRefs.current[fam.id] = el;
            }}
            type="button"
            tabIndex={-1}
            className={tabClassName}
            style={tabBaseStyle}
          >
            <span>{fam.label}</span>
          </button>
        ))}

        <button
          ref={plusMeasureRef}
          type="button"
          tabIndex={-1}
          className={tabClassName}
          style={{ ...tabBaseStyle, gap: '4px' }}
        >
          <span>Plus</span>
          <ChevronDown size={14} />
        </button>
      </div>

      {/* Visible single-row Priority+ bar */}
      <div
        role="tablist"
        aria-label="Familles de codes"
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'nowrap',
          gap: `${gap}px`,
          minWidth: 0,
        }}
      >
        {visibleFamilies.map((fam) => {
          const active = activeFamily === fam.id;
          return (
            <button
              key={fam.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                onSelectFamily(fam.id);
                setMenuOpen(false);
              }}
              className={tabClassName}
              style={tabBaseStyle}
            >
              <span>{fam.label}</span>
            </button>
          );
        })}

        {overflowFamilies.length > 0 && activeOverflowFamily ? (
          <div
            role="group"
            aria-label={`Filtre actif : ${activeOverflowFamily.label}`}
            style={{
              height: `${tabHeight}px`,
              display: 'inline-flex',
              alignItems: 'center',
              borderRadius: '7px',
              background: 'var(--neutral-active-bg)',
              border: '1px solid var(--neutral-active-border)',
              color: 'var(--neutral-active-text)',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            <button
              ref={plusBtnRef}
              type="button"
              role="tab"
              aria-selected={true}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              style={{
                height: '100%',
                padding: '0 6px 0 10px',
                border: 'none',
                background: 'transparent',
                color: 'inherit',
                fontFamily: 'var(--font-ui)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                whiteSpace: 'nowrap',
              }}
            >
              <span>{activeOverflowFamily.label}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectFamily((families[0]?.id ?? 'all') as T);
                setMenuOpen(false);
              }}
              title="Réinitialiser le filtre de famille"
              aria-label={`Retirer le filtre ${activeOverflowFamily.label}`}
              style={{
                height: '100%',
                padding: '0 7px 0 4px',
                border: 'none',
                background: 'transparent',
                color: 'inherit',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.85,
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ) : (
          overflowFamilies.length > 0 && (
            <button
              ref={plusBtnRef}
              type="button"
              role="tab"
              aria-selected={false}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className={tabClassName}
              style={{
                ...tabBaseStyle,
                gap: '4px',
                flexShrink: 0,
              }}
            >
              <span>Plus</span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                style={{
                  flexShrink: 0,
                  transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 140ms ease',
                }}
              />
            </button>
          )
        )}
      </div>

      {menuOpen &&
        overflowFamilies.length > 0 &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Autres familles de codes"
            style={{
              position: 'fixed',
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              minWidth: `${menuPos.minWidth}px`,
              maxWidth: '280px',
              maxHeight: 'min(360px, 60dvh)',
              overflowY: 'auto',
              zIndex: 9999,
              background: 'var(--bg-elevated, var(--bg-panel))',
              border: '1px solid var(--border-strong)',
              borderRadius: '10px',
              padding: '4px',
              boxShadow: 'var(--shadow-lg, 0 12px 32px rgba(0,0,0,0.22))',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
            }}
          >
            {overflowFamilies.map((fam) => {
              const active = activeFamily === fam.id;
              return (
                <button
                  key={fam.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    onSelectFamily(fam.id);
                    setMenuOpen(false);
                  }}
                  style={{
                    width: '100%',
                    height: '30px',
                    padding: '0 9px',
                    borderRadius: '7px',
                    border: 'none',
                    background: active ? 'var(--bg-hover)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontFamily: 'var(--font-ui)',
                    fontSize: '12px',
                    fontWeight: active ? 600 : 500,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    whiteSpace: 'nowrap',
                    transition: 'background-color 110ms ease, color 110ms ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!active) {
                      e.currentTarget.style.background = 'var(--bg-surface)';
                      e.currentTarget.style.color = 'var(--text-primary)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!active) {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = 'var(--text-secondary)';
                    }
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {fam.label}
                  </span>
                  {active && <Check size={14} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--text-primary)' }} />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
