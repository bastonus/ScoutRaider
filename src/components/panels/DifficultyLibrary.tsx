import React from 'react';
import UnifiedResourceHub from './UnifiedResourceHub';

export default function DifficultyLibrary() {
  return (
    <UnifiedResourceHub
      initialCategory="orchestration"
      lockedCategory="orchestration"
      disposition="panel"
      isCompact={false}
    />
  );
}
