/**
 * projectPreview.ts — Aperçu texte des documents .srdoc.
 *
 * Le résumé renvoyé par l'API peut déjà contenir `preview_text`. Quand il manque
 * (ancien cache, projet jamais réouvert, réponse API incomplète), on régénère
 * l'aperçu depuis le vrai contenu du document et on le conserve dans le compte
 * local de l'utilisateur (localStorage, par utilisateur).
 */

import type { CloudProjectSummary } from './CloudAuthService';

const STORAGE_PREFIX = 'sr:project-previews:';
const PREVIEW_LIMIT = 420;

export interface PreviewCacheEntry {
  text: string;
  updatedAt: string;
}

type PreviewCacheMap = Record<string, PreviewCacheEntry>;

function storageKey(accountKey: string): string {
  return `${STORAGE_PREFIX}${accountKey || 'guest'}`;
}

function readCache(accountKey: string): PreviewCacheMap {
  try {
    const raw = localStorage.getItem(storageKey(accountKey));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCache(accountKey: string, cache: PreviewCacheMap): void {
  try {
    localStorage.setItem(storageKey(accountKey), JSON.stringify(cache));
  } catch {
    // Quota dépassé ou stockage indisponible : l'aperçu reste utilisable en mémoire.
  }
}

export function getCachedProjectPreview(
  accountKey: string,
  project: Pick<CloudProjectSummary, 'id' | 'updated_at'>,
): string | null {
  const entry = readCache(accountKey)[project.id];
  if (!entry || !entry.text) return null;
  if (entry.updatedAt !== project.updated_at) return null;
  return entry.text;
}

export function cacheProjectPreview(
  accountKey: string,
  project: Pick<CloudProjectSummary, 'id' | 'updated_at'>,
  text: string,
): void {
  const clean = text.trim();
  if (!clean) return;
  const cache = readCache(accountKey);
  cache[project.id] = { text: clean, updatedAt: project.updated_at };
  writeCache(accountKey, cache);
}

function stripMarkup(value: unknown): string {
  if (typeof value !== 'string') return '';
  let text = value;
  if (typeof DOMParser !== 'undefined') {
    try {
      text = new DOMParser().parseFromString(value, 'text/html').body.textContent || '';
    } catch {
      text = value.replace(/<[^>]+>/g, ' ');
    }
  } else {
    text = value.replace(/<[^>]+>/g, ' ');
  }
  return text.replace(/\s+/g, ' ').trim();
}

/** Extrait le début lisible du carnet depuis l'état réel du document. */
export function extractProjectPreview(state: any, maxLen = PREVIEW_LIMIT): string {
  if (!state || typeof state !== 'object') return '';

  const steps: any[] = [];
  if (Array.isArray(state.carnet_steps)) steps.push(...state.carnet_steps);
  if (Array.isArray(state.itineraries)) {
    for (const itin of state.itineraries) {
      if (itin && Array.isArray(itin.carnet_steps)) steps.push(...itin.carnet_steps);
    }
  }

  const parts: string[] = [];
  let total = 0;
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    let text = '';
    for (const key of ['solutionText', 'encodedText', 'text', 'content', 'html']) {
      const candidate = stripMarkup(step[key]);
      if (candidate) {
        text = candidate;
        break;
      }
    }
    if (!text || parts.includes(text)) continue;
    parts.push(text);
    total += text.length;
    if (total >= maxLen) break;
  }

  return parts.join(' ').slice(0, maxLen);
}
