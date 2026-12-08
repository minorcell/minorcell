---
type: article
title: '分享一个常用的文生图提示词'
description: '我经常使用这个提示词来让 AI 生成一些技术文档或者博客的配图，感觉效果还不错，就分享出来。'
date: 2026-02-28
updated: 2026-02-28
keywords: [文生图, 提示词, AI绘画, 图像生成, 博客配图]
order: 45
---

![六格指南：卡通信息图用手绘横向构图、少量卡通元素、替换敏感人物、拒绝写实、留白，并用 Nano Banana Pro 按原文语言出图。](https://assets.minorcell.dev/cartoon-infographic-prompt-guide-cover.webp)

比如在这个分享中，几乎所有的图片我都是用这个提示词生成的。

[[分享] 45分钟实战：从零构建一个 Mini Claude Code（TypeScript）](https://github.com/minorcell/mini-claude-code/issues/2)

```makrdown
{{ content copy here }}

Please create a cartoon-style infographic based on the provided content, following these guidelines:

- Hand-drawn illustration style, landscape orientation (16:9 aspect ratio).

- Include a small number of simple cartoon elements, icons, or famous personalities to enhance visual interest and memorability.

- If the content includes sensitive or copyrighted figures, replace them with visually similar alternatives; do not refuse to generate the illustration.

- All imagery and text must strictly adhere to a hand-drawn style; avoid realistic visual elements.

- Keep information concise, highlighting keywords and core concepts. Utilize ample whitespace to clearly emphasize key points.

- Unless otherwise specified, use the same language as the provided content.

Please use nano banana pro to create the illustration based on the input provided.

Please translate the text content in the image into Chinese.
```
