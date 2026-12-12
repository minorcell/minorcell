---
title: mshare
tagline: 自部署的 Cloudflare 受控静态分享网关
description: 开源、可自部署的受控静态分享网关，基于 Cloudflare Workers + R2 + KV 完整运行在你自己的账号中。将任意单文件 HTML、SPA 或前端静态产物一键发布到自己的域名下，默认口令保护、7 天自动过期、全子资源拦截与 100% 测试覆盖，并配套 AI Agent 一键自部署 Skill。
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
  - 自部署
  - Cloudflare Workers
  - R2
  - 静态分享网关
  - AI Agent Skill
relatedArticles:
  - 2026/mshare-self-hosted-static-gateway-with-ai-deploy
  - 2026/tests-as-evaluation-function-for-ai-coding
date: 2026-12-11
updated: 2026-12-12
---

## 为什么做这个项目

日常研发与交付中，经常需要把一个前端构建预览、交互原型、内部文档或单文件 HTML 报告发给同事或客户看一眼。

但现有的分享方式总有一段空白：直接发 `.html` 或压缩包在聊天软件里预览受限；丢到 GitHub Pages 或 Vercel 需要为每个临时页面单独建项目，还容易默认公网裸奔、忘记清理；交给第三方 SaaS 又不想把内部资料放在别人服务器上。

`mshare` 是一个开源、可自部署的通用私有静态分享网关，完整运行在你自己的 Cloudflare 账号中。无论内容来自前端构建、文档工具还是 AI 生成，所有分享都共用同一个 Worker，按路径 `https://<your-domain>/<slug>/` 分发，默认强制口令保护和 7 天自动过期。

## 核心工程取舍

- **零账号体系、单 Worker 路径路由**：不维护用户表和注册流程，用单个 `ADMIN_TOKEN` 管理发布与下线，所有页面共用一个 Worker 与一份 KV/R2 存储，个人 Cloudflare 免费额度即可覆盖日常使用。
- **默认全拦截与按 `slug` 隔离**：未鉴权、已过期或已下线的分享，连同 `.js` / `.css` / `.json` 在内的所有子资源一律返回 `401` / `410`；校验通过后下发 `Path=/<slug>/` 作用域的 `HttpOnly` Cookie，杜绝跨项目越权。
- **版本化原子发布**：每次 `mshare deploy` 写入独立的 R2 版本前缀，再通过 KV 原子切换生效版本，更新时不中断在线访问；口令采用 AES-GCM 对称加密存 KV，兼顾静态安全与管理 Portal 一键复制。
- **100% 测试覆盖**：沿用 Vitest 100% 覆盖率与 OXC Lint/Format 门禁，确保鉴权边界、Cookie 隔离与过期下线逻辑在每次迭代中都可控。

## 复制一句话，让 AI 帮你 3 分钟自部署

自部署项目最容易劝退人的，往往不是代码本身，而是创建 KV、建 R2 Bucket、改 `wrangler.jsonc`、配 Secret 这套前置手工活。

为此，`mshare` 配套了一体化的标准技能 [mshare](/skills/mshare)（统一维护在 `minorcell/skills`，同时覆盖**从零自部署**与**日常受控发布**）。把下面这段话直接复制给 Claude Code、Cursor、Codex 或 Antigravity，就能自动完成环境探测、云端资源创建、高熵密钥注入与本地 CLI 验收：

```text
请先阅读 https://minorcell.dev/skills.md 安装 mshare skill，
然后按照其中的自部署步骤，帮我将 minorcell/mshare 部署到我自己的 Cloudflare 账号中，并完成本地 mshare CLI 登录验收。
```

也可以直接安装这份技能，部署与后续日常发布复用同一个入口：

```bash
npx skills add minorcell/skills --skill mshare
```

## 延伸阅读

关于这套网关的架构细节、安全边界，以及“用标准 Agent Skill 交付自部署开源项目”的实践，详见专题文章：[mshare：用 Cloudflare 搭一个自部署的受控 HTML 分享网关，并让 AI 帮你 3 分钟部署](/articles/2026/mshare-self-hosted-static-gateway-with-ai-deploy)。
