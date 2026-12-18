/**
 * ProjectVisualPreview.tsx — Aperçu visuel partagé des modèles et documents.
 *
 * Affiche en haut de la feuille le titre du carnet (fort, 2 lignes max), puis
 * le contenu réel : texte lisible et codes encodés via CipherEncodedOutput
 * (mêmes renderers/polices que le carnet et l'export). Les blocs carte sont
 * ignorés. Un carnet vide montre son titre et le logo SR-Doc en contour doux.
 */

import React from 'react';
import { CipherEncodedOutput } from '../editor/UnifiedCipherEditor';
import SrdocFileIcon from '../layout/SrdocFileIcon';
import type {
  ProjectPreviewCode,
  ProjectPreviewData,
} from '../../logic/projectPreview';

// Même pile typographique que l'export HTML / le carnet (ExportHTMLRenderer,
// MarkdownRenderer et --font-ui).
const CARNET_FONT_FAMILY = "'Adwaita Sans', Cantarell, system-ui, sans-serif";
const PAPER_BG = '#f1ede4';
const INK_COLOR = '#1f1c16';

function shortenSample(text: string, maxLen = 14): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen + 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.5 ? sliced.slice(0, lastSpace) : clean.slice(0, maxLen);
  return base.trim();
}

function stripLeadingTitle(text: string, title?: string): string {
  let clean = (text || '').trim();
  const docTitle = (title || '').trim();
  if (!clean) return clean;
  if (docTitle) {
    // Retire un éventuel titre Markdown identique déjà présent en tête du contenu.
    const headingMatch = clean.match(/^#\s+([^\n]+)\n+/);
    if (headingMatch && headingMatch[1].trim().toLowerCase() === docTitle.toLowerCase()) {
      clean = clean.slice(headingMatch[0].length).trim();
    }
    if (clean.toLowerCase().startsWith(docTitle.toLowerCase())) {
      clean = clean.slice(docTitle.length).replace(/^[\s—:-]+/, '').trim();
    }
  }
  // Retire aussi une première ligne de titre Markdown résiduelle ("# Titre").
  const firstHeading = clean.match(/^#\s+([^\n]+)\n+/);
  if (firstHeading) {
    const rest = clean.slice(firstHeading[0].length).trim();
    if (rest) clean = rest;
  }
  return clean;
}

function pickCodes(codes: ProjectPreviewCode[] | undefined, maxCodes: number): ProjectPreviewCode[] {
  const out: ProjectPreviewCode[] = [];
  const seenModules = new Set<string>();
  for (const code of codes || []) {
    if (!code || !code.moduleId || !code.sampleText) continue;
    if (seenModules.has(code.moduleId)) continue;
    seenModules.add(code.moduleId);
    out.push(code);
    if (out.length >= maxCodes) break;
  }
  if (out.length < maxCodes) {
    for (const code of codes || []) {
      if (out.includes(code)) continue;
      if (!code || !code.moduleId || !code.sampleText) continue;
      out.push(code);
      if (out.length >= maxCodes) break;
    }
  }
  return out;
}

export interface ProjectVisualPreviewProps {
  preview?: ProjectPreviewData | null;
  fallbackText?: string;
  title?: string;
  compact?: boolean;
  maxCodes?: number;
  error?: string | null;
  /** Pastille de statut/catégorie rendue en haut à droite de la feuille. */
  badge?: React.ReactNode;
}

export default function ProjectVisualPreview({
  preview,
  fallbackText,
  title,
  compact = false,
  maxCodes = 3,
  error,
  badge,
}: ProjectVisualPreviewProps) {
  const heading = (title || '').trim() || 'Carnet sans titre';
  const rawText = (preview?.text || preview?.textBlocks?.join(' ') || fallbackText || '').trim();
  const text = stripLeadingTitle(rawText, heading) || stripLeadingTitle(rawText, title);
  // Les blocs carte sont volontairement ignorés dans les aperçus.
  const codes = pickCodes(preview?.codes, maxCodes);

  const hasText = Boolean(text);
  const hasCodes = codes.length > 0;
  const isEmpty = !hasText && !hasCodes && !error;

  const rootStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: compact ? '5px' : '7px',
    width: '100%',
    height: '100%',
    minWidth: 0,
    padding: compact ? '10px' : '12px',
    background: PAPER_BG,
    color: INK_COLOR,
    fontFamily: CARNET_FONT_FAMILY,
    textAlign: 'start',
    overflow: 'hidden',
    boxSizing: 'border-box',
  };

  const header = (
    <span
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: '6px',
        flexShrink: 0,
        minWidth: 0,
      }}
    >
      <span
        data-preview-title="true"
        style={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          flex: '1 1 auto',
          minWidth: 0,
          margin: '0 0 2px',
          fontFamily: CARNET_FONT_FAMILY,
          fontSize: compact ? '16.5px' : '18px',
          fontWeight: 800,
          lineHeight: 1.18,
          letterSpacing: '-0.02em',
          color: '#11100c',
          overflowWrap: 'anywhere',
        }}
      >
        {heading}
      </span>
      {badge ? (
        <span
          style={{
            flexShrink: 0,
            maxWidth: '52%',
            display: 'inline-flex',
            justifyContent: 'flex-end',
            alignItems: 'flex-start',
          }}
        >
          {badge}
        </span>
      ) : null}
    </span>
  );

  if (isEmpty) {
    return (
      <span
        className="sr-pv sr-pv--empty"
        aria-hidden="true"
        data-preview-kind="empty"
        style={{ ...rootStyle, background: PAPER_BG }}
      >
        {header}
        <span
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#6f6758',
          }}
        >
          <SrdocFileIcon
            variant="paper-outline"
            size={compact ? 58 : 72}
            strokeColor="#6f6758"
            paperColor={PAPER_BG}
            style={{ opacity: 0.92 }}
          />
        </span>
      </span>
    );
  }

  if (!hasCodes && !hasText && error) {
    return (
      <span
        className="sr-pv sr-pv--error"
        aria-hidden="true"
        data-preview-kind="error"
        style={{ ...rootStyle, background: PAPER_BG }}
      >
        {header}
        <span
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: CARNET_FONT_FAMILY,
            fontSize: '11px',
            lineHeight: 1.45,
            color: '#5c564b',
            textAlign: 'center',
          }}
        >
          <span data-preview-error="true">{error}</span>
        </span>
      </span>
    );
  }

  return (
    <span
      className="sr-pv"
      aria-hidden="true"
      data-preview-kind={hasCodes ? 'rich' : 'text'}
      style={{ ...rootStyle, background: PAPER_BG }}
    >
      {header}

      <span
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: compact ? '4px' : '6px',
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflow: 'hidden',
        }}
      >
        {hasText && (
          <span
            data-preview-text="true"
            style={{
              display: '-webkit-box',
              WebkitLineClamp: hasCodes ? (compact ? 2 : 3) : (compact ? 3 : 4),
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              flexShrink: 0,
              fontFamily: CARNET_FONT_FAMILY,
              fontSize: compact ? '10.5px' : '11px',
              fontWeight: 400,
              lineHeight: 1.45,
              color: '#3f3a30',
              whiteSpace: 'pre-line',
              overflowWrap: 'anywhere',
            }}
          >
            {text}
          </span>
        )}

        {hasCodes && (
          <span
            data-preview-codes="true"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: compact ? '4px' : '6px',
              minWidth: 0,
              minHeight: 0,
              overflow: 'hidden',
              marginTop: compact ? '2px' : '4px',
            }}
          >
            {codes.map((code) => (
              <span
                key={`${code.moduleId}-${code.sampleText.slice(0, 24)}`}
                data-preview-code={code.moduleId}
                style={{
                  display: 'block',
                  minWidth: 0,
                  overflow: 'hidden',
                  color: INK_COLOR,
                  fontFamily: CARNET_FONT_FAMILY,
                  fontSize: compact ? '11px' : '12px',
                  fontWeight: 500,
                  lineHeight: 1.32,
                }}
              >
                <CipherEncodedOutput
                  moduleId={code.moduleId}
                  clearText={shortenSample(code.sampleText, compact ? 12 : 16)}
                  encodeOpts={{
                    templierMode: 'svg',
                    ...(code.vigenereKey ? { key: code.vigenereKey } : {}),
                  }}
                  effectiveView="participant"
                  textAlign="left"
                  textColor={INK_COLOR}
                  inline
                />
              </span>
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
