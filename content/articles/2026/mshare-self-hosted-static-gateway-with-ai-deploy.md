---
type: article
title: 'mshare：用 Cloudflare 搭一个自部署的受控 HTML 分享网关，并让 AI 帮你 3 分钟部署'
date: 2026-12-12
updated: 2026-12-12
description: '临时分享前端预览、交互原型、内部文档或单文件 HTML 时，发文件体验差、放公开托管怕泄露、用 SaaS 又不想交出数据。本文记录开源自部署受控静态分享网关 mshare 的设计取舍，以及如何用一体化 Agent Skill 让用户复制一句话就完成 Cloudflare 自部署与日常发布。'
tags: [Cloudflare, Workers, 开源项目, 自部署, AI Agent, Agent Skills]
keywords:
  [
    mshare,
    Cloudflare Workers,
    R2,
    KV,
    自部署,
    受控静态分享,
    Agent Skills,
    AI 自部署,
  ]
order: 76
---

在日常研发与协作里，有一个高频却一直缺少顺手工具的场景：**临时分享一个静态网页给特定的人看。**

它可能是一次前端改版的预览构建、一份给客户确认的交互原型、一个内部工具文档，也可能是顺手让 AI 生成的单文件 HTML 分析报告或架构图。以前的做法无非三种，但每一种都挺别扭：

1. **直接把 `.html` 或压缩包发群里**：手机端和 IM 内置预览基本残废，稍微带点多文件资源或前端路由就打不开。
2. **扔到 GitHub Pages / Vercel / Cloudflare Pages**：为了一个只看几天的预览单独建仓库、建项目太重了；更麻烦的是它们默认公网可见，一不留神就被搜索引擎收走，或者半年后早就忘了下线。
3. **找第三方静态托管 SaaS**：内部文档、未上线原型、业务数据，终归不想上传到别人的服务器上。

