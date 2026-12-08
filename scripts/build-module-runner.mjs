/**
 * Bundle every frontend module into a Node runner used by the Python MCP
 * backend. This keeps encoding/decoding/SVG behaviour identical to the app
 * without porting 400+ modules by hand.
 *
 * Usage: node scripts/build-module-runner.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const modulesDir = path.join(repoRoot, 'src', 'modules');
const entryPath = path.join(__dirname, '.module-runner.entry.ts');
const outfile = path.join(repoRoot, 'backend', 'app', 'modules', 'module_runner.mjs');

const entries = [];
for (const entry of fs.readdirSync(modulesDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
  if (!entry.isDirectory()) continue;
  const folder = entry.name;
  const indexPath = path.join(modulesDir, folder, 'index.ts');
  if (!fs.existsSync(indexPath)) continue;
  let manifest = {};
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(modulesDir, folder, 'manifest.json'), 'utf8'));
  } catch { /* ignore */ }
  entries.push({ folder, id: manifest.id || folder, name: manifest.name || folder, indexPath });
}

const imports = entries.map((entry, index) => `import m${index} from ${JSON.stringify(entry.indexPath.replace(/\\/g, '/'))};`).join('\n');
const mapping = entries.flatMap((entry, index) => {
  const keys = [entry.folder, entry.id].filter(Boolean);
  return keys.map((key) => `${JSON.stringify(String(key).toLowerCase())}: m${index}`);
}).join(',\n  ');

const source = `${imports}

const MODULES = {
  ${mapping}
};

function normalizeResult(result) {
  if (result === null || result === undefined) return {};
  if (typeof result === 'string') return { encoded_text: result };
  if (typeof result === 'object') return result;
  return { encoded_text: String(result) };
}

// Some modules expose encode(text, key) instead of encode(text, options).
// Try the options object first, then the raw key string, then defaults.
function safeCall(fn, text, opts, extra) {
  const attempts = [() => fn(text, opts, extra)];
  if (opts && typeof opts.key === 'string') attempts.push(() => fn(text, opts.key, extra));
  if (opts && typeof opts.vigenere_key === 'string') attempts.push(() => fn(text, opts.vigenere_key, extra));
  attempts.push(() => fn(text));
  let firstError;
  for (const attempt of attempts) {
    try {
      const value = attempt();
      if (value !== undefined) return value;
    } catch (error) {
      if (!firstError) firstError = error;
    }
  }
  if (firstError) throw firstError;
  return undefined;
}

function run(moduleId, text, options = {}, mode = 'encode') {
  const key = String(moduleId || '').toLowerCase().trim();
  const mod = MODULES[key];
  if (!mod) throw new Error('Unknown module: ' + moduleId);
  const opts = { ...(options || {}) };
  if (opts.vigenere_key !== undefined && opts.key === undefined) opts.key = opts.vigenere_key;
  if (opts.verticalStyle !== undefined && opts.style === undefined) opts.style = opts.verticalStyle;
  let raw;
  let encodedRaw;
  if (mode === 'svg') {
    const renderFn = typeof mod.renderSVG === 'function' ? mod.renderSVG
      : typeof mod.renderSvg === 'function' ? mod.renderSvg
      : null;
    if (renderFn) raw = safeCall(renderFn, text, opts);
    if (raw === undefined && typeof mod.transform === 'function') raw = safeCall(mod.transform, text, opts);
    if (raw === undefined && typeof mod.encode === 'function') raw = safeCall(mod.encode, text, opts);
    if (typeof mod.transform === 'function') encodedRaw = safeCall(mod.transform, text, opts);
    else if (typeof mod.encode === 'function') encodedRaw = safeCall(mod.encode, text, opts);
  } else if (mode === 'decode') {
    if (typeof mod.decode === 'function') {
      raw = safeCall(mod.decode, text, opts);
    } else if (typeof mod.transform === 'function') {
      raw = safeCall(mod.transform, text, { ...opts, decode: true });
    }
    encodedRaw = raw;
  } else {
    if (typeof mod.transform === 'function') raw = safeCall(mod.transform, text, opts);
    else if (typeof mod.encode === 'function') raw = safeCall(mod.encode, text, opts);
    encodedRaw = raw;
  }
  const result = normalizeResult(encodedRaw ?? raw);
  const svgResult = normalizeResult(raw);
  const encoded = result.encoded_text ?? result.encodedText ?? result.text ?? (typeof encodedRaw === 'string' ? encodedRaw : '');
  return {
    ok: true,
    module_id: mod.id || moduleId,
    encoded_text: encoded,
    svg_content: typeof raw === 'string' && /^\\s*<svg[\\s>]/i.test(raw) ? raw : (svgResult.svg ?? svgResult.svg_content ?? result.svg ?? result.svg_content ?? null),
    raw: result,
  };
}

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { input += chunk; });
process.stdin.on('end', () => {
  try {
    const request = JSON.parse(input || '{}');
    const result = run(request.module_id, request.text ?? '', request.options ?? {}, request.mode ?? 'encode');
    process.stdout.write(JSON.stringify(result));
  } catch (error) {
    process.stdout.write(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }));
  }
});
`;

fs.writeFileSync(entryPath, source, 'utf8');
await esbuild.build({
  entryPoints: [entryPath],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  outfile,
  logLevel: 'warning',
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
try { fs.unlinkSync(entryPath); } catch { /* ignore */ }
console.log(`Bundled ${entries.length} modules → ${path.relative(repoRoot, outfile)}`);
