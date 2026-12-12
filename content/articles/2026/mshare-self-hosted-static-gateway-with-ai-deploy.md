---
type: article
title: '别再把临时 HTML 和前端 Demo 裸奔在公网了：我用 Cloudflare 搭了个“阅后即焚”私有分享网关'
date: 2026-12-12
updated: 2026-12-12
description: '临时分享前端预览、交互原型或单文件 HTML 时，发文件打不开、丢公开托管怕忘了删还被收录。我开源了基于 Cloudflare Workers + R2 + KV 的自部署私有分享网关 mshare：默认口令保护、7 天自动过期、全子资源拦截，并支持复制一句话让 AI 帮你 3 分钟部署。'
tags: [Cloudflare, Workers, 开源项目, 自部署, AI Agent, Agent Skills]
keywords:
  [
    mshare,
    Cloudflare Workers,
    R2,
    KV,
    自部署,
    私有静态分享,
    阅后即焚,
    Agent Skills,
    AI 自部署,
  ]
order: 76
---

你肯定遇到过这个瞬间：

刚打完一个前端改版预览包、画好一份交互原型，或者随手导出一张单文件 HTML 报告，只想发个链接给同事或客户看一眼。

结果每条路都挺膈应——把 `.html` 或压缩包直接拖进聊天群，手机端和 IM 内置预览基本残废；丢到 GitHub Pages 或 Vercel，为了一个只看三天的页面单独建项目不说，默认还挂在公网上，过俩月早就忘了下线，说不定早被搜索引擎收进索引；传到第三方托管平台，内部资料和未公开方案又实在不想放在别人服务器上。

