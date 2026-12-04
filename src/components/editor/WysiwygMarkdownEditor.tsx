import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
  BookOpen,
  Code2,
  Compass,
  CornerDownLeft,
  FolderGit2,
  Heading1,
  Heading2,
  Heading3,
  KeyRound,
  List,
  ListOrdered,
  Minus,
  Quote,
  Type,
} from 'lucide-react';
import type { CarnetViewMode } from '../../logic/carnetTypes';
import {
  MODULE_INFO_MAP,
  insertCipherIntoStack,
  normalizeCipherStackOrdering,
  type CipherStackStepInput,
  type EncodeOptions,
  type ImplementedModuleId,
} from '../../logic/ModuleEngine';
import {
  SrSolutionTooltip,
  type HoverSolutionState,
  type InlineFormatAction,
  type SelectionFormatState,
  type TextTypeTransform,
} from '../ui/ContextMenuLibrary';
import {
  CIPHER_TAGS,
  CIPHER_TAG_SET,
  buildOccurrenceAttrPatch,
  getOccurrenceStack,
  occurrenceToSettingsValues,
  parseAttrMap,
  parseCipherOptions,
  parseMarkdownCipherOccurrences,
  resolveTagModuleId,
  serializeAttrMap,
  serializeCipherStackAttr,
} from './MarkdownCipherRenderer';
import { CipherEncodedOutput } from './UnifiedCipherEditor';
import CipherEditPopup from './CipherEditPopup';
import { downloadSvgString, extractCipherSvg } from './VisualBlockEditors';
import type { CodeExportTarget } from '../../logic/codeExport';
import {
  buildSlashMenuItems,
  type SlashInsertAction,
  type SlashMenuItem,
} from './SlashPalette';
import { splitMarkdownIntoBlockContents } from '../../logic/blockSplit';

export interface WysiwygMarkdownEditorHandle {
  applyInlineFormat: (action: InlineFormatAction) => void;
  applyBlockType: (type: TextTypeTransform) => void;
  wrapSelectionCipher: (moduleId: ImplementedModuleId) => void;
  unwrapSelectionCipher: () => void;
  toggleSelectionCipherSolution: () => void;
  hasSelection: () => boolean;
  focusEditor: (options?: FocusOptions) => void;
}

interface WysiwygMarkdownEditorProps {
  blockId: string;
  content: string;
  viewMode: Exclude<CarnetViewMode, 'raw'>;
  blockSolutionOverride?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  initialActiveOccIndex?: number | null;
  initialCaretEdge?: 'start' | 'end';
  initialCaretFromEnd?: number | null;
  installedModuleIds?: ImplementedModuleId[];
  onChangeContent: (nextContent: string) => void;
  onSplitBlock?: (beforeMd: string, extraBlocksMd: string[]) => void;
  onBackspaceAtStart?: (currentMd: string) => void;
  onOpenCipherMenu: (info: { occIndex: number; x: number; y: number }) => void;
  onStopEdit: () => void;
  onSlashSpecialBlock?: (action: SlashInsertAction, replaceCurrentIfEmpty: boolean) => void;
  onInsertPageBreak?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onSelectionBubble: (
    pos: { x: number; y: number } | null,
    formatState?: SelectionFormatState,
  ) => void;
  onRequestExport?: (target: CodeExportTarget) => void;
}

interface ChipMeta {
  id: string;
  occIndex: number;
  el: HTMLElement;
  kind: 'bb' | 'xml' | 'fence';
  tag: string;
  moduleId: ImplementedModuleId;
  optionsStr: string;
  clear: string;
}

interface CipherSuggestItem {
  tag: string;
  moduleId: ImplementedModuleId;
  label: string;
  defaultOpts: string;
}

interface TagSuggestState {
  query: string;
  matches: CipherSuggestItem[];
  activeIdx: number;
  rect: { left: number; right: number; top: number; bottom: number };
  textNode: Text;
  replaceStart: number;
  replaceEnd: number;
}

const CIPHER_SUGGEST_ITEMS: CipherSuggestItem[] = (() => {
  const out: CipherSuggestItem[] = [];
  const seen = new Set<string>();
  for (const tag of CIPHER_TAGS) {
    if (seen.has(tag)) continue;
    seen.add(tag);
    const modId = resolveTagModuleId(tag);
    const info = MODULE_INFO_MAP[modId];
    if (!info) continue;
    out.push({
      tag,
      moduleId: modId,
      label: info.label,
      defaultOpts: modId === 'vigenere' ? 'key="MOUSTACHE"' : '',
    });
  }
  return out;
})();

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

let globalChipCounter = 0;
function nextChipId(): string {
  globalChipCounter += 1;
  return `wchip_${globalChipCounter}_${Date.now().toString(36)}`;
}

function createCipherMountHtml(
  chipId: string,
  kind: 'bb' | 'xml' | 'fence',
  tag: string,
  opts: string,
  clear: string,
): string {
  const normalizedKind = kind === 'xml' ? 'xml' : 'bb';
  return `<span contenteditable="false" class="sr-wysiwyg-cipher-mount" data-cipher-node="true" data-chip-id="${escapeHtml(chipId)}" data-kind="${normalizedKind}" data-tag="${escapeHtml(tag)}" data-opts="${escapeHtml(opts)}" data-clear="${escapeHtml(clear)}"></span>`;
}

function markdownToEditorHtml(raw: string): string {
  if (!raw || !raw.trim()) {
    return '<p><br></p>';
  }

  const occs = parseMarkdownCipherOccurrences(raw);
  const slotMap = new Map<string, string>();
  const codeBlockMap = new Map<string, string>();

  let out = '';
  let cursor = 0;
  let counter = 0;

  for (const occ of occs) {
    if (occ.start > cursor) {
      out += raw.slice(cursor, occ.start);
    }
    const chipId = nextChipId();
    const clear = occ.kind === 'fence' ? occ.inner.replace(/\n$/, '') : occ.inner;
    const slotToken = `SRWCHIPX${counter++}END`;
    slotMap.set(
      slotToken,
      createCipherMountHtml(chipId, occ.kind, occ.tag, occ.optionsStr, clear),
    );
    out += occ.kind === 'fence' ? `\n\n${slotToken}\n\n` : slotToken;
    cursor = occ.end;
  }
  if (cursor < raw.length) {
    out += raw.slice(cursor);
  }

  // Protect plain markdown codeblocks so extra blank lines inside them remain untouched
  out = out.replace(/```([^\n`]*)\n([\s\S]*?)```/g, (_match, _lang, code) => {
    const token = `SRWCODEBX${counter++}END`;
    codeBlockMap.set(token, `<pre><code>${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`);
    return token;
  });

  // Preserve extra blank lines (3+ newlines outside codeblocks/ciphers)
  out = out.replace(/\n\n(\n+)/g, (_m, extra: string) => {
    const blanks = Array.from({ length: extra.length }, () => 'SRBLANKLINEEND').join('\n\n');
    return `\n\n${blanks}\n\n`;
  });

  let parsed = marked.parse(out, { breaks: true, gfm: true }) as string;
  parsed = parsed.replace(/<p>SRBLANKLINEEND<\/p>/g, '<p><br></p>');
  parsed = parsed.replace(/SRBLANKLINEEND/g, '<br>');

  codeBlockMap.forEach((html, token) => {
    parsed = parsed.replace(new RegExp(escapeRegExp(token), 'g'), html);
  });
  slotMap.forEach((html, token) => {
    parsed = parsed.replace(new RegExp(escapeRegExp(token), 'g'), html);
  });

  const sanitized = DOMPurify.sanitize(parsed, {
    ALLOWED_TAGS: [
      'h1', 'h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'del',
      'ul', 'ol', 'li', 'blockquote', 'hr', 'pre', 'code', 'span', 'div', 'a',
    ],
    ALLOWED_ATTR: [
      'class', 'contenteditable', 'data-cipher-node', 'data-chip-id', 'data-kind',
      'data-tag', 'data-opts', 'data-clear', 'href', 'target', 'rel',
    ],
  });

  return sanitized.trim() ? sanitized : '<p><br></p>';
}

function serializeChipNode(el: HTMLElement): string {
  const kind = (el.dataset.kind || 'bb') as 'bb' | 'xml' | 'fence';
  const tag = el.dataset.tag || 'morse';
  const opts = (el.dataset.opts || '').trim();
  const clear = el.dataset.clear ?? '';
  if (kind === 'xml') {
    const open = opts ? `<${tag} ${opts}>` : `<${tag}>`;
    return `${open}${clear}</${tag}>`;
  }
  const open = opts ? `[${tag} ${opts}]` : `[${tag}]`;
  return `${open}${clear}[/${tag}]`;
}

function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '')
      .replace(/\u200B/g, '')
      .replace(/\u00A0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  if (el.dataset.ghost === 'true') return '';
  if (el.dataset.cipherNode === 'true') {
    return serializeChipNode(el);
  }

  const tag = el.tagName.toUpperCase();
  if (tag === 'BR') return '\n';

  let inner = '';
  el.childNodes.forEach((child) => {
    inner += serializeInlineNode(child);
  });

  if (tag === 'STRONG' || tag === 'B') {
    return inner ? `**${inner}**` : '';
  }
  if (tag === 'EM' || tag === 'I') {
    return inner ? `*${inner}*` : '';
  }
  if (tag === 'U') {
    return inner ? `<u>${inner}</u>` : '';
  }
  if (tag === 'DEL' || tag === 'S') {
    return inner ? `~~${inner}~~` : '';
  }
  if (tag === 'CODE') {
    return inner ? `\`${inner}\`` : '';
  }
  if (tag === 'A') {
    const href = el.getAttribute('href') || '';
    return href ? `[${inner}](${href})` : inner;
  }
  return inner;
}

function cleanTrailingBlockNewline(s: string): string {
  return s.replace(/\n$/, '');
}

function serializeBlockElement(el: HTMLElement): string {
  if (el.dataset.ghost === 'true') return '';
  if (el.dataset.cipherNode === 'true') {
    return serializeChipNode(el);
  }
  const tag = el.tagName.toUpperCase();
  if (tag === 'HR') return '---';
  if (tag === 'PRE') {
    const codeEl = (el.querySelector(':scope > code') as HTMLElement | null) || el;
    let codeInner = '';
    codeEl.childNodes.forEach((child) => {
      codeInner += serializeInlineNode(child);
    });
    const code = codeInner.replace(/\u200B/g, '').replace(/\n$/, '');
    return `\`\`\`\n${code}\n\`\`\``;
  }
  if (tag === 'UL') {
    const items: string[] = [];
    el.querySelectorAll(':scope > li').forEach((li) => {
      let line = '';
      li.childNodes.forEach((c) => {
        line += serializeInlineNode(c);
      });
      items.push(`* ${cleanTrailingBlockNewline(line)}`);
    });
    return items.join('\n');
  }
  if (tag === 'OL') {
    const items: string[] = [];
    let n = 1;
    el.querySelectorAll(':scope > li').forEach((li) => {
      let line = '';
      li.childNodes.forEach((c) => {
        line += serializeInlineNode(c);
      });
      items.push(`${n++}. ${cleanTrailingBlockNewline(line)}`);
    });
    return items.join('\n');
  }
  if (tag === 'BLOCKQUOTE') {
    const sub = serializeChildrenAsBlocks(el);
    return sub
      .split('\n')
      .map((l) => `> ${l}`)
      .join('\n');
  }

  let inline = '';
  el.childNodes.forEach((child) => {
    inline += serializeInlineNode(child);
  });
  inline = cleanTrailingBlockNewline(inline);

  if (tag === 'H1') return inline ? `# ${inline}` : '';
  if (tag === 'H2') return inline ? `## ${inline}` : '';
  if (tag === 'H3') return inline ? `### ${inline}` : '';
  if (tag === 'H4') return inline ? `#### ${inline}` : '';
  return inline;
}

function serializeChildrenAsBlocks(container: HTMLElement): string {
  const blocks: string[] = [];
  let inlineBuffer = '';

  const flushInline = () => {
    const trimmed = cleanTrailingBlockNewline(inlineBuffer);
    if (trimmed) blocks.push(trimmed);
    inlineBuffer = '';
  };

  container.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      inlineBuffer += serializeInlineNode(child);
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const el = child as HTMLElement;
    const tag = el.tagName.toUpperCase();
    const isBlockTag =
      ['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'BLOCKQUOTE', 'HR', 'PRE'].includes(tag) ||
      el.dataset.kind === 'fence';

    if (isBlockTag) {
      flushInline();
      const s = serializeBlockElement(el);
      if (s !== '' || (tag === 'P' && container.childElementCount > 1)) {
        blocks.push(s);
      }
    } else {
      inlineBuffer += serializeInlineNode(el);
    }
  });
  flushInline();

  let res = '';
  let pendingEmpty = 0;
  for (const b of blocks) {
    if (b === '') {
      if (res !== '') pendingEmpty += 1;
    } else {
      if (res !== '') {
        res += '\n'.repeat(2 + pendingEmpty);
      } else if (pendingEmpty > 0) {
        res += '\n'.repeat(pendingEmpty);
      }
      res += b;
      pendingEmpty = 0;
    }
  }
  return res;
}

function getBlockAncestor(node: Node | null, root: HTMLElement): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const tag = (cur as HTMLElement).tagName.toUpperCase();
      if (['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'LI', 'BLOCKQUOTE', 'PRE'].includes(tag)) {
        return cur as HTMLElement;
      }
    }
    cur = cur.parentNode;
  }
  return null;
}

function hasInlineTagInSelection(
  root: HTMLElement,
  sel: Selection | null,
  anchorEl: HTMLElement | null,
  focusEl: HTMLElement | null,
  selector: string,
  excludeInsidePre = false,
): boolean {
  const matchAnchor = anchorEl?.closest(selector) as HTMLElement | null;
  if (matchAnchor && root.contains(matchAnchor) && (!excludeInsidePre || !matchAnchor.closest('pre'))) {
    return true;
  }
  const matchFocus = focusEl?.closest(selector) as HTMLElement | null;
  if (matchFocus && root.contains(matchFocus) && (!excludeInsidePre || !matchFocus.closest('pre'))) {
    return true;
  }
  if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
    const range = sel.getRangeAt(0);
    if (root.contains(range.commonAncestorContainer)) {
      return Array.from(root.querySelectorAll(selector)).some((el) => {
        if (excludeInsidePre && el.closest('pre')) return false;
        try {
          return range.intersectsNode(el);
        } catch {
          return false;
        }
      });
    }
  }
  return false;
}

function findSingleCipherMountInRange(
  root: HTMLElement,
  range: Range | null,
): HTMLElement | null {
  if (!range || range.collapsed) return null;
  const mounts = Array.from(
    root.querySelectorAll<HTMLElement>('[data-cipher-node="true"]'),
  ).filter((el) => {
    try {
      return range.intersectsNode(el);
    } catch {
      return false;
    }
  });
  if (mounts.length !== 1) return null;
  const target = mounts[0];
  try {
    const clone = range.cloneContents();
    clone.querySelectorAll('[data-cipher-node="true"]').forEach((n) => n.remove());
    const remainingText = (clone.textContent || '').replace(/[\u200B\u00A0\s]/g, '');
    if (remainingText.length > 0) return null;
  } catch {
    return null;
  }
  return target;
}

function buildChipAttrsForStack(
  nextStack: CipherStackStepInput[],
  curOptsStr: string,
): { tag: ImplementedModuleId; optsStr: string } {
  const ordered = normalizeCipherStackOrdering(nextStack);
  const lastStep = ordered[ordered.length - 1];
  const curAttrs = parseAttrMap(curOptsStr);
  const lastOpts = (lastStep?.options ?? {}) as Record<string, string | number | boolean>;
  const attrPatch = buildOccurrenceAttrPatch(lastOpts);
  const nextAttrs: Record<string, string | number | boolean | undefined> = {};
  if (curAttrs.view) nextAttrs.view = curAttrs.view;
  if (curAttrs.guide) nextAttrs.guide = curAttrs.guide;
  if (curAttrs.showlabels) nextAttrs.showlabels = curAttrs.showlabels;
  if (curAttrs.complement) nextAttrs.complement = curAttrs.complement;
  for (const [k, v] of Object.entries(attrPatch)) {
    if (v === undefined || v === '') continue;
    nextAttrs[k.toLowerCase()] = v;
  }
  if (lastStep.moduleId === 'vigenere' && !nextAttrs.key) {
    nextAttrs.key = 'MOUSTACHE';
  }
  const serializedStack = serializeCipherStackAttr(ordered);
  if (serializedStack) {
    nextAttrs.stack = serializedStack;
  }
  return {
    tag: lastStep.moduleId,
    optsStr: serializeAttrMap(nextAttrs),
  };
}

