import React from 'react';
import UnifiedResourceHub from './UnifiedResourceHub';

interface MapLibraryPanelProps {
  onSetRightSection?: (id: unknown) => void;
  onPreferencesOpen?: () => void;
}

export default function MapLibraryPanel({ onPreferencesOpen }: MapLibraryPanelProps) {
  return (
    <UnifiedResourceHub
      initialCategory="maps"
      lockedCategory="maps"
      disposition="panel"
      isCompact={false}
      onPreferencesOpen={onPreferencesOpen}
    />
  );
}
