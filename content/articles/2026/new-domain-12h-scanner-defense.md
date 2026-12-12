---
type: article
title: '新域名上线 12 小时，为什么就被全网扫描器盯上了？'
date: 2026-12-09
updated: 2026-12-09
description: '个人博客刚迁入 Cloudflare 并上线新域名 12 小时，后台就涌进大量海外扫描请求。基于真实 GraphQL 观测数据，拆解 Certificate Transparency 证书日志如何引来扫描器、它们都在探测什么，以及如何用 Cloudflare Free 零成本完成边缘防御。'
tags: [Cloudflare, 网络安全, WAF, 博客建设, 工程实践]
keywords:
  [
    Certificate Transparency,
    Cloudflare WAF,
    Rate Limiting,
    自动化扫描器,
    个人博客安全,
    边缘防御,
    Cloudflare R2,
    301重定向,
  ]
order: 74
---

![新域名上线 12 小时扫描链路与 Cloudflare Free 边缘防御示意图](https://assets.minorcell.dev/new-domain-12h-scanner-defense-cover.webp)

> **TL;DR / 速查**：新域名上线几小时内被全网扫描，是因为公信 CA 签发 SSL 证书时会实时广播到公开的 **Certificate Transparency（CT）日志**。用 **Cloudflare Free 免费套餐**即可零成本拦截 99% 扫描噪音：
>
> 1. **敏感路径 WAF 规则（Block 403）**：拦截 `/.env`、`/.git`、`/.vscode`、`/wp-*`、`/actuator/`、`.php`、`.sql`、`.bak` 等探测（用 `lower()` + `contains` / `ends_with`，避开 `/.well-known/`）。
> 2. **图床 / R2 静态资源兜底**：叠加扩展名白名单（仅放行 `.webp/.png/.jpg/.svg/.woff2` 等）+ Rate Limiting（单 IP 10 秒 120 次上限），避免 404 穿透回源。
> 3. **对齐安全基线**：旧重定向域名同样开启 `Always Use HTTPS` 并将最低 TLS 升级到 `1.2`。

上一篇刚记录完[个人技术博客的 SEO、GEO 与 Cloudflare 迁移实践](/articles/2026/blog-seo-geo-cloudflare-migration-retrospective)，把主站迁到了 `minorcell.dev`，旧域名 `minorcell.top` 接入 Cloudflare 配成了全路径 301 重定向，顺手把图床搬进了 R2。

本来以为一个刚切完解析的小博客，至少能安安静静躺上几天。结果上线刚满 12 小时，打开 Cloudflare 后台一看——好家伙，荷兰、美国、新加坡、德国的请求刷刷往里灌，`minorcell.dev` 的安全面板甚至直接飙出了近三千条威胁拦截记录。

好奇心上来了，干脆直接调 Cloudflare GraphQL Analytics API 把过去 12 小时的请求明细拉出来做了一次完整体检。查完发现挺有意思的：**这不是谁闲着没事专门来打我，而是每个新域名上线都会经历的“互联网背景辐射”。**

## 一、我还没发外链，扫描器怎么知道我上线了？

很多人第一次建站都会有这个疑惑：新域名刚买、子域名刚配好，我连朋友圈都没发，对方是怎么精准找到 `spider.minorcell.top` 和 `assets.minorcell.dev` 的？

答案藏在 [Certificate Transparency（证书透明日志）](https://certificate.transparency.dev/howctworks/) 里。

现代浏览器要求所有公信 CA 签发的 HTTPS 证书都必须公开写入 CT 日志，以便全网审计、防止 CA 误签或恶意签发证书。当我的域名在 UTC `2026-12-08 19:01`（北京时间凌晨 `03:01`）激活接入 Cloudflare 并自动签发 Universal SSL 证书的那一刻，域名和子域名就已经实时广播到了公开的 CT 日志流里。

公网上跑着大量 7×24 小时订阅 CT 日志的自动化扫描器。对它们来说，**“刚签发的新证书”往往意味着“刚上线、可能还没来得及加固的新服务”**——于是几分钟到几小时内，各种漏洞测绘和凭证爆破脚本就会排队过来“开荒”。

## 二、把 12 小时的真实流量摊开看：到底都是谁在扫？

通过 Cloudflare GraphQL 接口分别拉取了 `minorcell.top` 和 `minorcell.dev` 的请求路径、状态码、IP 和 User-Agent，画面非常清晰。

### 1. `minorcell.top`：857 次请求，100% 在边缘被 301 消化

因为 `minorcell.top` 的 DNS 全是 `192.0.2.1` 占位地址，靠 Cloudflare Dynamic Redirect 在边缘直接做 301 跳转，所以这 857 次请求**全部返回 `301`，没有一次触达任何后端**。拆开来看，主要是四拨人：

| 来源类型           | 代表 IP / User-Agent                                                                 | 请求数        | 探测目标与特征                                                                                                                                                      |
| :----------------- | :----------------------------------------------------------------------------------- | :------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 荷兰批量扫描集群   | `93.123.109.53`（伪装 `Chrome/124.0`）                                               | 315（占 37%） | 早 7:00（UTC 23:00）集中猛扫 `spider.minorcell.top`，爆破 `/.env.preview`、`/.github/workflows/deploy.yml`、`/deploy.sh`、`/config/credentials.yml.enc`、`/.pypirc` |
| LeakIX 漏洞测绘    | 德国 `207.154.212.47`、新加坡 `128.199.182.152` / `.55`（`l9scan`）                  | 92            | 扫描 `minorcell.top`（甚至带上 `:8443` 端口），探测 `/.vscode/sftp.json`、`/.env`、`/.git/config`、`/actuator/env`、`/trace.axd`、`/info.php`、`/v2/_catalog`       |
| 其他资产测绘爬虫   | `DomainAuthorityEngine/1.0`、`RecordedFuture`、`Go-http-client/2.0`、`Stellaris/1.0` | ~80+          | 常规端口（`:443`）与互联网资产指纹收集                                                                                                                              |
| 正常搜索与 AI 爬虫 | `Googlebot`、`Bingbot`、`ClaudeBot` 等                                               | 其余          | 正常抓取 `/robots.txt`、`/feed.xml`、`/sitemap.xml` 及旧文章链接                                                                                                    |

### 2. 顺藤摸瓜：`minorcell.dev` 正在挨同一批网段的打

再把视线切到主站 `minorcell.dev`，过去 12 小时总请求 **10,678 次**，其中安全威胁统计高达 **2,901 次**。对比来源 IP 一看，居然和扫 `minorcell.top` 的是**同一个荷兰网段 `93.123.109.0/24`**：

- 来自 `93.123.109.247`（UA 标着 `TLM-Audit-Scanner/2.0`）的脚本盯上了图床域名 `assets.minorcell.dev`，疯狂枚举 `/client/stripe.config.js`、`/app/docker-compose.dev.yml`、`/.env`、`/logs/Laravel.log`、`/.git` 等路径。好在迁移图床时我提前配了 Rate Limiting（单 IP 10 秒 120 次上限），规则当场发威，直接拦下了 **2,787 次 `429`**。
- 来自 `93.123.109.105`（`curl/8.6.0` 与伪装 Chrome 交替）的脚本在扫 `minorcell.dev` 主站的 `/wp-config.php~`、`/wp-config.php.bak/`、`/mysql.sql`、`/terraform.tfvars`、`/config/database.json`。其中 WordPress 敏感文件探测被 Cloudflare 默认开启的 Managed Free Ruleset 直接 `403` 拦下，其余打到 GitHub Pages 返回了 `404`。

## 三、静态博客真的危险吗？真正该在意什么？

看到几千条攻击记录，第一反应容易紧张，但冷静对照架构拆一下，**实际安全风险几乎为零**：

- 旧域名 `minorcell.top` 只有边缘 301 重定向，背后根本没有源站。
- 主站 `minorcell.dev` 托管在 GitHub Pages，是纯静态 HTML/JS/CSS，不存在 PHP、WordPress、Spring Actuator、数据库连接或 `.env` 运行时环境。
- 图床 `assets.minorcell.dev` 挂在 Cloudflare R2 上，里面全是公开静态图片，且已经有防盗链和限流兜底。

不过排查完还是发现了一个**值得顺手优化的小损耗**：为了让图床避免“把 404 缓存一年”的坑，我之前专门配了 Cache Rule 只缓存 `200`，对 `400–599` 设为不缓存。这带来一个副作用——扫描器如果放慢速度、没撞到 Rate Limit，它刷出来的随机敏感路径 `404`（这 12 小时大概有 1,300 次）会直接穿透边缘打到 R2，计入 R2 的 Class B 读取操作。

虽然按 [Cloudflare R2 定价](https://developers.cloudflare.com/r2/pricing/)，免费额度包含每月 **1,000 万次 Class B 操作**且免出口流量费，1,300 次连零头都算不上；但既然能免费在边缘挡掉，顺手把门关紧、省掉无意义的回源，后台看着也清爽得多。

## 四、零成本收口：Cloudflare Free 边缘加固清单

下面这套配置全部基于 Cloudflare Free 免费计划，不需要升级套餐，也不影响任何正常读者、搜索引擎或 AI 检索。

### 1. 加一条 Custom WAF Rule，直接 403 拦截敏感路径探测

Cloudflare Free 套餐自带 5 条免费的 [Custom Rules](https://developers.cloudflare.com/waf/custom-rules/)。我在 `minorcell.dev` 原有防盗链规则的基础上追加了第二条规则（2/5 免费额度），动作设为 `Block`：

```text
(lower(http.request.uri.path) contains "/.env") or
(lower(http.request.uri.path) contains "/.git") or
(lower(http.request.uri.path) contains "/.vscode") or
(lower(http.request.uri.path) contains "/.github/workflows") or
(lower(http.request.uri.path) contains "/wp-config") or
(lower(http.request.uri.path) contains "/wp-admin") or
(lower(http.request.uri.path) contains "/wp-login") or
(lower(http.request.uri.path) contains "/wp-includes") or
(lower(http.request.uri.path) contains "/actuator/") or
(lower(http.request.uri.path) contains "/.pypirc") or
(lower(http.request.uri.path) contains "/docker-compose") or
(lower(http.request.uri.path) contains "/terraform.tfvars") or
(lower(http.request.uri.path) contains "/trace.axd") or
(lower(http.request.uri.path) contains "/server-status") or
(lower(http.request.uri.path) contains "/v2/_catalog") or
(ends_with(lower(http.request.uri.path), ".php")) or
(ends_with(lower(http.request.uri.path), ".sql")) or
(ends_with(lower(http.request.uri.path), ".env")) or
(ends_with(lower(http.request.uri.path), ".bak")) or
(ends_with(lower(http.request.uri.path), ".swp")) or
(ends_with(lower(http.request.uri.path), ".swo"))
```

写这条表达式时有两个细节值得注意：

- 不要用 `matches` 正则运算符，那是 Business 及以上套餐才开放的功能；Free 套餐用 `lower()` 搭配 `contains` 和 `ends_with` 就足够干净高效。
- 不要一刀切拦截所有点号开头路径（比如 `contains "/."`），否则可能误伤 `/.well-known/` 下的证书校验或站点验证文件；只枚举明确的敏感前缀最稳妥。

### 2. 对齐基础 HTTPS 与 TLS 版本

排查时顺带发现新接入的 `minorcell.top` 默认设置偏宽松：`Always Use HTTPS` 是关闭状态，最低 TLS 版本还停留在 `1.0`。一并调成和主站一致的基线：

- 开启 `Always Use HTTPS`，把明文 HTTP 请求统一在边缘升级到 HTTPS。
- 将 `Minimum TLS Version` 调整为 `1.2`，淘汰早已废弃的 TLS 1.0/1.1 握手。

### 3. 实测验证时顺手发现的一个 Ruleset 阶段细节

规则上线后，我用 `curl` 逐条做了一次回归验证：

```text
http://minorcell.top/                 =>  301 -> https://minorcell.dev/
https://minorcell.top/                =>  301 -> https://minorcell.dev/
https://minorcell.dev/                =>  200
https://minorcell.dev/.env            =>  403
https://assets.minorcell.dev/.git/config => 403
https://minorcell.top/.env            =>  301 -> https://minorcell.dev/.env
```

前五条都完全符合预期，最后一条挺有意思：我明明也给 `minorcell.top` 配了同样的 Custom WAF Rule，为什么访问 `minorcell.top/.env` 返回的还是 `301` 而不是 `403`？

翻一下 [Cloudflare Ruleset 执行阶段顺序](https://developers.cloudflare.com/ruleset-engine/about/phases/) 就明白了：**Dynamic Redirect（`http_request_dynamic_redirect`）在请求流水线里的执行时机早于 Custom WAF（`http_request_firewall_custom`）。** 所以请求打到 `minorcell.top/.env` 时，还没走到 WAF 阶段就已经被 Redirect 规则直接 301 踢走了；如果扫描器老老实实跟随跳转访问 `minorcell.dev/.env`，就会在主站边缘被立刻 `403` 拦下，两边都不会触达源站。

（完）
