import { z } from 'zod';

export const CANONICAL_CATEGORIES = [
  '寓言故事',
  '哲学与思想',
  '人工智能',
  '科技与工程',
  '认知与心理',
  '科学与自然',
  '社会与文化',
  '其他精选',
];

export const FRONTIER_DOMAINS = [
  'Audio AI',
  'Speech/TTS',
  'Agent Harness',
  'Voice Agent',
  'Embedded/Edge',
  'Systems',
];

export const DateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
export const MonthOrDateSchema = z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/, 'Expected YYYY-MM or YYYY-MM-DD');
export const SlugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Expected kebab-case slug');

export const ParagraphSchema = z.object({
  cn: z.string().min(1),
  en: z.string().optional(),
});

export const BriefSchema = z.object({
  thesis: z.string().min(1),
  takeaways: z.array(z.string().min(1)).min(2).max(5),
  whyRead: z.string().min(1),
});

export const ParableMetaSchema = z.object({
  concept: z.string().min(1),
  conceptCn: z.string().min(1),
  domain: z.string().min(1),
  domainCn: z.string().min(1),
  perspective: z.string().min(1),
  worldSetting: z.string().min(1),
  model: z.string().min(1),
  noteCn: z.string().min(1),
  noteEn: z.string().min(1),
});

export const ArticleSchema = z
  .object({
    id: SlugSchema,
    type: z.enum(['essay', 'parable']),
    date: DateStringSchema,
    title: z.string().min(1),
    titleEn: z.string().optional(),
    subtitle: z.string().optional(),
    author: z.string().min(1),
    source: z.string().min(1),
    originalUrl: z.union([z.string().url(), z.literal('')]).optional(),
    category: z.enum(CANONICAL_CATEGORIES),
    tags: z.array(z.string()),
    readMinutes: z.number().int().positive(),
    wordCount: z.number().int().nonnegative(),
    brief: BriefSchema.optional(),
    parableMeta: ParableMetaSchema.optional(),
    summary: z.string().min(1),
    paragraphs: z.array(ParagraphSchema).min(1),
  })
  .superRefine((val, ctx) => {
    if (val.type === 'essay' && !val.brief) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['brief'],
        message: 'Essay articles must include a 1-minute brief (thesis, takeaways, whyRead).',
      });
    }
    if (val.type === 'parable' && !val.parableMeta) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['parableMeta'],
        message: 'Parable articles must include parableMeta.',
      });
    }
    const hasAnyEn = val.paragraphs.some((p) => (p.en ?? '').trim().length > 0);
    if (hasAnyEn) {
      val.paragraphs.forEach((p, idx) => {
        if (!(p.en ?? '').trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['paragraphs', idx, 'en'],
            message: `Paragraph ${idx + 1} is missing English text while article is bilingual.`,
          });
        }
      });
    }
    if (val.type === 'parable' && val.parableMeta) {
      const { concept, conceptCn } = val.parableMeta;
      const conceptLower = concept.trim().toLowerCase().replace(/^the\s+/i, '');
      const checkSpoiler = (text, label) => {
        const t = String(text || '');
        if (conceptCn && conceptCn.length >= 2 && t.includes(conceptCn)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [label],
            message: `Parable ${label} spoils conceptCn "${conceptCn}".`,
          });
        }
        if (conceptLower.length >= 4 && t.toLowerCase().includes(conceptLower)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [label],
            message: `Parable ${label} spoils concept "${concept}".`,
          });
        }
      };
      checkSpoiler(val.title, 'title');
      checkSpoiler(val.summary, 'summary');
      val.paragraphs.forEach((p, idx) => {
        if (/^\s*(注解[：:]|Note:)/i.test(p.cn) || /^\s*Note:/i.test(p.en || '')) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['paragraphs', idx],
            message: 'Parable note must live in parableMeta.noteCn/noteEn, not in paragraphs.',
          });
        }
        checkSpoiler(p.cn, `paragraphs[${idx}].cn`);
        if (p.en) checkSpoiler(p.en, `paragraphs[${idx}].en`);
      });
    }
  });

export const FrontierItemSchema = z.object({
  id: SlugSchema,
  title: z.string().min(1),
  domain: z.enum(FRONTIER_DOMAINS),
  source: z.string().min(1),
  url: z.string().url(),
  date: DateStringSchema,
  problem: z.string().min(1),
  highlight: z.string().min(1),
  verdict: z.string().min(1),
  worthDeepDive: z.enum(['high', 'medium']),
});

export const OssRadarItemSchema = z.object({
  repo: z.string().regex(/^[^/\s]+\/[^/\s]+$/, 'Expected owner/name'),
  url: z.string().url(),
  desc: z.string().min(1),
  lang: z.string().min(1),
  langColor: z.string().regex(/^#[0-9a-fA-F]{3,8}$/),
  stars: z.string().min(1),
  todayStars: z.string().min(1),
  isNew: z.boolean(),
  matchedTopics: z.array(z.string()),
});

export const FeaturedArticleRefSchema = z.object({
  kind: z.enum(['essay', 'parable']),
  articleSlug: SlugSchema,
  fileRef: z.string().min(1),
});

export const FeaturedSundayDigestSchema = z.object({
  kind: z.literal('sunday-digest'),
  title: z.string().min(1),
  summary: z.string().min(1),
  topRadarRefs: z.array(z.string().min(1)).min(1),
  recommendedResearchId: z.string().min(1),
});

export const EditionSchema = z
  .object({
    date: DateStringSchema,
    issueNumber: z.number().int().positive(),
    weekday: z.string().min(1),
    cadenceType: z.enum(['essay', 'parable', 'sunday-digest']),
    estimatedMinutes: z.number().int().positive(),
    editorNote: z.string().min(1),
    featured: z.union([FeaturedArticleRefSchema, FeaturedSundayDigestSchema]),
    frontierRadar: z.array(FrontierItemSchema).min(1).max(5),
    ossRadar: z.array(OssRadarItemSchema).min(1).max(8),
  })
  .superRefine((val, ctx) => {
    if (val.cadenceType !== val.featured.kind) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['featured', 'kind'],
        message: `featured.kind (${val.featured.kind}) must match cadenceType (${val.cadenceType}).`,
      });
    }
  });

export const ResearchItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  file: z.string().min(1),
  date: MonthOrDateSchema,
  kind: z.enum(['research', 'study']),
  tags: z.array(z.string()),
  description: z.string().min(1),
  estimatedMinutes: z.number().int().positive().optional(),
});

export const ResearchIndexSchema = z.array(ResearchItemSchema);
