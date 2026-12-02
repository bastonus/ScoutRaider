import { parseMarkdownCipherOccurrences } from '../components/editor/MarkdownCipherRenderer';
import type { ImplementedModuleId } from './ModuleEngine';
import type {
  InlineFormatAction,
  SelectionFormatState,
  TextTypeTransform,
} from '../components/ui/ContextMenuLibrary';

export interface TouchedBlockSlice {
  blockId: string;
  blockType: string;
  mdStart: number;
  mdEnd: number;
  hasPlainSelection: boolean;
  touchedOccIndices: number[];
  isWholeBlockSelected: boolean;
}

export interface VisibleCharEntry {
  rawIndex: number;
  ch: string;
}

/**
 * Checks whether `range` strictly overlaps `el` (zero-width boundary touches return false).
 */
export function doesRangeOverlapElement(range: Range, el: Element): boolean {
  try {
    const elStart = document.createRange();
    elStart.selectNode(el);
    elStart.collapse(true);

    const elEnd = document.createRange();
    elEnd.selectNode(el);
    elEnd.collapse(false);

    // range.end > elStart AND range.start < elEnd
    return (
      range.compareBoundaryPoints(Range.END_TO_END, elStart) > 0 &&
      range.compareBoundaryPoints(Range.START_TO_START, elEnd) < 0
    );
  } catch {
    return false;
  }
}

export function clipRangeToElement(range: Range, el: Element): Range | null {
  if (!doesRangeOverlapElement(range, el)) return null;
  try {
    const sub = range.cloneRange();
    const elContentsStart = document.createRange();
    elContentsStart.selectNodeContents(el);
    elContentsStart.collapse(true);

    const elContentsEnd = document.createRange();
    elContentsEnd.selectNodeContents(el);
    elContentsEnd.collapse(false);

    if (sub.compareBoundaryPoints(Range.START_TO_START, elContentsStart) < 0) {
      sub.setStart(elContentsStart.startContainer, elContentsStart.startOffset);
    }
    if (sub.compareBoundaryPoints(Range.END_TO_END, elContentsEnd) > 0) {
      sub.setEnd(elContentsEnd.endContainer, elContentsEnd.endOffset);
    }
    return sub;
  } catch {
    return null;
  }
}

function countNonWs(str: string): number {
  let count = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    // Ignore zero-width space \u200B and standard whitespace
    if (code === 0x200b || /\s/.test(str[i])) continue;
    count++;
  }
  return count;
}

function nthNonWsDomOffset(str: string, nth: number): number {
  if (nth <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code === 0x200b || /\s/.test(str[i])) continue;
    seen++;
    if (seen === nth) return i + 1;
  }
  return str.length;
}

function firstNonWsDomOffset(str: string): number {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code !== 0x200b && !/\s/.test(str[i])) return i;
  }
  return 0;
}

/**
 * Builds a character map of visible non-whitespace characters in raw `markdown`,
 * skipping cipher tag occurrences (`[tag]...[/tag]`, `<tag>...</tag>`, fenced cipher blocks)
 * and markdown syntax tokens (`# `, `- `, `> `, `**`, `*`, `__`, `~~`, `` ` ``, `<u>`, `</u>`).
 */
