import React, { useEffect, useRef, useState } from 'react';

interface LazyPreviewSlotProps {
  children: React.ReactNode;
  rootMargin?: string;
}

/**
 * Defers heavy preview rendering (SVG, WOFF2 encoded specimens, map thumbnails)
 * until the card approaches the viewport, showing an animated shimmer preview meanwhile.
 */
export function LazyPreviewSlot({
  children,
  rootMargin = '240px 0px',
}: LazyPreviewSlotProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [hasEntered, setHasEntered] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (hasEntered) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasEntered(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            setHasEntered(true);
            observer.disconnect();
            break;
          }
        }
      },
      { root: null, rootMargin },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasEntered, rootMargin]);

  return (
    <div
      ref={hostRef}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {hasEntered ? (
        children
      ) : (
        <PreviewSkeletonPlaceholder />
      )}
    </div>
  );
}

export function PreviewSkeletonPlaceholder() {
  return (
    <div
      aria-hidden="true"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        padding: '16px',
      }}
    >
      <div
        className="sr-mkt-skeleton-shimmer"
        style={{ width: '58%', height: '16px', borderRadius: '6px' }}
      />
      <div
        className="sr-mkt-skeleton-shimmer"
        style={{ width: '36%', height: '10px', borderRadius: '5px', opacity: 0.7 }}
      />
    </div>
  );
}

export function CardGridSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="sr-marketplace-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          height: '136px',
          width: '100%',
          background: 'var(--bg-dark)',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <PreviewSkeletonPlaceholder />
      </div>
      <div
        style={{
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div
          className="sr-mkt-skeleton-shimmer"
          style={{ width: '54%', height: '15px', borderRadius: '5px' }}
        />
        <div
          className="sr-mkt-skeleton-shimmer"
          style={{ width: '92%', height: '11px', borderRadius: '4px', opacity: 0.75 }}
        />
        <div
          className="sr-mkt-skeleton-shimmer"
          style={{ width: '74%', height: '11px', borderRadius: '4px', opacity: 0.6 }}
        />
      </div>
    </div>
  );
}

export function useProgressiveBatch(
  totalCount: number,
  resetKey: string,
  batchSize = 24,
) {
  const [visibleCount, setVisibleCount] = useState(batchSize);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(batchSize);
  }, [resetKey, batchSize]);

  const hasMore = visibleCount < totalCount;

  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisibleCount(totalCount);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(totalCount, prev + batchSize));
        }
      },
      { root: null, rootMargin: '360px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, totalCount, batchSize, visibleCount]);

  return {
    visibleCount: Math.min(visibleCount, totalCount),
    hasMore,
    sentinelRef,
  };
}
