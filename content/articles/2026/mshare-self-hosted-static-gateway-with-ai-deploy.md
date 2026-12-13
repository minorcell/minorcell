---
type: article
title: '用 AI 做的 HTML 报告和原型，怎么安全地发给别人看？'
date: 2026-12-12
updated: 2026-12-14
description: '发微信打不开、丢公网不放心、买权限工具太重——我开源了 mshare，把本地 HTML 报告、交互原型和前端预览变成带密码、默认 7 天自动过期的私有链接，完整跑在自己的 Cloudflare 免费账号里。'
tags: [Cloudflare, Workers, 开源项目, 自部署, AI Agent, Agent Skills]
keywords:
  [
    mshare,
    HTML 加密分享,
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

你最近大概率遇到过这个瞬间：

做完一份分析方案、画好一个交互原型、或者跑出一个 Live Demo，现在大家越来越习惯直接让 AI 输出 HTML——因为有图表、能点按，比干巴巴的一大段文字直观太多。

但真正要发给客户、老板或同事看的时候，每条路都挺别扭：

- **直接发 `.html` 或压缩包进微信 / QQ**：对方得先下载解压，手机端和 IM 内置预览基本残废，外链 CSS / JS 路径一挪就错乱；
- **丢到 GitHub Pages / Vercel / Netlify Drop**：里面装着客户方案或内部数据，根本不敢挂公网裸奔，还得担心被搜索引擎收进索引、过两周忘了删就永远挂在外面；
- **买团队权限托管工具**：只是临时给对方看几天，为了这点需求按人头付费太重了。

所以，我写了 **[mshare](https://github.com/minorcell/mshare)** 并用 MIT 协议开源了出来（[在线体验页](https://share.minorcell.dev/mshare/)本身就托管在 `mshare` 上）。

![mshare — Share your HTML, fast & privately.](https://raw.githubusercontent.com/minorcell/mshare/main/assets/social-preview.png)

它不是用来替代 QQ 传原文件的，而是专门解决 **「把本地 HTML 网页快捷、安全地发给别人点开即看」** 这件事：完整运行在你自己的 Cloudflare 免费账号里（Workers + R2 + KV），数据不经过任何第三方服务器。一条命令就能吐出一个带随机口令、默认 7 天后自动失效、禁止搜索引擎收录的私有链接：

```bash
mshare deploy ./q4-report.html --slug q4-report
# -> https://share.yourdomain.com/q4-report/?token=••••••••  （7 天后自动返回 410）
```

---

## 一、把“默认公开且永久”彻底反过来

静态托管之所以容易出泄密事故，很大程度上因为**默认就是公开且永久有效的**。赶进度的时候，人永远会忘记加 `--private`，也永远会忘记一周后回来手动删掉。

`mshare` 把默认行为彻底反了过来，并按敏感程度提供三种模式：

| 访问模式 | 适用场景 | 解锁与防护方式 |
| :--- | :--- | :--- |
| **`token`（默认）** | 给客户发 Live Demo / 交互原型 | 发一条带参链接一键直达，验证通过后写 `HttpOnly` Cookie 并 `302` 抹除 URL 里的 `?token=` 防截图泄露；默认 7 天过期。 |
| **`password`** | 给老板 / 团队发高敏 AI 分析报告 | 彻底忽略 URL 里的 `?token=`，强制走口令门页输入（支持 Worker 原生限流与可选 Turnstile 人机校验），链接和口令分渠道发送。 |
| **`public`** | 顺手托管公开产品页或文档 | 免认证直达（依然支持随时 `revoke` 或自动过期返回 `410`）；**默认仍带 `noindex`**，只有显式加上 `--indexable` 才会放开搜索引擎、动态 `/robots.txt` 与 `/llms.txt`。 |

并且，很多简陋的静态加密只挡住了 `index.html`，底下的 `.js`、`.css`、`.json` 数据文件依然裸奔。`mshare` 在 Worker 边缘层对未鉴权、已过期或已撤回的分享一视同仁，**所有子资源全部拦截返回 `401` / `410`**；校验通过后下发的 Cookie 作用域严格锁在 `Path=/<slug>/`，拿到 `/demo-a/` 的链接绝对碰不到 `/demo-b/` 的任何文件。

![mshare 架构与工作流](https://raw.githubusercontent.com/minorcell/mshare/main/assets/banner.gif)

---

## 二、真正在意隐私，就要把边界做干净

上线到 Reddit `r/CloudFlare` 后，社区开发者帮我挑出了几个非常真实的架构边界问题，也推动 `mshare` 快速演进到了更完整的形态：

- **独立 `ADMIN_HOST` 同源隔离**：默认单域名模式下管理后台在 `/`，但如果你希望在浏览器 Origin 层面彻底隔绝“分享页面里的脚本调用管理接口”的风险，只需多配一个 `ADMIN_HOST`（例如 `admin.share.yourdomain.com`）。开启后管理后台（`/`）和管理接口（`/api/*`）只在独立管理域生效，且登录改用后端签发的 `HttpOnly; SameSite=Strict` 会话 Cookie + 同源写请求校验；分享域根目录则展示一个类似 Nginx 的极简网关页，完全不暴露管理代码。
- **读路径与主记录解耦**：访问次数拆到独立的 `visits:<slug>` KV key 上递增，避免 KV 最终一致性窗口下读路径覆写刚撤回的主记录。
- **自动清理过期与孤儿 R2 对象**：内置每日 Cloudflare Cron Trigger（`0 3 * * *`）与 `POST /api/cleanup`，自动回收超过 7 天过期宽限期的分享、覆盖发布后的历史旧版本，以及超过 24 小时的孤儿上传文件。
- **100% 单测覆盖 + 真实 Miniflare 端到端测试**：和之前在 [《AI 时代，我为什么开始追求 100% 的测试覆盖率？》](/articles/2026/tests-as-evaluation-function-for-ai-coding) 里聊的一样，除了 Vitest 100% 覆盖率，CI 还会跑独立 `npm pack` 冒烟和真实 Wrangler/Miniflare 端到端测试，把鉴权、Cookie 隔离、CSRF、`--indexable` 与双域名隔离全部锁进自动化门禁。

---

## 三、自部署工具的最后一公里：让 AI 3 分钟帮你搭好

开源自部署工具一直有个很现实的门槛：大家都喜欢数据归自己、零服务器费用，但看到 README 里“建 KV、建 R2、抄 ID 填进 `wrangler.jsonc`、生成两个密钥写入 Secrets、部署、装 CLI 登录”这 6 步，大半人扫一眼就关掉标签页了。

这些步骤本身全是确定性的终端操作——人手工敲容易抄错 ID 或随手填个弱口令，但**对现在的 Coding Agent 来说，这恰恰是最拿手的事**。

我把**从零自部署**和**日常受控发布**整合成了一份标准的 Agent Skill（[mshare](/skills/mshare)），统一放在 [`minorcell.dev/skills.md`](https://minorcell.dev/skills.md) 下。只要你本地登录过 `wrangler login`（且 Cloudflare 账号已开通 R2），直接把下面这句话复制给 **Claude Code、Cursor、Codex 或 Antigravity**：

```text
请先阅读 https://minorcell.dev/skills.md 安装 mshare skill，
然后按照其中的自部署步骤，帮我将 minorcell/mshare 部署到我自己的 Cloudflare 账号中，并完成本地 mshare CLI 登录验收。
```

Agent 会按约定一步步完成环境探测、幂等创建 KV 与 R2、本地生成高熵密钥并通过管道写入 Cloudflare Secrets（绝不落盘）、部署 Worker 并验收 `mshare login`。装完这一份技能后，以后做完 HTML 报告或前端原型，直接对 Agent 说一句“帮我发到 mshare，7 天后过期”就行。

---

如果你也经常需要把 AI 生成的 HTML 报告、交互原型或前端预览安全地发给别人看，可以去在线体验页看看，或者花 3 分钟在自己的 Cloudflare 账号里跑一套：

- 在线体验页（本身即托管在 `mshare` 上）：[share.minorcell.dev/mshare](https://share.minorcell.dev/mshare/)
- GitHub 仓库：[minorcell/mshare](https://github.com/minorcell/mshare)（MIT 开源）
- 项目介绍页：[minorcell.dev/projects/mshare](/projects/mshare)
- 一体化 Agent Skill：[minorcell.dev/skills/mshare](/skills/mshare)

有任何使用问题或想法，欢迎直接在 GitHub 提 Issue。