export function buildMarkdownVisibleCharMap(markdown: string): VisibleCharEntry[] {
  const occs = parseMarkdownCipherOccurrences(markdown);
  const chars: VisibleCharEntry[] = [];

  let i = 0;
  let occPtr = 0;
  let atLineStart = true;
  let inPlainCodeFence = false;

  while (i < markdown.length) {
    while (occPtr < occs.length && occs[occPtr].end <= i) {
      occPtr++;
    }
    if (occPtr < occs.length && i === occs[occPtr].start) {
      const jumped = markdown.slice(occs[occPtr].start, occs[occPtr].end);
      atLineStart = jumped.endsWith('\n');
      i = occs[occPtr].end;
      occPtr++;
      continue;
    }

    if (atLineStart) {
      const restOfLine = markdown.slice(i);
      const nlIdx = restOfLine.indexOf('\n');
      const lineStr = nlIdx >= 0 ? restOfLine.slice(0, nlIdx) : restOfLine;

      if (/^```/.test(lineStr)) {
        inPlainCodeFence = !inPlainCodeFence;
        i += lineStr.length;
        atLineStart = false;
        continue;
      }

      if (!inPlainCodeFence) {
        if (/^---+\s*$/.test(lineStr) || /^\*\*\*+\s*$/.test(lineStr)) {
          i += lineStr.length;
          atLineStart = false;
          continue;
        }
        const prefixMatch = lineStr.match(/^(?:#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+|\d+\.[ \t]+)/);
        if (prefixMatch) {
          i += prefixMatch[0].length;
          atLineStart = false;
          continue;
        }
      }
      atLineStart = false;
    }

    const ch = markdown[i];
    if (ch === '\n') {
      atLineStart = true;
      i++;
      continue;
    }

    if (!inPlainCodeFence) {
      // Escaped char: skip backslash, emit next char if non-ws
      if (ch === '\\' && i + 1 < markdown.length && !/\s/.test(markdown[i + 1])) {
        chars.push({ rawIndex: i + 1, ch: markdown[i + 1] });
        i += 2;
        continue;
      }

      const slice2 = markdown.slice(i, i + 2);
      if (slice2 === '**' || slice2 === '__' || slice2 === '~~') {
        i += 2;
        continue;
      }
      if (ch === '*' || ch === '_' || ch === '`') {
        i += 1;
        continue;
      }
      const lower3 = markdown.slice(i, i + 3).toLowerCase();
      if (lower3 === '<u>') {
        i += 3;
        continue;
      }
      const lower4 = markdown.slice(i, i + 4).toLowerCase();
      if (lower4 === '</u>') {
        i += 4;
        continue;
      }
      // Markdown link [label](url): skip `[` and `](url)`, keep label visible
      if (ch === '[') {
        const linkMatch = markdown.slice(i).match(/^\[([^\]\n]+)\]\(([^)\n]+)\)/);
        if (linkMatch) {
          const labelStart = i + 1;
          for (let k = 0; k < linkMatch[1].length; k++) {
            const lc = linkMatch[1][k];
            if (!/\s/.test(lc)) {
              chars.push({ rawIndex: labelStart + k, ch: lc });
            }
          }
          i += linkMatch[0].length;
          continue;
        }
      }
    }

    if (!/\s/.test(ch)) {
      chars.push({ rawIndex: i, ch });
    }
    i++;
  }

  return chars;
}

