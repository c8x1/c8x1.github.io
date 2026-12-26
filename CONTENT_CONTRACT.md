# Daily Folio Site — Thin-Shell Architecture (v4.1)

本仓库（`c8x1/c8x1.github.io`）是**纯前端壳承载仓**，不包含任何每日刊 JSON、文章正文、历史归档、爬虫、LLM Prompt 或后端密钥。

## 权限与数据归属边界

采用 **「读公开、写登录」** 模式：打开网页即看全部内容，无需登录门禁；所有写入、收藏同步、队列预约、反馈提交与品味档案编辑必须持读者 JWT（180 天有效期 + 前端静默 `auth-refresh` 续期）。

| 类别 | 承载位置 | 权限规则 |
| :--- | :--- | :--- |
| 前端 UI 壳（HTML / CSS / JS） | 本仓库（GitHub Pages）+ 阿里云 VPS `pb_public/` | 公开静态资源，零私人数据与密码 |
| 每日刊 / 文章 / 寓言 / 论文精读 / 开源深拆 / 研报元数据 | PocketBase 数据库（HTTPS） | **公开只读 / 仅管理员可写** |
| 历史文章（445 篇）与 Trending（189 天） | PocketBase 数据库（HTTPS） | **公开只读 / 仅管理员可写** |
| 个人状态（`reading_states`、`idea_queue`、`signal_reactions`、`daily_feedback`、`taste_profile`） | PocketBase 数据库（HTTPS） | **仅登录本人可读写**（Web ↔ App 同源） |
| 历史深度研报 HTML 与 4 个学习专题站 | 本仓库 `public/research/` 与学习子目录 | GitHub Pages 静态托管，节省服务器流量 |

## 路由约定（动态壳）

- `/` — 今日最新刊（PocketBase `editions` + `expand=featuredArticle,featuredPaper,featuredOssDive`）
- `/edition/?date=YYYY-MM-DD` — 指定刊期
- `/read/?slug=<slug>` — 双语长文 / 密封概念寓言阅读器
- `/paper/` 与 `/paper/?slug=<slug>` — 论文精读（李沐三遍法）归档与阅读器
- `/oss/` 与 `/oss/?slug=<slug>` — 开源架构深拆归档与阅读器
- `/editions/` — 往期目录
- `/saved/` — 三大个人队列（延迟寓言池 / 待精读论文 / 待深拆开源）、4 象限品味知识库、反馈日志与收藏夹
- `/archive/` — 历史资料库与历史 Trending
- `/archive/read/?slug=<slug>` — 历史文章阅读器
- `/research/` — 历史研报与学习专题归档（低干扰收拢至页脚与历史库）

## 后端地址与安全红线

- 公开仓库**严禁**出现任何密码、API Key、Admin 凭证或 Token（由 `npm run validate` 自动拦截）。
- 默认后端地址通过 `PUBLIC_PB_URL` 注入，部署在 PocketBase 同源 `pb_public/` 下时自动优先使用当前 `origin`，也支持在「云同步」弹窗手动覆盖或使用 `#pb=<url>` 临时引导。
- 在 HTTPS 页面上浏览器会拦截 `http://` 后端请求，后端必须开启 HTTPS。

## 校验与构建门禁

```bash
npm run validate && ASTRO_TELEMETRY_DISABLED=1 npm run build
```
