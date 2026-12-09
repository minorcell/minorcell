---
title: hub-io
tagline: 为公开 GitHub 仓库生成稳定的贡献者 SVG 卡片
description: 无头服务与动态 SVG 生成工具，为公开 GitHub 仓库输出稳定、可嵌入 README 的贡献者头像墙链接。
category: tool
status: active
featured: true
order: 3
language: TypeScript
repo: https://github.com/minorcell/hub-io
homepage: https://hub-io-mcells-projects.vercel.app/
keywords:
  - GitHub Contributors
  - SVG 生成
  - README 徽章
  - 开源工具
relatedArticles:
  - 2026/the-potential-of-svg
date: 2025-11-01
updated: 2026-12-01
---

## 解决什么问题

开源仓库在 README 里展示贡献者列表时，手动维护成本高，而部分第三方图片服务经常遇到限流、样式不可控或链接失效的问题。

`hub-io` 提供无状态的 HTTP 端点，根据仓库名动态生成可直接嵌入 Markdown 的 SVG 贡献者卡片，开箱即用、无需在仓库里提交额外机器人 Commit。

## 设计思路

- **纯 SVG 输出**：相比位图体积更小、任意缩放不失真，也便于通过查询参数控制排版列数与外观。
- **缓存与稳定性**：通过边缘缓存降低对 GitHub API 的高频请求压力，保证 README 里的图片长期可用。
