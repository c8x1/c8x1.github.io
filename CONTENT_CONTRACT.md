# Daily Folio Site — Thin-Shell Architecture

本仓库（`c8x1/c8x1.github.io`）是**纯前端壳承载仓**，不包含任何每日刊 JSON、文章正文、历史归档、爬虫、LLM Prompt 或后端密钥。

## 数据归属边界

| 类别 | 承载位置 | 说明 |
| :--- | :--- | :--- |
| 前端 UI 壳（HTML / CSS / JS） | 本仓库（GitHub Pages）+ 阿里云 VPS `pb_public/` | 仅含纸墨排版样式与动态渲染脚本，零私人数据 |
| 每日刊 / 文章 / 寓言 / 研报元数据 | 私人 PocketBase 数据库（HTTPS） | 严格鉴权（未登录返回 `totalItems: 0`），禁止公开注册 |
| 历史文章（445 篇）与 Trending（189 天） | 私人 PocketBase 数据库（HTTPS） | 按需分页与按月懒加载 |
| 阅读状态（已读/收藏）与灵感队列 | 私人 PocketBase 数据库（HTTPS） | Web 与未来手机 App 双向同源 |
| 深度研报 HTML 与 4 个学习专题站 | 本仓库 `public/research/` 与学习子目录 | 保留在 GitHub Pages 静态托管，节省云服务器流量 |

## 路由约定（动态壳）

- `/` — 今日最新刊（PocketBase `editions` + `expand=featuredArticle`）
- `/edition/?date=YYYY-MM-DD` — 指定刊期
- `/read/?slug=<slug>` — 双语长文 / 密封概念寓言阅读器
- `/editions/` — 往期目录
- `/research/` — 案头研报与学习专题检索台
- `/saved/` — 收藏夹与灵感队列（`idea_queue`）
- `/archive/` — 历史资料库与历史 Trending
- `/archive/read/?slug=<slug>` — 历史文章阅读器

## 后端地址配置与隐私红线

- 公开仓库**严禁**硬编码私有服务器 IP、密码或 API Token。
- 部署在 PocketBase 同源 `pb_public/` 下时自动探测当前 `origin`。
- 访问 GitHub Pages 时，首次在登录门禁填入 `https://` 后端地址（仅保存在浏览器 `localStorage`）；也支持一次性书签参数 `#pb=https://your-pocketbase-host`（读取后立即从地址栏清除）。
- 在 HTTPS 页面上浏览器会拦截 `http://` 后端请求，后端必须开启 HTTPS。

## 校验与构建门禁

```bash
npm run validate && ASTRO_TELEMETRY_DISABLED=1 npm run build
```

`npm run validate` 会强制检查：`content/` 不存在、关键壳文件齐全、`public/research/` 完整、源码无硬编码私有 IP 或密钥。