所以我写了 **[mshare](https://github.com/minorcell/mshare)**，并且把仓库开源了。

先说清楚定位：**`mshare` 不是一个 SaaS 产品，而是一套完全跑在你自己 Cloudflare 账号里的通用受控静态分享网关。** 只要是静态产物——无论是单文件 HTML、多资源目录还是 SPA——都可以一键发布到你自己的域名下，默认带口令保护、自动过期与防爬虫。同时，为了降低自部署门槛，我把**从零部署**和**日常发布**整合进了一份标准的 Agent Skill，让用户复制一句话给 AI 就能把整套服务跑起来。

---

## 一、`mshare` 是什么：把“临时受控分享”做成基础设施

我给 `mshare` 定下的目标非常简单：

> 给我一个本地 HTML 文件或构建目录，一条命令（或者一句话让 AI 调 Skill），吐出一个带口令、7 天后自动失效、禁止爬虫收录的私有链接。

整个架构只依赖 Cloudflare 的三件套：**Workers + R2 + KV**，不需要数据库，也不需要任何用户注册或登录系统。

```mermaid
flowchart LR
    A["CLI / AI Agent Skill"] -->|"mshare deploy (ADMIN_TOKEN)"| B["Cloudflare Worker 网关"]
    B -->|"版本化写入静态文件"| C["R2 Bucket"]
    B -->|"原子切换元数据与加密口令"| D["KV Namespace"]
    E["访问者浏览器"] -->|"GET /<slug>/?token=..."| B
    B -->|"校验通过 + 写入按 slug 隔离 Cookie"| E
```

### 为什么这么设计？几个关键取舍

#### 1. 单 Worker + 路径路由，零重复建站成本

所有分享项共用同一个 Cloudflare Worker，按路径 `https://<your-domain>/<slug>/` 分发。今天发一个 `/q4-report/`，明天发一个 `/arch-demo/`，不需要为每个小页面建项目或配 DNS。

对个人和小团队来说，Cloudflare Workers + R2 + KV 的免费额度几乎可以零成本扛住日常所有的内部预览需求。

#### 2. 安全是默认项，而不是可选项

很多静态分享工具出问题，是因为“公开”是默认状态，要加密得手动加参数。`mshare` 反过来做：

- **默认 `token` 模式 + `7d` 过期**：不传参数直接 `mshare deploy ./report.html --slug demo`，默认就是带口令且 7 天自动失效；想要公开（`--public`）或永久有效（`--ttl never`），必须显式声明。
- **全子资源拦截**：很多人做静态鉴权只拦了 `index.html`，结果 `.js`、`.json`、数据文件裸奔在外。`mshare` 在网关层对未鉴权、已下线或已过期的分享项，连同所有子资源一律返回 `401` 或 `410`。
- **按 `slug` 隔离 Cookie**：口令校验通过后，Cookie 作用域严格限定在 `Path=/<slug>/; HttpOnly; Secure; SameSite=Lax`，拿到 `demo-a` 的口令绝对碰不到 `demo-b`。
- **AES-GCM 加密存口令 + 常量时间比对**：KV 中不存明文口令，用 `ADMIN_SECRET` 派生的密钥做 AES-GCM 加密。既避免了静态存储裸奔，又能在内嵌的管理 Portal（`/`）里支持管理员一键复制分享链接。
- **全站防索引**：受保护响应统一带 `X-Robots-Tag: noindex, nofollow`、`Cache-Control: private, no-store`、`Referrer-Policy: no-referrer`，根目录 `/robots.txt` 直接全站禁止收录。

#### 3. 版本化原子发布，更新不闪断

每次重新部署同一个 `slug`，CLI 会把静态资源写到 R2 的新版本目录，等全部上传完成后再通过 KV 原子切换生效版本。即便对方正在打开页面，也不会读到一半旧资源、一半新资源的残缺状态。

#### 4. 三种交互入口 + 100% 测试覆盖

- **终端 CLI**（`@minorcell/mshare`）：`login` / `deploy` / `list` / `update` / `revoke` / `delete` 一应俱全，支持单文件自动映射为 `index.html`、SPA 路由回退以及 `password` 纯口令页模式（URL 里不带明文 token）。
- **AI Agent Skill**（[mshare](/skills/mshare)）：装进 Claude Code / Cursor / Codex / Antigravity 后，生成完分析 HTML 直接说一句“发到 mshare，7 天过期”，Agent 自动检查相对路径并完成发布。
- **内嵌管理 Portal**：直接访问 `https://<your-domain>/`，用 `ADMIN_TOKEN` 登录即可看到所有在线、过期与已下线的分享项，支持一键复制链接、续期 7 天、轮换口令与彻底删除。

和前面在 [《AI 时代，我为什么开始追求 100% 的测试覆盖率？》](/articles/2026/tests-as-evaluation-function-for-ai-coding) 里聊的一样，`mshare` 同样把 **Vitest 100% 测试覆盖率** 与 **OXC Lint/Format** 写进了 CI 门禁。对于一个以鉴权和隔离为核心价值的网关，这层确定性护栏非常值。

---

## 二、自部署工具的最后一公里：为什么我专门写了一份“给 AI 看的部署 Skill”

把项目做成“自部署（非 SaaS）”，好处是数据主权和零运维成本；但缺点也很明显——**很多人看到 README 里 6 步手动部署命令，心里一哆嗦就关掉标签页了。**

其实 `mshare` 的部署步骤本身并不复杂：

1. 检查 Node.js 20+、pnpm 和 Wrangler 登录态；
2. 克隆仓库、安装依赖；
3. 创建 Cloudflare KV 和 R2 Bucket；
4. 把 KV ID 和域名填进 `wrangler.jsonc`；
5. 生成高熵 `ADMIN_TOKEN` 与 `ADMIN_SECRET`，通过 `wrangler secret put` 写入；
6. 执行 `pnpm deploy:worker`，再装本地 CLI 做 `mshare login` 和 `mshare list` 验收。

每一步都是确定性的终端操作，人手动做容易漏抄 ID、填弱口令、或者搞错配置文件格式——**而这恰恰是现代 Coding Agent 最擅长的事。**

所以我把**从零自部署**与**日常受控发布**整合进了同一个标准 Agent Skill：**[mshare](/skills/mshare)**，统一维护在 [minorcell/skills](https://github.com/minorcell/skills) 仓库里——用户只需要认识这一个技能，不用纠结“部署装哪个、发布装哪个”。

### 用户怎么用？

不需要先通读文档，只要你的电脑已经登录过 `wrangler login`，把下面这段话直接复制给 **Claude Code、Cursor、Codex 或 Antigravity**：

```text
请先阅读 https://minorcell.dev/skills.md 安装 mshare skill，
然后按照其中的自部署步骤，帮我将 minorcell/mshare 部署到我自己的 Cloudflare 账号中，并完成本地 mshare CLI 登录验收。
```

或者通过 `npx skills` 直接安装这份一体化技能（同时覆盖自部署与日常发布）：

```bash
npx skills add minorcell/skills --skill mshare
```

### 写“AI 部署 Skill”时的几个细节

把面向人的文档改写成面向 Agent 的可执行 Skill，不只是把 README 复制一遍，有几个地方必须显式约束：

- **先探测，少打扰**：能用 `node -v`、`wrangler whoami` 自己查到的信息直接查，只向用户问最少的业务决策（域名、R2 Bucket 名称、部署目录）。
- **幂等与容错**：如果用户之前建过同名 Bucket 或目录，引导 Agent 复用而不是直接报错退出；如果账号还没在 Cloudflare Dashboard 开通 R2，给出明确的暂停与恢复点。
- **密钥安全红线**：强制用 `crypto.randomBytes` 生成高熵随机密钥，通过 stdin 管道写入 `wrangler secret put`，明确禁止把任何 Secret 落盘到 `wrangler.jsonc` 或 `.env`。
- **端到端验收**：不是 `wrangler deploy` 跑完就算结束，而是继续检查 `/`、`/robots.txt`，装好本地 CLI 并跑通 `mshare login` 和 `mshare list`，确保交给用户时是 100% 可用状态。

---

## 三、写在最后

我觉得接下来会有越来越多面向开发者的轻量工具走向这个形态：**不再急着做成收费 SaaS，而是把核心能力开源，依托边缘计算平台的免费额度自部署，同时用一份标准 Skill 把“部署门槛”压缩成一句话。**

如果你也经常需要把前端预览、交互原型、内部文档或单文件 HTML 安全地发给同事或客户，欢迎试试 `mshare`：

- GitHub 仓库：[minorcell/mshare](https://github.com/minorcell/mshare)
- 项目介绍页：[minorcell.dev/projects/mshare](/projects/mshare)
- 一体化 Agent Skill（自部署 + 日常发布）：[minorcell.dev/skills/mshare](/skills/mshare)

如果觉得这套思路和工具对你有帮助，欢迎去 GitHub 点个 Star，也欢迎提 Issue 一起完善。
