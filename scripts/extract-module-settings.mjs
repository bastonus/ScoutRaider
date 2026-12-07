/**
 * Extract every module's `*_SETTINGS` array from the TypeScript sources into a
 * JSON file consumed by the Python MCP catalog. This keeps MCP parameters
 * aligned with the real UI settings instead of duplicating them by hand.
 *
 * Usage: node scripts/extract-module-settings.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const modulesDir = path.join(repoRoot, 'src', 'modules');
const outputPath = path.join(repoRoot, 'backend', 'app', 'modules', 'module_settings.generated.json');
const catalogOutputPath = path.join(repoRoot, 'backend', 'app', 'modules', 'module_catalog.generated.json');

function literal(node) {
  if (!node) return undefined;
  switch (node.kind) {
    case ts.SyntaxKind.StringLiteral:
    case ts.SyntaxKind.NoSubstitutionTemplateLiteral:
      return node.text;
    case ts.SyntaxKind.NumericLiteral:
      return Number(node.text);
    case ts.SyntaxKind.TrueKeyword:
      return true;
    case ts.SyntaxKind.FalseKeyword:
      return false;
    case ts.SyntaxKind.NullKeyword:
      return null;
    case ts.SyntaxKind.PrefixUnaryExpression: {
      const value = literal(node.operand);
      if (typeof value === 'number' && node.operator === ts.SyntaxKind.MinusToken) return -value;
      return value;
    }
    case ts.SyntaxKind.ParenthesizedExpression:
    case ts.SyntaxKind.AsExpression:
    case ts.SyntaxKind.TypeAssertionExpression:
    case ts.SyntaxKind.SatisfiesExpression:
      return literal(node.expression);
    case ts.SyntaxKind.ArrayLiteralExpression:
      return node.elements.map((element) => literal(element));
    case ts.SyntaxKind.ObjectLiteralExpression: {
      const object = {};
      for (const property of node.properties) {
        if (ts.isPropertyAssignment(property)) {
          const name = property.name.getText ? property.name.getText().replace(/^['"]|['"]$/g, '') : undefined;
          if (name) object[name] = literal(property.initializer);
        }
      }
      return object;
    }
    default:
      return undefined;
  }
}

const modules = {};
const catalogModules = [];
for (const entry of fs.readdirSync(modulesDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const folder = entry.name;
  const indexPath = path.join(modulesDir, folder, 'index.ts');
  const manifestPath = path.join(modulesDir, folder, 'manifest.json');
  let manifest = null;
  if (fs.existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      catalogModules.push({ folder, manifest });
    } catch {
      /* ignore invalid manifest */
    }
  }
  if (!fs.existsSync(indexPath)) continue;
  const source = fs.readFileSync(indexPath, 'utf8');
  const sourceFile = ts.createSourceFile(indexPath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let settings = null;

  sourceFile.forEachChild((node) => {
    if (!ts.isVariableStatement(node)) return;
    const exported = node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) return;
    for (const declaration of node.declarationList.declarations) {
      const name = declaration.name.getText(sourceFile);
      if (!/_SETTINGS$/.test(name) || !declaration.initializer) continue;
      const value = literal(declaration.initializer);
      if (Array.isArray(value) && value.length > 0) {
        settings = value.filter((item) => item && typeof item === 'object' && item.key);
      }
    }
  });

  if (settings && settings.length > 0) {
    modules[folder] = settings;
  }
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(
  outputPath,
  JSON.stringify({ generatedAt: new Date().toISOString(), modules }, null, 2) + '\n',
  'utf8',
);
fs.writeFileSync(
  catalogOutputPath,
  JSON.stringify({ generatedAt: new Date().toISOString(), modules: catalogModules }, null, 2) + '\n',
  'utf8',
);
console.log(`Extracted settings for ${Object.keys(modules).length} modules → ${path.relative(repoRoot, outputPath)}`);
console.log(`Extracted ${catalogModules.length} manifests → ${path.relative(repoRoot, catalogOutputPath)}`);
