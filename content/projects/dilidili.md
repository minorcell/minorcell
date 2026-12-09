---
title: dilidili
tagline: 支持扫码登录与清晰度选择的 B 站视频下载器
description: 面向日常离线观看与素材归档的 B 站视频下载桌面工具，支持扫码登录、清晰度选择与 Homebrew 分发。
category: tool
status: active
featured: false
order: 6
language: TypeScript
repo: https://github.com/minorcell/dilidili
homepage: https://minorcell.github.io/dilidili/
install: brew tap minorcell/dilidili && brew install --cask dilidili
keywords:
  - B站下载器
  - Bilibili
  - 桌面应用
  - Homebrew
relatedArticles:
  - 2025/34_how-to-slim-down-electron-build-products
  - 2026/desktop-tech-hype-benchmarks-vs-engineering-judgment
date: 2026-10-20
updated: 2026-11-03
---

## 项目定位

`dilidili` 是一个解决具体痛点的桌面小工具：把 B 站视频解析、扫码登录获取高清晰度流、音视频合成与下载管理收进一个干净的界面里，并通过独立的 Homebrew Tap 提供 macOS 下的便捷安装与更新。

## 工程实践

- **安装包与分发体验**：结合桌面端瘦身经验，重点控制打包产物大小与更新链路，让个人开源小工具也能像成熟软件一样通过 `brew` 安装。
