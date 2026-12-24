#!/usr/bin/env node
/**
 * Thin-shell integrity & hygiene validator for Daily Folio public repository.
 * Guarantees:
 *   1. No private content/ directory is baked into the public GitHub repo.
 *   2. Required shell pages and client scripts exist.
 *   3. Static research HTML assets remain intact.
 *   4. Zero hardcoded private server IPs, passwords, or tokens in src/ or public/*.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const errors = [];

// 1. Ensure content/ directory is gone
if (fs.existsSync(path.join(ROOT, 'content'))) {
  errors.push('content/ directory must not exist in thin-shell public repo.');
}

// 2. Ensure required shell pages and client assets exist
const requiredFiles = [
  'src/pages/index.astro',
  'src/pages/edition.astro',
  'src/pages/read.astro',
  'src/pages/editions.astro',
  'src/pages/research.astro',
  'src/pages/saved.astro',
  'src/pages/archive.astro',
  'src/pages/archive/read.astro',
  'public/folio-client.js',
  'public/folio-sync.js',
  'public/folio-app.js',
  'public/robots.txt',
  'public/sw.js',
];

for (const rel of requiredFiles) {
  if (!fs.existsSync(path.join(ROOT, rel))) {
    errors.push(`Missing required shell file: ${rel}`);
  }
}

// 3. Ensure static research/ assets remain intact
const researchDir = path.join(ROOT, 'public', 'research');
if (!fs.existsSync(researchDir)) {
  errors.push('Missing public/research/ directory.');
} else {
  const entries = fs.readdirSync(researchDir);
  const htmlCount = entries.filter((f) => f.endsWith('.html')).length;
  if (htmlCount === 0) {
    errors.push('public/research/ contains no HTML reports.');
  }
}

// 4. Scan src/ and public/*.js for forbidden private IP or secrets
const forbiddenPatterns = [
  { label: 'hardcoded private ECS IP', regex: /\b8\.136\.217\.90\b/ },
  { label: 'PB_ADMIN_PASSWORD assignment', regex: /PB_ADMIN_PASSWORD\s*[:=]\s*['"][^'"]+['"]/ },
  { label: 'PB_USER_PASSWORD assignment', regex: /PB_USER_PASSWORD\s*[:=]\s*['"][^'"]+['"]/ },
  { label: 'Gemini API key', regex: /AIza[0-9A-Za-z_-]{35}/ },
  { label: 'GitHub token', regex: /gh[pousr]_[0-9A-Za-z]{36,}/ },
];

function walkFiles(dir, filterFn) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(full, filterFn));
    else if (e.isFile() && filterFn(full)) out.push(full);
  }
  return out;
}

const scanTargets = [
  ...walkFiles(path.join(ROOT, 'src'), (f) => /\.(astro|ts|js|mjs|css)$/.test(f)),
  ...fs
    .readdirSync(path.join(ROOT, 'public'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => path.join(ROOT, 'public', f)),
];

for (const fp of scanTargets) {
  const rel = path.relative(ROOT, fp).split(path.sep).join('/');
  const text = fs.readFileSync(fp, 'utf-8');
  for (const pat of forbiddenPatterns) {
    if (pat.regex.test(text)) {
      errors.push(`${rel}: forbidden ${pat.label} detected.`);
    }
  }
}

console.log(
  `Validated thin shell: ${requiredFiles.length} required files checked, ${scanTargets.length} source files scanned.`
);

if (errors.length) {
  console.error(`\nFAILED with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('0 errors — thin-shell contract check passed.');