export function extractRenderedBlockSlice(
  contentEl: HTMLElement,
  range: Range,
  markdown: string,
  blockId: string,
  blockType: string,
): TouchedBlockSlice {
  const sub = clipRangeToElement(range, contentEl);
  if (!sub) {
    return {
      blockId,
      blockType,
      mdStart: 0,
      mdEnd: 0,
      hasPlainSelection: false,
      touchedOccIndices: [],
      isWholeBlockSelected: false,
    };
  }

  // 1. Collect touched cipher occurrences inside contentEl
  const touchedOccSet = new Set<number>();
  const occEls = Array.from(
    contentEl.querySelectorAll<HTMLElement>('[data-cipher-occ], [data-cipher-node="true"]'),
  );
  occEls.forEach((el, domIdx) => {
    if (!doesRangeOverlapElement(sub, el)) return;
    const rawAttr = el.getAttribute('data-cipher-occ');
    if (rawAttr !== null && !Number.isNaN(Number(rawAttr))) {
      touchedOccSet.add(Number(rawAttr));
    } else {
      touchedOccSet.add(domIdx);
    }
  });
  const touchedOccIndices = Array.from(touchedOccSet).sort((a, b) => a - b);

  if (blockType !== 'markdown') {
    return {
      blockId,
      blockType,
      mdStart: 0,
      mdEnd: 0,
      hasPlainSelection: false,
      touchedOccIndices,
      isWholeBlockSelected: true,
    };
  }

  // 2. Count visible non-whitespace characters before/inside/after `sub`, skipping cipher nodes
  let preNonWs = 0;
  let selNonWs = 0;
  let postNonWs = 0;

  const walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const tn = node as Text;
    const pEl = tn.parentElement;
    if (pEl?.closest('[data-cipher-occ], [data-cipher-node="true"], .sr-block-edit-toolbar')) {
      continue;
    }
    const text = tn.data;
    if (!text) continue;

    if (tn === sub.startContainer && tn === sub.endContainer) {
      preNonWs += countNonWs(text.slice(0, sub.startOffset));
      selNonWs += countNonWs(text.slice(sub.startOffset, sub.endOffset));
      postNonWs += countNonWs(text.slice(sub.endOffset));
    } else if (tn === sub.startContainer) {
      preNonWs += countNonWs(text.slice(0, sub.startOffset));
      selNonWs += countNonWs(text.slice(sub.startOffset));
    } else if (tn === sub.endContainer) {
      selNonWs += countNonWs(text.slice(0, sub.endOffset));
      postNonWs += countNonWs(text.slice(sub.endOffset));
    } else {
      try {
        const cmp = sub.comparePoint(tn, 0);
        if (cmp < 0) {
          preNonWs += countNonWs(text);
        } else if (cmp === 0) {
          selNonWs += countNonWs(text);
        } else {
          postNonWs += countNonWs(text);
        }
      } catch {
        // Ignore detached node comparisons
      }
    }
  }

  const charMap = buildMarkdownVisibleCharMap(markdown);
  const totalOccs = parseMarkdownCipherOccurrences(markdown).length;

  let mdStart = 0;
  let mdEnd = 0;
  const hasPlainSelection = selNonWs > 0 && charMap.length > 0;

  if (hasPlainSelection) {
    const startIdx = Math.max(0, Math.min(preNonWs, charMap.length - 1));
    const endIdx = Math.max(startIdx, Math.min(preNonWs + selNonWs - 1, charMap.length - 1));
    mdStart = charMap[startIdx].rawIndex;
    mdEnd = charMap[endIdx].rawIndex + 1;
  } else if (charMap.length > 0 && preNonWs < charMap.length) {
    mdStart = charMap[preNonWs].rawIndex;
    mdEnd = mdStart;
  } else {
    mdStart = markdown.length;
    mdEnd = markdown.length;
  }

  const allPlainCovered =
    charMap.length === 0 ? true : preNonWs === 0 && postNonWs === 0 && selNonWs > 0;
  const allOccsCovered = totalOccs === 0 || touchedOccIndices.length >= totalOccs;
  const isWholeBlockSelected =
    (allPlainCovered && allOccsCovered) ||
    (markdown.trim() === '' && doesRangeOverlapElement(range, contentEl));

  return {
    blockId,
    blockType,
    mdStart,
    mdEnd,
    hasPlainSelection,
    touchedOccIndices,
    isWholeBlockSelected,
  };
}

function isWrappedByMarker(
  str: string,
  start: number,
  end: number,
  open: string,
  close: string,
): { wrapped: boolean; outerStart: number; outerEnd: number } {
  if (
    start >= open.length &&
    end + close.length <= str.length &&
    str.slice(start - open.length, start) === open &&
    str.slice(end, end + close.length) === close
  ) {
    return {
      wrapped: true,
      outerStart: start - open.length,
      outerEnd: end + close.length,
    };
  }
  const inner = str.slice(start, end);
  if (
    inner.length > open.length + close.length &&
    inner.startsWith(open) &&
    inner.endsWith(close)
  ) {
    return {
      wrapped: true,
      outerStart: start,
      outerEnd: end,
    };
  }
  return { wrapped: false, outerStart: start, outerEnd: end };
}

