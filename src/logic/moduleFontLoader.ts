/**
 * Dynamic Self-Contained Module Font Loader
 * Automatically discovers fonts inside `src/modules/<id>/fonts/*` paired with
 * each module's `manifest.json` (`fontFaces` & `assets`) and injects deduplicated
 * `@font-face` + utility class rules into `<style id="sr-module-fonts">`.
 *
 * Moving a module folder out removes its fonts cleanly without breaking CSS or builds;
 * pasting a module folder in automatically loads its bundled fonts.
 */

export interface ManifestFontSource {
  file: string;
  format?: 'truetype' | 'opentype' | 'woff2' | 'woff';
}

export interface ManifestFontFaceEntry {
  family: string;
  weight?: string | number;
  style?: string;
  sources: ManifestFontSource[];
  display?: string;
  className?: string;
  css?: string;
}

interface ManifestFontDoc {
  id?: string;
  assets?: string[];
  fontFamily?: string;
  fontClass?: string;
  fontFaces?: ManifestFontFaceEntry[];
}

const rawModuleFontUrls = import.meta.glob(
  '../modules/*/fonts/**/*.{ttf,otf,woff2,woff,TTF,OTF,WOFF2,WOFF}',
  { eager: true, query: '?url', import: 'default' },
) as Record<string, string>;

const rawManifestModules = import.meta.glob('../modules/*/manifest.json', {
  eager: true,
}) as Record<string, { default?: ManifestFontDoc } & ManifestFontDoc>;

function inferFontFormat(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.woff')) return 'woff';
  if (lower.endsWith('.otf')) return 'opentype';
  return 'truetype';
}

function buildFontUrlIndex(): Map<string, string> {
  const map = new Map<string, string>();
  for (const [globPath, url] of Object.entries(rawModuleFontUrls)) {
    const match = globPath.match(/\.\.\/modules\/([^/]+)\/(.+)$/);
    if (!match) continue;
    const [, moduleFolder, relPath] = match;
    map.set(`${moduleFolder}/${relPath}`, url);
    map.set(`${moduleFolder}/${relPath.toLowerCase()}`, url);
  }
  return map;
}

export interface RegisteredFontFaceMeta {
  family: string;
  weight?: string | number;
  style?: string;
  className?: string;
  css?: string;
  sources: Array<{ url: string; format: string }>;
}

const registeredFontFaceMetas: RegisteredFontFaceMeta[] = [];
const fontClassCssMap = new Map<string, string>();
const fontDataUriCache = new Map<string, Promise<string | null>>();

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function mimeForFontFormat(format: string): string {
  switch (format) {
    case 'woff2':
      return 'font/woff2';
    case 'woff':
      return 'font/woff';
    case 'opentype':
      return 'font/otf';
    default:
      return 'font/ttf';
  }
}

async function fetchFontAsDataUri(url: string, format: string): Promise<string | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const b64 = arrayBufferToBase64(buf);
    return `data:${mimeForFontFormat(format)};base64,${b64}`;
  } catch {
    return null;
  }
}

function ensureFontRegistryPopulated(): void {
  if (registeredFontFaceMetas.length > 0) return;
  buildModuleFontCss();
}

export function getRegisteredFontClassCss(className: string): string | undefined {
  ensureFontRegistryPopulated();
  return fontClassCssMap.get(className);
}

