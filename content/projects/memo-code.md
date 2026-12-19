---
title: memo-code
tagline: 运行在终端里的轻量级 Coding Agent
description: 一个以 CLI 为先的轻量级终端 Coding Agent 实践项目，完整经历了系统提示词组装、子进程治理、命令安全审批与终端输入交互的工程探索。
category: agent
status: archived
featured: true
order: 2
language: TypeScript
repo: https://github.com/minorcell/memo-code
homepage: https://minorcell.github.io/memo-code/
keywords:
  - Memo Code
  - Coding Agent
  - CLI Agent
  - 子进程安全
  - 系统提示词架构
relatedArticles:
  - 2026/memo-prompt-architecture
  - 2026/memo-code-security-design
  - 2026/why-memo-code-cli-first-and-the-terminal-input-challenge
  - 2026/node-spawn-and-child-process
date: 2026-02-12
updated: 2026-12-08
---

## 项目定位

`memo-code` 是一次从产品形态到工程底层完整打通的 CLI Coding Agent 实验。项目目前已经归档，但开发过程中沉淀下来的提示词架构、安全审批模型和子进程治理经验，直接构成了后续 Agent 工程实践的基础。

## 关键工程取舍

- **CLI First 而非 Web UI**：终端天然贴近文件系统、Git 工作流和本地构建工具链，但代价是必须正面解决中文输入法、光标控制、多行编辑与流式输出交错的终端交互难题。
- **分层系统提示词**：把基础角色、用户偏好、项目配置（`AGENTS.md`）与工具描述拆层组装，避免单一长 Prompt 难以维护。
- **三道安全防线**：围绕子进程超时与僵尸进程清理、高危命令守卫以及交互式权限审批建立统一防护，明确自动化与可控性的边界。
