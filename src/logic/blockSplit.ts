import type { CarnetBlock, CarnetDocument } from './carnetTypes';
import { parseMarkdownCipherOccurrences } from '../components/editor/MarkdownCipherRenderer';

interface ProtectedSpan {
  start: number;
  end: number;
}

function collectMultilineProtectedSpans(raw: string): ProtectedSpan[] {
  const spans: ProtectedSpan[] = [];

  // 1. Fenced code blocks (``` ... ```)
  const fenceRegex = /(^|\n)```[^\n`]*\n[\s\S]*?(?:\n```(?=\n|$)|$)/g;
  let m: RegExpExecArray | null;
  while ((m = fenceRegex.exec(raw)) !== null) {
    const lead = m[1] ? m[1].length : 0;
    const start = m.index + lead;
    const end = m.index + m[0].length;
    spans.push({ start, end });
  }

  // 2. Multi-line cipher tags ([morse]...[/morse], <morse>...</morse>, ```morse...```)
  for (const occ of parseMarkdownCipherOccurrences(raw)) {
    if (occ.inner.includes('\n')) {
      spans.push({ start: occ.start, end: occ.end });
    }
  }

  spans.sort((a, b) => a.start - b.start);
  const merged: ProtectedSpan[] = [];
  for (const s of spans) {
    const prev = merged[merged.length - 1];
    if (prev && s.start <= prev.end) {
      prev.end = Math.max(prev.end, s.end);
    } else {
      merged.push({ ...s });
    }
  }
  return merged;
}

/**
 * Splits a Markdown string into single-line CarnetBlock contents while keeping
 * fenced code blocks and multi-line cipher tags intact as single blocks.
 */
export function splitMarkdownIntoBlockContents(raw: string): string[] {
  const normalized = (raw || '').replace(/\r\n?/g, '\n');
  if (!normalized) return [''];

  const protectedSpans = collectMultilineProtectedSpans(normalized);
  const blocks: string[] = [];

  let pos = 0;
  let spanIdx = 0;
  let blankCount = 0;
  let hasEmittedContent = false;

  const flushExtraBlanks = () => {
    if (!hasEmittedContent) {
      for (let i = 0; i < blankCount; i++) {
        blocks.push('');
      }
    } else if (blankCount >= 2) {
      for (let i = 0; i < blankCount - 1; i++) {
        blocks.push('');
      }
    }
    blankCount = 0;
  };

  while (pos <= normalized.length) {
    while (spanIdx < protectedSpans.length && protectedSpans[spanIdx].end <= pos) {
      spanIdx++;
    }
    const activeSpan = protectedSpans[spanIdx];

    if (activeSpan && pos >= activeSpan.start && pos < activeSpan.end) {
      // Expand to full lines covering the protected span
      const lineEndIdx = normalized.indexOf('\n', activeSpan.end);
      const endPos = lineEndIdx === -1 ? normalized.length : lineEndIdx;
      const chunk = normalized.slice(pos, endPos);
      flushExtraBlanks();
      blocks.push(chunk);
      hasEmittedContent = true;
      if (lineEndIdx === -1) break;
      pos = lineEndIdx + 1;
      continue;
    }

    const nlIdx = normalized.indexOf('\n', pos);
    const lineEnd = nlIdx === -1 ? normalized.length : nlIdx;

    // If a protected span starts mid-line, include the whole span in this block
    if (activeSpan && activeSpan.start >= pos && activeSpan.start < lineEnd) {
      const spanLineEnd = normalized.indexOf('\n', activeSpan.end);
      const endPos = spanLineEnd === -1 ? normalized.length : spanLineEnd;
      const chunk = normalized.slice(pos, endPos);
      flushExtraBlanks();
      blocks.push(chunk);
      hasEmittedContent = true;
      if (spanLineEnd === -1) break;
      pos = spanLineEnd + 1;
      continue;
    }

    const line = normalized.slice(pos, lineEnd);
    if (line === '') {
      blankCount += 1;
    } else {
      flushExtraBlanks();
      blocks.push(line);
      hasEmittedContent = true;
    }

    if (nlIdx === -1) break;
    pos = nlIdx + 1;
  }

  if (blocks.length === 0) {
    return [''];
  }
  return blocks;
}

export function normalizeDocumentLineBlocks(doc: CarnetDocument): CarnetDocument {
  let changed = false;
  const nextBlocks: CarnetBlock[] = [];

  for (const block of doc.blocks) {
    if (block.type !== 'markdown' || !block.content.includes('\n')) {
      nextBlocks.push(block);
      continue;
    }
    const parts = splitMarkdownIntoBlockContents(block.content);
    if (parts.length <= 1) {
      if (parts[0] !== block.content) {
        changed = true;
        nextBlocks.push({ ...block, content: parts[0] ?? '' });
      } else {
        nextBlocks.push(block);
      }
      continue;
    }

    changed = true;
    parts.forEach((part, idx) => {
      if (idx === 0) {
        nextBlocks.push({
          ...block,
          content: part,
        });
      } else {
        nextBlocks.push({
          ...block,
          id: `${block.id}_ln${idx}`,
          type: 'markdown',
          stageTag: block.stageTag,
          textAlign: block.textAlign,
          textColor: block.textColor,
          isSolutionOverride: block.isSolutionOverride,
          anchorSegmentIdx: block.anchorSegmentIdx,
          content: part,
        });
      }
    });
  }

  return changed ? { ...doc, blocks: nextBlocks } : doc;
}