export async function getInlineFontCssForFamilies(families: string[]): Promise<string> {
  ensureFontRegistryPopulated();
  const wanted = new Set(
    families
      .map((f) => f.replace(/^['"]+|['"]+$/g, '').trim().toLowerCase())
      .filter(Boolean),
  );
  if (wanted.size === 0) return '';

  const matching = registeredFontFaceMetas.filter((meta) =>
    wanted.has(meta.family.trim().toLowerCase()),
  );
  if (matching.length === 0) return '';

  const cssParts = await Promise.all(
    matching.map(async (meta) => {
      const firstSrc = meta.sources[0];
      if (!firstSrc) return '';
      const cacheKey = `${firstSrc.url}|${firstSrc.format}`;
      let p = fontDataUriCache.get(cacheKey);
      if (!p) {
        p = fetchFontAsDataUri(firstSrc.url, firstSrc.format);
        fontDataUriCache.set(cacheKey, p);
      }
      const dataUri = await p;
      if (!dataUri) return '';
      const extra: string[] = [];
      if (meta.weight !== undefined) extra.push(`font-weight: ${meta.weight};`);
      if (meta.style !== undefined) extra.push(`font-style: ${meta.style};`);
      return `@font-face { font-family: '${meta.family}'; src: url('${dataUri}') format('${firstSrc.format}'); ${extra.join(' ')} }`;
    }),
  );

  return cssParts.filter(Boolean).join('\n');
}

/**
 * Inlines ALL registered module `@font-face` rules (and their utility classes)
 * as Base64 data URIs so self-contained HTML/PDF/PNG exports render 100% identically
 * across every cipher font without network or relative path dependencies.
 */
export async function getAllInlineModuleFontsCss(familiesFilter?: Set<string>): Promise<string> {
  ensureFontRegistryPopulated();
  const normalizedFilter = familiesFilter
    ? new Set(
        Array.from(familiesFilter)
          .map((f) => f.replace(/^['"]+|['"]+$/g, '').trim().toLowerCase())
          .filter(Boolean),
      )
    : null;

  const matching = normalizedFilter && normalizedFilter.size > 0
    ? registeredFontFaceMetas.filter((meta) =>
        normalizedFilter.has(meta.family.trim().toLowerCase()),
      )
    : registeredFontFaceMetas;

  const faceCssParts = await Promise.all(
    matching.map(async (meta) => {
      const firstSrc = meta.sources[0];
      if (!firstSrc) return '';
      const cacheKey = `${firstSrc.url}|${firstSrc.format}`;
      let p = fontDataUriCache.get(cacheKey);
      if (!p) {
        p = fetchFontAsDataUri(firstSrc.url, firstSrc.format);
        fontDataUriCache.set(cacheKey, p);
      }
      const dataUri = await p;
      if (!dataUri) return '';
      const extra: string[] = [];
      if (meta.weight !== undefined) extra.push(`font-weight: ${meta.weight};`);
      if (meta.style !== undefined) extra.push(`font-style: ${meta.style};`);
      return `@font-face { font-family: '${meta.family}'; src: url('${dataUri}') format('${firstSrc.format}'); ${extra.join(' ')} font-display: block; }`;
    }),
  );

  const classRules: string[] = [];
  for (const [cls, css] of fontClassCssMap.entries()) {
    classRules.push(`.${cls} { ${css} }`);
  }

  return [...faceCssParts.filter(Boolean), ...classRules].join('\n');
}

export function buildModuleFontCss(): string {
  const urlIndex = buildFontUrlIndex();
  const registeredFaceKeys = new Set<string>();
  const registeredFamilies = new Set<string>();
  const registeredClasses = new Set<string>();
  const referencedUrls = new Set<string>();
  const manifestByFolder = new Map<string, ManifestFontDoc>();
  const rules: string[] = [];

  registeredFontFaceMetas.length = 0;
  fontClassCssMap.clear();

  const entries = Object.entries(rawManifestModules).sort(([a], [b]) => a.localeCompare(b));

  for (const [manifestPath, rawMod] of entries) {
    const folderMatch = manifestPath.match(/\.\.\/modules\/([^/]+)\/manifest\.json$/);
    if (!folderMatch) continue;
    const folder = folderMatch[1];
    const data: ManifestFontDoc = rawMod?.default ?? rawMod;
    if (!data) continue;
    manifestByFolder.set(folder, data);

    const fontFaces = Array.isArray(data.fontFaces) ? data.fontFaces : [];
    for (const face of fontFaces) {
      if (!face?.family || !Array.isArray(face.sources) || face.sources.length === 0) continue;

      const weight = face.weight !== undefined ? String(face.weight) : 'normal';
      const style = face.style || 'normal';
      const faceKey = `${face.family}|${weight}|${style}`;

      if (!registeredFaceKeys.has(faceKey)) {
        const srcParts: string[] = [];
        const resolvedSources: Array<{ url: string; format: string }> = [];
        for (const source of face.sources) {
          if (!source?.file) continue;
          const cleanRel = source.file.replace(/^\.?\//, '');
          const resolvedUrl =
            urlIndex.get(`${folder}/${cleanRel}`) ??
            urlIndex.get(`${folder}/${cleanRel.toLowerCase()}`);
          if (!resolvedUrl) continue;
          referencedUrls.add(resolvedUrl);
          const fmt = source.format ?? inferFontFormat(cleanRel);
          srcParts.push(`url('${resolvedUrl}') format('${fmt}')`);
          resolvedSources.push({ url: resolvedUrl, format: fmt });
        }

        if (srcParts.length > 0) {
          registeredFaceKeys.add(faceKey);
          registeredFamilies.add(face.family);
          registeredFontFaceMetas.push({
            family: face.family,
            weight: face.weight,
            style: face.style,
            className: face.className,
            css: face.css,
            sources: resolvedSources,
          });
          const display = face.display || 'swap';
          const extraLines: string[] = [];
          if (face.weight !== undefined) extraLines.push(`  font-weight: ${face.weight};`);
          if (face.style !== undefined) extraLines.push(`  font-style: ${face.style};`);
          rules.push(
            `@font-face {\n  font-family: '${face.family}';\n  src: ${srcParts.join(',\n       ')};\n${extraLines.length > 0 ? extraLines.join('\n') + '\n' : ''}  font-display: ${display};\n}`,
          );
        }
      }

      if (face.className && face.css && !registeredClasses.has(face.className)) {
        registeredClasses.add(face.className);
        fontClassCssMap.set(face.className, face.css);
        rules.push(`.${face.className} { ${face.css} }`);
      }
    }
  }

  // Fallback auto-registration for any fonts placed inside `src/modules/<folder>/fonts/`
  // without explicit `fontFaces` entries in `manifest.json`.
  const fontGlobEntries = Object.entries(rawModuleFontUrls).sort(([a], [b]) => a.localeCompare(b));
  for (const [globPath, resolvedUrl] of fontGlobEntries) {
    if (referencedUrls.has(resolvedUrl)) continue;
    const match = globPath.match(/\.\.\/modules\/([^/]+)\/(fonts\/.+)$/);
    if (!match) continue;
    const [, folder, relPath] = match;
    const manifest = manifestByFolder.get(folder);
    const fileStem = relPath.split('/').pop()?.replace(/\.[^.]+$/, '') || folder;
    const family =
      manifest?.fontFamily && !registeredFamilies.has(manifest.fontFamily)
        ? manifest.fontFamily
        : fileStem;

    if (!registeredFamilies.has(family)) {
      registeredFamilies.add(family);
      const fmt = inferFontFormat(relPath);
      registeredFontFaceMetas.push({
        family,
        className: manifest?.fontClass,
        sources: [{ url: resolvedUrl, format: fmt }],
      });
      rules.push(
        `@font-face {\n  font-family: '${family}';\n  src: url('${resolvedUrl}') format('${fmt}');\n  font-display: swap;\n}`,
      );
    }

    if (manifest?.fontClass && !registeredClasses.has(manifest.fontClass)) {
      registeredClasses.add(manifest.fontClass);
      const css = `font-family: '${family}', monospace;`;
      fontClassCssMap.set(manifest.fontClass, css);
      rules.push(`.${manifest.fontClass} { ${css} }`);
    }
  }

  return rules.join('\n');
}

export function initModuleFonts(): void {
  if (typeof document === 'undefined') return;
  const css = buildModuleFontCss();
  let styleEl = document.getElementById('sr-module-fonts') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'sr-module-fonts';
    document.head.appendChild(styleEl);
  }
  if (styleEl.textContent !== css) {
    styleEl.textContent = css;
  }
}
