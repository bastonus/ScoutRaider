import { describe, expect, it } from 'vitest';
import { isCodeDrag, readDraggedCode } from '../codeDrag';

function makeDataTransfer(values: Record<string, string>): DataTransfer {
  return {
    types: Object.keys(values),
    getData: (type: string) => values[type] ?? '',
  } as unknown as DataTransfer;
}

describe('codeDrag', () => {
  it('reconnaît un code glissé depuis la Marketplace', () => {
    const dt = makeDataTransfer({
      'application/x-scoutraider-module': 'morse',
      'application/x-scoutraider-resource': JSON.stringify({
        kind: 'code',
        id: 'morse',
        name: 'Morse',
        sampleClear: 'SOS',
      }),
    });
    expect(isCodeDrag(dt)).toBe(true);
    expect(readDraggedCode(dt)).toEqual({
      moduleId: 'morse',
      sampleClear: 'SOS',
      label: 'Morse',
    });
  });

  it('ignore les ressources non-code', () => {
    const dt = makeDataTransfer({
      'application/x-scoutraider-resource': JSON.stringify({
        kind: 'routing',
        id: 'routing_brouter',
      }),
    });
    expect(isCodeDrag(dt)).toBe(false);
    expect(readDraggedCode(dt)).toBeNull();
  });
});
