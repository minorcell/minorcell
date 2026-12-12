---
type: article
title: '个人技术博客的 SEO、GEO 与 Cloudflare 迁移实践'
date: 2026-12-09
updated: 2026-12-09
description: '总结一次个人博客从 SEO / GEO 治理到全栈 Cloudflare 迁移的可复用做法：规范链接与参数污染防护、面向 AI 检索的 Markdown 端点、域名无损 301 交接，以及 Cloudflare R2 图床的防刷、WebP 压缩与语义化命名。'
tags: [SEO, GEO, Cloudflare, R2, 博客建设, 工程实践]
keywords:
  [
    SEO优化,
    GEO生成式引擎优化,
    llms.txt,
    Cloudflare R2,
    301重定向,
    Google Search Console,
    WebP压缩,
    防盗链WAF,
    个人博客架构,
  ]
order: 73
---

![个人博客架构升级示意图：从分散旧架构经由 Cloudflare 边缘治理层迁移至 minorcell.dev 与 R2 语义化图床](https://assets.minorcell.dev/blog-seo-geo-cloudflare-migration-cover.webp)

前几天我让 Gemini 完全站在一个站外人的视角，只看搜索引擎收录、外链和 AI 检索结果，给我的博客做了一次 SEO 和 GEO（生成式引擎优化）审查。

结果比预想的糟糕得多：站里陆陆续续写了七十多篇原创长文，但精确搜文章标题时，前排几乎全被稀土掘金、博客聚合站甚至采集站占着；主站自己反而在 Google 里留下了带 `?source=` 追踪参数的重复收录，加上历史域名、图床和托管分散在不同平台，等于辛辛苦苦写的内容，流量和引用权全流到了站外。

与其继续放着不管，这次干脆对照审查出来的问题做了一次系统收口：把技术 SEO 和 GEO 基建补齐，把主站从 `minorcell.top` 无损迁移到 `minorcell.dev`，再把 DNS、301 重定向、缓存和图床统一迁到 Cloudflare。这篇记录把过程中真正可复用的工程决策、原因和取舍整理出来，供同样在维护静态技术博客的朋友参考。

## 核心做法一览

- 技术 SEO 与 GEO 优先于换域名：先解决参数污染、绝对路径 Canonical、实体结构化数据，以及面向 LLM 的 `llms.txt` 与单篇 `.md` 端点。
- 域名迁移必须全路径 301 + 搜索引擎显式交接：新旧域名并行过渡，保留旧域名至少一年，避免历史外链变成死链。
- 图床迁入 Cloudflare R2 时一并做好三件事：边缘防刷与强缓存、超大图转 WebP、资源命名语义化。

## 一、先理顺技术 SEO：别让好内容被 URL 细节拖后腿

在考虑换域名之前，先排查站内本身的技术细节，收益通常比换壳大得多。

### 1. 聚合站带来的 URL 参数污染

如果你的博客接入过博客目录或 RSS 聚合站，很容易在 Google Search Console（GSC）里看到类似这样的收录 URL：

```text
https://example.com/articles/2026/some-post?source=aggregator.com
```

聚合站会在跳转链接上附加 `?source=` 或 `utm_*` 参数。当爬虫先通过聚合站发现带参链接，再发现站点地图里的干净链接时，搜索引擎可能把带参版本当成主索引，导致同一篇文章出现重复副本、分散外链权重。

比较稳妥的处理方式是三层配合：

- 页面 `<head>` 强制输出不含任何 query 参数和 hash 的绝对路径 `<link rel="canonical">` 与 `og:url`。
- 页面加载前用 `history.replaceState` 剥离常见外部追踪参数（`source`、`ref`、`from`、`spm`、`utm_*` 等），减少读者复制带参链接造成的二次传播，也让执行 JS 的爬虫看到干净地址。
- 如果有域名级 301 重定向，在边缘层直接关闭 `preserve_query_string`，从源头截断旧链接里的参数。

### 2. 标题模板与实体图谱的一致性

个人站点迭代久了，首页、文章页、旧归档页很容易留下多套不同的 `<title>` 格式和品牌写法。统一成固定模板（首页携带核心领域关键词，内页固定为 `{文章标题} | 品牌名`），对搜索摘要展示和品牌识别都更有帮助。

如果作者在 GitHub、技术社区或插件市场有公开主页，可以在全站 JSON-LD 中通过 `WebSite`、`Person`、`ProfilePage` 和 `BlogPosting` 的 `sameAs` 把这些公开身份显式关联起来。这样搜索引擎和 AI 检索更容易确认“这些开源项目和这篇文章来自同一个人”，从而提升信源可信度。

### 3. 面向 AI 检索的 GEO 基建

如今不少技术问题是通过 ChatGPT Search、Perplexity、Claude 或 Coding Agent 检索完成的。相比解析夹杂着导航栏和脚本的 HTML，纯 Markdown 对模型更友好、噪音更低。

静态博客在构建阶段几乎可以零成本补齐三类入口：

- 根目录提供 `llms.txt`（全站目录与一句话摘要）和 `llms-full.txt`（全站正文汇总）。
- 为每篇文章和教程同步生成一份 `.md` 静态镜像（如 `/articles/2026/xxx.md`），并在 HTML `<head>` 中声明 `<link rel="alternate" type="text/markdown" href="...">`。
- 在 `robots.txt` 中明确允许主流搜索与 AI 检索爬虫（如 `Googlebot`、`Bingbot`、`OAI-SearchBot`、`PerplexityBot`、`Claude-SearchBot`）。

## 二、域名升级与无损迁移：怎么做才不丢权重？

先澄清一个常见误解：Google 官方算法并不会因为 `.top` 后缀本身直接降权。换到 `.dev` 更多是出于长期品牌与信任感考量——`.top` 价格低廉、被垃圾站滥用较多，在技术社区传播时容易影响点击意愿；而 `.dev` 由 Google Registry 运营，强制 HSTS HTTPS，在开发者群体里的信任度更高。

但如果已经积累了一定收录和外链，换域名最忌讳直接停用旧域名。稳妥的迁移顺序应该是：

1. 新域名先独立跑通：配好目标托管（如 GitHub Pages）的 DNS 记录，更新站点配置和 `CNAME`，确认新域名 HTTPS 证书签发完成且全站返回 200。
2. 切 NS 前先全量盘点旧解析：确认旧域名下所有子域名和验证用 TXT 记录（例如 `google-site-verification`）都已提前复制到新 DNS 服务商，再修改注册商的 NS 服务器，避免子项目意外中断。
3. 主站与子域名统一配置全路径 301：把旧域名托管到 Cloudflare 免费版后，利用 Redirect Rules 为主站和各个项目子域名配置全路径 301 永久重定向（`old.example/path` → `https://new.example/path`）。
4. 在搜索引擎控制台完成显式交接：在 Google Search Console 验证新域名并提交新 Sitemap，待旧域名 HTTPS 301 生效后，在旧资源下提交“地址更改”；同时在 Bing Webmaster Tools 验证新域名并提交 Sitemap，并通过 IndexNow 做一次全量推送。

旧域名建议至少保留续费一年并维持 301 在线，给搜索引擎和外部书签留足消化周期。

## 三、图床迁入 Cloudflare R2：防刷、瘦身与语义化

如果博客本身已经在用 Cloudflare 做 DNS 和边缘代理，把图片从第三方对象存储迁到 Cloudflare R2 是一个很自然的选择：免费额度包含每月 10 GB 存储、1000 万次读取，且**永久免出口流量费**。对一个百余张图、体积几十 MB 的个人博客来说，长期成本基本为零。

迁移时有三件事值得一起做完：

### 1. 用免费规则搭好三层防刷

对象存储大家最担心的是被恶意刷量。R2 本身免出口流量费，真正需要保护的是读取次数（Class B 操作）。配合 Cloudflare 免费计划的三条规则，基本可以把风险压到极低：

| 防护层     | 配置方式                                                                          | 作用                                                     |
| :--------- | :-------------------------------------------------------------------------------- | :------------------------------------------------------- |
| WAF 防盗链 | 拦截图片域名下来自第三方站点的 `Referer`（放行本站、本地调试以及空 Referer）      | 阻止外站盗链，同时不影响搜索引擎、RSS 和社交分享卡片抓图 |
| 边缘长缓存 | 对象写入 `public, max-age=31536000, immutable`，并配 Cache Rule 强制边缘缓存 1 年 | 绝大多数请求由 CDN 边缘直接命中返回，不计入 R2 读取次数  |
| 速率限制   | 免费 Rate Limiting 规则限制单 IP 短时间突发请求数（如 120 次 / 10 秒）            | 拦住异常脚本高频扫描                                     |

### 2. 大图统一转 WebP

个人博客里最拖慢首屏加载的往往是未经压缩的 PNG 截图。这次排查全站 152 张图片（总计 87.75 MB）时发现，其中 44 张超过 500 KB 的非 WebP 图片就占了 59.97 MB。

使用 `sharp`（`quality: 84, effort: 6`）将这 44 张大图统一转为 WebP 后，体积从 **59.97 MB 降到 9.82 MB（减少 83.6%）**，整站图床总占用降到约 37.6 MB，清晰度肉眼几乎没有损失。对于截图和配图，WebP 在画质与体积之间的平衡非常稳妥。

### 3. 给图片一个语义化的名字

早期写作时图方便，图床里很容易攒下一堆 `011.png`、`2026051.webp` 这样的纯编号文件。时间一长不仅难以维护，也浪费了图片 URL 本身能传递给搜索引擎和 AI 的语义信息。

把历史编号图片按文章主题和内容统一重命名为英文 kebab-case（例如 `vue-style-isolation-cover.png`、`observability-grafana-dashboard.png`），配合清晰的 `alt` 描述，后续维护和图片检索都会顺畅很多。

（完）
