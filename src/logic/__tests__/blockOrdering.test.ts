import { describe, expect, it } from 'vitest';
import {
  anchorAfterGenerated,
  anchorBeforeGenerated,
  orderBlocksByAnchor,
  resolveAnchorSlot,
} from '../blockOrdering';

const generated = [
  { id: 'g1', segmentIndices: [0, 1] },
  { id: 'g2', segmentIndices: [2] },
  { id: 'g3', segmentIndices: [3, 4] },
];

function free(id: string, anchorSegmentIdx?: number | null) {
  return { id, anchorSegmentIdx };
}

describe('blockOrdering — flux unifié carte + blocs libres', () => {
  it('place les blocs sans ancre à la fin (compatibilité documents existants)', () => {
    expect(resolveAnchorSlot(undefined, generated)).toBe(generated.length + 1);
    expect(resolveAnchorSlot(null, generated)).toBe(generated.length + 1);
  });

  it('place un bloc avant toutes les étapes avec -1', () => {
    expect(resolveAnchorSlot(-1, generated)).toBe(0);
  });

  it('place un bloc après l’étape qui contient son tronçon', () => {
    expect(resolveAnchorSlot(0, generated)).toBe(1);
    expect(resolveAnchorSlot(1, generated)).toBe(1);
    expect(resolveAnchorSlot(2, generated)).toBe(2);
    expect(resolveAnchorSlot(4, generated)).toBe(3);
  });

  it('rattache un tronçon disparu à l’étape précédente', () => {
    const merged = [
      { id: 'g1', segmentIndices: [0, 1] },
      { id: 'g2', segmentIndices: [2, 3, 4] },
    ];
    expect(resolveAnchorSlot(3, merged)).toBe(2);
    expect(resolveAnchorSlot(99, merged)).toBe(2);
  });

  it('intercale plusieurs blocs libres sans perdre leur ordre relatif', () => {
    const ordered = orderBlocksByAnchor(
      [
        free('tail'),
        free('after-g1', 1),
        free('top', -1),
        free('after-g2', 2),
        free('also-after-g1-a', 0),
        free('also-after-g1-b', 1),
      ],
      generated,
    );

    expect(
      ordered.map((entry) =>
        entry.kind === 'free' ? entry.block.id : entry.generated.id,
      ),
    ).toEqual([
      'top',
      'g1',
      'after-g1',
      'also-after-g1-a',
      'also-after-g1-b',
      'g2',
      'after-g2',
      'g3',
      'tail',
    ]);
  });

  it('calcule les ancres d’insertion avant / après une étape', () => {
    expect(anchorBeforeGenerated(generated, 0)).toBe(-1);
    expect(anchorBeforeGenerated(generated, 2)).toBe(2);
    expect(anchorAfterGenerated(generated[2])).toBe(4);
    expect(anchorAfterGenerated({ id: 'empty' })).toBeNull();
  });
});
