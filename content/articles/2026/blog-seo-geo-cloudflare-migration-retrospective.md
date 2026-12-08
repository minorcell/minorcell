---
type: article
title: '从 SEO 治理到全栈 Cloudflare 迁移：一次个人博客的彻底升级复盘'
date: 2026-12-09
updated: 2026-12-09
description: '记录我把个人博客从 minorcell.top 升级到 minorcell.dev 的完整工程决策：技术 SEO 与 GEO 基建、主站及 4 个子域名无损 301 迁移、多搜索引擎收口，以及把 152 张图片从 TOS 迁入 Cloudflare R2、转 WebP 瘦身 83.6% 并全量语义化命名。'
tags: [SEO, GEO, Cloudflare, R2, 博客建设, 工程实践]
keywords:
  [
    SEO优化,
    GEO生成式引擎优化,
    llms.txt,
    Cloudflare R2,
    301重定向,
    Google Search Console,
    Bing Webmaster Tools,
    WebP压缩,
    防盗链WAF,
    minorcell.dev,
  ]
order: 73
---

![个人博客的彻底升级：从碎片化旧架构经由 Cloudflare 边缘治理层迁移至 minorcell.dev 与 R2 语义化图床](https://assets.minorcell.dev/blog-seo-geo-cloudflare-migration-cover.webp)

起因是一份针对我博客的外部视角 SEO / GEO 审查报告。看完之后挺扎心的——站里写了 70 多篇原创长文，但从搜索引擎和 AI 检索的视角看，主站长期处于“**内容价值高，但流量与引用权严重外流**”的状态。

与其零敲碎打打补丁，我干脆一口气做了一次彻底的架构收口：**从代码层的技术 SEO / GEO 基建，到域名从 `minorcell.top` 升级到 `minorcell.dev`（含 4 个项目子域名的全路径 301 迁移），再到多搜索引擎同步，最后把整个图床从火山引擎 TOS 迁到 Cloudflare R2，顺手做了防刷、WebP 瘦身和全量语义化重命名。**

这篇文章不写流水账，重点复盘**每一步做了什么决策、为什么这么选、踩了哪些真实的坑**。

## TL;DR 核心结论

- 技术 SEO 与 GEO 先止血：全站强制无参绝对路径 Canonical、首屏前剥离 `?source=` 追踪参数、补齐 `WebSite` / `Person` / `ProfilePage` / `BlogPosting` JSON-LD，并在构建期自动生成 `llms.txt`、`llms-full.txt` 和 77 个 `.md` 纯文本端点。
- 域名无损升级为 `minorcell.dev`：把 `minorcell.top` DNS 迁入 Cloudflare，用 5 条免费 Redirect Rules 为主站及 `memo`、`spider`、`art`、`aquaregia` 全部配置全路径 301 重定向，在 Google Search Console 完成“地址更改”，并打通 Bing、IndexNow 与百度推送。
- 图床统一迁入 Cloudflare R2（`assets.minorcell.dev`）：152 张图片（原 87.75 MB）全量迁移，靠 WAF 防盗链 + 1 年边缘强缓存 + 速率限制免费防刷；将 44 张超过 500 KB 的非 WebP 大图压成 WebP（59.97 MB → 9.82 MB，瘦身 83.6%），并把 96 张数字编号图片全部重命名为英文语义化 kebab-case。
- 所有治理规则沉淀为 CI 守卫：新增 `scripts/verify-seo.ts` 在每次部署前校验 Canonical、品牌标题、`.md` 镜像和旧域名回流，避免以后改代码把 SEO 改回退。

## 一、先止血：为什么先修代码层的 SEO 与 GEO？

在动域名之前，我先把仓库里能用代码根治的问题全部清理干净。外部审查和 Google Search Console（GSC）实测暴露了四个典型问题：

### 1. 聚合站带来的 URL 参数污染

在 GSC 里实锤看到，`agentic-browser-ecosystem-survey` 这篇核心调研文章在 Google 里的“Google 选择的规范网址”竟然是：

```text
https://minorcell.top/articles/2026/agentic-browser-ecosystem-survey?source=bokelianmeng.com
```

原因其实很直接：博客大联盟页面里的外链本身带了 `?source=bokelianmeng.com`，Googlebot 顺着外链抓到带参版本的时间甚至比发现我 `sitemap.xml` 还早。对爬虫来说，带参 URL 和干净 URL 是两个网址，内容却完全一样，外链权重直接被分散。

我用了三层防护把它彻底堵死：

- 构建期在 `src/lib/seo.ts` 中强制剥离任何 `?query` 和 `#hash`，所有页面的 `<link rel="canonical">` 与 `og:url` 统一输出绝对规范路径。
- 在 `src/app/layout.tsx` 注入一段极轻量的首屏前脚本，页面加载时用 `history.replaceState` 自动清掉 `?source=`、`utm_*`、`ref`、`spm`、`fbclid`、`gclid` 等追踪参数——既防止读者复制带参链接二次传播，也让渲染 JS 的爬虫看到干净地址。
- 在 Cloudflare 的 301 重定向规则里关闭 `preserve_query_string`，直接把旧域名的追踪参数拦死在边缘层。

### 2. 品牌词、标题模板与实体图谱收口

之前首页标题写的是 `minorcell | 天天学习，好好向上。`，口号很好看，但对搜索引擎和 AI 来说没有任何领域关键词。这次把首页标题改成 `minorcell - AI 工程、软件开发与技术判断`，子页面固定为 `{标题} | minorcell`，全站品牌词统一为小写 `minorcell`。

同时补齐了 JSON-LD 实体图谱：在 `Person` 与 `Organization` 的 `sameAs` 中显式绑定 GitHub、Bilibili、稀土掘金、VS Code 扩展主页与 `memo.minorcell.dev`，在 `/about` 页补上 `ProfilePage` + `BreadcrumbList` Schema，让 Google 和 AI 搜索引擎能把散落在各平台的身份收拢到同一个实体上。

### 3. 给 LLM 和 Coding Agent 铺路：GEO 基建

现在越来越多开发者通过 ChatGPT Search、Perplexity、Claude 或 Coding Agent 直接检索技术博客。HTML 里塞满了导航栏、样式和交互脚本，对 LLM 来说噪音太高。

我升级了构建脚本 `scripts/build-llms.ts`，每次 `pnpm run build` 自动产出三类机器可读入口：

- `https://minorcell.dev/llms.txt`：全站索引目录，列出作者实体、文章与教程摘要及对应的 `.md` 地址。
- `https://minorcell.dev/llms-full.txt`：全站正文的完整 Markdown 汇总，方便一次性灌入上下文。
- 77 个单篇 `.md` 端点（例如 `/articles/2026/agentic-browser-ecosystem-survey.md`），并在每篇文章和教程的 `<head>` 中声明 `<link rel="alternate" type="text/markdown">`。

同时在 `robots.txt` 中显式放行 `Googlebot`、`Bingbot`、`OAI-SearchBot`、`ChatGPT-User`、`GPTBot`、`PerplexityBot`、`Claude-SearchBot` 等主流搜索与 AI 检索爬虫。

## 二、为什么把域名从 `.top` 升级到 `.dev`？怎么做到无损迁移？

先说一个客观事实：**Google 官方算法本身不会因为 `.top` 后缀直接降权。** 这次决定换域名，出于三个更现实的考量：

- 信任感与点击率（CTR）：`.top` / `.xyz` 价格极低，被大量采集站和灰产滥用，用户在搜索结果里看到 `.top` 潜意识警惕性更高，技术社区分享外链时 `.dev` 的专业辨识度明显更强。
- 长期终身域名：`.dev` 由 Google Registry 运营，自带全站强制 HSTS HTTPS，在 Cloudflare Registrar 上纯成本价约 12 美元/年，没有首年便宜续费暴涨的套路。
- 统一管理边界：之前域名在腾讯云、DNSPod 管解析、GitHub Pages 管托管、火山引擎管图床，资产太碎。趁这次升级直接把域名、DNS、边缘缓存、重定向和图床全部收口到 Cloudflare。

### 无损迁移的关键：绝不能直接下掉旧域名

我之前把更早的 `mcell.top` 直接下掉过，历史外链全成了死链。这次迁移 `minorcell.top` → `minorcell.dev`，严格按顺序做了四件事：

1. 先把新域名跑通：在 Cloudflare 给 `minorcell.dev` 配好 GitHub Pages 的 4 条 `A` + 4 条 `AAAA` + `www` 记录，切换仓库 `CNAME` 并推送，确认 GitHub Pages 证书签发成功且 `https://minorcell.dev` 全线返回 200。
2. 完整盘点旧域名解析再切 NS：切换前先核对了一遍腾讯云 DNSPod 的全部 8 条记录，把 `google-site-verification` TXT 以及 `memo`、`spider`、`art`、`aquaregia` 4 个子域名全部提前建进 Cloudflare，再把 NS 切过去，做到全程零中断。
3. 主站 + 4 个子域名全部 301 收口：把 4 个项目仓库的 GitHub Pages 自定义域名和 `homepage` 也统一迁到 `*.minorcell.dev`，并在 Cloudflare 的 `minorcell.top` 站点配置 5 条全路径 **301 永久重定向**。实测 `https://minorcell.top/articles/...?source=bokelianmeng.com` 在边缘层直接返回 `HTTP/2 301 → https://minorcell.dev/articles/...`。
4. 多搜索引擎同步交接：在 GSC 验证 `minorcell.dev` 并提交 `sitemap.xml`（81 页），随后在 `minorcell.top` 执行“地址更改”并通过验证生效；同步完成 Bing Webmaster Tools 验证与 Sitemap 抓取、IndexNow 全量 81 个 URL 推送，以及百度搜索资源平台 HTML 标签验证。

### 顺手踩到的一个坑：百度 API 的额度与编码

百度对没有国内 ICP 备案的海外站点，直接把 Sitemap 额度锁成了 0 条，普通收录 API 也只有 **10 条/天**（手动提交与 API 共用额度），一次推 81 条会直接报 `over quota`。更隐蔽的一个坑是：百度 `data.zz.baidu.com` 这个老接口不会对 `site` 参数做 URL 解码，脚本里用了 `encodeURIComponent` 把 `https://minorcell.dev` 编成 `https%3A%2F%2Fminorcell.dev` 后直接报 `site init fail`。

修掉参数编码后，我没有新开一个定时 Workflow 浪费 GitHub Actions runner，而是直接把百度每日轮询 10 条的推送步骤合并进了原有的 12 小时定时任务（`github-profile.yml`），按日期轮询滚动覆盖全站；同时在 `deploy.yml` 里加入了 `pnpm run verify:seo` 作为构建期回归守卫。

## 三、图床迁入 Cloudflare R2：防刷、WebP 瘦身与语义化命名

既然整个站点都已经站在 Cloudflare 后面了，我顺手把博客图床也从火山引擎 TOS 迁到了 **Cloudflare R2**，绑定了自定义域名 **`https://assets.minorcell.dev`**。

### 1. 为什么选 R2，以及怎么免费防刷？

扫描全仓库共有 **152 张**实际图片，总大小 **87.75 MB**——不到 Cloudflare R2 每月 **10 GB 免费存储额度的 1%**，而且 R2 最香的一点是**永久 0 出口流量费**。

很多人用对象存储最担心被恶意刷流量刷出天价账单。在 Cloudflare R2 上，我直接用免费额度叠了三层防护：

| 防护层 | 配置方式 | 实际效果 |
| :--- | :--- | :--- |
| WAF 防盗链 | 拦截 `assets.minorcell.dev` 上所有非 `minorcell.dev` / `localhost` 的第三方 `Referer`（放行空 Referer 以兼容搜索引擎和 RSS） | 实测第三方 Referer 直接返回 `HTTP/2 403` |
| 1 年边缘强缓存 | R2 对象写入 `public, max-age=31536000, immutable`，叠加 Cloudflare Cache Rule 强制边缘缓存 1 年 | 热点与高频请求直接命中 CDN 边缘，不消耗 R2 读取次数 |
| 单 IP 速率限制 | 免费 Rate Limiting 规则限制单 IP 超过 120 次 / 10 秒自动拦截 | 防止脚本恶意高频扫描 |

### 2. 44 张超过 500 KB 的大图转 WebP：直接砍掉 83.6%

迁完图床顺手扫了一眼体积，发现全站 87.75 MB 里，光是超过 500 KB 的非 WebP 图片（43 张 PNG + 1 张 JPG）就占了 **59.97 MB**，单张最大达到 2.7 MB。

我一直坚持图片要“清晰、体积小”的原则。用 `sharp`（`quality: 84, effort: 6`）把这 44 张大图批量转成 WebP 后，总大小直接从 **59.97 MB 降到了 9.82 MB（减少 83.6%）**，整桶总占用从 87.75 MB 降到约 **37.6 MB**，画质肉眼几乎无损，首屏加载快了一截。

### 3. 把 96 张编号图片全部语义化命名

以前写文章图省事，图床里留了一堆 `011.png`、`077.webp`、`2026051.webp` 这种纯编号文件名。不仅自己过两个月根本不知道哪张图对应哪篇文章，对搜索引擎图片索引（Image SEO）和 AI 理解上下文也毫无帮助。

这次把全站 152 张图过了一遍：56 张已经是语义化命名，剩下 **96 张**编号图片全部结合所在文章主题与章节上下文，在 R2 桶内原地重命名为英文 kebab-case（例如 `011.png` → `vue-style-isolation-cover.png`、`2026051.webp` → `full-stack-not-todo-list-cover.webp`、`202645.png` → `observability-grafana-dashboard.png`），并同步替换了仓库里的全部引用。

最后还把全站 Favicon、PWA 图标和社交分享卡片（`og-image.png`）统一换成了我的 GitHub 头像，并把以前那张复古米黄底的 OG 卡片按站点当前的浅灰 + 纯白卡片 + 森林绿视觉体系重做了一版。

## 四、这次折腾下来最值钱的几条经验

- 先治本再迁域名：如果不先解决参数污染、Canonical 和实体图谱，换一个新域名只是把脏数据搬到新房子里。
- 把规范写进 CI，而不是记在脑子里：`verify-seo.ts` 刚上线跑第一遍，就帮我揪出了旧文章里两处漏改的 `[minorcell.top]` 链接文本。靠人肉记规范一定会回退，靠构建守卫才能长期干净。
- 免费权益用对组合就是降维打击：Cloudflare 的域名成本价 + 免费 Redirect Rules + Full Strict SSL + HTTP/3 + Web Analytics + R2（10 GB 免费 + 0 出口费）+ WAF/缓存/限流三件套，把一个个人技术博客的基建拉到了非常扎实的水准，而额外云服务支出依然是 **0 元**。
- 保持旧域名续费至少 1 年：`minorcell.top` 已经完成向 `minorcell.dev` 的 301 与 GSC 地址更改，但搜索引擎和外部书签的消化需要时间，旧域名至少再续费保留一年，权重才算真正稳稳落袋。

（完）
