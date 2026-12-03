import React from 'react';
import srdocIconUrl from '../../../assets/logos/LOGO icons.svg';

interface SrdocFileIconProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}

/** Icône officielle des documents ScoutRaider (.srdoc), rendue telle quelle. */
export default function SrdocFileIcon({
  size = 16,
  className,
  style,
  title,
}: SrdocFileIconProps) {
  return (
    <img
      src={srdocIconUrl}
      width={size}
      height={size}
      className={className}
      alt={title || ''}
      aria-hidden={title ? undefined : true}
      draggable={false}
      style={{ display: 'block', flexShrink: 0, objectFit: 'contain', ...style }}
    />
  );
}