export function detectMarkdownSelectionFormatState(
  markdown: string,
  mdStart: number,
  mdEnd: number,
): SelectionFormatState {
  const lineStart = markdown.lastIndexOf('\n', Math.max(0, mdStart - 1)) + 1;
  const lineEndRaw = markdown.indexOf('\n', mdStart);
  const line = markdown.slice(lineStart, lineEndRaw >= 0 ? lineEndRaw : markdown.length);

  let blockType: TextTypeTransform = 'paragraph';
  if (/^```/.test(markdown.trim())) blockType = 'codeblock';
  else if (/^#\s+/.test(line)) blockType = 'h1';
  else if (/^##\s+/.test(line)) blockType = 'h2';
  else if (/^###\s+/.test(line)) blockType = 'h3';
  else if (/^[-*+]\s+/.test(line)) blockType = 'bullet';
  else if (/^>\s+/.test(line)) blockType = 'quote';

  const hasSpan = mdEnd > mdStart;
  const bold = hasSpan
    ? isWrappedByMarker(markdown, mdStart, mdEnd, '**', '**').wrapped ||
      isWrappedByMarker(markdown, mdStart, mdEnd, '__', '__').wrapped
    : false;
  const italic = hasSpan
    ? !bold && isWrappedByMarker(markdown, mdStart, mdEnd, '*', '*').wrapped
    : false;
  const underline = hasSpan
    ? isWrappedByMarker(markdown, mdStart, mdEnd, '<u>', '</u>').wrapped
    : false;
  const code = hasSpan
    ? isWrappedByMarker(markdown, mdStart, mdEnd, '`', '`').wrapped
    : false;

  return { bold, italic, underline, code, blockType };
}

export function applyMarkdownBlockTypeTransform(
  markdown: string,
  mdStart: number,
  mdEnd: number,
  targetType: TextTypeTransform,
): { nextContent: string; nextMdStart: number; nextMdEnd: number } {
  if (targetType === 'codeblock') {
    const trimmed = markdown.trim();
    if (/^```[^\n]*\n[\s\S]*\n```$/.test(trimmed)) {
      const inner = trimmed.replace(/^```[^\n]*\n/, '').replace(/\n```$/, '');
      return {
        nextContent: inner,
        nextMdStart: 0,
        nextMdEnd: inner.length,
      };
    }
    const wrapped = `\`\`\`\n${markdown}\n\`\`\``;
    return {
      nextContent: wrapped,
      nextMdStart: 4,
      nextMdEnd: 4 + markdown.length,
    };
  }

  const lines = markdown.split('\n');
  let offset = 0;
  const touchedLines = new Set<number>();

  lines.forEach((line, idx) => {
    const lStart = offset;
    const lEnd = offset + line.length;
    const overlaps =
      mdEnd > mdStart
        ? lStart < mdEnd && lEnd >= mdStart
        : mdStart >= lStart && mdStart <= lEnd;
    if (overlaps) touchedLines.add(idx);
    offset = lEnd + 1;
  });

  if (touchedLines.size === 0 && lines.length > 0) {
    touchedLines.add(0);
  }

  const prefixMap: Record<Exclude<TextTypeTransform, 'paragraph' | 'codeblock'>, string> = {
    h1: '# ',
    h2: '## ',
    h3: '### ',
    bullet: '- ',
    quote: '> ',
  };

  const targetPrefix = targetType === 'paragraph' ? '' : prefixMap[targetType];
  const allAlreadyHave =
    targetType !== 'paragraph' &&
    Array.from(touchedLines).every((idx) => lines[idx].startsWith(targetPrefix));

  const nextLines = lines.map((line, idx) => {
    if (!touchedLines.has(idx)) return line;
    const stripped = line.replace(/^(?:#{1,6}|[-*+]|\d+\.|>)\s+/, '');
    if (targetType === 'paragraph' || allAlreadyHave) {
      return stripped;
    }
    return `${targetPrefix}${stripped}`;
  });

  const nextContent = nextLines.join('\n');
  // Shift mdStart/mdEnd conservatively based on first line delta
  const charMapBefore = buildMarkdownVisibleCharMap(markdown);
  const charMapAfter = buildMarkdownVisibleCharMap(nextContent);
  if (mdEnd > mdStart && charMapBefore.length > 0 && charMapAfter.length === charMapBefore.length) {
    const preCount = charMapBefore.filter((c) => c.rawIndex < mdStart).length;
    const selCount = charMapBefore.filter(
      (c) => c.rawIndex >= mdStart && c.rawIndex < mdEnd,
    ).length;
    if (selCount > 0 && preCount < charMapAfter.length) {
      const s = charMapAfter[preCount].rawIndex;
      const e = charMapAfter[Math.min(charMapAfter.length - 1, preCount + selCount - 1)].rawIndex + 1;
      return { nextContent, nextMdStart: s, nextMdEnd: e };
    }
  }

  return { nextContent, nextMdStart: 0, nextMdEnd: nextContent.length };
}

function getMarkerPair(action: InlineFormatAction): { open: string; close: string } {
  switch (action) {
    case 'bold':
      return { open: '**', close: '**' };
    case 'italic':
      return { open: '*', close: '*' };
    case 'underline':
      return { open: '<u>', close: '</u>' };
    case 'code':
      return { open: '`', close: '`' };
  }
}

export function applyMarkdownInlineFormatToSlice(
  markdown: string,
  mdStart: number,
  mdEnd: number,
  touchedOccIndices: number[],
  action: InlineFormatAction,
): { nextContent: string; nextMdStart: number; nextMdEnd: number } {
  const { open, close } = getMarkerPair(action);

  // Case 1: Inline plain text slice selected
  if (mdEnd > mdStart) {
    let s = mdStart;
    let e = mdEnd;
    while (s < e && /\s/.test(markdown[s])) s++;
    while (e > s && /\s/.test(markdown[e - 1])) e--;
    if (e <= s) return { nextContent: markdown, nextMdStart: mdStart, nextMdEnd: mdEnd };

    // Avoid toggling ** when only * italic wraps, or * when ** wraps
    const check = isWrappedByMarker(markdown, s, e, open, close);
    const isItalicTrapOnBold =
      action === 'italic' &&
      isWrappedByMarker(markdown, s, e, '**', '**').wrapped &&
      !isWrappedByMarker(markdown, s, e, '***', '***').wrapped;

    if (check.wrapped && !isItalicTrapOnBold) {
      const inner = markdown.slice(check.outerStart + open.length, check.outerEnd - close.length);
      const nextContent =
        markdown.slice(0, check.outerStart) + inner + markdown.slice(check.outerEnd);
      return {
        nextContent,
        nextMdStart: check.outerStart,
        nextMdEnd: check.outerStart + inner.length,
      };
    }

    const segment = markdown.slice(s, e);
    // If multi-line, wrap each non-empty line independently (strip block prefix on line starts)
    if (segment.includes('\n')) {
      const wrappedSeg = segment
        .split('\n')
        .map((part) => {
          const m = part.match(/^((?:#{1,6}|[-*+]|\d+\.|>)\s+)?([\s\S]*)$/);
          const pfx = m?.[1] ?? '';
          const body = m?.[2] ?? part;
          if (!body.trim()) return part;
          return `${pfx}${open}${body.trim()}${close}`;
        })
        .join('\n');
      const nextContent = markdown.slice(0, s) + wrappedSeg + markdown.slice(e);
      return {
        nextContent,
        nextMdStart: s,
        nextMdEnd: s + wrappedSeg.length,
      };
    }

    const nextContent = markdown.slice(0, s) + open + segment + close + markdown.slice(e);
    return {
      nextContent,
      nextMdStart: s + open.length,
      nextMdEnd: s + open.length + segment.length,
    };
  }

  // Case 2: Only cipher occurrence(s) selected inside block
  if (touchedOccIndices.length > 0) {
    const occs = parseMarkdownCipherOccurrences(markdown);
    const first = occs[touchedOccIndices[0]];
    const last = occs[touchedOccIndices[touchedOccIndices.length - 1]];
    if (first && last) {
      const s = first.start;
      const e = last.end;
      const check = isWrappedByMarker(markdown, s, e, open, close);
      if (check.wrapped) {
        const inner = markdown.slice(check.outerStart + open.length, check.outerEnd - close.length);
        return {
          nextContent: markdown.slice(0, check.outerStart) + inner + markdown.slice(check.outerEnd),
          nextMdStart: check.outerStart,
          nextMdEnd: check.outerStart,
        };
      }
      const wrapped = `${open}${markdown.slice(s, e)}${close}`;
      return {
        nextContent: markdown.slice(0, s) + wrapped + markdown.slice(e),
        nextMdStart: s,
        nextMdEnd: s,
      };
    }
  }

  return { nextContent: markdown, nextMdStart: mdStart, nextMdEnd: mdEnd };
}

export function wrapMarkdownSliceWithCipher(
  markdown: string,
  mdStart: number,
  mdEnd: number,
  touchedOccIndices: number[],
  moduleId: ImplementedModuleId,
): { nextContent: string; nextMdStart: number; nextMdEnd: number; nextOccIndices: number[] } {
  const attr = moduleId === 'vigenere' ? ' key="MOUSTACHE"' : '';

  if (mdEnd > mdStart) {
    let s = mdStart;
    let e = mdEnd;
    while (s < e && /\s/.test(markdown[s])) s++;
    while (e > s && /\s/.test(markdown[e - 1])) e--;
    const occs = parseMarkdownCipherOccurrences(markdown);
    const overlapsOcc = occs.some((o) => o.start < e && o.end > s);
    if (!overlapsOcc && e > s) {
      const inner = markdown.slice(s, e).replace(/\*\*|__|~~|`|<\/?u>/gi, '');
      const snippet = `[${moduleId}${attr}]${inner}[/${moduleId}]`;
      const nextContent = markdown.slice(0, s) + snippet + markdown.slice(e);
      const nextOccIdx = parseMarkdownCipherOccurrences(markdown.slice(0, s)).length;
      return {
        nextContent,
        nextMdStart: s,
        nextMdEnd: s,
        nextOccIndices: [nextOccIdx],
      };
    }
  }

  if (touchedOccIndices.length > 0) {
    const occs = parseMarkdownCipherOccurrences(markdown);
    const set = new Set(touchedOccIndices);
    let next = '';
    let cursor = 0;
    for (const occ of occs) {
      if (occ.start > cursor) next += markdown.slice(cursor, occ.start);
      if (set.has(occ.index)) {
        const inner = occ.kind === 'fence' ? occ.inner.replace(/\n$/, '') : occ.inner;
        if (occ.kind === 'fence') {
          next += `\`\`\`${moduleId}${attr}\n${inner}\n\`\`\``;
        } else {
          next += `[${moduleId}${attr}]${inner}[/${moduleId}]`;
        }
      } else {
        next += markdown.slice(occ.start, occ.end);
      }
      cursor = occ.end;
    }
    if (cursor < markdown.length) next += markdown.slice(cursor);
    return {
      nextContent: next,
      nextMdStart: mdStart,
      nextMdEnd: mdEnd,
      nextOccIndices: touchedOccIndices,
    };
  }

  return { nextContent: markdown, nextMdStart: mdStart, nextMdEnd: mdEnd, nextOccIndices: [] };
}

function expandForEmptyMarkers(text: string, start: number, end: number): [number, number] {
  let s = start;
  let e = end;
  let changed = true;
  while (changed) {
    changed = false;
    const pairs: Array<[string, string]> = [
      ['**', '**'],
      ['__', '__'],
      ['~~', '~~'],
      ['<u>', '</u>'],
      ['*', '*'],
      ['_', '_'],
      ['`', '`'],
    ];
    for (const [open, close] of pairs) {
      if (
        s >= open.length &&
        e + close.length <= text.length &&
        text.slice(s - open.length, s) === open &&
        text.slice(e, e + close.length) === close
      ) {
        s -= open.length;
        e += close.length;
        changed = true;
        break;
      }
    }
  }
  return [s, e];
}

/**
 * Deletes both touched cipher occurrences (even if only half-selected) AND the
 * plain-text slice `[mdStart, mdEnd]` from `markdown`.
 * Returns `null` when the remaining block has no visible content left (so the block can be removed).
 */
export function deleteMarkdownSliceAndCiphers(
  markdown: string,
  mdStart: number,
  mdEnd: number,
  touchedOccIndices: number[],
): string | null {
  const occs = parseMarkdownCipherOccurrences(markdown);
  const rangesToDelete: Array<[number, number]> = [];

  for (const occIdx of touchedOccIndices) {
    const occ = occs[occIdx];
    if (occ) {
      const [s, e] = expandForEmptyMarkers(markdown, occ.start, occ.end);
      rangesToDelete.push([s, e]);
    }
  }

  if (mdEnd > mdStart) {
    const [s, e] = expandForEmptyMarkers(markdown, mdStart, mdEnd);
    rangesToDelete.push([s, e]);
  }

  if (rangesToDelete.length === 0) {
    return markdown;
  }

  // Merge overlapping or adjacent deletion intervals
  rangesToDelete.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const r of rangesToDelete) {
    if (merged.length === 0 || r[0] > merged[merged.length - 1][1]) {
      merged.push([...r]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], r[1]);
    }
  }

  let out = '';
  let cursor = 0;
  for (const [s, e] of merged) {
    if (s > cursor) out += markdown.slice(cursor, s);
    cursor = e;
  }
  if (cursor < markdown.length) out += markdown.slice(cursor);

  // Clean double spaces or leading/trailing spaces on lines left around cuts
  out = out
    .split('\n')
    .map((line) => line.replace(/ {2,}/g, ' ').replace(/^((?:#{1,6}|[-*+]|\d+\.|>)\s+)? +/, '$1').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // If only an empty block prefix remains (e.g., "##" or "-" or ">"), consider block empty
  const withoutPrefixes = out.replace(/^(?:#{1,6}|[-*+]|\d+\.|>)\s*/gm, '').trim();
  if (!withoutPrefixes) {
    return null;
  }

  return out;
}

/**
 * Restores browser DOM Selection across one or more updated blocks after a toolbar format click
 * so users can chain H1 -> Bold -> Center on the exact same multi-block selection.
 */
export function restoreDomSelectionFromSpecs(
  specs: Array<{
    contentEl: HTMLElement;
    markdown: string;
    mdStart: number;
    mdEnd: number;
    touchedOccIndices: number[];
  }>,
): void {
  if (specs.length === 0 || typeof window === 'undefined') return;
  const sel = window.getSelection();
  if (!sel) return;

  const findPoint = (
    spec: (typeof specs)[number],
    edge: 'start' | 'end',
  ): { node: Node; offset: number } | null => {
    const { contentEl, markdown, mdStart, mdEnd, touchedOccIndices } = spec;

    if (mdEnd > mdStart) {
      const charMap = buildMarkdownVisibleCharMap(markdown);
      const preNonWs = charMap.filter((c) => c.rawIndex < mdStart).length;
      const selNonWs = charMap.filter(
        (c) => c.rawIndex >= mdStart && c.rawIndex < mdEnd,
      ).length;
      if (selNonWs > 0) {
        const targetNth = edge === 'start' ? preNonWs + 1 : preNonWs + selNonWs;
        let seen = 0;
        const walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT);
        let tn: Node | null;
        while ((tn = walker.nextNode())) {
          const t = tn as Text;
          if (t.parentElement?.closest('[data-cipher-occ], [data-cipher-node="true"]')) {
            continue;
          }
          const c = countNonWs(t.data);
          if (c === 0) continue;
          if (seen + c >= targetNth) {
            const localNth = targetNth - seen;
            if (edge === 'start') {
              const prevEnd = nthNonWsDomOffset(t.data, localNth - 1);
              const relFirst = firstNonWsDomOffset(t.data.slice(prevEnd));
              return { node: t, offset: prevEnd + relFirst };
            }
            return { node: t, offset: nthNonWsDomOffset(t.data, localNth) };
          }
          seen += c;
        }
      }
    }

    if (touchedOccIndices.length > 0) {
      const idx =
        edge === 'start'
          ? touchedOccIndices[0]
          : touchedOccIndices[touchedOccIndices.length - 1];
      const occEl = contentEl.querySelector<HTMLElement>(`[data-cipher-occ="${idx}"]`);
      if (occEl && occEl.parentNode) {
        const parent = occEl.parentNode;
        const childIdx = Array.prototype.indexOf.call(parent.childNodes, occEl);
        if (childIdx >= 0) {
          return { node: parent, offset: edge === 'start' ? childIdx : childIdx + 1 };
        }
      }
    }

    return {
      node: contentEl,
      offset: edge === 'start' ? 0 : contentEl.childNodes.length,
    };
  };

  const firstSpec = specs[0];
  const lastSpec = specs[specs.length - 1];
  const startPt = findPoint(firstSpec, 'start');
  const endPt = findPoint(lastSpec, 'end');
  if (!startPt || !endPt) return;

  try {
    const r = document.createRange();
    r.setStart(startPt.node, startPt.offset);
    r.setEnd(endPt.node, endPt.offset);
    sel.removeAllRanges();
    sel.addRange(r);
  } catch {
    // Ignore stale DOM range errors
  }
}