function getSelectionFormatState(root: HTMLElement): SelectionFormatState {
  const sel = window.getSelection();
  const anchorEl =
    sel?.anchorNode?.nodeType === Node.ELEMENT_NODE
      ? (sel.anchorNode as HTMLElement)
      : sel?.anchorNode?.parentElement ?? null;
  const focusEl =
    sel?.focusNode?.nodeType === Node.ELEMENT_NODE
      ? (sel.focusNode as HTMLElement)
      : sel?.focusNode?.parentElement ?? null;

  const hasCodeIntersection = hasInlineTagInSelection(root, sel, anchorEl, focusEl, 'code', true);

  const enclosingPre = anchorEl?.closest('pre');
  const enclosingQuote = anchorEl?.closest('blockquote');
  const blockEl = sel?.anchorNode ? getBlockAncestor(sel.anchorNode, root) : null;
  const bTag = blockEl?.tagName.toUpperCase() || 'P';
  const blockType: TextTypeTransform =
    enclosingPre && root.contains(enclosingPre)
      ? 'codeblock'
      : enclosingQuote && root.contains(enclosingQuote)
        ? 'quote'
        : bTag === 'H1'
          ? 'h1'
          : bTag === 'H2'
            ? 'h2'
            : bTag === 'H3'
              ? 'h3'
              : bTag === 'LI'
                ? 'bullet'
                : 'paragraph';

  let cmdBold = false;
  let cmdItalic = false;
  let cmdUnderline = false;
  try {
    cmdBold = document.queryCommandState('bold');
    cmdItalic = document.queryCommandState('italic');
    cmdUnderline = document.queryCommandState('underline');
  } catch {
    // ignore command state errors
  }

  let cipher: SelectionFormatState['cipher'];
  if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
    const mount = findSingleCipherMountInRange(root, sel.getRangeAt(0));
    if (mount) {
      const kind = (mount.dataset.kind as 'bb' | 'xml' | 'fence') || 'bb';
      const tag = mount.dataset.tag || 'morse';
      const optionsStr = mount.dataset.opts || '';
      const clear = mount.dataset.clear || '';
      const moduleId = resolveTagModuleId(tag, optionsStr);
      const parsedOpts = parseCipherOptions(moduleId, optionsStr);
      const stack = getOccurrenceStack({
        index: 0,
        kind,
        tag,
        moduleId,
        optionsStr,
        inner: clear,
        start: 0,
        end: 0,
        parsedOpts,
      });
      cipher = {
        moduleId,
        stack,
        isSolution: Boolean(parsedOpts.viewSolution),
      };
    }
  }

  return {
    bold: hasInlineTagInSelection(root, sel, anchorEl, focusEl, 'strong, b') || cmdBold,
    italic: hasInlineTagInSelection(root, sel, anchorEl, focusEl, 'em, i') || cmdItalic,
    underline: hasInlineTagInSelection(root, sel, anchorEl, focusEl, 'u') || cmdUnderline,
    code: hasCodeIntersection,
    blockType,
    cipher,
  };
}

function unwrapElementPreservingChildren(
  el: HTMLElement,
): { first: Node | null; last: Node | null } {
  const parent = el.parentNode;
  if (!parent) return { first: null, last: null };
  const first = el.firstChild;
  const last = el.lastChild;
  const frag = document.createDocumentFragment();
  while (el.firstChild) {
    frag.appendChild(el.firstChild);
  }
  parent.insertBefore(frag, el);
  el.remove();
  return { first, last };
}

function expandRangeAroundCipherMounts(range: Range, root: HTMLElement) {
  const startEl =
    range.startContainer.nodeType === Node.ELEMENT_NODE
      ? (range.startContainer as HTMLElement)
      : range.startContainer.parentElement;
  const endEl =
    range.endContainer.nodeType === Node.ELEMENT_NODE
      ? (range.endContainer as HTMLElement)
      : range.endContainer.parentElement;
  const startMount = startEl?.closest<HTMLElement>('[data-cipher-node="true"]');
  const endMount = endEl?.closest<HTMLElement>('[data-cipher-node="true"]');
  if (startMount && root.contains(startMount)) {
    range.setStartBefore(startMount);
  }
  if (endMount && root.contains(endMount)) {
    range.setEndAfter(endMount);
  }
}

function rangeTouchesCipherNode(range: Range, root: HTMLElement): boolean {
  return Array.from(root.querySelectorAll('[data-cipher-node="true"]')).some((el) => {
    try {
      return range.intersectsNode(el);
    } catch {
      return false;
    }
  });
}

function getTextBeforeCaretInBlock(blockEl: HTMLElement, range: Range): string | null {
  try {
    const r = document.createRange();
    r.selectNodeContents(blockEl);
    r.setEnd(range.startContainer, range.startOffset);
    return r.toString().replace(/\u200B/g, '');
  } catch {
    return null;
  }
}

function setCaretAt(node: Node, offset: number) {
  const sel = window.getSelection();
  if (!sel) return;
  const r = document.createRange();
  r.setStart(node, offset);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
}

/** Texte réellement éditable (on ignore les puces de chiffrement). */
function isEditableTextNode(node: Text): boolean {
  const parent = node.parentElement;
  if (!parent) return false;
  if (parent.closest('[contenteditable="false"], [data-cipher-node="true"]')) return false;
  return true;
}

/** Position du curseur en caractères, tous nœuds texte éditables confondus. */
function getCaretTextOffset(root: HTMLElement): number | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.startContainer)) return null;
  let acc = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const tn = node as Text;
    if (!isEditableTextNode(tn)) continue;
    if (tn === range.startContainer) return acc + range.startOffset;
    acc += tn.data.length;
  }
  return acc;
}

/** Replace le curseur à la même position logique après un rendu externe. */
function setCaretTextOffset(root: HTMLElement, offset: number) {
  const target = Math.max(0, offset);
  let acc = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  let last: Text | null = null;
  while ((node = walker.nextNode())) {
    const tn = node as Text;
    if (!isEditableTextNode(tn)) continue;
    last = tn;
    if (acc + tn.data.length >= target) {
      setCaretAt(tn, Math.max(0, Math.min(tn.data.length, target - acc)));
      return;
    }
    acc += tn.data.length;
  }
  if (last) setCaretAt(last, last.data.length);
  else setCaretAt(root, 0);
}

function setCaretAfterNode(node: Node) {
  const parent = node.parentNode;
  if (!parent) return;
  const next = node.nextSibling;
  if (!next || next.nodeType !== Node.TEXT_NODE) {
    const spacer = document.createTextNode('\u200B');
    parent.insertBefore(spacer, next);
    setCaretAt(spacer, spacer.data.length);
  } else {
    setCaretAt(next, 0);
  }
}

function setCaretBeforeNode(node: Node) {
  const parent = node.parentNode;
  if (!parent) return;
  const prev = node.previousSibling;
  if (prev && prev.nodeType === Node.TEXT_NODE) {
    setCaretAt(prev, (prev as Text).data.length);
  } else {
    const spacer = document.createTextNode('\u200B');
    parent.insertBefore(spacer, node);
    setCaretAt(spacer, 0);
  }
}

function createChipElement(
  kind: 'bb' | 'xml' | 'fence',
  tag: string,
  opts: string,
  clear: string,
): { el: HTMLElement; chipId: string } {
  const chipId = nextChipId();
  const normalizedKind = kind === 'xml' ? 'xml' : 'bb';
  const el = document.createElement('span');
  el.contentEditable = 'false';
  el.className = 'sr-wysiwyg-cipher-mount';
  el.dataset.cipherNode = 'true';
  el.dataset.chipId = chipId;
  el.dataset.kind = normalizedKind;
  el.dataset.tag = tag;
  el.dataset.opts = opts;
  el.dataset.clear = clear;
  return { el, chipId };
}

