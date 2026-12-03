import { CloudAuthService } from './CloudAuthService';

const THEME_PREVIEW_ROUTE = '/api/marketplace/theme-previews';

/**
 * Theme preview images live on Garage S3, not inside the application bundle.
 * The config stores a stable object key (for example `themes/neutre.webp`),
 * and the API streams the object because Garage has no anonymous access.
 */
export function getThemePreviewSlug(previewImage?: string): string | undefined {
  if (!previewImage) return undefined;
  const cleaned = previewImage.trim().split(/[?#]/)[0];
  if (!cleaned || /^https?:\/\//i.test(cleaned)) return undefined;

  const filename = cleaned.split('/').pop();
  if (!filename) return undefined;

  const slug = filename.replace(/\.(jpe?g|png|webp|gif|avif)$/i, '');
  return slug || undefined;
}

export function resolveThemePreviewUrl(previewImage?: string): string | undefined {
  if (!previewImage) return undefined;

  const trimmed = previewImage.trim();
  if (/^(https?:)?\/\//i.test(trimmed)) return trimmed;

  const base = CloudAuthService.getBaseUrl().replace(/\/$/, '');

  // Allow configs to store an explicit API path as well as an object key.
  if (trimmed.startsWith('/api/')) return `${base}${trimmed}`;

  const slug = getThemePreviewSlug(trimmed);
  if (!slug) return undefined;
  return `${base}${THEME_PREVIEW_ROUTE}/${encodeURIComponent(slug)}`;
}
