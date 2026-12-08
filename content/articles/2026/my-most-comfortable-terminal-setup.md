---
type: article
title: '我目前最舒服的一套终端配置：Rex + Zsh + Starship'
date: 2026-12-08
updated: 2026-12-08
description: '分享我当前在 macOS 上用得最顺手的一套终端配置清单与复刻教程：Rex 原生终端、原生 Zsh、Starship 官方 Nerd Font 预设与 Fira Code Nerd Font Mono。'
tags: [终端配置, 开发工具, macOS, Starship, Zsh]
keywords:
  [
    Rex终端,
    Starship,
    Nerd Font,
    Fira Code,
    Zsh,
    macOS终端,
    开发效率,
    终端美化,
  ]
order: 72
---

![我目前最舒服的一套终端配置：Rex 终端搭配原生 Zsh、Starship 官方预设与 Fira Code Nerd Font](https://stack-mcell.tos-cn-shanghai.volces.com/my-most-comfortable-terminal-setup-cover.png)

直接分享我当前在 macOS 上的一套终端配置，**清单 + 复刻步骤**，照着跑一遍就能用。

先看实际效果：

![Rex 终端实际效果截图：alpine-milk 浅色主题搭配 Starship Nerd Font 预设与 FiraCode Nerd Font Mono 字体，显示目录、Git 分支状态与 Node.js 版本](https://stack-mcell.tos-cn-shanghai.volces.com/my-most-comfortable-terminal-setup-preview.png)

## 配置清单

- 终端本体：[Rex](https://www.superlogical.com/rex)（macOS 原生客户端，1.0.0）
- 浅色 / 深色主题：`alpine-milk` / `merino-dark`（跟随系统自动切换）
- 界面布局：左侧竖排标签栏（`vertical`）、窗格密度 `comfortable`、动画 `snappy`、块状光标（`block`）
- Shell：macOS 自带原生 Zsh（不装 Oh My Zsh）
- 提示符：[Starship](https://starship.rs/) 1.27.0 + 官方 [Nerd Font Symbols 预设](https://starship.rs/presets/nerd-font)
- 字体：`FiraCode Nerd Font Mono`，字号 `14pt`（[Nerd Fonts](https://www.nerdfonts.com/) 补丁版）

## 复刻教程

### 1. 安装 Rex

前往 [Rex 官网](https://www.superlogical.com/rex) 下载安装 macOS 客户端。

打开 Rex 的设置调整外观：

- 浅色主题选 `alpine-milk`，深色主题选 `merino-dark`。
- 标签样式选左侧竖排（`vertical`），窗格密度选 `comfortable`，光标选块状（`block`）。

### 2. 安装 Starship 与字体

用 Homebrew 一次性装好 Starship 和 Fira Code Nerd Font，并生成官方预设配置：

```sh
brew install starship
starship preset nerd-font-symbols -o ~/.config/starship.toml
brew install --cask font-fira-code-nerd-font
```

### 3. 在 Rex 里启用字体

打开 Rex 的 `Settings -> Terminal -> Typography -> Choose...`，选择 `FiraCode Nerd Font Mono`，字号设为 `14pt`。

### 4. 配置 `~/.zshrc`

在 `~/.zshrc` 中加入 Starship 初始化代码（附带未安装 Starship 时的原生 Zsh 降级提示符，以及固定英文 Git 提示的别名）：

```zsh
# Starship 分段提示符。找不到 Starship 时使用原有提示符。
if command -v starship >/dev/null 2>&1; then
  eval "$(starship init zsh)"
else
  autoload -Uz add-zsh-hook

  _paper_light_git_branch() {
    psvar[1]=$(command git symbolic-ref --quiet --short HEAD 2>/dev/null)
  }

  add-zsh-hook precmd _paper_light_git_branch
  PROMPT='%F{green}%1~%f%(1V. %F{yellow}%1v%f.) › '
fi

# 保持 Homebrew 版 git 输出英文提示
alias git='LC_ALL=en_US.UTF-8 git'
```

保存后执行 `source ~/.zshrc` 或重开一个终端标签页即可生效。

（完）
