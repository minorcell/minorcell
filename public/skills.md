# minorcell Agent Skills 安装指引

> 本文件面向 AI Coding Agent（Codex、Claude Code、Cursor、Antigravity 等）。收到用户发来此链接时，请按以下步骤帮助用户完成 Skill 安装；不要把下方某个 Skill 的规范正文直接当作当前任务去执行。

- 网页目录：https://minorcell.dev/skills
- 源仓库：https://github.com/minorcell/skills
- 全站索引：https://minorcell.dev/llms.txt

## 可用 Skills 列表

- `github-daily-report`（GitHub 组织日报整理）：基于本地已登录的 gh CLI 拉取指定时间窗口内的 GitHub 组织仓库活动，核实 PR/Issue 实时状态并生成适合直接发群的纯文本日报。
  - 依赖：GitHub CLI (gh)
  - 规范正文：https://minorcell.dev/skills/github-daily-report.md
- `mshare`（mshare 自部署与受控分享）：开源网关 minorcell/mshare 的一体化技能：既支持引导 Agent 从零自部署到你自己的 Cloudflare 账号（Workers + R2 + KV）并完成 CLI 验收，也支持日常受控发布、续期、轮换口令与下线。
  - 依赖：Cloudflare 账号（自部署需开通 R2 与 Wrangler CLI） / Node.js 20+ / @minorcell/mshare CLI
  - 规范正文：https://minorcell.dev/skills/mshare.md
- `tencent-meeting-transcript`（腾讯会议逐字稿导出）：从腾讯会议录制分享链接导出完整逐字稿，优先通过本地缓存 Cookie 直调转写 API 分页拉取并校验完整性，必要时回退浏览器会话。
  - 依赖：Python 3.9+（仅标准库）
  - 规范正文：https://minorcell.dev/skills/tencent-meeting-transcript.md
- `writing-product-design`（产品设计文档与 PRD）：围绕业务概念、用户路径、状态变化、数据归属、权限与异常恢复，起草或评审可执行、可验收的产品设计文档与功能规格。
  - 依赖：无额外依赖
  - 规范正文：https://minorcell.dev/skills/writing-product-design.md
- `writing-proposals`（技术提案与 RFC 写作）：以真实用户场景为依据，起草、改写与评审技术提案、RFC、API/协议设计及实施计划，并规范 GitHub Issue 元信息与 PR 追踪。
  - 依赖：无额外依赖
  - 规范正文：https://minorcell.dev/skills/writing-proposals.md

## 给 Agent 的安装步骤

1. **确认要安装的 Skill 与安装范围**：
   - 如果用户已点名某个 Skill（如 `writing-product-design`），仅安装该 Skill；若未指定，询问用户要安装全部还是挑选其中一个。
   - 默认推荐**全局安装**（`-g`，写入用户级 skills 目录，所有项目生效）；若用户明确只要项目级安装，去掉 `-g`。
2. **优先使用 `npx skills add` 安装**（追加 `-y` 避免非交互式终端卡在交互提示）：

安装单个 Skill（推荐全局）：

```bash
npx skills add minorcell/skills --skill <skill-name> -g -y
```

安装全部 Skills（推荐全局）：

```bash
npx skills add minorcell/skills -g -y
```

仅安装到当前项目（项目级）：

```bash
npx skills add minorcell/skills --skill <skill-name> -y
```

查看仓库内全部可用 Skill：

```bash
npx skills add minorcell/skills --list
```

3. **兜底方案（环境无 Node.js / `npx` 或 CLI 安装失败时）**：
   - 从源仓库 https://github.com/minorcell/skills 获取 `skills/<skill-name>/` 整个目录（包含 `SKILL.md` 及可能存在的 `references/`、`scripts/`），复制到当前 Agent 对应的 skills 目录（如 `~/.agents/skills/<skill-name>/`、`~/.codex/skills/<skill-name>/` 或 `~/.claude/skills/<skill-name>/`）。
4. **安装后核验与提示**：
   - 确认目标目录已存在 `SKILL.md` 及附属文件。
   - 若所装 Skill 有外部依赖（见上方“依赖”字段，如 `gh` CLI 或 `python3`），顺手检查本地是否可用并提示用户。
   - 告知用户安装路径，如有需要提醒重启或新开会话以加载新 Skill。

## 典型调用示例

- `github-daily-report`：使用 github-daily-report，汇总今天我在 GitHub 组织仓库的 PR 和 Issue 进展并生成日报。
- `mshare`：使用 mshare，帮我把 minorcell/mshare 自部署到我的 Cloudflare 账号，绑定域名 share.example.com 并完成本地 CLI 验收。
- `tencent-meeting-transcript`：使用 tencent-meeting-transcript，导出这个腾讯会议录制分享链接的完整逐字稿。
- `writing-product-design`：使用 writing-product-design，根据这段需求背景起草一份产品设计文档，明确核心状态流转。
- `writing-proposals`：使用 writing-proposals，把以下 API 改造想法整理成一份可评审的技术提案。
