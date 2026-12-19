---
title: aquaregia
tagline: 轻量级 Rust LLM Agent 开发库
description: 使用 Rust 编写的轻量级 LLM Agent 基础库，聚焦类型安全的工具定义、流式消息抽象与可控的循环执行模型。
category: agent
status: archived
featured: false
order: 5
language: Rust
repo: https://github.com/minorcell/aquaregia
homepage: https://minorcell.github.io/aquaregia/
keywords:
  - Rust
  - LLM Agent
  - Agent SDK
  - 类型安全
relatedArticles:
  - 2026/rust-ownership-and-borrowing
  - 2026/from-ai-sdk-to-mini-opencode-a-coincidental-go-agent-architecture-practice
date: 2026-04-01
updated: 2026-12-08
---

## 为什么用 Rust 重写一遍 Agent 抽象

在 TypeScript 和 Go 里写完多轮 Agent 之后，我很好奇如果把 Agent 的核心原语（模型适配器、工具 Schema、流式事件、循环状态机）放进 Rust 的类型系统里，边界会变成什么样。

`aquaregia` 是这次探索的产物：保持核心抽象足够薄，不绑定特定业务框架，重点验证强类型约束在工具调用与错误处理上的收益和代价。项目目前已归档，文档站仍保留在 `minorcell.github.io/aquaregia`。
