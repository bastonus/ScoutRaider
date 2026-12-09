/**
 * Bundle the real frontend annexe registry + export composer into a Node
 * runner used by the Python MCP backend.
 *
 * The frontend uses Vite-only `import.meta.glob` calls (modules, manifests and
 * cipher fonts). This script expands them at build time so esbuild can bundle
 * everything for Node without a browser.
 *
 * Usage: node scripts/build-annexe-runner.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const entryPath = path.join(__dirname, '.annexe-runner.entry.ts');
const outfile = path.join(repoRoot, 'backend', 'app', 'modules', 'annexe_runner.mjs');

const FONT_MIME = {
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function toDataUrl(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = FONT_MIME[ext] || 'application/octet-stream';
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

function expandGlob(fromFile, pattern, state) {
  const baseDir = path.dirname(fromFile);
  const matches = fs.globSync(pattern, { cwd: baseDir }).sort();
  const imports = [];
  const entries = [];
  for (const match of matches) {
    const absolute = path.resolve(baseDir, match);
    const key = match.replace(/\\/g, '/');
    if (/\.(ttf|otf|woff2?|TTF|OTF|WOFF2?)$/.test(match)) {
      entries.push(`${JSON.stringify(key)}: ${JSON.stringify(toDataUrl(absolute))}`);
      continue;
    }
    const name = `__glob_${state.next++}`;
    if (match.endsWith('.json')) {
      imports.push(`import ${name} from ${JSON.stringify(absolute.replace(/\\/g, '/'))};`);
      entries.push(`${JSON.stringify(key)}: { default: ${name} }`);
    } else {
      imports.push(`import * as ${name} from ${JSON.stringify(absolute.replace(/\\/g, '/'))};`);
      entries.push(`${JSON.stringify(key)}: ${name}`);
    }
  }
  return { imports, object: `{\n  ${entries.join(',\n  ')}\n}` };
}

const viteGlobPlugin = {
  name: 'vite-import-meta-glob',
  setup(build) {
    build.onLoad({ filter: /\.[jt]sx?$/ }, (args) => {
      let source = fs.readFileSync(args.path, 'utf8');
      if (!source.includes('import.meta.glob')) return null;
      const imports = [];
      const state = { next: 0 };
      source = source.replace(
        /import\.meta\.glob\(\s*(['"])([^'"]+)\1\s*,\s*(\{[^}]*\})\s*,?\s*\)/g,
        (_match, _quote, pattern) => {
          const expanded = expandGlob(args.path, pattern, state);
          imports.push(...expanded.imports);
          return expanded.object;
        },
      );
      const loader = args.path.endsWith('.tsx')
        ? 'tsx'
        : args.path.endsWith('.jsx')
          ? 'jsx'
          : args.path.endsWith('.js')
            ? 'js'
            : 'ts';
      return { contents: `${imports.join('\n')}\n${source}`, loader };
    });
  },
};

const LOCALE_STUB = `function makeStub() {
  const proto = new Proxy({}, {
    get: () => stub,
    set: () => true,
  });
  const stub = new Proxy(function () { return stub; }, {
    get: (_target, prop) => {
      if (prop === '__esModule') return true;
      if (prop === 'prototype') return proto;
      return stub;
    },
    set: () => true,
    apply: () => stub,
    construct: () => stub,
  });
  return stub;
}
module.exports = makeStub();
`;

const stubBrowserOnlyPlugin = {
  name: 'stub-browser-only',
  setup(build) {
    build.onResolve({ filter: /^leaflet(\/.*)?$/ }, (args) => ({ path: args.path, namespace: 'stub' }));
    build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
      contents: LOCALE_STUB,
      loader: 'js',
    }));
  },
};

const source = `import {
  ANNEXE_ELIGIBLE_MODULES,
  DEFAULT_DOCUMENT_ACCENT_COLOR,
  MISSING_GRAPHIC_ANNEXE_SPECS,
  NON_ANNEXE_MODULE_IDS,
  getMissingGraphicAnnexeSpec,
  getModuleAnnexeDefinition,
  getModuleAnnexePolicy,
} from '../src/logic/annexeRegistry.ts';
import {
  DEFAULT_EXPORT_CONFIG,
  composeExportSvg,
  renderAnnexeExportSvg,
} from '../src/logic/codeExport.ts';
import {
  getAllInlineModuleFontsCss,
  getRegisteredFontClassCss,
} from '../src/logic/moduleFontLoader.ts';

const BASE_FONT_CSS = [
  ".font-mono { font-family: ui-monospace, 'DejaVu Sans Mono', 'Liberation Mono', monospace; }",
  ".font-ui-clean { font-family: ui-sans-serif, system-ui, 'DejaVu Sans', sans-serif; }",
  ".font-editorial { font-family: Georgia, 'DejaVu Serif', serif; }",
  "text { font-family: 'DejaVu Sans', ui-sans-serif, sans-serif; }",
].join('\\n');

function decodeXmlText(raw) {
  return String(raw || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .trim();
}

// Build the authoritative list of editable text fields: universal title/subtitle/
// explanation, the per-annexe fields, then any extra text keys declared in the
// rendered diagram SVG (tree letters, legend labels, credits...).
function collectEditableFields(def) {
  const fields = [];
  const seen = new Set();
  const push = (key, label, defaultValue) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    fields.push({ key, label: label || key, defaultValue: defaultValue == null ? '' : String(defaultValue) });
  };

  push('title', 'Titre', def.title);
  push('subtitle', 'Sous-titre', def.subtitle);
  if (def.explanation) push('explanation', 'Explication', def.explanation);
  for (const field of def.editableFields || []) {
    push(field.key, field.label, field.defaultValue);
  }

  const svgSources = [def.diagramSvg];
  for (const figure of def.diagramSvgs || []) {
    svgSources.push(typeof figure === 'string' ? figure : figure && figure.svg);
  }
  for (const svg of svgSources) {
    if (typeof svg !== 'string' || !svg) continue;
    const textByKey = new Map();
    const textRegex = /<text[^>]*data-annexe-key="([^"]+)"[^>]*>([\\s\\S]*?)<\\/text>/g;
    let textMatch;
    while ((textMatch = textRegex.exec(svg))) {
      textByKey.set(textMatch[1], decodeXmlText(textMatch[2]));
    }
    const keyRegex = /data-annexe-key="([^"]+)"/g;
    let keyMatch;
    while ((keyMatch = keyRegex.exec(svg))) {
      const key = keyMatch[1];
      const label = key.length === 1 ? 'Lettre ' + key : key;
      push(key, label, textByKey.get(key) || '');
    }
  }
  return fields;
}

function summarizeDefinition(def) {
  if (!def) return null;
  const pick = (item) => ({ key: item.key, value: item.value, valueClass: item.valueClass });
  return {
    moduleId: def.moduleId,
    title: def.title,
    subtitle: def.subtitle,
    explanation: def.explanation || null,
    notes: def.notes || [],
    valueClass: def.valueClass || null,
    supportsAccentColor: def.supportsAccentColor ?? false,
    supportsSizing: def.supportsSizing ?? false,
    supportsHelpLevel: def.supportsHelpLevel ?? false,
    supportsDigitsToggle: def.supportsDigitsToggle ?? false,
    supportsLetterTableToggle: def.supportsLetterTableToggle ?? false,
    supportsConstructionLines: def.supportsConstructionLines ?? false,
    supportsSchemasOnly: def.supportsSchemasOnly ?? false,
    defaultHelpLevel: def.defaultHelpLevel || null,
    defaultAccentColor: def.defaultAccentColor || null,
    moduleManifestAccentColor: def.moduleManifestAccentColor || null,
    defaultDotRadius: def.defaultDotRadius ?? null,
    defaultSkeletonWidth: def.defaultSkeletonWidth ?? null,
    defaultSkeletonOpacity: def.defaultSkeletonOpacity ?? null,
    defaultStrokeWidth: def.defaultStrokeWidth ?? null,
    editableFields: collectEditableFields(def),
    colorFields: def.colorFields || [],
    pairs: def.pairs ? def.pairs.map(pick) : [],
    digitsPairs: def.digitsPairs ? def.digitsPairs.map(pick) : [],
    extraGroups: (def.extraGroups || []).map((group) => ({
      label: group.label,
      pairs: group.pairs.map(pick),
    })),
    gridRows: def.gridRows || [],
    crossTable: Boolean(def.crossTable),
    svgItems: def.svgItems || [],
    diagramSvg: def.diagramSvg || null,
    diagramSvgs: def.diagramSvgs || [],
    svgHtml: def.svgHtml || null,
    bookText: def.bookText || null,
    missingGraphicAnnexe: def.missingGraphicAnnexe || null,
  };
}

function usedFontFamilies(svg) {
  const families = new Set();
  const classMatches = svg.match(/class="([^"]+)"/g) || [];
  for (const match of classMatches) {
    const value = match.slice(7, -1);
    for (const cls of value.split(/\\s+/)) {
      const css = getRegisteredFontClassCss(cls);
      if (!css) continue;
      const familyMatch = css.match(/font-family:\\s*([^;]+)/i);
      if (!familyMatch) continue;
      const first = familyMatch[1].split(',')[0].replace(/^['"]+|['"]+$/g, '').trim();
      if (first) families.add(first);
    }
  }
  return families;
}

async function fontCssForSvg(svg) {
  const families = usedFontFamilies(svg);
  if (families.size === 0) return BASE_FONT_CSS;
  const custom = await getAllInlineModuleFontsCss(families);
  return [BASE_FONT_CSS, custom].filter(Boolean).join('\\n');
}

function resolveExportConfig(raw) {
  const config = { ...DEFAULT_EXPORT_CONFIG, ...(raw || {}) };
  config.format = config.format === 'svg' ? 'svg' : 'png';
  config.pngScale = Math.max(1, Math.min(4, Number(config.pngScale) || 2));
  return config;
}

async function handle(request) {
  const mode = request.mode || 'definition';
  const moduleId = String(request.module_id || '').toLowerCase().trim();

  if (mode === 'list') {    const modules = ANNEXE_ELIGIBLE_MODULES.map((info) => {
      const policy = getModuleAnnexePolicy(info.id);
      const missing = MISSING_GRAPHIC_ANNEXE_SPECS[info.id] || null;
      return {
        module_id: info.id,
        name: info.name || info.id,
        capability: info.capability || null,
        visibility: policy.visibility,
        default_help_level: policy.defaultHelpLevel,
        manifest_accent_color: policy.manifestAccentColor,
        has_graphic_annexe: !missing,
        missing_graphic_annexe: missing,
      };
    });
    return {
      ok: true,
      count: modules.length,
      total_modules: ANNEXE_ELIGIBLE_MODULES.length,
      non_annexe_modules: Array.from(NON_ANNEXE_MODULE_IDS),
      default_accent_color: DEFAULT_DOCUMENT_ACCENT_COLOR,
      help_levels: ['schemas', 'half', 'all'],
      modules,
    };
  }

  if (mode === 'compose') {
    const contentSvg = String(request.svg || '');
    if (!contentSvg.includes('<svg')) throw new Error('svg requis');
    const config = resolveExportConfig(request.export_config);
    const fontCss = await fontCssForSvg(contentSvg);
    const composed = composeExportSvg(
      {
        kind: 'svg',
        title: String(request.title || 'Export'),
        filenameBase: String(request.filename_base || 'export'),
        svg: contentSvg,
      },
      config,
      fontCss,
    );
    return {
      ok: true,
      export: {
        svg: composed.svg,
        width: composed.width,
        height: composed.height,
        config,
      },
      font_css: fontCss,
    };
  }

  if (!moduleId) throw new Error('module_id requis');
  const def = getModuleAnnexeDefinition(
    moduleId,
    request.module_options || {},
    request.annexe_config || {},
    request.doc_color_prefs || {},
  );
  if (!def) {
    return {
      ok: false,
      error: 'no_annexe',
      module_id: moduleId,
      policy: getModuleAnnexePolicy(moduleId),
      missing_graphic_annexe: getMissingGraphicAnnexeSpec(moduleId, null),
    };
  }

  const accent = (request.annexe_config && request.annexe_config.accentColor)
    || (request.doc_color_prefs && request.doc_color_prefs.accentColor)
    || def.defaultAccentColor
    || DEFAULT_DOCUMENT_ACCENT_COLOR;
  const contentSvg = renderAnnexeExportSvg(def, accent);
  const payload = {
    ok: true,
    module_id: moduleId,
    definition: summarizeDefinition(def),
    content_svg: contentSvg,
    accent_color: accent,
  };
  if (mode === 'export') {
    const config = resolveExportConfig(request.export_config);
    const fontCss = await fontCssForSvg(contentSvg);
    const composed = composeExportSvg(
      {
        kind: 'svg',
        title: def.title || moduleId,
        filenameBase: 'annexe-' + moduleId,
        svg: contentSvg,
      },
      config,
      fontCss,
    );
    payload.export = {
      svg: composed.svg,
      width: composed.width,
      height: composed.height,
      config,
    };
  }
  return payload;
}

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { input += chunk; });
process.stdin.on('end', async () => {
  try {
    const request = JSON.parse(input || '{}');
    const result = await handle(request);
    process.stdout.write(JSON.stringify(result));
  } catch (error) {
    process.stdout.write(JSON.stringify({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }));
  }
});
`;

fs.writeFileSync(entryPath, source, 'utf8');
try {
  await esbuild.build({
    entryPoints: [entryPath],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node18',
    outfile,
    logLevel: 'warning',
    plugins: [viteGlobPlugin, stubBrowserOnlyPlugin],
    loader: {
      '.ttf': 'dataurl',
      '.otf': 'dataurl',
      '.woff': 'dataurl',
      '.woff2': 'dataurl',
      '.png': 'dataurl',
      '.jpg': 'dataurl',
      '.jpeg': 'dataurl',
      '.webp': 'dataurl',
      '.svg': 'text',
    },
  });
} finally {
  try { fs.unlinkSync(entryPath); } catch { /* ignore */ }
}
console.log(`Bundled annexe runner → ${path.relative(repoRoot, outfile)}`);
