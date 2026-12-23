# Daily Folio Site — Content Contract

本仓库（`site/`）是**纯静态网站承载仓**，不包含任何爬虫、LLM Prompt、代理或定时任务代码。
所有外部工具（如 `publisher/` 或 Agent Skills）必须严格遵守本契约向本仓库写入内容。

## 唯一合法写入路径

| 路径 | 用途 | 格式 |
|------|------|------|
| `content/editions/YYYY-MM-DD.json` | 每日刊期数据 | 符合 `EditionSchema` |
| `content/articles/YYYY/MM/YYYY-MM-DD-<slug>.json` | 新刊头版长文 / 寓言正文 | 符合 `ArticleSchema` |
| `content/research/index.json` | Deep Research 与学习专题索引 | `ResearchItemSchema[]`（按日期降序） |
| `public/research/<file-or-dir>` | Deep Research 静态 HTML 资产 | 独立 HTML 或子目录 |
| `content/legacy/` | 只读历史归档（仅一次性迁移写入） | 索引 + 月度分片 |

## 数据 Schema 要点

完整校验规则以 `src/lib/schemas.mjs` 为唯一事实源：

1. **分类枚举（严禁新增碎片分类）**：
   `寓言故事`、`哲学与思想`、`人工智能`、`科技与工程`、`认知与心理`、`科学与自然`、`社会与文化`、`其他精选`
2. **寓言防剧透硬约束**：
   - `type === "parable"` 时，必填 `parableMeta`（含 `concept`、`conceptCn`、`domain`、`domainCn`、`perspective`、`worldSetting`、`model`、`noteCn`、`noteEn`）。
   - `paragraphs` 仅存放故事正文，**禁止**包含 `注解：` / `Note:` 段落，且正文、`title`、`summary` 中**禁止**出现 `concept` / `conceptCn`（由折叠盲盒在阅读完毕后揭晓）。
3. **长文导读硬约束**：
   - `type === "essay"` 时，必填 `brief`（`thesis`、`takeaways` 2-4 条、`whyRead`）。
4. **双语段落对齐**：
   - 严禁写入冗余的 `content_cn` / `content_en`；仅保留 `paragraphs: [{ cn, en? }]`。
   - 若文章存在任意非空 `en`，则每个段落的 `en` 必须非空。
5. **全局唯一与引用完整性**：
   - `content/articles/` 中所有 `id` 必须全局唯一。
   - `edition.featured.fileRef` 必须指向实际存在的文章 JSON 文件。
   - `edition.cadenceType === "sunday-digest"` 时，`recommendedResearchId` 必须存在于 `content/research/index.json`。

## 静态 JSON API（供移动端 App / 快捷指令 / TTS 早报消费）

构建后自动输出至 `dist/`：
- `/api/today.json` — 最新一期完整早报 + 头版正文摘要
- `/api/editions.json` — 全部刊期目录
- `/api/editions/<YYYY-MM-DD>.json` — 指定期数完整内容
- `/api/research.json` — 研报与学习专题列表（倒序）
- `/api/legacy/index.json` — 历史资料库检索索引
- `/api/legacy/<YYYY-MM>.json` — 历史资料库月度分片
- `/feed.xml` — RSS 2.0（仅最新 30 期）

## 校验与构建门禁

任何工具修改 `content/` 或 `public/research/` 后，**必须**执行并通过：

```bash
npm run validate && npm run build
```

GitHub Actions 仅发布 `./dist`，不会将源数据、配置或脚本部署到公网。
