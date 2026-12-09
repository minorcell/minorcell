---
title: mini-claude-code
tagline: 从零手写一个最小可用的终端 Coding Agent
description: 从 40 行 ReAct 循环起步，逐步拆解工具调用、上下文压缩、权限边界与子代理协作，帮助理解现代 Coding Agent 的底层机制。
category: agent
status: active
featured: true
order: 1
language: Go / TypeScript
repo: https://github.com/minorcell/mini-claude-code
video: https://www.bilibili.com/video/BV1eiwRzPE4n
keywords:
  - Coding Agent
  - Claude Code
  - ReAct
  - AI Agent 教程
  - Harness 工程
relatedTutorials:
  - build-mini-claude-code
relatedArticles:
  - 2026/why-beginners-should-not-start-with-langchain-for-agent-learning
  - 2026/harness-engineering-agent-engineering-explained
  - 2025/26_agent_is_llm_plus_tools
date: 2026-03-02
updated: 2026-12-07
---

## 为什么做这个项目

很多开发者在使用 Claude Code、Codex 这类终端 Agent 时，容易把它们当成黑盒，或者一上来就套上重型框架，反而看不清 Agent 的核心机制。

`mini-claude-code` 把整个系统拆成可逐步演进的最小实现：从最基础的 `LLM + Tools` 循环开始，逐层加入文件读写、命令执行、上下文管理与安全防护，让每一层设计都能对应到真实的工程问题。

## 核心关注点

- **最小闭环优先**：先跑通消息循环与 Tool Calling，再讨论抽象，避免过早引入框架复杂度。
- **上下文是稀缺资源**：重点处理长对话截断、工具输出压缩与状态持久化，防止上下文膨胀拖垮推理质量。
- **可控的执行边界**：把命令审批、目录限制和错误恢复作为一等能力设计，而不是事后补丁。

## 配套学习路径

项目与站内的交互教程 [从零构建一个 Mini Claude Code](/tutorials/build-mini-claude-code) 配套，同时在 B 站有对应的演示讲解视频，可以对照代码分步阅读。
