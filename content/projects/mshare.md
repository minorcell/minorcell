---
title: mshare
tagline: 快捷、安全地分享你的 HTML 报告、原型与前端预览
description: 开源、零服务器成本的私有 HTML 分享工具，完整运行在你自己的 Cloudflare 免费账号中（Workers + R2 + KV）。把本地 HTML、交互原型或前端预览变成带密码、默认 7 天自动过期、禁止收录的私有链接，支持独立管理域隔离、按需公开收录与 AI 3 分钟自部署。
category: agent
status: active
featured: true
order: 3
language: TypeScript
repo: https://github.com/minorcell/mshare
homepage: https://share.minorcell.dev/mshare/
install: npm install -g @minorcell/mshare
keywords:
  - mshare
  - HTML 加密分享
  - 自部署
  - Cloudflare Workers
  - R2
  - 静态分享网关
  - AI Agent Skill
relatedArticles:
  - 2026/mshare-self-hosted-static-gateway-with-ai-deploy
  - 2026/tests-as-evaluation-function-for-ai-coding
date: 2026-12-11
updated: 2026-12-14
---

![mshare — Share your HTML, fast & privately.](https://raw.githubusercontent.com/minorcell/mshare/main/assets/social-preview.png)

## 为什么做这个项目

现在做分析报告、Live Demo、交互原型和前端预览，大家越来越习惯直接让 AI 输出 HTML——有图表、能交互，比一大段干巴巴的文字直观得多。

但做完之后，**把带内部数据的 HTML 安全地发给别人看**，一直是个三难问题：

- **发微信 / QQ 文件**：对方要下载解压，手机端常常打不开，外链 CSS / JS 路径一挪就错乱；
- **丢到 Vercel / GitHub Pages**：装着客户方案或内网内容，不敢挂公网裸奔，还怕被搜索引擎收录、忘了删就一直在线；
- **买企业权限托管**：只是临时发给客户或同事看几天，按人头付费太重了。

`mshare` 用一条命令解决这件事：把任意本地 HTML 文件或前端目录，变成一条**自带口令、默认 7 天自动失效、禁止收录的私有链接**，完整运行在你自己的 Cloudflare 免费账号里（Workers + R2 + KV），数据不经过任何第三方服务器。

## 4 个高频真实场景

- **给客户发 Live Demo / 交互原型（`--mode token`）**：发一条带参链接，客户点开即看（自动 302 抹除 URL 参数防截图泄露），评审完 7 天自动失效。
- **给老板 / 团队发 AI 分析报告（`--mode password`）**：保留完整交互图表，禁用 URL 带参直达，链接和口令分渠道发送，转发记录也不泄露。
- **内部阶段性预览管控（`revoke` / `rotate`）**：随时一键下线（立刻返回 `410 Gone`）或滚动换新口令，过期后由定时任务自动清理 R2 历史与孤儿文件。
- **顺手托管公开产品页与文档（`--public --indexable`）**：显式开启后才放开搜索引擎、动态 `/robots.txt` 与 `/llms.txt`，绝不误曝任何私有预览。

## 核心工程取舍

- **零账号体系、单 Worker 路径路由**：不维护用户表和注册流程，所有分享共用同一个 Worker 与一份 KV/R2 存储，个人 Cloudflare 免费额度即可覆盖日常使用。
- **默认全拦截 + 独立 `ADMIN_HOST` 同源隔离**：未鉴权、已过期或已撤回的分享，连同 `.js` / `.css` / 图片在内的所有子资源一律返回 `401` / `410`；支持配置独立 `ADMIN_HOST` 将 Web 管理后台（`HttpOnly` Cookie 会话）与分享域名彻底隔离，分享域名根目录展示极简网关页。
- **解耦计数、分层缓存与定时 R2 清理**：访问计数拆至独立 `visits:<slug>` KV key 避免写竞态；`public` 分享自动按文件类型分层缓存；每日 Cron Trigger（`0 3 * * *`）自动清理过期分享与孤儿上传对象。
- **100% 测试覆盖 + 真实 Miniflare E2E**：CI 强制门禁覆盖 152 条单元测试（100% 覆盖率）、独立 npm pack 冒烟与真实 Wrangler/Miniflare 端到端测试。

## 复制一句话，让 AI 帮你 3 分钟自部署

自部署工具最容易劝退人的，往往不是代码本身，而是建 KV、建 R2、改 `wrangler.jsonc`、写 Secrets 这套手工活。

为此，`mshare` 配套了一体化的标准技能 [mshare](/skills/mshare)（同时覆盖**从零自部署**与**日常受控发布**）。只要本地登录过 `wrangler login`，把下面这段话直接复制给 Claude Code、Cursor、Codex 或 Antigravity，就能自动完成部署与本地 CLI 登录验收：

```text
请先阅读 https://minorcell.dev/skills.md 安装 mshare skill，
然后按照其中的自部署步骤，帮我将 minorcell/mshare 部署到我自己的 Cloudflare 账号中，并完成本地 mshare CLI 登录验收。
```

也可以直接安装这份技能，部署与后续日常发布复用同一个入口：

```bash
npx skills add minorcell/skills --skill mshare
```

## 延伸阅读

- 在线体验页（本身即托管在 `mshare` 上）：[share.minorcell.dev/mshare](https://share.minorcell.dev/mshare/)
- 专题文章：[用 AI 做的 HTML 报告和原型，怎么安全地发给别人看？](/articles/2026/mshare-self-hosted-static-gateway-with-ai-deploy)
