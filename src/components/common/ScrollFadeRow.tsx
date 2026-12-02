import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

interface ScrollFadeRowProps extends React.HTMLAttributes<HTMLDivElement> {
  fadeSize?: number;
  children: React.ReactNode;
}

export default function ScrollFadeRow({
  fadeSize = 28,
  className,
  style,
  children,
  ...rest
}: ScrollFadeRowProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const updateEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    );
  }, []);

  useLayoutEffect(() => {
    updateEdges();
    const raf = requestAnimationFrame(updateEdges);
    const el = scrollerRef.current;
    if (!el) return () => cancelAnimationFrame(raf);

    const ro = new ResizeObserver(updateEdges);
    ro.observe(el);
    let active = true;
    document.fonts?.ready.then(() => {
      if (active) updateEdges();
    });

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [updateEdges, children]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateEdges, { passive: true });
    return () => el.removeEventListener('scroll', updateEdges);
  }, [updateEdges]);

  let maskImage: string | undefined;
  if (edges.left && edges.right) {
    maskImage = `linear-gradient(to right, transparent 0px, black ${fadeSize}px, black calc(100% - ${fadeSize}px), transparent 100%)`;
  } else if (edges.left) {
    maskImage = `linear-gradient(to right, transparent 0px, black ${fadeSize}px, black 100%)`;
  } else if (edges.right) {
    maskImage = `linear-gradient(to right, black 0px, black calc(100% - ${fadeSize}px), transparent 100%)`;
  }

  return (
    <div
      ref={scrollerRef}
      className={className ? `sr-mkt-scroll-x ${className}` : 'sr-mkt-scroll-x'}
      style={{
        minWidth: 0,
        maskImage,
        WebkitMaskImage: maskImage,
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}
