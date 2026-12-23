import fs from 'node:fs';
import path from 'node:path';
import {
  ArticleSchema,
  EditionSchema,
  ResearchIndexSchema,
} from './schemas.mjs';

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, 'content');

export interface Paragraph {
  cn: string;
  en?: string;
}

export interface ArticleBrief {
  thesis: string;
  takeaways: string[];
  whyRead: string;
}

export interface ParableMeta {
  concept: string;
  conceptCn: string;
  domain: string;
  domainCn: string;
  perspective: string;
  worldSetting: string;
  model: string;
  noteCn: string;
  noteEn: string;
}

export interface Article {
  id: string;
  type: 'essay' | 'parable';
  date: string;
  title: string;
  titleEn?: string;
  subtitle?: string;
  author: string;
  source: string;
  originalUrl?: string;
  category: string;
  tags: string[];
  readMinutes: number;
  wordCount: number;
  brief?: ArticleBrief;
  parableMeta?: ParableMeta;
  summary: string;
  paragraphs: Paragraph[];
  fileRef: string;
  editionDate?: string;
}

export interface FrontierItem {
  id: string;
  title: string;
  domain: string;
  source: string;
  url: string;
  date: string;
  problem: string;
  highlight: string;
  verdict: string;
  worthDeepDive: 'high' | 'medium';
}

export interface OssRadarItem {
  repo: string;
  url: string;
  desc: string;
  lang: string;
  langColor: string;
  stars: string;
  todayStars: string;
  isNew: boolean;
  matchedTopics: string[];
}

export type FeaturedSlot =
  | {
      kind: 'essay' | 'parable';
      articleSlug: string;
      fileRef: string;
    }
  | {
      kind: 'sunday-digest';
      title: string;
      summary: string;
      topRadarRefs: string[];
      recommendedResearchId: string;
    };

export interface Edition {
  date: string;
  issueNumber: number;
  weekday: string;
  cadenceType: 'essay' | 'parable' | 'sunday-digest';
  estimatedMinutes: number;
  editorNote: string;
  featured: FeaturedSlot;
  frontierRadar: FrontierItem[];
  ossRadar: OssRadarItem[];
}

export interface ResearchItem {
  id: string;
  title: string;
  file: string;
  date: string;
  kind: 'research' | 'study';
  tags: string[];
  description: string;
  estimatedMinutes?: number;
}

export interface LegacyIndexEntry {
  id: string;
  title: string;
  subtitle?: string;
  author: string;
  source: string;
  date: string;
  month: string;
  category: string;
  tags: string[];
  summary: string;
  readMinutes: number;
  isParable: boolean;
  hasEnglish: boolean;
  aligned: boolean;
}

export interface LegacyTrendingIndex {
  months: Array<{
    month: string;
    days: number;
    repos: number;
  }>;
  totalDays: number;
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
}

function walkJsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkJsonFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      results.push(full);
    }
  }
  return results;
}

export function getAllEditions(): Edition[] {
  const dir = path.join(CONTENT_DIR, 'editions');
  if (!fs.existsSync(dir)) return [];
  const editions = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const parsed = EditionSchema.parse(readJson(path.join(dir, f)));
      return parsed as Edition;
    });
  // Strictly newest first
  editions.sort((a, b) => {
    const cmp = b.date.localeCompare(a.date);
    return cmp !== 0 ? cmp : b.issueNumber - a.issueNumber;
  });
  return editions;
}

export function getLatestEdition(): Edition | null {
  const all = getAllEditions();
  return all.length > 0 ? all[0] : null;
}

export function getAllArticles(): Article[] {
  const dir = path.join(CONTENT_DIR, 'articles');
  const editions = getAllEditions();
  const editionBySlug = new Map<string, string>();
  for (const ed of editions) {
    if (ed.featured.kind !== 'sunday-digest') {
      editionBySlug.set(ed.featured.articleSlug, ed.date);
    }
  }

  const articles = walkJsonFiles(dir).map((fullPath) => {
    const rel = path.relative(ROOT, fullPath).split(path.sep).join('/');
    const parsed = ArticleSchema.parse(readJson(fullPath));
    return {
      ...(parsed as Omit<Article, 'fileRef' | 'editionDate'>),
      fileRef: rel,
      editionDate: editionBySlug.get(parsed.id) || parsed.date,
    };
  });

  // Strictly newest first, deterministic tie-breaker by id
  articles.sort((a, b) => {
    const cmp = b.date.localeCompare(a.date);
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });
  return articles;
}

export function getArticleBySlug(slug: string): Article | null {
  return getAllArticles().find((a) => a.id === slug) ?? null;
}

export function getArticleNeighbors(slug: string): {
  older: Article | null;
  newer: Article | null;
} {
  const all = getAllArticles(); // index 0 = newest
  const idx = all.findIndex((a) => a.id === slug);
  if (idx === -1) return { older: null, newer: null };
  return {
    newer: idx > 0 ? all[idx - 1] : null,
    older: idx < all.length - 1 ? all[idx + 1] : null,
  };
}

export function getEditionNeighbors(date: string): {
  older: Edition | null;
  newer: Edition | null;
} {
  const all = getAllEditions(); // index 0 = newest
  const idx = all.findIndex((e) => e.date === date);
  if (idx === -1) return { older: null, newer: null };
  return {
    newer: idx > 0 ? all[idx - 1] : null,
    older: idx < all.length - 1 ? all[idx + 1] : null,
  };
}

export function getAllResearch(): ResearchItem[] {
  const filePath = path.join(CONTENT_DIR, 'research', 'index.json');
  if (!fs.existsSync(filePath)) return [];
  const items = ResearchIndexSchema.parse(readJson(filePath)) as ResearchItem[];
  // Strictly newest first
  items.sort((a, b) => {
    const cmp = b.date.localeCompare(a.date);
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });
  return items;
}

export function getLegacyIndex(): LegacyIndexEntry[] {
  const filePath = path.join(CONTENT_DIR, 'legacy', 'index.json');
  if (!fs.existsSync(filePath)) return [];
  return readJson<LegacyIndexEntry[]>(filePath);
}

export function getLegacyStats(): Record<string, unknown> {
  const filePath = path.join(CONTENT_DIR, 'legacy', 'stats.json');
  if (!fs.existsSync(filePath)) return {};
  return readJson<Record<string, unknown>>(filePath);
}

export function getLegacyMonths(): string[] {
  const dir = path.join(CONTENT_DIR, 'legacy', 'months');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d{4}-\d{2}\.json$/.test(f))
    .map((f) => f.replace(/\.json$/, ''))
    .sort((a, b) => b.localeCompare(a));
}

export function getLegacyMonthData(month: string): unknown {
  const filePath = path.join(CONTENT_DIR, 'legacy', 'months', `${month}.json`);
  if (!fs.existsSync(filePath)) return [];
  return readJson(filePath);
}

export function getLegacyTrendingIndex(): LegacyTrendingIndex {
  const filePath = path.join(CONTENT_DIR, 'legacy', 'trending', 'index.json');
  if (!fs.existsSync(filePath)) return { months: [], totalDays: 0 };
  return readJson<LegacyTrendingIndex>(filePath);
}

export function getLegacyTrendingMonth(month: string): unknown {
  const filePath = path.join(CONTENT_DIR, 'legacy', 'trending', `${month}.json`);
  if (!fs.existsSync(filePath)) return [];
  return readJson(filePath);
}
