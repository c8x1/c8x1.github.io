#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ArticleSchema,
  EditionSchema,
  ResearchIndexSchema,
} from '../src/lib/schemas.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT = path.join(ROOT, 'content');

const errors = [];
const warnings = [];

function walkJson(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkJson(full));
    else if (e.isFile() && e.name.endsWith('.json')) out.push(full);
  }
  return out;
}

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

// 1. Validate articles
const articleDir = path.join(CONTENT, 'articles');
const articleFiles = walkJson(articleDir);
const articleIds = new Map();
const articleRefs = new Set();

for (const file of articleFiles) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  try {
    const data = readJson(file);
    if ('content_cn' in data || 'content_en' in data) {
      errors.push(`${rel}: redundant content_cn/content_en fields are forbidden.`);
    }
    const parsed = ArticleSchema.parse(data);
    if (articleIds.has(parsed.id)) {
      errors.push(`${rel}: duplicate article id "${parsed.id}" (already in ${articleIds.get(parsed.id)}).`);
    } else {
      articleIds.set(parsed.id, rel);
    }
    articleRefs.add(rel);
  } catch (err) {
    errors.push(`${rel}: ${err.message}`);
  }
}

// 2. Validate research index
const researchPath = path.join(CONTENT, 'research', 'index.json');
const researchIds = new Set();
if (fs.existsSync(researchPath)) {
  try {
    const items = ResearchIndexSchema.parse(readJson(researchPath));
    for (const item of items) {
      if (researchIds.has(item.id)) {
        errors.push(`content/research/index.json: duplicate id "${item.id}".`);
      }
      researchIds.add(item.id);
      if (!/^https?:\/\//i.test(item.file)) {
        const assetPath = path.join(ROOT, 'public', item.file);
        if (!fs.existsSync(assetPath)) {
          errors.push(`content/research/index.json: missing asset public/${item.file} for "${item.id}".`);
        }
      }
    }
  } catch (err) {
    errors.push(`content/research/index.json: ${err.message}`);
  }
} else {
  warnings.push('content/research/index.json does not exist yet.');
}

// 3. Validate editions
const editionsDir = path.join(CONTENT, 'editions');
const editionFiles = walkJson(editionsDir);
const issueNumbers = new Map();

for (const file of editionFiles) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  try {
    const data = readJson(file);
    const parsed = EditionSchema.parse(data);
    const expectedName = `${parsed.date}.json`;
    if (path.basename(file) !== expectedName) {
      errors.push(`${rel}: filename must match edition date (${expectedName}).`);
    }
    if (issueNumbers.has(parsed.issueNumber)) {
      errors.push(`${rel}: duplicate issueNumber ${parsed.issueNumber} (also in ${issueNumbers.get(parsed.issueNumber)}).`);
    } else {
      issueNumbers.set(parsed.issueNumber, rel);
    }
    if (parsed.featured.kind === 'sunday-digest') {
      if (researchIds.size > 0 && !researchIds.has(parsed.featured.recommendedResearchId)) {
        errors.push(`${rel}: recommendedResearchId "${parsed.featured.recommendedResearchId}" not found in research/index.json.`);
      }
    } else {
      const normalizedRef = parsed.featured.fileRef.replace(/^\/+/, '');
      if (!articleRefs.has(normalizedRef)) {
        errors.push(`${rel}: featured.fileRef "${parsed.featured.fileRef}" does not exist or failed validation.`);
      }
      if (!articleIds.has(parsed.featured.articleSlug)) {
        errors.push(`${rel}: featured.articleSlug "${parsed.featured.articleSlug}" not found in articles.`);
      }
    }
  } catch (err) {
    errors.push(`${rel}: ${err.message}`);
  }
}

// 4. Check legacy index if present
const legacyIndexPath = path.join(CONTENT, 'legacy', 'index.json');
let legacyCount = 0;
if (fs.existsSync(legacyIndexPath)) {
  try {
    const legacy = readJson(legacyIndexPath);
    if (!Array.isArray(legacy)) {
      errors.push('content/legacy/index.json: must be an array.');
    } else {
      legacyCount = legacy.length;
      const seen = new Set();
      for (const item of legacy) {
        if (!item.id || !item.month) {
          errors.push(`content/legacy/index.json: entry missing id or month (${item.title || 'unknown'}).`);
        }
        if (seen.has(item.id)) {
          errors.push(`content/legacy/index.json: duplicate legacy id "${item.id}".`);
        }
        seen.add(item.id);
      }
    }
  } catch (err) {
    errors.push(`content/legacy/index.json: ${err.message}`);
  }
}

console.log(
  `Validated: ${editionFiles.length} editions, ${articleFiles.length} articles, ${researchIds.size} research/study items, ${legacyCount} legacy items.`
);

if (warnings.length) {
  for (const w of warnings) console.warn(`WARN: ${w}`);
}

if (errors.length) {
  console.error(`\nFAILED with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('0 errors — content contract check passed.');