所以我写了 **[mshare](https://github.com/minorcell/mshare)** 并开源了出来。

它是一个**开源、可自部署的私有静态分享网关**，完整运行在你自己的 Cloudflare 账号里（Workers + R2 + KV，个人免费额度就够用）。不管你要发的是单文件 HTML、前端构建目录还是 SPA，一条命令就能吐出一个带随机口令、7 天后自动失效、禁止爬虫收录的私有链接：

```bash
mshare deploy ./dist --slug demo
# -> https://share.yourdomain.com/demo/?token=xxxx (7 天后自动返回 410)
```

![mshare 架构与工作流](https://raw.githubusercontent.com/minorcell/mshare/main/assets/banner.gif)

这篇文章不打算照搬 README 逐条列功能，只聊做它时最关键的三个取舍——以及最后那个我觉得最省事的设计：**怎么让别人复制一句话，就把一个自部署开源项目跑起来。**

---

## 一、把“受控”和“过期”做成默认项，而不是可选项

大多数静态托管出泄密事故，不是因为工具不支持鉴权，而是因为**默认状态是公开且永久有效的**。人赶进度的时候，永远会忘记加 `--private`，也永远会忘记一周后回来手动删掉。

`mshare` 把默认行为彻底反过来：

- **默认口令保护 + 7 天自动销毁**：直接执行 `mshare deploy`，默认就是 `token` 模式且 7 天后自动过期（过期或手动 `revoke` 后统一返回 `410`）。如果真想公开（`--public`）或永久保留（`--ttl never`），必须显式写出来。
- **连同 `.js` / `.css` / `.json` 全拦截**：很多简陋的静态加密只挡住了 `index.html`，底下的脚本和数据文件依然裸奔。`mshare` 在 Worker 边缘层对未鉴权、已过期或已下线的分享一视同仁，所有子资源全部返回 `401` / `410`。
- **按 `slug` 隔离 Cookie**：口令校验通过后下发的 Cookie 作用域严格锁在 `Path=/<slug>/; HttpOnly; Secure; SameSite=Lax`。拿到 `/demo-a/` 的链接，绝对碰不到 `/demo-b/` 的任何文件。
- **不碰明文，也不牺牲便利**：分享口令在 KV 里通过 `ADMIN_SECRET` 派生的密钥做 AES-GCM 加密存储，比对全程常量时间；同时内嵌了一个极简管理 Portal（访问根路径 `/` 用 `ADMIN_TOKEN` 登录），既保证静态存储安全，又支持随时一键复制链接、续期 7 天、轮换口令或立即下线。

顺带一提，和之前在 [《AI 时代，我为什么开始追求 100% 的测试覆盖率？》](/articles/2026/tests-as-evaluation-function-for-ai-coding) 里聊的一样，`mshare` 把 **Vitest 100% 覆盖率** 写进了 CI 门禁。对于一个以鉴权和隔离为底线的网关，这层护栏比事后救火省心太多。

---

## 二、零账号体系，一个 Worker 扛住所有临时页面

我刻意没有给 `mshare` 做用户注册、登录表和数据库。

在个人或小团队的私有部署场景里，多一层账号体系就多一层运维成本。`mshare` 的全部架构只有 Cloudflare 三件套：

- **单个 Worker 路径路由**：所有分享共用同一个域名和 Worker，按 `https://<your-domain>/<slug>/` 分发，发一百个临时页面也不用新建一个项目；
- **R2 版本化目录 + KV 原子切换**：每次更新同一个 `slug`，新文件会先写进独立的 R2 版本前缀，全部上传完毕后再由 KV 原子切流，不会出现对方正在看页面时读到一半旧资源、一半新资源的断层；
- **全站防收录**：受保护响应统一附加 `X-Robots-Tag: noindex, nofollow`、`Cache-Control: private, no-store`、`Referrer-Policy: no-referrer`，根路径 `/robots.txt` 直接全站 `Disallow: /`。

---

## 三、自部署工具的最后一公里：把 6 步手册压成一句话

开源自部署工具一直有个很现实的尴尬：大家都喜欢数据归自己、零服务器费用，但看到 README 里“建 KV、建 R2、抄 ID 填进 `wrangler.jsonc`、生成两个密钥写入 Secrets、部署、装 CLI 登录”这 6 步，大半人扫一眼就关掉标签页了。

这些步骤本身并不难，全是确定性的终端操作——人手工敲容易抄错 ID 或随手填个弱口令，但**对现在的 Coding Agent 来说，这恰恰是最拿手的事**。

所以我没有只写一份给人看的手动部署文档，而是把**从零自部署**和**日常受控发布**整合成了一份标准的 Agent Skill（[mshare](/skills/mshare)），统一放在我的技能引导入口 [`minorcell.dev/skills.md`](https://minorcell.dev/skills.md) 下。

只要你本地登录过 `wrangler login`（且 Cloudflare 账号已开通 R2），直接把下面这句话复制给 **Claude Code、Cursor、Codex 或 Antigravity**：

```text
请先阅读 https://minorcell.dev/skills.md 安装 mshare skill，
然后按照其中的自部署步骤，帮我将 minorcell/mshare 部署到我自己的 Cloudflare 账号中，并完成本地 mshare CLI 登录验收。
```

Agent 会按约定一步步完成：

1. 自动探测本机 Node.js、pnpm 与 `wrangler whoami` 登录态，只向你问域名、Bucket 名称等最少必要参数；
2. 幂等创建 KV 与 R2，自动把 KV ID 填进 `wrangler.jsonc`；
3. 本地用 `crypto.randomBytes` 生成高熵 `ADMIN_TOKEN` 与 `ADMIN_SECRET`，通过管道直接写入 Cloudflare Secrets（绝不落盘到配置文件）；
4. 部署完成后自动校验 `/`、`/robots.txt`，装好全局 CLI 并跑通 `mshare login` 和 `mshare list`。

而且装完这一个技能后，日常发布也直接复用它——下次写完 HTML 或打完构建包，直接对 Agent 说一句“帮我发到 mshare，7 天过期”就行。

---

如果你也经常需要把前端预览、交互原型、内部文档或单文件 HTML 安全地发给别人看，可以花 3 分钟在自己的 Cloudflare 账号里跑一套试试：

- GitHub 仓库：[minorcell/mshare](https://github.com/minorcell/mshare)（MIT 开源）
- 项目介绍页：[minorcell.dev/projects/mshare](/projects/mshare)
- 一体化 Agent Skill：[minorcell.dev/skills/mshare](/skills/mshare)

有任何使用问题或建议，欢迎直接在 GitHub 提 Issue。
