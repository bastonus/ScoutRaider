import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface CategoryBarItem<T extends string> {
  id: T;
  label: string;
  tooltip: string;
  icon: React.ReactNode;
  /** Nombre d'éléments listés dans cette catégorie. */
  count?: number;
}

interface CategoryOverflowBarProps<T extends string> {
  categories: CategoryBarItem<T>[];
  activeCategory: T;
  onSelectCategory: (id: T) => void;
  trailingSlot?: React.ReactNode;
  tabHeight?: number;
  gap?: number;
  trailingGap?: number;
}

export default function CategoryOverflowBar<T extends string>({
  categories,
  activeCategory,
  onSelectCategory,
  trailingSlot,
  tabHeight = 30,
  gap = 4,
  trailingGap = 8,
}: CategoryOverflowBarProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const measureRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const plusMeasureRef = useRef<HTMLButtonElement | null>(null);
  const trailingRef = useRef<HTMLDivElement | null>(null);
  const overflowBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [visibleCount, setVisibleCount] = useState<number>(categories.length);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; minWidth: number }>({
    top: 0,
    left: 0,
    minWidth: 210,
  });

  const visibleCategories = categories.slice(0, visibleCount);
  const overflowCategories = categories.slice(visibleCount);
  const activeOverflowCategory =
    overflowCategories.find((c) => c.id === activeCategory) ?? null;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const recompute = () => {
      const totalWidth = container.clientWidth;
      if (totalWidth <= 0) return;

      const trailingW = trailingRef.current
        ? Math.ceil(trailingRef.current.getBoundingClientRect().width) + trailingGap
        : 0;
      const available = Math.max(80, totalWidth - trailingW);

      const widths = categories.map((c) => {
        const el = measureRefs.current[c.id];
        return el ? Math.ceil(el.getBoundingClientRect().width) : 84;
      });

      const plusWidth = plusMeasureRef.current
        ? Math.ceil(plusMeasureRef.current.getBoundingClientRect().width)
        : 70;

      const totalAllWidth =
        widths.reduce((sum, w) => sum + w, 0) +
        Math.max(0, categories.length - 1) * gap;

      if (totalAllWidth <= available) {
        setVisibleCount(categories.length);
        return;
      }

      // Reserve enough width for `Menu ⌄` OR `<ActiveCategory> ⌄` if selected item overflows
      let reservedOverflowWidth = plusWidth;
      const activeIdx = categories.findIndex((c) => c.id === activeCategory);
      if (activeIdx >= 0) {
        reservedOverflowWidth = Math.max(plusWidth, (widths[activeIdx] ?? plusWidth) + 22);
      }

      let used = 0;
      let count = 0;

      for (let i = 0; i < categories.length - 1; i++) {
        const itemW = widths[i];
        const nextUsed = count === 0 ? itemW : used + gap + itemW;
        const triggerWidthNeeded =
          i >= activeIdx ? plusWidth : reservedOverflowWidth;

        if (nextUsed + gap + triggerWidthNeeded <= available) {
          used = nextUsed;
          count = i + 1;
        } else {
          break;
        }
      }

      setVisibleCount(Math.max(0, count));
    };

    recompute();
    const raf = requestAnimationFrame(recompute);
    const ro = new ResizeObserver(recompute);
    ro.observe(container);
    if (trailingRef.current) {
      ro.observe(trailingRef.current);
    }
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [categories, activeCategory, gap, trailingGap]);

  useEffect(() => {
    if (overflowCategories.length === 0 && menuOpen) {
      setMenuOpen(false);
    }
  }, [overflowCategories.length, menuOpen]);

  const updateMenuPosition = () => {
    const btn = overflowBtnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 220;
    const clampedLeft = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - menuWidth - 8),
    );
    setMenuPos({
      top: rect.bottom + 6,
      left: clampedLeft,
      minWidth: Math.max(200, Math.round(rect.width)),
    });
  };

  useEffect(() => {
    if (!menuOpen) return;
    updateMenuPosition();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
        overflowBtnRef.current?.focus();
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        overflowBtnRef.current?.contains(target)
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
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        flex: '1 1 0%',
        width: '100%',
        minWidth: 0,
      }}
    >
      {/* Hidden exact-width measurement strip */}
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
        {categories.map((cat) => (
          <button
            key={cat.id}
            ref={(el) => {
              measureRefs.current[cat.id] = el;
            }}
            type="button"
            tabIndex={-1}
            className="sr-mkt-tab"
            style={tabBaseStyle}
          >
            {cat.icon}
            <span>{cat.label}</span>
            {typeof cat.count === 'number' && (
              <span className="sr-mkt-tab-count" style={{ fontSize: '10.5px', fontWeight: 500, fontVariantNumeric: 'tabular-nums', opacity: 0.72 }}>
                {cat.count}
              </span>
            )}
          </button>
        ))}

        <button
          ref={plusMeasureRef}
          type="button"
          tabIndex={-1}
          className="sr-mkt-tab"
          style={tabBaseStyle}
        >
          <span>Plus</span>
          <ChevronDown size={13} />
        </button>
      </div>

      {/* Visible single-row Priority+ categories + trailing saved toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'nowrap',
          gap: `${trailingGap}px`,
          minWidth: 0,
        }}
      >
        <div
          role="tablist"
          aria-label="Catégories de ressources"
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'nowrap',
            gap: `${gap}px`,
            minWidth: 0,
          }}
        >
          {visibleCategories.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={
                  typeof cat.count === 'number'
                    ? `${cat.label}, ${cat.count} ${cat.count > 1 ? 'éléments' : 'élément'}`
                    : cat.label
                }
                title={typeof cat.count === 'number' ? `${cat.tooltip} · ${cat.count} ${cat.count > 1 ? 'éléments' : 'élément'}` : cat.tooltip}
                onClick={() => {
                  onSelectCategory(cat.id);
                  setMenuOpen(false);
                }}
                className="sr-mkt-tab"
                style={tabBaseStyle}
              >
                {cat.icon}
                <span>{cat.label}</span>
                {typeof cat.count === 'number' && (
                  <span className="sr-mkt-tab-count" style={{ fontSize: '10.5px', fontWeight: 500, fontVariantNumeric: 'tabular-nums', opacity: 0.72 }}>
                    {cat.count}
                  </span>
                )}
              </button>
            );
          })}

          {overflowCategories.length > 0 && (
            <button
              ref={overflowBtnRef}
              type="button"
              role="tab"
              aria-selected={Boolean(activeOverflowCategory)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="sr-mkt-tab"
              style={{
                ...tabBaseStyle,
                flexShrink: 0,
              }}
            >
              {activeOverflowCategory ? (
                <>
                  {activeOverflowCategory.icon}
                  <span>{activeOverflowCategory.label}</span>
                  {typeof activeOverflowCategory.count === 'number' && (
                    <span className="sr-mkt-tab-count" style={{ fontSize: '10.5px', fontWeight: 500, fontVariantNumeric: 'tabular-nums', opacity: 0.72 }}>
                      {activeOverflowCategory.count}
                    </span>
                  )}
                </>
              ) : (
                <span>{visibleCategories.length === 0 ? 'Catégories' : 'Plus'}</span>
              )}
              <ChevronDown
                size={13}
                aria-hidden="true"
                style={{
                  flexShrink: 0,
                  transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 140ms ease',
                }}
              />
            </button>
          )}
        </div>

        {trailingSlot && (
          <div ref={trailingRef} className="sr-mkt-header-saved" style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center' }}>
            {trailingSlot}
          </div>
        )}
      </div>

      {menuOpen &&
        overflowCategories.length > 0 &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Autres catégories de ressources"
            style={{
              position: 'fixed',
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              minWidth: `${menuPos.minWidth}px`,
              maxWidth: '260px',
              maxHeight: 'min(360px, 60dvh)',
              overflowY: 'auto',
              zIndex: 10000010,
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
            {overflowCategories.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    onSelectCategory(cat.id);
                    setMenuOpen(false);
                  }}
                  style={{
                    width: '100%',
                    height: '32px',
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
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', overflow: 'hidden' }}>
                    {cat.icon}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{cat.label}</span>
                    {typeof cat.count === 'number' && (
                      <span className="sr-mkt-tab-count" style={{ fontSize: '10.5px', fontWeight: 500, fontVariantNumeric: 'tabular-nums', opacity: 0.72 }}>
                        {cat.count}
                      </span>
                    )}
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