function CipherChipIsland({
  chip,
  isActive,
  viewMode,
  blockSolutionOverride,
  installedModuleIds,
  onActivate,
  onDeactivate,
  onRemove,
  onUnwrapToPlain,
  onExitAfter,
  onExitBefore,
  onChangeClear,
  onChangeSettingsBatch,
  onUpdateChipStack,
  onOpenMenu,
  onHoverTip,
  onRequestExport,
}: {
  chip: ChipMeta;
  isActive: boolean;
  viewMode: Exclude<CarnetViewMode, 'raw'>;
  blockSolutionOverride?: boolean;
  installedModuleIds?: ImplementedModuleId[];
  onActivate: () => void;
  onDeactivate: () => void;
  onRemove: () => void;
  onUnwrapToPlain: () => void;
  onExitAfter: () => void;
  onExitBefore: () => void;
  onChangeClear: (next: string) => void;
  onChangeSettingsBatch: (patch: Record<string, string | number | boolean>) => void;
  onUpdateChipStack: (nextStack: CipherStackStepInput[]) => void;
  onOpenMenu: (x: number, y: number) => void;
  onHoverTip: (tip: HoverSolutionState | null) => void;
  onRequestExport?: (target: CodeExportTarget) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const inlinePillRef = useRef<HTMLSpanElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ left: number; top: number } | null>(null);

  const parsedOpts = useMemo(
    () => parseCipherOptions(chip.moduleId, chip.optionsStr),
    [chip.moduleId, chip.optionsStr],
  );
  const info = MODULE_INFO_MAP[chip.moduleId];
  const effectiveKey =
    parsedOpts.key ?? (chip.moduleId === 'vigenere' ? 'MOUSTACHE' : undefined);
  const localShowSolution =
    viewMode === 'solution' || Boolean(blockSolutionOverride) || Boolean(parsedOpts.viewSolution);
  const effectiveView: Exclude<CarnetViewMode, 'raw'> = localShowSolution
    ? 'solution'
    : 'participant';

  const chipStack = useMemo<CipherStackStepInput[]>(
    () =>
      getOccurrenceStack({
        index: chip.occIndex,
        kind: chip.kind,
        tag: chip.tag,
        moduleId: chip.moduleId,
        optionsStr: chip.optionsStr,
        inner: chip.clear,
        start: 0,
        end: 0,
        parsedOpts,
      }),
    [chip.occIndex, chip.kind, chip.tag, chip.moduleId, chip.optionsStr, chip.clear, parsedOpts],
  );

  const stackChainLabel = useMemo(
    () =>
      chipStack
        .map((st) => (MODULE_INFO_MAP[st.moduleId]?.label || st.moduleId).split(' (')[0])
        .join(' → '),
    [chipStack],
  );

  const encodeOpts = useMemo<EncodeOptions & { stack?: CipherStackStepInput[] }>(
    () => ({
      ...parsedOpts,
      key: effectiveKey,
      stack: chipStack.length >= 2 ? chipStack : undefined,
    }),
    [parsedOpts, effectiveKey, chipStack],
  );

  const settingsValues = useMemo(
    () =>
      occurrenceToSettingsValues({
        index: chip.occIndex,
        kind: chip.kind,
        tag: chip.tag,
        moduleId: chip.moduleId,
        optionsStr: chip.optionsStr,
        inner: chip.clear,
        start: 0,
        end: 0,
        parsedOpts,
      }),
    [chip.occIndex, chip.kind, chip.tag, chip.moduleId, chip.optionsStr, chip.clear, parsedOpts],
  );

  const activatedAtRef = useRef<number>(0);

  useEffect(() => {
    if (!isActive) return;
    activatedAtRef.current = Date.now();
    const raf = requestAnimationFrame(() => {
      if (textareaRef.current) {
        const ta = textareaRef.current;
        ta.focus({ preventScroll: true });
        const len = ta.value.length;
        ta.setSelectionRange(len, len);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isActive]);

  // Outside click closes active editor cleanly (allowing interactions inside parameter controls, menus, block toolbar, & double-click)
  useEffect(() => {
    if (!isActive) return;
    const onOutside = (e: MouseEvent) => {
      if (e.detail >= 2 && Date.now() - activatedAtRef.current < 450) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[role="menu"], [role="listbox"], .sr-block-edit-toolbar, .sr-tag-suggest-menu, .sr-undo-redo-btn, .sr-popup-backdrop',
        )
      ) {
        return;
      }
      const insidePill = inlinePillRef.current?.contains(target);
      const insidePopover = popoverRef.current?.contains(target);
      if (!insidePill && !insidePopover) {
        onDeactivate();
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [isActive, onDeactivate]);

  // Floating anchor tracking for active cipher popover using live measured bounds
  useLayoutEffect(() => {
    if (!isActive || typeof window === 'undefined') {
      setPopoverPos(null);
      return;
    }
    const updatePos = () => {
      const el = inlinePillRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const popRect = popoverRef.current?.getBoundingClientRect();
      const editorBlock = el.closest('.sr-wysiwyg-editor') as HTMLElement | null;
      const editorRect = editorBlock?.getBoundingClientRect();
      const targetW = popRect?.width && popRect.width > 0 ? popRect.width : Math.min(640, vw - 24);
      const targetH = popRect?.height && popRect.height > 0 ? popRect.height : 170;
      const preferredLeft = editorRect ? Math.max(rect.left, editorRect.left) : rect.left;
      const left = Math.max(12, Math.min(preferredLeft, vw - targetW - 12));
      const spaceBelow = vh - rect.bottom - 16;
      const spaceAbove = rect.top - 16;
      const openAbove = spaceBelow < Math.min(targetH, 220) && spaceAbove > spaceBelow;
      const top = openAbove ? Math.max(12, rect.top - targetH - 6) : Math.min(rect.bottom + 6, vh - Math.min(targetH, 240) - 12);
      setPopoverPos((prev) =>
        prev && Math.abs(prev.left - left) < 1 && Math.abs(prev.top - top) < 1 ? prev : { left, top },
      );
    };
    updatePos();
    const raf = requestAnimationFrame(updatePos);
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [isActive, chip.clear, chip.optionsStr]);

  const openMenuAtCursor = (e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onHoverTip(null);
    onOpenMenu(e.clientX, e.clientY);
  };

  // Unified cipher pill & floating popover (same experience inline or standalone)
  return (
    <>
      <span
        ref={inlinePillRef}
        className={`sr-wysiwyg-cipher-pill ${isActive ? 'is-active' : ''}`}
        onContextMenu={openMenuAtCursor}
        onMouseDown={(e) => {
          if (isActive) e.stopPropagation();
        }}
        onMouseMove={(e) => {
          if (!isActive && viewMode === 'participant' && !localShowSolution && chip.clear.trim()) {
            onHoverTip({
              solution: chip.clear,
              label: chipStack.length > 1 ? stackChainLabel : (info?.label || chip.tag),
              x: e.clientX,
              y: e.clientY,
            });
          }
        }}
        onMouseLeave={() => onHoverTip(null)}
      >
        <span
          className="sr-cipher-pill-output"
          onClick={(e) => {
            const sel = window.getSelection();
            if (sel && !sel.isCollapsed) return;
            e.stopPropagation();
            onHoverTip(null);
            if (!isActive) onActivate();
          }}
          title="Cliquer pour éditer · Clic droit pour options"
        >
          <CipherEncodedOutput
            inline
            moduleId={chip.moduleId}
            complementModuleId={parsedOpts.complementModuleId}
            cipherStack={chipStack.length > 1 ? chipStack : undefined}
            clearText={chip.clear}
            encodeOpts={encodeOpts}
            effectiveView={effectiveView}
            emptyPlaceholder="en clair…"
          />
        </span>
      </span>

      {isActive && (
        <CipherEditPopup
          isOpen={true}
          anchorEl={inlinePillRef.current}
          moduleId={chip.moduleId}
          complementModuleId={parsedOpts.complementModuleId}
          cipherStack={chipStack}
          installedModuleIds={installedModuleIds}
          clearText={chip.clear}
          onChangeClearText={onChangeClear}
          encodeOpts={encodeOpts}
          settingsValues={settingsValues}
          effectiveView={effectiveView}
          defaultParamsOpen={false}
          onChangeSetting={(key, val) => onChangeSettingsBatch({ [key]: val })}
          onChangeSettingBatch={onChangeSettingsBatch}
          onAddStackStep={(candModuleId, insertAfterIdx) => {
            if (insertAfterIdx !== undefined && insertAfterIdx < chipStack.length - 1) {
              const nextSteps = normalizeCipherStackOrdering([
                ...chipStack.slice(0, insertAfterIdx + 1),
                { moduleId: candModuleId, options: {} },
                ...chipStack.slice(insertAfterIdx + 1),
              ]);
              onUpdateChipStack(nextSteps);
              return;
            }
            const res = insertCipherIntoStack(chipStack, candModuleId);
            if (!res.ok) return;
            onUpdateChipStack(res.steps);
          }}
          onChangeStepModule={(stepIdx, nextModId) => {
            const updated = chipStack.map((st, idx) =>
              idx === stepIdx ? { moduleId: nextModId, options: {} } : st,
            );
            onUpdateChipStack(updated);
          }}
          onUpdateStackStep={(stepIdx, patch) => {
            const updated = chipStack.map((st, idx) =>
              idx === stepIdx
                ? { ...st, options: { ...(st.options ?? {}), ...patch } as EncodeOptions }
                : st,
            );
            onUpdateChipStack(updated);
          }}
          onRemoveStackStep={(stepIdx) => {
            if (chipStack.length <= 1) {
              onUnwrapToPlain();
              return;
            }
            const nextSteps = chipStack.filter((_, idx) => idx !== stepIdx);
            onUpdateChipStack(nextSteps);
          }}
          onReorderStack={(nextSteps) => {
            onUpdateChipStack(nextSteps);
          }}
          onOpenMenu={(p) => onOpenMenu(p.x, p.y)}
          onConvertToPlain={onUnwrapToPlain}
          onDownloadSvg={
            chip.clear.trim()
              ? () => {
                  if (onRequestExport) {
                    onRequestExport({
                      kind: 'cipher',
                      title: chipStack.length > 1 ? stackChainLabel : (info?.label || chip.moduleId),
                      filenameBase: `${chip.moduleId}-${chip.occIndex + 1}`,
                      moduleId: chip.moduleId,
                      complementModuleId: parsedOpts.complementModuleId,
                      clearText: chip.clear,
                      encodeOpts,
                    });
                  } else {
                    // Encodage différé : uniquement au téléchargement.
                    const svg = extractCipherSvg(
                      chipStack[chipStack.length - 1]?.moduleId ?? chip.moduleId,
                      parsedOpts.complementModuleId,
                      chip.clear,
                      encodeOpts,
                    );
                    if (svg) {
                      downloadSvgString(svg, `${chip.moduleId}-${chip.occIndex + 1}.svg`);
                    }
                  }
                }
              : undefined
          }
          onDelete={() => {
            onDeactivate();
            onRemove();
          }}
          onClose={() => {
            onDeactivate();
            onExitAfter();
          }}
        />
      )}
    </>
  );
}

const WysiwygMarkdownEditor = forwardRef<WysiwygMarkdownEditorHandle, WysiwygMarkdownEditorProps>(
  function WysiwygMarkdownEditor(
    {
      blockId,
      content,
      viewMode,
      blockSolutionOverride = false,
      textAlign = 'left',
      textColor,
      initialActiveOccIndex = null,
      initialCaretEdge = 'end',
      initialCaretFromEnd = null,
      installedModuleIds,
      onChangeContent,
      onSplitBlock,
      onBackspaceAtStart,
      onOpenCipherMenu,
      onStopEdit,
      onSlashSpecialBlock,
      onInsertPageBreak,
      onUndo,
      onRedo,
      onSelectionBubble,
      onRequestExport,
    },
    ref,
  ) {
    const installedSet = useMemo(
      () => (installedModuleIds ? new Set<string>(installedModuleIds) : null),
      [installedModuleIds],
    );
    const editorRef = useRef<HTMLDivElement | null>(null);
    const savedRangeRef = useRef<Range | null>(null);
    const lastEmittedMdRef = useRef<string | null>(null);
    const lastKeyRef = useRef<string>('');
    const initializedOccRef = useRef<boolean>(false);

    const [chips, setChips] = useState<ChipMeta[]>([]);
    const [activeChipId, setActiveChipId] = useState<string | null>(null);
    const [tagSuggest, setTagSuggest] = useState<TagSuggestState | null>(null);
    const [slashSuggest, setSlashSuggest] = useState<{
      pillEl: HTMLElement;
      query: string;
      activeIdx: number;
    } | null>(null);
    const [slashMenuPos, setSlashMenuPos] = useState<{
      left: number;
      top?: number;
      bottom?: number;
      maxHeight: number;
    } | null>(null);
    const slashItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const [hoverTip, setHoverTip] = useState<HoverSolutionState | null>(null);

    const allSlashItems = useMemo(
      () => buildSlashMenuItems(installedModuleIds),
      [installedModuleIds],
    );

    const filteredSlashItems = useMemo(() => {
      if (!slashSuggest) return [];
      const q = slashSuggest.query.trim().toLowerCase();
      if (!q) return allSlashItems;
      return allSlashItems
        .filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q) ||
            (item.shortcut && item.shortcut.toLowerCase().includes(q)),
        )
        .sort((a, b) => {
          const aPref = a.label.toLowerCase().startsWith(q) ? 0 : 1;
          const bPref = b.label.toLowerCase().startsWith(q) ? 0 : 1;
          return aPref - bPref;
        });
    }, [allSlashItems, slashSuggest]);

    const syncEmptyPlaceholder = useCallback(() => {
      const root = editorRef.current;
      if (!root) return;
      const isEmpty =
        !root.querySelector(
          '[data-cipher-node="true"], [data-slash-wrap="true"], hr, pre, ul, ol, blockquote, h1, h2, h3, h4',
        ) && (root.textContent || '').replace(/\u200B/g, '').trim() === '';
      root.dataset.empty = isEmpty ? 'true' : 'false';
    }, []);

    const unwrapSlashPill = useCallback((pill: HTMLElement, placeCaretAtEnd = false) => {
      if (!pill.isConnected) return;
      const parent = pill.parentNode;
      const text = (pill.textContent || '').replace(/\u200B/g, '');
      const tn = document.createTextNode(text);
      if (parent) {
        parent.insertBefore(tn, pill);
        pill.remove();
        if (placeCaretAtEnd) {
          setCaretAt(tn, tn.data.length);
        }
      }
    }, []);

    useEffect(() => {
      const onSelectionChange = () => {
        const root = editorRef.current;
        const sel = window.getSelection();
        if (!root || !sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
          return;
        }
        if (!range.collapsed) {
          savedRangeRef.current = range.cloneRange();
        }
        if (slashSuggest) {
          if (
            !slashSuggest.pillEl.isConnected ||
            !slashSuggest.pillEl.contains(range.startContainer)
          ) {
            unwrapSlashPill(slashSuggest.pillEl, false);
            setSlashSuggest(null);
            syncEmptyPlaceholder();
          }
        }
      };
      document.addEventListener('selectionchange', onSelectionChange);
      return () => document.removeEventListener('selectionchange', onSelectionChange);
    }, [slashSuggest, syncEmptyPlaceholder, unwrapSlashPill]);

    const syncChipPortals = useCallback((): ChipMeta[] => {
      const root = editorRef.current;
      if (!root) {
        setChips([]);
        return [];
      }
      const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-cipher-node="true"]'));
      const next: ChipMeta[] = nodes.map((el, occIndex) => {
        const chipId = el.dataset.chipId || nextChipId();
        el.dataset.chipId = chipId;
        const tag = (el.dataset.tag || 'morse').toLowerCase();
        return {
          id: chipId,
          occIndex,
          el,
          kind: (el.dataset.kind as 'bb' | 'xml' | 'fence') || 'bb',
          tag,
          moduleId: resolveTagModuleId(tag),
          optionsStr: el.dataset.opts || '',
          clear: el.dataset.clear ?? '',
        };
      });
      setChips(next);
      return next;
    }, []);

    const emitMarkdownFromDom = useCallback(() => {
      const root = editorRef.current;
      if (!root) return;
      const nextMd = serializeChildrenAsBlocks(root);
      lastEmittedMdRef.current = nextMd;
      // Pousse le texte local dans Y.Text immédiatement, avant le state React :
      // une frappe distante reçue entre-temps ne peut plus l'écraser.
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('scoutraider:carnet-block-text-input', {
          detail: { blockId, field: 'content', text: nextMd },
        }));
      }
      onChangeContent(nextMd);
    }, [blockId, onChangeContent]);

    const placeCaretAtInitialTarget = useCallback(
      (root: HTMLElement) => {
        if (root.dataset.empty === 'true' && root.firstElementChild) {
          setCaretAt(root.firstElementChild, 0);
          return;
        }
        const isContentTextNode = (tn: Text) => {
          const parentTag = tn.parentElement?.tagName.toUpperCase();
          if (parentTag === 'UL' || parentTag === 'OL' || parentTag === 'BLOCKQUOTE') {
            return tn.data.replace(/[\r\n]/g, '') !== '';
          }
          return tn.parentElement !== root || tn.data.replace(/[\r\n]/g, '') !== '';
        };
        if (typeof initialCaretFromEnd === 'number' && initialCaretFromEnd >= 0) {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          const textNodes: Text[] = [];
          let cur: Node | null;
          let totalLen = 0;
          while ((cur = walker.nextNode())) {
            const tn = cur as Text;
            if (!isContentTextNode(tn)) continue;
            textNodes.push(tn);
            totalLen += tn.data.length;
          }
          const targetOffset = Math.max(0, totalLen - initialCaretFromEnd);
          let acc = 0;
          for (const tn of textNodes) {
            if (acc + tn.data.length >= targetOffset) {
              setCaretAt(tn, targetOffset - acc);
              return;
            }
            acc += tn.data.length;
          }
        }
        if (initialCaretEdge === 'start') {
          const firstBlock =
            root.querySelector<HTMLElement>('h1, h2, h3, h4, li, pre > code, blockquote > p, p') ||
            root.firstElementChild ||
            root;
          const walker = document.createTreeWalker(firstBlock, NodeFilter.SHOW_TEXT);
          let firstText: Text | null = null;
          let cur: Node | null;
          while ((cur = walker.nextNode())) {
            if (isContentTextNode(cur as Text)) {
              firstText = cur as Text;
              break;
            }
          }
          if (firstText) {
            setCaretAt(firstText, 0);
          } else {
            setCaretAt(firstBlock, 0);
          }
          return;
        }
        const lastEl =
          root.querySelector<HTMLElement>('li:last-child, pre:last-of-type > code') ||
          root.lastElementChild ||
          root;
        const walker = document.createTreeWalker(lastEl, NodeFilter.SHOW_TEXT);
        let lastText: Text | null = null;
        let n: Node | null;
        while ((n = walker.nextNode())) {
          const tn = n as Text;
          if (tn.data.length > 0 && isContentTextNode(tn)) lastText = tn;
        }
        if (lastText) {
          setCaretAt(lastText, lastText.data.length);
        } else {
          setCaretAt(lastEl, lastEl.childNodes.length);
        }
      },
      [initialCaretEdge, initialCaretFromEnd],
    );

    // Mount & external-change hydration (e.g. context menu updated tag attrs or cipher type)
    useLayoutEffect(() => {
      const root = editorRef.current;
      if (!root) return;
      if (lastEmittedMdRef.current === content && root.innerHTML !== '') {
        syncEmptyPlaceholder();
        root.dataset.focused = document.activeElement === root ? 'true' : 'false';
        return;
      }
      // Rendu externe (mise à jour distante Yjs, changement de style…) :
      // mémorise la position logique du curseur avant de reconstruire le DOM.
      const wasFocused = document.activeElement === root;
      const caretOffset = wasFocused ? getCaretTextOffset(root) : null;
      setSlashSuggest(null);
      root.innerHTML = markdownToEditorHtml(content);
      lastEmittedMdRef.current = content;
      const mounted = syncChipPortals();
      syncEmptyPlaceholder();

      if (!initializedOccRef.current) {
        initializedOccRef.current = true;
        if (initialActiveOccIndex !== null && mounted[initialActiveOccIndex]) {
          root.dataset.focused = 'false';
          setActiveChipId(mounted[initialActiveOccIndex].id);
        } else {
          root.focus({ preventScroll: true });
          root.dataset.focused = document.activeElement === root ? 'true' : 'false';
          placeCaretAtInitialTarget(root);
          requestAnimationFrame(() => {
            const el = editorRef.current;
            if (!el || initialActiveOccIndex !== null) return;
            if (document.activeElement !== el) {
              el.focus({ preventScroll: true });
              el.dataset.focused = document.activeElement === el ? 'true' : 'false';
              placeCaretAtInitialTarget(el);
            }
          });
        }
      } else {
        if (wasFocused && caretOffset !== null) {
          setCaretTextOffset(root, caretOffset);
          root.dataset.focused = 'true';
        } else {
          root.dataset.focused = document.activeElement === root ? 'true' : 'false';
        }
      }
    }, [
      blockId,
      content,
      initialActiveOccIndex,
      placeCaretAtInitialTarget,
      syncChipPortals,
      syncEmptyPlaceholder,
    ]);

    const replaceRangeWithChip = useCallback(
      (
        textNode: Text,
        startOffset: number,
        endOffset: number,
        kind: 'bb' | 'xml' | 'fence',
        tag: string,
        opts: string,
        clear = '',
      ) => {
        const beforeText = textNode.data.slice(0, startOffset);
        const afterText = textNode.data.slice(endOffset);
        const { el, chipId } = createCipherMountHtmlNode(kind, tag, opts, clear);

        const parent = textNode.parentNode;
        const root = editorRef.current;
        if (!parent || !root) return;

        if (kind === 'fence' && parent !== root) {
          const block = getBlockAncestor(textNode, root);
          if (block && block.parentNode === root) {
            const p = document.createElement('p');
            p.appendChild(el);
            block.replaceWith(p);
          } else {
            textNode.data = beforeText + afterText;
            parent.insertBefore(el, textNode.nextSibling);
          }
        } else {
          textNode.data = beforeText;
          const afterNode = document.createTextNode(afterText || '\u200B');
          parent.insertBefore(el, textNode.nextSibling);
          parent.insertBefore(afterNode, el.nextSibling);
        }

        setTagSuggest(null);
        syncChipPortals();
        emitMarkdownFromDom();
        setActiveChipId(chipId);
      },
      [emitMarkdownFromDom, syncChipPortals],
    );

    const acceptTagSuggestion = useCallback(
      (item: CipherSuggestItem) => {
        if (!tagSuggest) return;
        const { textNode, replaceStart, replaceEnd } = tagSuggest;
        if (!textNode.isConnected) {
          setTagSuggest(null);
          return;
        }
        replaceRangeWithChip(
          textNode,
          replaceStart,
          replaceEnd,
          'bb',
          item.tag,
          item.defaultOpts,
          '',
        );
      },
      [replaceRangeWithChip, tagSuggest],
    );

    const updateAutocompleteFromCaret = useCallback(() => {
      const root = editorRef.current;
      const sel = window.getSelection();
      if (!root || !sel || !sel.isCollapsed || sel.rangeCount === 0) {
        setTagSuggest(null);
        return;
      }
      const range = sel.getRangeAt(0);
      if (!root.contains(range.startContainer) || range.startContainer.nodeType !== Node.TEXT_NODE) {
        setTagSuggest(null);
        return;
      }
      const tn = range.startContainer as Text;
      if (tn.parentElement?.closest('code, pre')) {
        setTagSuggest(null);
        return;
      }
      const before = tn.data.slice(0, range.startOffset);
      const m = before.match(/\[([a-z0-9_-]*)$/i);
      if (!m) {
        setTagSuggest(null);
        return;
      }
      const query = m[1].toLowerCase();
      const matches = CIPHER_SUGGEST_ITEMS.filter(
        (it) =>
          (!installedSet || installedSet.has(it.moduleId)) &&
          (!query ||
            it.tag.startsWith(query) ||
            it.tag.includes(query) ||
            it.label.toLowerCase().includes(query)),
      )
        .sort((a, b) => {
          const as = a.tag.startsWith(query) ? 0 : 1;
          const bs = b.tag.startsWith(query) ? 0 : 1;
          return as - bs;
        })
        .slice(0, 7);

      if (matches.length === 0) {
        setTagSuggest(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      setTagSuggest((prev) => ({
        query,
        matches,
        activeIdx: prev && prev.query === query ? Math.min(prev.activeIdx, matches.length - 1) : 0,
        rect: {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        },
        textNode: tn,
        replaceStart: range.startOffset - m[0].length,
        replaceEnd: range.startOffset,
      }));
    }, [installedSet]);

    const wrapTextMatchWithTag = (
      tn: Text,
      matchStart: number,
      matchEnd: number,
      innerText: string,
      htmlTag: 'strong' | 'em' | 'u' | 'code',
    ) => {
      const parent = tn.parentNode;
      if (!parent) return false;
      const beforeStr = tn.data.slice(0, matchStart);
      const afterStr = tn.data.slice(matchEnd);
      const el = document.createElement(htmlTag);
      if (htmlTag === 'code') el.className = 'inline-code';
      el.textContent = innerText;

      tn.data = beforeStr;
      const afterNode = document.createTextNode(afterStr || '\u200B');
      parent.insertBefore(el, tn.nextSibling);
      parent.insertBefore(afterNode, el.nextSibling);
      setCaretAt(afterNode, afterStr ? 0 : afterNode.data.length);
      return true;
    };

    const convertBlockElement = useCallback(
      (
        blockEl: HTMLElement,
        targetTag: 'h1' | 'h2' | 'h3' | 'p' | 'blockquote' | 'ul' | 'ol' | 'pre',
        stripRegex?: RegExp,
      ): HTMLElement | null => {
        const root = editorRef.current;
        if (!root) return null;
        const srcTag = blockEl.tagName.toUpperCase();

        if (stripRegex) {
          const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT);
          const firstText = walker.nextNode() as Text | null;
          if (firstText) {
            firstText.data = firstText.data.replace(stripRegex, '');
          }
        }

        const populateFromSource = (dest: HTMLElement) => {
          let source: HTMLElement = blockEl;
          if (srcTag === 'PRE') {
            source = (blockEl.querySelector(':scope > code') as HTMLElement | null) || blockEl;
          } else if (
            srcTag === 'BLOCKQUOTE' &&
            blockEl.children.length === 1 &&
            blockEl.firstElementChild?.tagName.toUpperCase() === 'P'
          ) {
            source = blockEl.firstElementChild as HTMLElement;
          }
          while (source.firstChild) dest.appendChild(source.firstChild);
          if (!dest.hasChildNodes()) dest.appendChild(document.createElement('br'));
        };

        // Properly lift an LI out of its UL/OL (splitting the list if siblings follow)
        if (srcTag === 'LI') {
          const parentList = blockEl.parentElement;
          if (parentList && (parentList.tagName === 'UL' || parentList.tagName === 'OL')) {
            const wantListTag = targetTag === 'ul' || targetTag === 'ol';
            if (wantListTag) {
              const sameList = parentList.tagName.toLowerCase() === targetTag;
              const outP = document.createElement('p');
              populateFromSource(outP);
              const allLis = Array.from(parentList.children) as HTMLElement[];
              const idx = allLis.indexOf(blockEl);
              const afterLis = idx >= 0 ? allLis.slice(idx + 1) : [];
              if (sameList) {
                if (allLis.length === 1) {
                  parentList.replaceWith(outP);
                } else if (idx === 0) {
                  parentList.before(outP);
                  blockEl.remove();
                } else if (afterLis.length === 0) {
                  parentList.after(outP);
                  blockEl.remove();
                } else {
                  const tailList = document.createElement(parentList.tagName.toLowerCase());
                  afterLis.forEach((li) => tailList.appendChild(li));
                  blockEl.remove();
                  parentList.after(outP);
                  outP.after(tailList);
                }
                setCaretAt(outP.firstChild || outP, 0);
                return outP;
              }
              const nextList = document.createElement(targetTag);
              while (parentList.firstChild) nextList.appendChild(parentList.firstChild);
              parentList.replaceWith(nextList);
              setCaretAt(blockEl.firstChild || blockEl, 0);
              return nextList;
            }

            let next: HTMLElement;
            let caretHost: HTMLElement;
            if (targetTag === 'pre') {
              next = document.createElement('pre');
              const code = document.createElement('code');
              populateFromSource(code);
              next.appendChild(code);
              caretHost = code;
            } else {
              next = document.createElement(targetTag);
              populateFromSource(next);
              caretHost = next;
            }
            const allLis = Array.from(parentList.children) as HTMLElement[];
            const idx = allLis.indexOf(blockEl);
            const afterLis = idx >= 0 ? allLis.slice(idx + 1) : [];
            if (allLis.length === 1) {
              parentList.replaceWith(next);
            } else if (idx === 0) {
              parentList.before(next);
              blockEl.remove();
            } else if (afterLis.length === 0) {
              parentList.after(next);
              blockEl.remove();
            } else {
              const tailList = document.createElement(parentList.tagName.toLowerCase());
              afterLis.forEach((li) => tailList.appendChild(li));
              blockEl.remove();
              parentList.after(next);
              next.after(tailList);
            }
            const fc = caretHost.firstChild;
            if (fc && fc.nodeType === Node.TEXT_NODE) {
              setCaretAt(fc, 0);
            } else {
              setCaretAt(caretHost, 0);
            }
            return next;
          }
        }

        if (targetTag === 'ul' || targetTag === 'ol') {
          const list = document.createElement(targetTag);
          const li = document.createElement('li');
          populateFromSource(li);
          list.appendChild(li);
          blockEl.replaceWith(list);
          const firstChild = li.firstChild;
          if (firstChild && firstChild.nodeType === Node.TEXT_NODE) {
            setCaretAt(firstChild, 0);
          } else {
            setCaretAt(li, 0);
          }
          return list;
        }

        if (targetTag === 'pre') {
          const pre = document.createElement('pre');
          const code = document.createElement('code');
          populateFromSource(code);
          pre.appendChild(code);
          blockEl.replaceWith(pre);
          const firstChild = code.firstChild;
          if (firstChild && firstChild.nodeType === Node.TEXT_NODE) {
            setCaretAt(firstChild, 0);
          } else {
            setCaretAt(code, 0);
          }
          return pre;
        }

        const next = document.createElement(targetTag);
        populateFromSource(next);
        blockEl.replaceWith(next);
        const firstChild = next.firstChild;
        if (firstChild && firstChild.nodeType === Node.TEXT_NODE) {
          setCaretAt(firstChild, 0);
        } else {
          setCaretAt(next, 0);
        }
        return next;
      },
      [],
    );

    useLayoutEffect(() => {
      if (!slashSuggest || !slashSuggest.pillEl.isConnected || typeof window === 'undefined') {
        setSlashMenuPos(null);
        return;
      }
      const updatePos = () => {
        const pill = slashSuggest.pillEl;
        if (!pill.isConnected) {
          setSlashSuggest(null);
          return;
        }
        const rect = pill.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const menuW = Math.min(316, vw - 20);
        const left = Math.max(10, Math.min(rect.left, vw - menuW - 10));
        const spaceBelow = vh - rect.bottom - 12;
        const spaceAbove = rect.top - 12;
        const flipAbove = spaceBelow < 230 && spaceAbove > spaceBelow;
        if (flipAbove) {
          setSlashMenuPos({
            left,
            bottom: Math.max(12, vh - rect.top + 4),
            maxHeight: Math.min(340, Math.max(140, spaceAbove - 4)),
          });
        } else {
          setSlashMenuPos({
            left,
            top: rect.bottom + 4,
            maxHeight: Math.min(340, Math.max(140, spaceBelow - 4)),
          });
        }
      };
      updatePos();
      window.addEventListener('resize', updatePos);
      window.addEventListener('scroll', updatePos, true);
      return () => {
        window.removeEventListener('resize', updatePos);
        window.removeEventListener('scroll', updatePos, true);
      };
    }, [slashSuggest]);

    useEffect(() => {
      if (!slashSuggest) return;
      const activeItem = filteredSlashItems[slashSuggest.activeIdx];
      if (!activeItem) return;
      slashItemRefs.current[activeItem.id]?.scrollIntoView({ block: 'nearest' });
    }, [slashSuggest, filteredSlashItems]);

    const executeSlashItem = useCallback(
      (item: SlashMenuItem) => {
        if (!slashSuggest) return;
        const root = editorRef.current;
        const pill = slashSuggest.pillEl;
        if (!root || !pill.isConnected) {
          setSlashSuggest(null);
          return;
        }
        const action = item.action;
        const blockEl = getBlockAncestor(pill, root);

        if (action.kind === 'cipher') {
          const opts = action.moduleId === 'vigenere' ? 'key="MOUSTACHE"' : '';
          const { el, chipId } = createCipherMountHtmlNode('bb', action.moduleId, opts, '');
          pill.replaceWith(el);
          setSlashSuggest(null);
          syncChipPortals();
          syncEmptyPlaceholder();
          emitMarkdownFromDom();
          setActiveChipId(chipId);
          return;
        }

        if (action.kind === 'markdown') {
          const parent = pill.parentNode;
          pill.remove();
          if (parent && parent instanceof HTMLElement && !parent.hasChildNodes()) {
            parent.appendChild(document.createElement('br'));
          }
          const transform = action.transform || 'paragraph';
          const targetHost = blockEl || (root.firstElementChild as HTMLElement | null);

          if (transform === 'divider') {
            const hr = document.createElement('hr');
            const newP = document.createElement('p');
            newP.appendChild(document.createElement('br'));
            if (targetHost) {
              const hostText = (targetHost.textContent || '').replace(/[\u200B\s]/g, '');
              const hasChip = Boolean(targetHost.querySelector('[data-cipher-node="true"]'));
              if (!hostText && !hasChip && targetHost.tagName.toUpperCase() === 'P') {
                targetHost.replaceWith(hr, newP);
              } else {
                targetHost.after(hr, newP);
              }
            } else {
              root.append(hr, newP);
            }
            setCaretAt(newP, 0);
          } else if (targetHost) {
            const tagMap: Record<
              Exclude<NonNullable<typeof action.transform>, 'divider'>,
              'p' | 'h1' | 'h2' | 'h3' | 'ul' | 'ol' | 'blockquote' | 'pre'
            > = {
              paragraph: 'p',
              h1: 'h1',
              h2: 'h2',
              h3: 'h3',
              bullet: 'ul',
              numbered: 'ol',
              quote: 'blockquote',
              codeblock: 'pre',
            };
            convertBlockElement(targetHost, tagMap[transform]);
          }
          setSlashSuggest(null);
          syncChipPortals();
          syncEmptyPlaceholder();
          emitMarkdownFromDom();
          return;
        }

        const parent = pill.parentNode;
        pill.remove();
        if (parent && parent instanceof HTMLElement && !parent.hasChildNodes()) {
          parent.appendChild(document.createElement('br'));
        }
        const hasRemainingContent =
          Boolean(
            root.querySelector(
              '[data-cipher-node="true"], hr, pre, ul, ol, blockquote, h1, h2, h3, h4',
            ),
          ) || (root.textContent || '').replace(/[\u200B\s]/g, '').length > 0;

        setSlashSuggest(null);
        syncChipPortals();
        syncEmptyPlaceholder();
        emitMarkdownFromDom();
        onSlashSpecialBlock?.(action, !hasRemainingContent);
      },
      [
        convertBlockElement,
        emitMarkdownFromDom,
        onSlashSpecialBlock,
        slashSuggest,
        syncChipPortals,
        syncEmptyPlaceholder,
      ],
    );

    const handleInput = useCallback(() => {
      const root = editorRef.current;
      if (!root) return;
      const typed = lastKeyRef.current;
      lastKeyRef.current = '';

      const sel = window.getSelection();
      if (sel && sel.isCollapsed && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const startEl =
          range.startContainer.nodeType === Node.ELEMENT_NODE
            ? (range.startContainer as HTMLElement)
            : range.startContainer.parentElement;
        const activeSlashPill = startEl?.closest<HTMLElement>('[data-slash-wrap="true"]');

        // 0a. Active inline "/" search pill update or cleanup
        if (activeSlashPill && root.contains(activeSlashPill)) {
          const rawText = (activeSlashPill.textContent || '').replace(/\u200B/g, '');
          if (!rawText.startsWith('/')) {
            unwrapSlashPill(activeSlashPill, true);
            setSlashSuggest(null);
            syncEmptyPlaceholder();
            emitMarkdownFromDom();
            return;
          }
          const query = rawText.slice(1);
          activeSlashPill.dataset.empty = query.length === 0 ? 'true' : 'false';
          setSlashSuggest((prev) => ({
            pillEl: activeSlashPill,
            query,
            activeIdx: prev && prev.query === query ? prev.activeIdx : 0,
          }));
          syncEmptyPlaceholder();
          emitMarkdownFromDom();
          return;
        }

        if (root.innerHTML === '' || root.innerHTML === '<br>') {
          root.innerHTML = '<p><br></p>';
          if (document.activeElement === root && root.firstElementChild) {
            setCaretAt(root.firstElementChild, 0);
          }
        }

        if (slashSuggest && (!slashSuggest.pillEl.isConnected || !activeSlashPill)) {
          if (slashSuggest.pillEl.isConnected) {
            unwrapSlashPill(slashSuggest.pillEl, false);
          }
          setSlashSuggest(null);
        }

        if (root.contains(range.startContainer) && range.startContainer.nodeType === Node.TEXT_NODE) {
          const tn = range.startContainer as Text;
          const offset = range.startOffset;
          const before = tn.data.slice(0, offset);
          const after = tn.data.slice(offset);
          const blockEl = getBlockAncestor(tn, root);

          // 0b. Inline "/" search pill trigger (at start of line or after space, outside pre/code)
          if (
            typed === '/' &&
            !tn.parentElement?.closest('code, pre, [data-slash-wrap="true"]') &&
            /(?:^|[\s\u00A0\u200B])\/$/.test(before)
          ) {
            const beforeSlash = tn.data.slice(0, offset - 1);
            const afterSlash = tn.data.slice(offset);
            const pill = document.createElement('span');
            pill.className = 'sr-slash-inline-pill';
            pill.dataset.slashWrap = 'true';
            pill.dataset.empty = 'true';
            const slashText = document.createTextNode('/');
            pill.appendChild(slashText);

            const parent = tn.parentNode;
            if (parent) {
              if (beforeSlash) {
                tn.data = beforeSlash;
                parent.insertBefore(pill, tn.nextSibling);
              } else {
                parent.insertBefore(pill, tn);
                tn.remove();
              }
              if (afterSlash) {
                const afterNode = document.createTextNode(afterSlash);
                parent.insertBefore(afterNode, pill.nextSibling);
              }
              setCaretAt(slashText, 1);
              setTagSuggest(null);
              setSlashSuggest({ pillEl: pill, query: '', activeIdx: 0 });
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
          }

          // 1. Block markdown triggers on space: "# ", "## ", "### ", "- ", "* ", "1. ", "> "
          if (typed === ' ' && blockEl && blockEl.tagName.toUpperCase() === 'P') {
            const blockBefore = getTextBeforeCaretInBlock(blockEl, range);
            if (blockBefore === '# ') {
              convertBlockElement(blockEl, 'h1', /^#\s+/);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
            if (blockBefore === '## ') {
              convertBlockElement(blockEl, 'h2', /^##\s+/);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
            if (blockBefore === '### ') {
              convertBlockElement(blockEl, 'h3', /^###\s+/);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
            if (blockBefore === '- ' || blockBefore === '* ') {
              convertBlockElement(blockEl, 'ul', /^[-*]\s+/);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
            if (blockBefore === '1. ') {
              convertBlockElement(blockEl, 'ol', /^1\.\s+/);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
            if (blockBefore === '> ') {
              convertBlockElement(blockEl, 'blockquote', /^>\s+/);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
          }

          // 2. Auto-upgrade manual closing [tag opts] into interactive Cipher Pill
          if (typed === ']') {
            const closeMatch = before.match(/\[([a-z0-9_-]+)(?:\s+([^\]]*))?\]$/i);
            if (closeMatch && CIPHER_TAG_SET.has(closeMatch[1].toLowerCase())) {
              const rawTag = closeMatch[1].toLowerCase();
              const rawOpts = (closeMatch[2] || '').trim();
              const modId = resolveTagModuleId(rawTag);
              const finalOpts = rawOpts || (modId === 'vigenere' ? 'key="MOUSTACHE"' : '');
              replaceRangeWithChip(
                tn,
                offset - closeMatch[0].length,
                offset,
                'bb',
                rawTag,
                finalOpts,
                '',
              );
              syncEmptyPlaceholder();
              return;
            }
          }

          // 3. Asterisks: ** (never italic, auto-close **|** & render bold) vs *texte* (italic)
          if (typed === '*' && !tn.parentElement?.closest('code, pre')) {
            const boldClose = before.match(/(?:^|[^*])(\*\*([^\n*][\s\S]*?)\*\*)$/);
            if (boldClose) {
              const full = boldClose[1];
              const inner = boldClose[2];
              wrapTextMatchWithTag(tn, offset - full.length, offset, inner, 'strong');
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
            if (before.endsWith('**') && !before.endsWith('***') && !after.startsWith('*')) {
              tn.data = before + '**' + after;
              setCaretAt(tn, offset);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
            const italicMatch = before.match(/(?:^|[^*])(\*([^*\n]+)\*)$/);
            if (italicMatch && !after.startsWith('*')) {
              const full = italicMatch[1];
              const inner = italicMatch[2];
              wrapTextMatchWithTag(tn, offset - full.length, offset, inner, 'em');
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
          }

          // 4. Backtick inline code: auto-close `|` & render `code`
          if (typed === '`' && !tn.parentElement?.closest('code, pre')) {
            const codeClose = before.match(/(?:^|[^`])(`([^`\n]+)`)$/);
            if (codeClose) {
              wrapTextMatchWithTag(tn, offset - codeClose[1].length, offset, codeClose[2], 'code');
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
            if (before.endsWith('`') && !before.endsWith('``') && !after.startsWith('`')) {
              tn.data = before + '`' + after;
              setCaretAt(tn, offset);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
          }

          // 5. Underline __texte__
          if (typed === '_' && !tn.parentElement?.closest('code, pre')) {
            const uClose = before.match(/(?:^|[^_])(__([^_\n]+)__)$/);
            if (uClose) {
              wrapTextMatchWithTag(tn, offset - uClose[1].length, offset, uClose[2], 'u');
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
            if (before.endsWith('__') && !before.endsWith('___') && !after.startsWith('_')) {
              tn.data = before + '__' + after;
              setCaretAt(tn, offset);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
              return;
            }
          }
        }
      }

      syncChipPortals();
      syncEmptyPlaceholder();
      emitMarkdownFromDom();
      updateAutocompleteFromCaret();
    }, [
      convertBlockElement,
      emitMarkdownFromDom,
      replaceRangeWithChip,
      slashSuggest,
      syncChipPortals,
      syncEmptyPlaceholder,
      unwrapSlashPill,
      updateAutocompleteFromCaret,
    ]);

    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLDivElement>) => {
        const root = editorRef.current;
        if (!root) return;

        // Inline "/" search bar menu navigation & execution
        if (slashSuggest) {
          const count = filteredSlashItems.length;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (count > 0) {
              setSlashSuggest((prev) =>
                prev ? { ...prev, activeIdx: (prev.activeIdx + 1) % count } : null,
              );
            }
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (count > 0) {
              setSlashSuggest((prev) =>
                prev ? { ...prev, activeIdx: (prev.activeIdx - 1 + count) % count } : null,
              );
            }
            return;
          }
          if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            const chosen = filteredSlashItems[slashSuggest.activeIdx] || filteredSlashItems[0];
            if (chosen) {
              executeSlashItem(chosen);
            } else {
              unwrapSlashPill(slashSuggest.pillEl, true);
              setSlashSuggest(null);
              syncEmptyPlaceholder();
              emitMarkdownFromDom();
            }
            return;
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            unwrapSlashPill(slashSuggest.pillEl, true);
            setSlashSuggest(null);
            syncEmptyPlaceholder();
            emitMarkdownFromDom();
            return;
          }
        }

        // Autocomplete menu navigation + Tab accept
        if (tagSuggest) {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setTagSuggest((prev) =>
              prev ? { ...prev, activeIdx: (prev.activeIdx + 1) % prev.matches.length } : null,
            );
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            setTagSuggest((prev) =>
              prev
                ? {
                    ...prev,
                    activeIdx: (prev.activeIdx - 1 + prev.matches.length) % prev.matches.length,
                  }
                : null,
            );
            return;
          }
          if (e.key === 'Tab' || e.key === 'Enter') {
            e.preventDefault();
            const chosen = tagSuggest.matches[tagSuggest.activeIdx] || tagSuggest.matches[0];
            if (chosen) acceptTagSuggestion(chosen);
            return;
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            setTagSuggest(null);
            return;
          }
        }

        const mod = e.ctrlKey || e.metaKey;
        if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && onUndo) {
          e.preventDefault();
          onUndo();
          return;
        }
        if (
          mod &&
          ((e.key.toLowerCase() === 'y' && !e.shiftKey) ||
            (e.key.toLowerCase() === 'z' && e.shiftKey)) &&
          onRedo
        ) {
          e.preventDefault();
          onRedo();
          return;
        }
        if (mod && e.key.toLowerCase() === 'b') {
          e.preventDefault();
          applyInlineFormatImpl('bold');
          return;
        }
        if (mod && e.key.toLowerCase() === 'i') {
          e.preventDefault();
          applyInlineFormatImpl('italic');
          return;
        }
        if (mod && e.key.toLowerCase() === 'u') {
          e.preventDefault();
          applyInlineFormatImpl('underline');
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          if (activeChipId) {
            setActiveChipId(null);
          } else {
            onSelectionBubble(null);
            onStopEdit();
          }
          return;
        }

        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          const inText =
            range.collapsed &&
            range.startContainer.nodeType === Node.TEXT_NODE &&
            root.contains(range.startContainer);
          const blockEl = getBlockAncestor(range.startContainer, root);

          // 1. Text-node specific overtype & tab completion (collapsed only)
          if (inText) {
            const tn = range.startContainer as Text;
            const offset = range.startOffset;
            const before = tn.data.slice(0, offset);
            const after = tn.data.slice(offset);

            // Overtype auto-closed ** cleanly
            if (e.key === '*' && after.startsWith('*') && /(?:^|[^*])\*\*[^*\n]*\*?$/.test(before)) {
              e.preventDefault();
              if (after.startsWith('**')) {
                setCaretAt(tn, offset + 1);
              } else {
                const m = before.match(/(?:^|[^*])(\*\*([^\n*]+)\*?)$/);
                if (m) {
                  wrapTextMatchWithTag(tn, offset - m[1].length, offset + 1, m[2].replace(/\*$/, ''), 'strong');
                  emitMarkdownFromDom();
                } else {
                  setCaretAt(tn, offset + 1);
                }
              }
              return;
            }

            // Overtype auto-closed ` (unless user is typing ``` for fenced block!)
            if (e.key === '`' && after.startsWith('`')) {
              if (before.endsWith('`') && !before.endsWith('``') && after === '`') {
                tn.data = before + after.slice(1);
                setCaretAt(tn, offset);
                lastKeyRef.current = '`';
                return;
              }
              const m = before.match(/(?:^|[^`])(`([^`\n]+))$/);
              if (m) {
                e.preventDefault();
                wrapTextMatchWithTag(tn, offset - m[1].length, offset + 1, m[2], 'code');
                emitMarkdownFromDom();
                return;
              }
            }

            // Tab inside auto-closed **...**, `...`, __...__ commits formatting immediately
            if (e.key === 'Tab') {
              if (after.startsWith('**')) {
                const m = before.match(/(?:^|[^*])(\*\*([^\n*]+))$/);
                if (m) {
                  e.preventDefault();
                  wrapTextMatchWithTag(tn, offset - m[1].length, offset + 2, m[2], 'strong');
                  emitMarkdownFromDom();
                  return;
                }
              }
              if (after.startsWith('`')) {
                const m = before.match(/(?:^|[^`])(`([^`\n]+))$/);
                if (m) {
                  e.preventDefault();
                  wrapTextMatchWithTag(tn, offset - m[1].length, offset + 1, m[2], 'code');
                  emitMarkdownFromDom();
                  return;
                }
              }
              if (after.startsWith('__')) {
                const m = before.match(/(?:^|[^_])(__([^_\n]+))$/);
                if (m) {
                  e.preventDefault();
                  wrapTextMatchWithTag(tn, offset - m[1].length, offset + 2, m[2], 'u');
                  emitMarkdownFromDom();
                  return;
                }
              }
            }
          }

          // 2. Ctrl+Enter -> insérer un saut de page après ce bloc
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            e.stopPropagation();
            onInsertPageBreak?.();
            return;
          }

          // 3. Enter / line break -> split into new block (keeping <pre> codeblock multiline intact)
          if (e.key === 'Enter' && root.contains(range.startContainer)) {
            if (!range.collapsed) {
              range.deleteContents();
            }
            const curBlockEl = getBlockAncestor(range.startContainer, root);

            if (curBlockEl && curBlockEl.tagName.toUpperCase() === 'PRE') {
              if (e.shiftKey) {
                e.preventDefault();
                document.execCommand('insertText', false, '\n');
                emitMarkdownFromDom();
                return;
              }
              const beforeBlock = getTextBeforeCaretInBlock(curBlockEl, range) ?? '';
              const totalBlock = (curBlockEl.textContent || '').replace(/\u200B/g, '');
              const atEnd = beforeBlock.length === totalBlock.length;
              if (mod || (atEnd && (totalBlock === '' || beforeBlock.endsWith('\n')))) {
                e.preventDefault();
                const codeChild = (curBlockEl.querySelector(':scope > code') as HTMLElement | null) || curBlockEl;
                const lastN = codeChild.lastChild;
                if (lastN && lastN.nodeType === Node.TEXT_NODE && (lastN as Text).data.endsWith('\n')) {
                  (lastN as Text).data = (lastN as Text).data.replace(/\n$/, '');
                } else if (lastN && lastN.nodeType === Node.ELEMENT_NODE && (lastN as HTMLElement).tagName === 'BR') {
                  lastN.remove();
                }
                if (onSplitBlock) {
                  const codeMd = serializeChildrenAsBlocks(root);
                  onSplitBlock(codeMd, ['']);
                  return;
                }
                const newP = document.createElement('p');
                newP.appendChild(document.createElement('br'));
                curBlockEl.after(newP);
                setCaretAt(newP, 0);
                emitMarkdownFromDom();
                return;
              }
              e.preventDefault();
              document.execCommand('insertText', false, '\n');
              emitMarkdownFromDom();
              return;
            }

            if (!e.shiftKey && curBlockEl) {
              const bTag = curBlockEl.tagName.toUpperCase();
              const fullBlockText = (curBlockEl.textContent || '').replace(/\u200B/g, '').trim();

              // Empty LI -> unwrap to plain paragraph if solo, or exit list into a new block
              if (bTag === 'LI' && fullBlockText === '' && !curBlockEl.querySelector('[data-cipher-node="true"]')) {
                e.preventDefault();
                const parentList = curBlockEl.parentElement;
                if (parentList && parentList.children.length <= 1 && parentList.parentNode === root && root.children.length <= 1) {
                  convertBlockElement(curBlockEl, 'p');
                  emitMarkdownFromDom();
                  return;
                }
                if (onSplitBlock) {
                  curBlockEl.remove();
                  if (parentList && parentList.children.length === 0) parentList.remove();
                  const beforeMd = serializeChildrenAsBlocks(root);
                  onSplitBlock(beforeMd, ['']);
                  return;
                }
                convertBlockElement(curBlockEl, 'p');
                emitMarkdownFromDom();
                return;
              }

              // Empty line at end of BLOCKQUOTE -> unwrap to plain paragraph if solo, or exit blockquote into new block
              const enclosingQ = curBlockEl.closest('blockquote') as HTMLElement | null;
              if (
                enclosingQ &&
                root.contains(enclosingQ) &&
                fullBlockText === '' &&
                !curBlockEl.querySelector('[data-cipher-node="true"]') &&
                (curBlockEl === enclosingQ || curBlockEl === enclosingQ.lastElementChild)
              ) {
                e.preventDefault();
                if (curBlockEl === enclosingQ && root.children.length <= 1) {
                  convertBlockElement(enclosingQ, 'p');
                  emitMarkdownFromDom();
                  return;
                }
                if (onSplitBlock) {
                  if (curBlockEl === enclosingQ) enclosingQ.remove();
                  else {
                    curBlockEl.remove();
                    if (!enclosingQ.hasChildNodes()) enclosingQ.remove();
                  }
                  const beforeMd = serializeChildrenAsBlocks(root);
                  onSplitBlock(beforeMd, ['']);
                  return;
                }
                const newP = document.createElement('p');
                newP.appendChild(document.createElement('br'));
                if (curBlockEl === enclosingQ) {
                  enclosingQ.replaceWith(newP);
                } else {
                  curBlockEl.remove();
                  if (!enclosingQ.hasChildNodes()) {
                    enclosingQ.replaceWith(newP);
                  } else {
                    enclosingQ.after(newP);
                  }
                }
                setCaretAt(newP, 0);
                emitMarkdownFromDom();
                return;
              }

              // ```tag -> Unified cipher pill
              const fenceStart = fullBlockText.match(/^```([a-z0-9_-]+)(?:\s+(.*))?$/i);
              if (fenceStart && CIPHER_TAG_SET.has(fenceStart[1].toLowerCase())) {
                e.preventDefault();
                const tag = fenceStart[1].toLowerCase();
                const modId = resolveTagModuleId(tag);
                const opts = (fenceStart[2] || '').trim() || (modId === 'vigenere' ? 'key="MOUSTACHE"' : '');
                if (range.startContainer.nodeType === Node.TEXT_NODE) {
                  const tn = range.startContainer as Text;
                  replaceRangeWithChip(tn, 0, tn.data.length, 'fence', tag, opts, '');
                } else {
                  const { el, chipId } = createCipherMountHtmlNode('bb', tag, opts, '');
                  const p = document.createElement('p');
                  p.appendChild(el);
                  curBlockEl.replaceWith(p);
                  syncChipPortals();
                  emitMarkdownFromDom();
                  setActiveChipId(chipId);
                }
                return;
              }

              // Plain ``` -> <pre><code></code></pre>
              if (fullBlockText === '```') {
                e.preventDefault();
                const pre = document.createElement('pre');
                const code = document.createElement('code');
                code.appendChild(document.createElement('br'));
                pre.appendChild(code);
                curBlockEl.replaceWith(pre);
                setCaretAt(code, 0);
                emitMarkdownFromDom();
                return;
              }

              // --- -> HR + new block below
              if (fullBlockText === '---') {
                e.preventDefault();
                if (onSplitBlock) {
                  onSplitBlock('---', ['']);
                  return;
                }
                const hr = document.createElement('hr');
                const p = document.createElement('p');
                p.appendChild(document.createElement('br'));
                curBlockEl.replaceWith(hr, p);
                setCaretAt(p, 0);
                emitMarkdownFromDom();
                return;
              }

              // #Titre or ##Titre or ###Titre -> heading + new block below
              if (bTag === 'P') {
                const hMatch = fullBlockText.match(/^(#{1,3})\s*(.+)$/);
                if (hMatch) {
                  e.preventDefault();
                  const hTag = (`h${hMatch[1].length}`) as 'h1' | 'h2' | 'h3';
                  const headingEl = convertBlockElement(curBlockEl, hTag, /^#{1,3}\s*/);
                  if (onSplitBlock) {
                    const headingMd = serializeChildrenAsBlocks(root);
                    onSplitBlock(headingMd, ['']);
                    return;
                  }
                  const newP = document.createElement('p');
                  newP.appendChild(document.createElement('br'));
                  if (headingEl && headingEl.nextSibling) {
                    root.insertBefore(newP, headingEl.nextSibling);
                  } else {
                    root.appendChild(newP);
                  }
                  setCaretAt(newP, 0);
                  emitMarkdownFromDom();
                  return;
                }
              }
            }

            // General Enter / Shift+Enter split into a new CarnetBlock
            if (onSplitBlock) {
              e.preventDefault();
              const afterRange = document.createRange();
              afterRange.setStart(range.startContainer, range.startOffset);
              if (root.lastChild) {
                afterRange.setEndAfter(root.lastChild);
              } else {
                afterRange.setEnd(root, root.childNodes.length);
              }
              const afterFrag = afterRange.extractContents();
              const afterHost = document.createElement('div');
              afterHost.appendChild(afterFrag);

              const beforeMd = serializeChildrenAsBlocks(root);
              const afterMd = serializeChildrenAsBlocks(afterHost);
              const extraBlocks = afterMd === '' ? [''] : splitMarkdownIntoBlockContents(afterMd);
              onSplitBlock(beforeMd, extraBlocks);
              return;
            }

            // Fallback (when onSplitBlock is not provided): Enter at end of H1-H4 inserts <p>
            if (!e.shiftKey && curBlockEl && ['H1', 'H2', 'H3', 'H4'].includes(curBlockEl.tagName.toUpperCase())) {
              const afterLen = inText ? (range.startContainer as Text).data.length - range.startOffset : 0;
              const atEndOfHeading =
                (getTextBeforeCaretInBlock(curBlockEl, range)?.length ?? 0) ===
                (curBlockEl.textContent || '').replace(/\u200B/g, '').length;
              if (afterLen === 0 && atEndOfHeading) {
                e.preventDefault();
                const newP = document.createElement('p');
                newP.appendChild(document.createElement('br'));
                if (curBlockEl.nextSibling) root.insertBefore(newP, curBlockEl.nextSibling);
                else root.appendChild(newP);
                setCaretAt(newP, 0);
                emitMarkdownFromDom();
                return;
              }
            }
          }

          // 3. Backspace escape for headings, blockquotes, lists, codeblocks (<pre>), <hr>, and block-start delete/merge
          if (e.key === 'Backspace' && range.collapsed && root.contains(range.startContainer)) {
            if (blockEl) {
              const blockBefore = getTextBeforeCaretInBlock(blockEl, range);
              const bTag = blockEl.tagName.toUpperCase();
              const hasPrecedingCipher = Array.from(
                blockEl.querySelectorAll('[data-cipher-node="true"]'),
              ).some((el) => {
                try {
                  return range.comparePoint(el, 0) < 0;
                } catch {
                  return false;
                }
              });

              if (blockBefore === '' && !hasPrecedingCipher) {
                if (['H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'LI', 'PRE'].includes(bTag)) {
                  e.preventDefault();
                  convertBlockElement(blockEl, 'p');
                  emitMarkdownFromDom();
                  return;
                }
                if (blockEl.previousElementSibling?.tagName.toUpperCase() === 'HR') {
                  e.preventDefault();
                  blockEl.previousElementSibling.remove();
                  emitMarkdownFromDom();
                  return;
                }
                if (
                  !blockEl.previousElementSibling &&
                  (!blockEl.parentElement || blockEl.parentElement === root) &&
                  onBackspaceAtStart
                ) {
                  e.preventDefault();
                  onBackspaceAtStart(serializeChildrenAsBlocks(root));
                  return;
                }
              }
            } else if (range.startContainer === root && range.startOffset > 0) {
              const prevNode = root.childNodes[range.startOffset - 1] as HTMLElement | undefined;
              if (prevNode?.nodeType === Node.ELEMENT_NODE && prevNode.tagName.toUpperCase() === 'HR') {
                e.preventDefault();
                prevNode.remove();
                emitMarkdownFromDom();
                return;
              }
            } else if (range.startContainer === root && range.startOffset === 0 && onBackspaceAtStart) {
              e.preventDefault();
              onBackspaceAtStart(serializeChildrenAsBlocks(root));
              return;
            }
          }
        }

        if (e.key.length === 1 && !mod && !e.altKey) {
          lastKeyRef.current = e.key;
        } else {
          lastKeyRef.current = '';
        }
      },
      [
        acceptTagSuggestion,
        activeChipId,
        convertBlockElement,
        emitMarkdownFromDom,
        executeSlashItem,
        filteredSlashItems,
        onBackspaceAtStart,
        onSelectionBubble,
        onSplitBlock,
        onStopEdit,
        onUndo,
        onRedo,
        replaceRangeWithChip,
        slashSuggest,
        syncChipPortals,
        syncEmptyPlaceholder,
        tagSuggest,
        unwrapSlashPill,
      ],
    );

    const handleCopy = useCallback((e: React.ClipboardEvent<HTMLDivElement>) => {
      const root = editorRef.current;
      const sel = window.getSelection();
      if (!root || !sel || sel.isCollapsed || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;

      const copyRange = range.cloneRange();
      expandRangeAroundCipherMounts(copyRange, root);
      const frag = copyRange.cloneContents();
      const tempDiv = document.createElement('div');
      tempDiv.appendChild(frag);
      const serialized = serializeChildrenAsBlocks(tempDiv);
      if (serialized !== undefined) {
        e.preventDefault();
        e.clipboardData.setData('text/plain', serialized);
      }
    }, []);

    const handleCut = useCallback(
      (e: React.ClipboardEvent<HTMLDivElement>) => {
        const root = editorRef.current;
        const sel = window.getSelection();
        if (!root || !sel || sel.isCollapsed || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;

        const cutRange = range.cloneRange();
        expandRangeAroundCipherMounts(cutRange, root);
        const frag = cutRange.cloneContents();
        const tempDiv = document.createElement('div');
        tempDiv.appendChild(frag);
        const serialized = serializeChildrenAsBlocks(tempDiv);
        e.preventDefault();
        e.clipboardData.setData('text/plain', serialized);
        cutRange.deleteContents();
        syncChipPortals();
        emitMarkdownFromDom();
      },
      [emitMarkdownFromDom, syncChipPortals],
    );

    const handlePaste = useCallback(
      (e: React.ClipboardEvent<HTMLDivElement>) => {
        const rawText = e.clipboardData.getData('text/plain');
        if (!rawText) return;
        const root = editorRef.current;
        const sel = window.getSelection();
        if (!root || !sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (!root.contains(range.startContainer)) return;

        e.preventDefault();
        const normalized = rawText.replace(/\r\n?/g, '\n');

        if (!range.collapsed) {
          range.deleteContents();
        }

        const startEl =
          range.startContainer.nodeType === Node.ELEMENT_NODE
            ? (range.startContainer as HTMLElement)
            : range.startContainer.parentElement;
        const enclosingPre = startEl?.closest('pre') as HTMLElement | null;
        const hasCipherTag = parseMarkdownCipherOccurrences(normalized).length > 0;

        // Inside <pre> codeblock (without cipher tags): insert raw text with all newlines intact
        if (enclosingPre && root.contains(enclosingPre) && !hasCipherTag) {
          const tn = document.createTextNode(normalized);
          range.insertNode(tn);
          setCaretAt(tn, tn.data.length);
          emitMarkdownFromDom();
          return;
        }

        // Split multi-line paste automatically into separate CarnetBlocks
        if (onSplitBlock && normalized.includes('\n')) {
          const pastedBlocks = splitMarkdownIntoBlockContents(normalized);
          if (pastedBlocks.length > 1) {
            const afterRange = document.createRange();
            afterRange.setStart(range.startContainer, range.startOffset);
            if (root.lastChild) {
              afterRange.setEndAfter(root.lastChild);
            } else {
              afterRange.setEnd(root, root.childNodes.length);
            }
            const afterFrag = afterRange.extractContents();
            const afterHost = document.createElement('div');
            afterHost.appendChild(afterFrag);

            const beforeMd = serializeChildrenAsBlocks(root);
            const afterMd = serializeChildrenAsBlocks(afterHost);

            const firstMd = `${beforeMd}${pastedBlocks[0]}`;
            const restMd = [
              ...pastedBlocks.slice(1, -1),
              `${pastedBlocks[pastedBlocks.length - 1]}${afterMd}`,
            ];
            onSplitBlock(firstMd, restMd);
            return;
          }
        }

        // Simple single-line text paste (no newlines, no cipher tags)
        if (!normalized.includes('\n') && !hasCipherTag) {
          const tn = document.createTextNode(normalized);
          range.insertNode(tn);
          setCaretAt(tn, tn.data.length);
          emitMarkdownFromDom();
          return;
        }

        // Single-block multiline paste without paragraph breaks (\n\n) or cipher tags (fallback when onSplitBlock absent): insert <br> per \n
        if (!normalized.includes('\n\n') && !hasCipherTag && (!enclosingPre || !root.contains(enclosingPre))) {
          const lines = normalized.split('\n');
          const frag = document.createDocumentFragment();
          let caretNode: Node | null = null;
          let caretOffset = 0;

          lines.forEach((line, lIdx) => {
            if (lIdx > 0) {
              frag.appendChild(document.createElement('br'));
            }
            if (line.length > 0) {
              const tn = document.createTextNode(line);
              frag.appendChild(tn);
              caretNode = tn;
              caretOffset = tn.data.length;
            } else if (lIdx === lines.length - 1) {
              const spacer = document.createTextNode('\u200B');
              frag.appendChild(spacer);
              caretNode = spacer;
              caretOffset = spacer.data.length;
            }
          });

          range.insertNode(frag);
          if (caretNode) {
            setCaretAt(caretNode, caretOffset);
          }
          emitMarkdownFromDom();
          return;
        }

        // Single-block multiline (e.g. ```code\n...\n``` or [morse]\n...\n[/morse]) or cipher-tag paste: round-trip via Markdown hydration
        const uid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const pasteToken = `SRPASTEMRK${uid}END`;
        const caretToken = `SRCARTMRK${uid}END`;

        const markerNode = document.createTextNode(pasteToken);
        range.insertNode(markerNode);

        const mdWithMarker = serializeChildrenAsBlocks(root);
        const nextMdClean = mdWithMarker.split(pasteToken).join(normalized);
        const nextMdWithCaret = mdWithMarker
          .split(pasteToken)
          .join(`${normalized}${caretToken}`);

        root.innerHTML = markdownToEditorHtml(nextMdWithCaret);

        // Locate caret token, strip it, and place caret at exact paste end
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let foundTextNode: Text | null = null;
        let foundOffset = 0;
        let curNode: Node | null;
        while ((curNode = walker.nextNode())) {
          const tn = curNode as Text;
          const idx = tn.data.indexOf(caretToken);
          if (idx >= 0) {
            tn.data = tn.data.slice(0, idx) + tn.data.slice(idx + caretToken.length);
            foundTextNode = tn;
            foundOffset = idx;
            break;
          }
        }

        const mounted = syncChipPortals();
        lastEmittedMdRef.current = nextMdClean;
        onChangeContent(nextMdClean);

        if (foundTextNode) {
          setCaretAt(foundTextNode, foundOffset);
        } else if (mounted.length > 0) {
          setCaretAfterNode(mounted[mounted.length - 1].el);
        } else {
          root.focus();
        }
      },
      [emitMarkdownFromDom, onChangeContent, onSplitBlock, syncChipPortals],
    );

    const checkSelectionForBubble = useCallback(
      (fallbackPos?: { x: number; y: number }) => {
        const root = editorRef.current;
        const sel = window.getSelection();
        if (!root || !sel || sel.isCollapsed || sel.rangeCount === 0) {
          onSelectionBubble(null);
          return;
        }
        const range = sel.getRangeAt(0);
        if (!root.contains(range.startContainer)) {
          onSelectionBubble(null);
          return;
        }
        savedRangeRef.current = range.cloneRange();
        const fmt = getSelectionFormatState(root);
        const rect = range.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          onSelectionBubble({ x: rect.left, y: rect.bottom }, fmt);
        } else if (fallbackPos) {
          onSelectionBubble(fallbackPos, fmt);
        }
      },
      [onSelectionBubble],
    );

    const resolveActiveOrSavedRange = useCallback((root: HTMLElement): Range | null => {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const r = sel.getRangeAt(0);
        if (
          !r.collapsed &&
          root.contains(r.startContainer) &&
          root.contains(r.endContainer)
        ) {
          return r;
        }
      }
      const saved = savedRangeRef.current;
      if (
        saved &&
        !saved.collapsed &&
        saved.startContainer.isConnected &&
        saved.endContainer.isConnected &&
        root.contains(saved.startContainer) &&
        root.contains(saved.endContainer)
      ) {
        const restored = saved.cloneRange();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(restored);
        }
        return restored;
      }
      return null;
    }, []);

    const applyInlineFormatImpl = useCallback(
      (action: InlineFormatAction) => {
        const root = editorRef.current;
        if (!root) return;

        let hadTextSelection = true;
        let activeRange = resolveActiveOrSavedRange(root);
        if (!activeRange && activeChipId) {
          const activeMount = root.querySelector<HTMLElement>(
            `[data-chip-id="${activeChipId}"]`,
          );
          if (activeMount) {
            const r = document.createRange();
            r.selectNode(activeMount);
            activeRange = r;
            hadTextSelection = false;
          }
        }

        if (hadTextSelection) {
          root.focus();
        }

        const sel = window.getSelection();
        if (activeRange && sel && hadTextSelection) {
          sel.removeAllRanges();
          sel.addRange(activeRange);
        }

        const range = activeRange || (sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null);
        if (!range || !root.contains(range.startContainer)) return;

        expandRangeAroundCipherMounts(range, root);

        if (action === 'code') {
          const anchorEl =
            range.startContainer.nodeType === Node.ELEMENT_NODE
              ? (range.startContainer as HTMLElement)
              : range.startContainer.parentElement;
          const enclosingPre = anchorEl?.closest('pre') as HTMLElement | null;
          if (enclosingPre && root.contains(enclosingPre)) {
            const converted = convertBlockElement(enclosingPre, 'p');
            if (converted && sel && hadTextSelection) {
              const r = document.createRange();
              r.selectNodeContents(converted);
              sel.removeAllRanges();
              sel.addRange(r);
              savedRangeRef.current = r.cloneRange();
            }
            syncChipPortals();
            emitMarkdownFromDom();
            if (hadTextSelection) checkSelectionForBubble();
            return;
          }
        }

        const touchesCipher = rangeTouchesCipherNode(range, root);

        if (action !== 'code' && !touchesCipher && hadTextSelection) {
          document.execCommand(action);
          emitMarkdownFromDom();
          checkSelectionForBubble();
          return;
        }

        const tagMap: Record<InlineFormatAction, 'strong' | 'em' | 'u' | 'code'> = {
          bold: 'strong',
          italic: 'em',
          underline: 'u',
          code: 'code',
        };
        const selectorMap: Record<InlineFormatAction, string> = {
          bold: 'strong, b',
          italic: 'em, i',
          underline: 'u',
          code: 'code',
        };
        const tagName = tagMap[action];
        const selector = selectorMap[action];

        const anchorEl =
          range.startContainer.nodeType === Node.ELEMENT_NODE
            ? (range.startContainer as HTMLElement)
            : range.startContainer.parentElement;
        const focusEl =
          range.endContainer.nodeType === Node.ELEMENT_NODE
            ? (range.endContainer as HTMLElement)
            : range.endContainer.parentElement;

        const isValidMatch = (el: Element | null): el is HTMLElement =>
          Boolean(
            el &&
              el !== root &&
              root.contains(el) &&
              (action !== 'code' || !el.closest('pre')),
          );

        const startMatch = anchorEl?.closest(selector) ?? null;
        const endMatch = focusEl?.closest(selector) ?? null;
        const enclosing =
          isValidMatch(startMatch) && startMatch === endMatch
            ? startMatch
            : (() => {
                const common =
                  range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
                    ? (range.commonAncestorContainer as HTMLElement)
                    : range.commonAncestorContainer.parentElement;
                const candidate = common?.closest(selector) ?? null;
                return isValidMatch(candidate) ? candidate : null;
              })();

        const hasMeaningfulContent = (container: ParentNode) =>
          Boolean(container.querySelector?.('[data-cipher-node="true"]')) ||
          (container.textContent || '').replace(/\u200B/g, '').length > 0;

        const reselectNodes = (first: Node | null, last: Node | null) => {
          if (!hadTextSelection || !sel || !first || !last) return;
          const r = document.createRange();
          r.setStartBefore(first);
          r.setEndAfter(last);
          sel.removeAllRanges();
          sel.addRange(r);
          savedRangeRef.current = r.cloneRange();
        };

        if (enclosing) {
          const beforeR = document.createRange();
          beforeR.setStart(enclosing, 0);
          beforeR.setEnd(range.startContainer, range.startOffset);
          const afterR = document.createRange();
          afterR.setStart(range.endContainer, range.endOffset);
          afterR.setEnd(enclosing, enclosing.childNodes.length);

          const beforeHas = hasMeaningfulContent(beforeR.cloneContents());
          const afterHas = hasMeaningfulContent(afterR.cloneContents());

          if (!beforeHas && !afterHas) {
            const { first, last } = unwrapElementPreservingChildren(enclosing);
            reselectNodes(first, last);
          } else {
            const afterFrag = afterR.extractContents();
            const midFrag = range.extractContents();
            Array.from(midFrag.querySelectorAll(selector)).forEach((el) =>
              unwrapElementPreservingChildren(el as HTMLElement),
            );
            const midNodes = Array.from(midFrag.childNodes);
            const parent = enclosing.parentNode;
            if (parent) {
              const refAfter = enclosing.nextSibling;
              if (!hasMeaningfulContent(enclosing)) {
                enclosing.remove();
              }
              parent.insertBefore(midFrag, refAfter);
              if (hasMeaningfulContent(afterFrag)) {
                const afterWrap = document.createElement(tagName);
                if (tagName === 'code') afterWrap.className = 'inline-code';
                afterWrap.appendChild(afterFrag);
                parent.insertBefore(afterWrap, refAfter);
              }
              if (midNodes.length > 0) {
                reselectNodes(midNodes[0], midNodes[midNodes.length - 1]);
              }
            }
          }
        } else {
          const intersecting = Array.from(root.querySelectorAll(selector)).filter((el) => {
            if (action === 'code' && el.closest('pre')) return false;
            try {
              return range.intersectsNode(el);
            } catch {
              return false;
            }
          }) as HTMLElement[];

          let fullyCovered = false;
          if (intersecting.length > 0) {
            const cloneWrap = document.createElement('div');
            cloneWrap.appendChild(range.cloneContents());
            cloneWrap.querySelectorAll(selector).forEach((el) => el.remove());
            const remainingText = (cloneWrap.textContent || '').replace(/[\u200B\s]/g, '');
            const remainingCiphers = cloneWrap.querySelector('[data-cipher-node="true"]');
            fullyCovered = remainingText.length === 0 && !remainingCiphers;
          }

          if (fullyCovered) {
            let firstUnwrapped: Node | null = null;
            let lastUnwrapped: Node | null = null;
            for (const el of intersecting) {
              const { first, last } = unwrapElementPreservingChildren(el);
              if (!firstUnwrapped && first) firstUnwrapped = first;
              if (last) lastUnwrapped = last;
            }
            reselectNodes(firstUnwrapped, lastUnwrapped);
          } else if (!range.collapsed) {
            const frag = range.extractContents();
            Array.from(frag.querySelectorAll(selector)).forEach((el) =>
              unwrapElementPreservingChildren(el as HTMLElement),
            );
            const wrapper = document.createElement(tagName);
            if (tagName === 'code') wrapper.className = 'inline-code';
            wrapper.appendChild(frag);
            range.insertNode(wrapper);
            if (hadTextSelection && sel) {
              const r = document.createRange();
              r.selectNodeContents(wrapper);
              sel.removeAllRanges();
              sel.addRange(r);
              savedRangeRef.current = r.cloneRange();
            }
          }
        }

        syncChipPortals();
        emitMarkdownFromDom();
        if (hadTextSelection) {
          checkSelectionForBubble();
        }
      },
      [
        activeChipId,
        checkSelectionForBubble,
        convertBlockElement,
        emitMarkdownFromDom,
        resolveActiveOrSavedRange,
        syncChipPortals,
      ],
    );

    useImperativeHandle(
      ref,
      () => ({
        focusEditor: (options?: FocusOptions) => editorRef.current?.focus(options),
        hasSelection: () => {
          const root = editorRef.current;
          if (!root) return false;
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
            const r = sel.getRangeAt(0);
            if (root.contains(r.startContainer) && root.contains(r.endContainer)) {
              return true;
            }
          }
          const saved = savedRangeRef.current;
          return Boolean(
            saved &&
              !saved.collapsed &&
              saved.startContainer.isConnected &&
              saved.endContainer.isConnected &&
              root.contains(saved.startContainer) &&
              root.contains(saved.endContainer),
          );
        },
        applyInlineFormat: applyInlineFormatImpl,
        applyBlockType: (type: TextTypeTransform) => {
          const root = editorRef.current;
          if (!root) return;
          let hadTextSelection = true;
          let activeRange = resolveActiveOrSavedRange(root);
          if (!activeRange && activeChipId) {
            const activeMount = root.querySelector<HTMLElement>(
              `[data-chip-id="${activeChipId}"]`,
            );
            if (activeMount) {
              const r = document.createRange();
              r.selectNode(activeMount);
              activeRange = r;
              hadTextSelection = false;
            }
          }
          if (hadTextSelection) root.focus();
          const sel = window.getSelection();
          if (activeRange && sel && hadTextSelection) {
            sel.removeAllRanges();
            sel.addRange(activeRange);
          }
          const anchor =
            activeRange?.startContainer ||
            sel?.anchorNode ||
            root.firstElementChild ||
            root.firstChild;
          if (!anchor) return;
          const blockEl = getBlockAncestor(anchor, root);
          if (!blockEl) return;

          const map: Record<
            TextTypeTransform,
            'p' | 'h1' | 'h2' | 'h3' | 'ul' | 'blockquote' | 'pre'
          > = {
            paragraph: 'p',
            h1: 'h1',
            h2: 'h2',
            h3: 'h3',
            bullet: 'ul',
            quote: 'blockquote',
            codeblock: 'pre',
          };
          const targetTag = map[type];

          const hasFragContent = (frag: ParentNode) =>
            Boolean(frag.querySelector?.('[data-cipher-node="true"]')) ||
            (frag.textContent || '').replace(/[\u200B\s]/g, '').length > 0;

          const trimSplitFrag = (frag: DocumentFragment) => {
            const trimEdge = (node: ChildNode | null, edge: 'start' | 'end'): boolean => {
              if (!node) return false;
              if (
                node.nodeType === Node.ELEMENT_NODE &&
                (node as HTMLElement).tagName.toUpperCase() === 'BR'
              ) {
                node.remove();
                return true;
              }
              if (node.nodeType === Node.TEXT_NODE) {
                const tn = node as Text;
                tn.data =
                  edge === 'start'
                    ? tn.data.replace(/^[\u200B\r\n]+/, '').replace(/^[ \t]+/, '')
                    : tn.data.replace(/[\u200B\r\n]+$/, '').replace(/[ \t]+$/, '');
                if (tn.data.length === 0) {
                  tn.remove();
                  return true;
                }
              }
              return false;
            };
            while (frag.firstChild && trimEdge(frag.firstChild, 'start')) {
              // continue
            }
            while (frag.lastChild && trimEdge(frag.lastChild, 'end')) {
              // continue
            }
          };

          const buildBlockWithFrag = (
            frag: DocumentFragment,
            tag: 'p' | 'h1' | 'h2' | 'h3' | 'ul' | 'blockquote' | 'pre',
          ): { outer: HTMLElement; innerHost: HTMLElement } => {
            if (tag === 'pre') {
              const pre = document.createElement('pre');
              const code = document.createElement('code');
              code.appendChild(frag);
              if (!code.hasChildNodes()) code.appendChild(document.createElement('br'));
              pre.appendChild(code);
              return { outer: pre, innerHost: code };
            }
            if (tag === 'ul') {
              const ul = document.createElement('ul');
              const li = document.createElement('li');
              li.appendChild(frag);
              if (!li.hasChildNodes()) li.appendChild(document.createElement('br'));
              ul.appendChild(li);
              return { outer: ul, innerHost: li };
            }
            const el = document.createElement(tag);
            el.appendChild(frag);
            if (!el.hasChildNodes()) el.appendChild(document.createElement('br'));
            return { outer: el, innerHost: el };
          };

          // Handle partial selection within a single block: transform ONLY the selected part!
          const endBlock = activeRange ? getBlockAncestor(activeRange.endContainer, root) : null;
          if (activeRange && !activeRange.collapsed && endBlock === blockEl) {
            const splitRange = activeRange.cloneRange();
            expandRangeAroundCipherMounts(splitRange, root);
            const bTagUpper = blockEl.tagName.toUpperCase();
            const contentHost =
              bTagUpper === 'PRE'
                ? ((blockEl.querySelector(':scope > code') as HTMLElement | null) || blockEl)
                : blockEl;

            if (
              contentHost.contains(splitRange.startContainer) &&
              contentHost.contains(splitRange.endContainer)
            ) {
              const beforeR = document.createRange();
              beforeR.setStart(contentHost, 0);
              beforeR.setEnd(splitRange.startContainer, splitRange.startOffset);
              const afterR = document.createRange();
              afterR.setStart(splitRange.endContainer, splitRange.endOffset);
              afterR.setEnd(contentHost, contentHost.childNodes.length);

              const beforeHas = hasFragContent(beforeR.cloneContents());
              const afterHas = hasFragContent(afterR.cloneContents());

              if (beforeHas || afterHas) {
                const afterFrag = afterR.extractContents();
                const midFrag = splitRange.extractContents();
                const beforeFrag = document.createDocumentFragment();
                while (contentHost.firstChild) {
                  beforeFrag.appendChild(contentHost.firstChild);
                }
                trimSplitFrag(beforeFrag);
                trimSplitFrag(midFrag);
                trimSplitFrag(afterFrag);

                const enclosingQ = blockEl.closest('blockquote') as HTMLElement | null;
                const fallbackOuterTag: 'p' | 'h1' | 'h2' | 'h3' | 'blockquote' | 'pre' =
                  bTagUpper === 'PRE'
                    ? 'pre'
                    : bTagUpper === 'BLOCKQUOTE'
                      ? 'blockquote'
                      : bTagUpper === 'H1' || bTagUpper === 'H2' || bTagUpper === 'H3'
                        ? (bTagUpper.toLowerCase() as 'h1' | 'h2' | 'h3')
                        : 'p';

                const desiredMidTag: 'p' | 'h1' | 'h2' | 'h3' | 'ul' | 'blockquote' | 'pre' =
                  type === 'codeblock' && bTagUpper === 'PRE'
                    ? 'p'
                    : type === 'quote' && (bTagUpper === 'BLOCKQUOTE' || (enclosingQ && root.contains(enclosingQ)))
                      ? 'p'
                      : (type === 'h1' || type === 'h2' || type === 'h3') && bTagUpper.toLowerCase() === targetTag
                        ? 'p'
                        : targetTag;

                const midBuilt = buildBlockWithFrag(midFrag, desiredMidTag);

                if (
                  bTagUpper === 'LI' &&
                  blockEl.parentElement &&
                  (blockEl.parentElement.tagName === 'UL' || blockEl.parentElement.tagName === 'OL')
                ) {
                  const parentList = blockEl.parentElement;
                  const listTag = parentList.tagName.toLowerCase() as 'ul' | 'ol';
                  const allLis = Array.from(parentList.children) as HTMLElement[];
                  const liIdx = allLis.indexOf(blockEl);
                  const afterSiblings = liIdx >= 0 ? allLis.slice(liIdx + 1) : [];

                  const afterInsert: HTMLElement[] = [midBuilt.outer];
                  if (hasFragContent(afterFrag)) {
                    const tailList = document.createElement(listTag);
                    const afterLi = document.createElement('li');
                    afterLi.appendChild(afterFrag);
                    tailList.appendChild(afterLi);
                    afterSiblings.forEach((s) => tailList.appendChild(s));
                    afterInsert.push(tailList);
                  } else if (afterSiblings.length > 0) {
                    const tailList = document.createElement(listTag);
                    afterSiblings.forEach((s) => tailList.appendChild(s));
                    afterInsert.push(tailList);
                  }

                  if (hasFragContent(beforeFrag)) {
                    blockEl.appendChild(beforeFrag);
                    parentList.after(...afterInsert);
                  } else {
                    blockEl.remove();
                    if (parentList.children.length === 0) {
                      parentList.replaceWith(...afterInsert);
                    } else if (liIdx === 0) {
                      parentList.before(midBuilt.outer);
                    } else {
                      parentList.after(...afterInsert);
                    }
                  }
                } else {
                  const replaceTarget =
                    enclosingQ && root.contains(enclosingQ) && enclosingQ.children.length <= 1
                      ? enclosingQ
                      : blockEl;
                  const toInsert: HTMLElement[] = [];
                  if (hasFragContent(beforeFrag)) {
                    toInsert.push(buildBlockWithFrag(beforeFrag, fallbackOuterTag).outer);
                  }
                  toInsert.push(midBuilt.outer);
                  if (hasFragContent(afterFrag)) {
                    toInsert.push(buildBlockWithFrag(afterFrag, fallbackOuterTag).outer);
                  }
                  replaceTarget.replaceWith(...toInsert);
                }

                if (hadTextSelection && sel) {
                  const r = document.createRange();
                  r.selectNodeContents(midBuilt.innerHost);
                  sel.removeAllRanges();
                  sel.addRange(r);
                  savedRangeRef.current = r.cloneRange();
                }

                syncChipPortals();
                emitMarkdownFromDom();
                if (hadTextSelection) checkSelectionForBubble();
                return;
              }
            }
          }

          // Multi-block selection -> merge cleanly into one <pre> or <blockquote>
          if (
            activeRange &&
            !activeRange.collapsed &&
            endBlock &&
            endBlock !== blockEl &&
            blockEl.parentElement === root &&
            endBlock.parentElement === root &&
            (targetTag === 'pre' || targetTag === 'blockquote')
          ) {
            const children = Array.from(root.children) as HTMLElement[];
            const i1 = children.indexOf(blockEl);
            const i2 = children.indexOf(endBlock);
            if (i1 >= 0 && i2 > i1) {
              const slice = children.slice(i1, i2 + 1);
              const mergedFrag = document.createDocumentFragment();
              slice.forEach((b, sIdx) => {
                if (sIdx > 0) mergedFrag.appendChild(document.createTextNode('\n'));
                const host =
                  b.tagName.toUpperCase() === 'PRE'
                    ? ((b.querySelector(':scope > code') as HTMLElement | null) || b)
                    : b;
                while (host.firstChild) mergedFrag.appendChild(host.firstChild);
              });
              const built = buildBlockWithFrag(mergedFrag, targetTag);
              slice[0].replaceWith(built.outer);
              slice.slice(1).forEach((b) => b.remove());
              if (hadTextSelection && sel) {
                const r = document.createRange();
                r.selectNodeContents(built.innerHost);
                sel.removeAllRanges();
                sel.addRange(r);
                savedRangeRef.current = r.cloneRange();
              }
              syncChipPortals();
              emitMarkdownFromDom();
              if (hadTextSelection) checkSelectionForBubble();
              return;
            }
          }

          const enclosingQuote = blockEl.closest('blockquote') as HTMLElement | null;
          const enclosingPre = blockEl.closest('pre') as HTMLElement | null;

          if (type === 'quote' && enclosingQuote && root.contains(enclosingQuote)) {
            convertBlockElement(enclosingQuote, 'p');
          } else if (type === 'codeblock' && enclosingPre && root.contains(enclosingPre)) {
            convertBlockElement(enclosingPre, 'p');
          } else if (
            enclosingQuote &&
            root.contains(enclosingQuote) &&
            enclosingQuote.children.length <= 1
          ) {
            convertBlockElement(enclosingQuote, targetTag);
          } else if (
            (type === 'h1' || type === 'h2' || type === 'h3') &&
            blockEl.tagName.toLowerCase() === targetTag
          ) {
            convertBlockElement(blockEl, 'p');
          } else {
            convertBlockElement(blockEl, targetTag);
          }

          syncChipPortals();
          emitMarkdownFromDom();
          if (hadTextSelection) checkSelectionForBubble();
        },
        wrapSelectionCipher: (moduleId: ImplementedModuleId) => {
          const root = editorRef.current;
          if (!root) return;

          let range = resolveActiveOrSavedRange(root);
          if (!range) {
            const sel = window.getSelection();
            if (sel && sel.rangeCount > 0 && root.contains(sel.getRangeAt(0).startContainer)) {
              range = sel.getRangeAt(0).cloneRange();
            }
          }

          const existingMount = range ? findSingleCipherMountInRange(root, range) : null;
          if (existingMount) {
            const kind = (existingMount.dataset.kind as 'bb' | 'xml' | 'fence') || 'bb';
            const tag = existingMount.dataset.tag || 'morse';
            const optionsStr = existingMount.dataset.opts || '';
            const clear = existingMount.dataset.clear || '';
            const curModuleId = resolveTagModuleId(tag, optionsStr);
            const curParsedOpts = parseCipherOptions(curModuleId, optionsStr);
            const currentStack = getOccurrenceStack({
              index: 0,
              kind,
              tag,
              moduleId: curModuleId,
              optionsStr,
              inner: clear,
              start: 0,
              end: 0,
              parsedOpts: curParsedOpts,
            });
            const stacked = insertCipherIntoStack(currentStack, moduleId);
            if (!stacked.ok) return;
            const built = buildChipAttrsForStack(stacked.steps, optionsStr);
            existingMount.dataset.tag = built.tag;
            existingMount.dataset.opts = built.optsStr;
            const chipId = existingMount.dataset.chipId || null;
            syncChipPortals();
            emitMarkdownFromDom();
            if (chipId) setActiveChipId(chipId);
            return;
          }

          let selText = 'MESSAGE';

          if (range) {
            expandRangeAroundCipherMounts(range, root);

            const readFragText = (node: Node): string => {
              if (node.nodeType === Node.TEXT_NODE) {
                return (node.textContent || '').replace(/\u200B/g, '').replace(/\u00A0/g, ' ');
              }
              if (node.nodeType !== Node.ELEMENT_NODE) return '';
              const el = node as HTMLElement;
              if (el.dataset.cipherNode === 'true') {
                return el.dataset.clear || '';
              }
              if (el.tagName.toUpperCase() === 'BR') return '\n';
              let acc = '';
              el.childNodes.forEach((c) => {
                acc += readFragText(c);
              });
              const isBlk = ['P', 'DIV', 'LI', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE'].includes(
                el.tagName.toUpperCase(),
              );
              return isBlk && acc ? `${acc}\n` : acc;
            };

            const frag = range.cloneContents();
            let extracted = '';
            frag.childNodes.forEach((c) => {
              extracted += readFragText(c);
            });
            extracted = extracted.replace(/\n+$/, '');
            if (extracted.trim().length > 0) {
              selText = extracted;
            }
          }

          const opts = moduleId === 'vigenere' ? 'key="MOUSTACHE"' : '';
          const { el, chipId } = createCipherMountHtmlNode('bb', moduleId, opts, selText);

          if (range) {
            range.deleteContents();
            range.insertNode(el);
            savedRangeRef.current = null;
            root.focus();
            setCaretAfterNode(el);
          } else {
            root.focus();
            const target = root.lastElementChild || root;
            target.appendChild(el);
          }

          syncChipPortals();
          emitMarkdownFromDom();
          setActiveChipId(chipId);
        },
        unwrapSelectionCipher: () => {
          const root = editorRef.current;
          if (!root) return;
          const range = resolveActiveOrSavedRange(root);
          let mount = range ? findSingleCipherMountInRange(root, range) : null;
          if (!mount && activeChipId) {
            mount = root.querySelector<HTMLElement>(`[data-chip-id="${activeChipId}"]`);
          }
          if (!mount) return;
          const clearText = mount.dataset.clear || '';
          const tn = document.createTextNode(clearText || '\u200B');
          setActiveChipId(null);
          mount.replaceWith(tn);
          savedRangeRef.current = null;
          syncChipPortals();
          emitMarkdownFromDom();
          setCaretAt(tn, clearText ? tn.data.length : 0);
          root.focus();
          onSelectionBubble(null);
        },
        toggleSelectionCipherSolution: () => {
          const root = editorRef.current;
          if (!root) return;
          const range = resolveActiveOrSavedRange(root);
          let mount = range ? findSingleCipherMountInRange(root, range) : null;
          if (!mount && activeChipId) {
            mount = root.querySelector<HTMLElement>(`[data-chip-id="${activeChipId}"]`);
          }
          if (!mount) return;
          const curAttrs = parseAttrMap(mount.dataset.opts || '');
          const isSol = curAttrs.view === 'solution';
          if (isSol) {
            delete curAttrs.view;
          } else {
            curAttrs.view = 'solution';
          }
          const nextOptsStr = serializeAttrMap(curAttrs);
          mount.dataset.opts = nextOptsStr;
          const targetChipId = mount.dataset.chipId;
          setChips((prev) =>
            prev.map((c) => (c.id === targetChipId ? { ...c, optionsStr: nextOptsStr } : c)),
          );
          emitMarkdownFromDom();
          if (range) {
            const sel = window.getSelection();
            if (sel) {
              sel.removeAllRanges();
              sel.addRange(range);
              savedRangeRef.current = range.cloneRange();
            }
            checkSelectionForBubble();
          }
        },
      }),
      [
        activeChipId,
        applyInlineFormatImpl,
        checkSelectionForBubble,
        convertBlockElement,
        emitMarkdownFromDom,
        onSelectionBubble,
        resolveActiveOrSavedRange,
        syncChipPortals,
      ],
    );

    const topMatch = tagSuggest?.matches[tagSuggest.activeIdx] || tagSuggest?.matches[0];
    const ghostSuffix = useMemo(() => {
      if (!tagSuggest || !topMatch) return '';
      if (topMatch.tag.startsWith(tagSuggest.query)) {
        return `${topMatch.tag.slice(tagSuggest.query.length)}]…[/${topMatch.tag}]`;
      }
      return ` → [${topMatch.tag}]…[/${topMatch.tag}]`;
    }, [tagSuggest, topMatch]);

    const suggestMenuPos = useMemo(() => {
      if (!tagSuggest || typeof window === 'undefined') return null;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const menuW = 290;
      const menuH = Math.min(260, tagSuggest.matches.length * 34 + 34);
      const flipUp = tagSuggest.rect.bottom + 8 + menuH > vh - 12 && tagSuggest.rect.top - 8 - menuH > 12;
      return {
        left: Math.max(10, Math.min(tagSuggest.rect.left, vw - menuW - 10)),
        top: flipUp ? tagSuggest.rect.top - menuH - 6 : tagSuggest.rect.bottom + 6,
        width: menuW,
      };
    }, [tagSuggest]);

    return (
      <>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          data-placeholder="Tapez / pour insérer un bloc"
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onCopy={handleCopy}
          onCut={handleCut}
          onPaste={handlePaste}
          onFocus={() => {
            if (editorRef.current) {
              editorRef.current.dataset.focused = 'true';
              syncEmptyPlaceholder();
            }
          }}
          onBlur={() => {
            if (editorRef.current) {
              editorRef.current.dataset.focused = 'false';
            }
          }}
          onMouseUp={(e) => {
            updateAutocompleteFromCaret();
            checkSelectionForBubble({ x: e.clientX, y: e.clientY });
          }}
          onKeyUp={() => {
            updateAutocompleteFromCaret();
            checkSelectionForBubble();
          }}
          className="scoutraider-prose sr-wysiwyg-editor"
          style={{
            textAlign,
            color: textColor || undefined,
          }}
        />

        {/* Render interactive cipher islands via React portals inside the non-editable mounts */}
        {chips.map((chip) =>
          chip.el.isConnected
            ? createPortal(
                <CipherChipIsland
                  chip={chip}
                  isActive={activeChipId === chip.id}
                  viewMode={viewMode}
                  blockSolutionOverride={blockSolutionOverride}
                  installedModuleIds={installedModuleIds}
                  onActivate={() => {
                    setTagSuggest(null);
                    setActiveChipId(chip.id);
                  }}
                  onDeactivate={() => {
                    setActiveChipId((curr) => (curr === chip.id ? null : curr));
                  }}
                  onRemove={() => {
                    const el = chip.el;
                    setActiveChipId(null);
                    setCaretBeforeNode(el);
                    el.remove();
                    syncChipPortals();
                    emitMarkdownFromDom();
                    editorRef.current?.focus();
                  }}
                  onUnwrapToPlain={() => {
                    const el = chip.el;
                    const clearText = chip.clear;
                    setActiveChipId(null);
                    const tn = document.createTextNode(clearText || '\u200B');
                    el.replaceWith(tn);
                    syncChipPortals();
                    emitMarkdownFromDom();
                    setCaretAt(tn, clearText ? tn.data.length : 0);
                    editorRef.current?.focus();
                  }}
                  onExitAfter={() => {
                    if (!chip.el.isConnected) return;
                    setCaretAfterNode(chip.el);
                    editorRef.current?.focus();
                    // Fermer la chaîne fait aussi sortir du mode édition du bloc :
                    // le code retrouve ainsi l'affichage « au repos » identique.
                    onStopEdit();
                  }}
                  onExitBefore={() => {
                    if (chip.el.isConnected) {
                      setCaretBeforeNode(chip.el);
                      editorRef.current?.focus();
                    }
                  }}
                  onChangeClear={(nextClear) => {
                    chip.el.dataset.clear = nextClear;
                    setChips((prev) =>
                      prev.map((c) => (c.id === chip.id ? { ...c, clear: nextClear } : c)),
                    );
                    emitMarkdownFromDom();
                  }}
                  onChangeSettingsBatch={(patch) => {
                    const enriched: Record<string, string | number | boolean> = { ...patch };
                    if (enriched.morseMode === 'unicode') {
                      enriched.morseDot ??= '·';
                      enriched.morseDash ??= '−';
                    } else if (enriched.morseMode === 'ascii') {
                      enriched.morseDot ??= '.';
                      enriched.morseDash ??= '-';
                    } else if (
                      (enriched.morseDot !== undefined || enriched.morseDash !== undefined) &&
                      enriched.morseMode === undefined
                    ) {
                      enriched.morseMode = 'custom';
                    }
                    const attrPatch = buildOccurrenceAttrPatch(enriched);
                    const nextAttrs: Record<string, string | number | boolean | undefined> = {
                      ...parseAttrMap(chip.el.dataset.opts || ''),
                    };
                    for (const [k, v] of Object.entries(attrPatch)) {
                      if (v === undefined || v === '') {
                        delete nextAttrs[k.toLowerCase()];
                      } else {
                        nextAttrs[k.toLowerCase()] = v;
                      }
                    }
                    if (chip.moduleId === 'vigenere' && !nextAttrs.key) {
                      nextAttrs.key = 'MOUSTACHE';
                    }
                    const curParsed = parseCipherOptions(chip.moduleId, chip.el.dataset.opts || '');
                    const curStack = getOccurrenceStack({
                      index: chip.occIndex,
                      kind: chip.kind,
                      tag: chip.tag,
                      moduleId: chip.moduleId,
                      optionsStr: chip.el.dataset.opts || '',
                      inner: chip.clear,
                      start: 0,
                      end: 0,
                      parsedOpts: curParsed,
                    });
                    if (curStack.length >= 2) {
                      const updated = curStack.map((st, idx) =>
                        idx === curStack.length - 1
                          ? { ...st, options: { ...(st.options ?? {}), ...enriched } as EncodeOptions }
                          : st,
                      );
                      const serialized = serializeCipherStackAttr(updated);
                      if (serialized) nextAttrs.stack = serialized;
                    }
                    const nextOptsStr = serializeAttrMap(nextAttrs);
                    chip.el.dataset.opts = nextOptsStr;
                    setChips((prev) =>
                      prev.map((c) => (c.id === chip.id ? { ...c, optionsStr: nextOptsStr } : c)),
                    );
                    emitMarkdownFromDom();
                  }}
                  onUpdateChipStack={(nextStack) => {
                    const built = buildChipAttrsForStack(nextStack, chip.el.dataset.opts || '');
                    chip.el.dataset.tag = built.tag;
                    chip.el.dataset.opts = built.optsStr;
                    setChips((prev) =>
                      prev.map((c) =>
                        c.id === chip.id
                          ? { ...c, tag: built.tag, moduleId: built.tag, optionsStr: built.optsStr }
                          : c,
                      ),
                    );
                    emitMarkdownFromDom();
                  }}
                  onOpenMenu={(x, y) => {
                    onOpenCipherMenu({ occIndex: chip.occIndex, x, y });
                  }}
                  onHoverTip={setHoverTip}
                  onRequestExport={onRequestExport}
                />,
                chip.el,
                chip.id,
              )
            : null,
        )}

        {/* Inline muted ghost completion right next to the caret (zero DOM mutation!) */}
        {tagSuggest &&
          ghostSuffix &&
          typeof document !== 'undefined' &&
          createPortal(
            <span
              className="sr-ghost-inline-overlay"
              style={{
                left: `${tagSuggest.rect.right + 1}px`,
                top: `${tagSuggest.rect.top}px`,
              }}
            >
              {ghostSuffix}
            </span>,
            document.body,
          )}

        {/* Autocomplete dropdown for cipher tags on "[" */}
        {tagSuggest &&
          suggestMenuPos &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="listbox"
              aria-label="Suggestions de codes"
              className="sr-role-menu sr-tag-suggest-menu"
              style={{
                position: 'fixed',
                left: `${suggestMenuPos.left}px`,
                top: `${suggestMenuPos.top}px`,
                width: `${suggestMenuPos.width}px`,
                zIndex: 99992,
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '2px 6px 4px',
                  fontSize: '10.5px',
                  color: 'var(--text-dim)',
                }}
              >
                <span>Codes disponibles</span>
                <span className="font-mono">Tab ↹ pour insérer</span>
              </div>
              {tagSuggest.matches.map((item, idx) => {
                const active = idx === tagSuggest.activeIdx;
                return (
                  <button
                    key={item.tag}
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-highlighted={active || undefined}
                    onMouseEnter={() =>
                      setTagSuggest((prev) => (prev ? { ...prev, activeIdx: idx } : null))
                    }
                    onClick={() => acceptTagSuggestion(item)}
                    className="sr-role-menuitem"
                    style={{ minHeight: '28px', padding: '3px 7px' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                      <span className="sr-cipher-tag-label">[{item.tag}]</span>
                      <span
                        style={{
                          fontSize: '12px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.label}
                      </span>
                    </span>
                    {active && (
                      <CornerDownLeft size={11} style={{ color: 'var(--accent-hover)', flexShrink: 0 }} />
                    )}
                  </button>
                );
              })}
            </div>,
            document.body,
          )}

        {/* Inline Notion-style "/" menu anchored flush below or above the search pill */}
        {slashSuggest &&
          slashMenuPos &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="listbox"
              aria-label="Insérer un bloc"
              className="sr-slash-menu"
              style={{
                left: `${slashMenuPos.left}px`,
                top: slashMenuPos.top !== undefined ? `${slashMenuPos.top}px` : undefined,
                bottom: slashMenuPos.bottom !== undefined ? `${slashMenuPos.bottom}px` : undefined,
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              <div
                className="sr-slash-menu-scroll"
                style={{ maxHeight: `${slashMenuPos.maxHeight}px` }}
              >
                {filteredSlashItems.length === 0 ? (
                  <div
                    style={{
                      padding: '16px 12px',
                      textAlign: 'center',
                      fontSize: '12.5px',
                      color: 'var(--text-dim)',
                    }}
                  >
                    Aucun bloc pour « {slashSuggest.query} »
                  </div>
                ) : (
                  Array.from(new Set(filteredSlashItems.map((i) => i.group))).map((groupName) => (
                    <div key={groupName}>
                      <div className="sr-slash-menu-group">{groupName}</div>
                      {filteredSlashItems
                        .filter((i) => i.group === groupName)
                        .map((item) => {
                          const flatIdx = filteredSlashItems.indexOf(item);
                          const active = flatIdx === slashSuggest.activeIdx;
                          const renderItemIcon = () => {
                            if (item.action.kind === 'markdown') {
                              switch (item.action.transform) {
                                case 'h1':
                                  return <Heading1 size={14} />;
                                case 'h2':
                                  return <Heading2 size={14} />;
                                case 'h3':
                                  return <Heading3 size={14} />;
                                case 'bullet':
                                  return <List size={14} />;
                                case 'numbered':
                                  return <ListOrdered size={14} />;
                                case 'quote':
                                  return <Quote size={14} />;
                                case 'codeblock':
                                  return <Code2 size={14} />;
                                case 'divider':
                                  return <Minus size={14} />;
                                default:
                                  return <Type size={14} />;
                              }
                            }
                            if (item.action.kind === 'cipher') {
                              return <KeyRound size={14} style={{ color: 'var(--accent-hover)' }} />;
                            }
                            if (item.action.kind === 'annexe') {
                              return <BookOpen size={14} style={{ color: 'var(--accent-hover)' }} />;
                            }
                            if (
                              item.action.kind === 'gilwell' ||
                              item.action.kind === 'elevation' ||
                              item.action.kind === 'map_overview'
                            ) {
                              return <Compass size={14} style={{ color: 'var(--semantic-green)' }} />;
                            }
                            return <FolderGit2 size={14} style={{ color: 'var(--semantic-orange)' }} />;
                          };
                          return (
                            <button
                              key={item.id}
                              ref={(el) => {
                                slashItemRefs.current[item.id] = el;
                              }}
                              type="button"
                              role="option"
                              aria-selected={active}
                              data-highlighted={active || undefined}
                              className="sr-slash-menu-item"
                              onMouseEnter={() =>
                                setSlashSuggest((prev) =>
                                  prev ? { ...prev, activeIdx: flatIdx } : null,
                                )
                              }
                              onClick={() => executeSlashItem(item)}
                            >
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  minWidth: 0,
                                }}
                              >
                                <span
                                  style={{
                                    color: 'var(--text-secondary)',
                                    display: 'inline-flex',
                                    flexShrink: 0,
                                  }}
                                >
                                  {renderItemIcon()}
                                </span>
                                <span
                                  style={{
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    fontWeight: 500,
                                  }}
                                >
                                  {item.label}
                                </span>
                              </span>
                              {item.shortcut && (
                                <span
                                  className="font-mono"
                                  style={{
                                    fontSize: '11px',
                                    color: 'var(--text-dim)',
                                    flexShrink: 0,
                                  }}
                                >
                                  {item.shortcut}
                                </span>
                              )}
                            </button>
                          );
                        })}
                    </div>
                  ))
                )}
              </div>
              <button
                type="button"
                className="sr-slash-menu-footer"
                onClick={() => {
                  unwrapSlashPill(slashSuggest.pillEl, true);
                  setSlashSuggest(null);
                  syncEmptyPlaceholder();
                  emitMarkdownFromDom();
                }}
              >
                <span>Fermer le menu</span>
                <span className="font-mono" style={{ fontSize: '11px' }}>
                  esc
                </span>
              </button>
            </div>,
            document.body,
          )}

        <SrSolutionTooltip state={viewMode === 'participant' ? hoverTip : null} />
      </>
    );
  },
);

function createCipherMountHtmlNode(
  kind: 'bb' | 'xml' | 'fence',
  tag: string,
  opts: string,
  clear: string,
) {
  return createChipElement(kind, tag, opts, clear);
}

export default WysiwygMarkdownEditor;
