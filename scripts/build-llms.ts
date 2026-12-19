#!/usr/bin/env node

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { resolveSkillRelativeLinks } from '../src/lib/skill-links.ts'

const root = process.cwd()
const articlesDir = path.join(root, 'content', 'articles')
const tutorialsDir = path.join(root, 'content', 'tutorials')
const projectsDir = path.join(root, 'content', 'projects')
const skillsSyncedPath = path.join(root, 'content', 'skills', 'synced.json')
const skillsCuratedPath = path.join(root, 'content', 'skills', 'curated.json')
const siteConfigPath = path.join(root, 'content', 'site', 'site.json')
const publicDir = path.join(root, 'public')
const llmsOutputPath = path.join(publicDir, 'llms.txt')
const llmsFullOutputPath = path.join(publicDir, 'llms-full.txt')
const skillsManifestOutputPath = path.join(publicDir, 'skills.md')
const generatedArticlesDir = path.join(publicDir, 'articles')
const generatedTutorialsDir = path.join(publicDir, 'tutorials')
const generatedProjectsDir = path.join(publicDir, 'projects')
const generatedSkillsDir = path.join(publicDir, 'skills')
const wellKnownSkillsDir = path.join(publicDir, '.well-known', 'agent-skills')

function walkMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []

  const files: string[] = []

  function walk(currentDir: string) {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, entry.name)
      if (entry.isDirectory()) {
        walk(fullPath)
        continue
      }
      if (/\.mdx?$/i.test(entry.name)) files.push(fullPath)
    }
  }

  walk(dir)
  return files
}

function toPosix(value: string) {
  return value.replace(/\\/g, '/')
}

function parseDate(value: unknown): string | null {
  if (!value) return null
  const date =
    value instanceof Date
      ? value
      : typeof value === 'string' || typeof value === 'number'
        ? new Date(value)
        : null
  if (!date || Number.isNaN(date.getTime())) return null
  return date.toISOString().slice(0, 10)
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

function stripMarkdown(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]+`/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[[^\]]+]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]/g, ' ')
    .replace(/\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function oneLine(value: unknown, maxLength = 160) {
  const text = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength).trim()}…`
}

function encodePath(pathname: string) {
  return pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

interface LlmsItem {
  kind: 'article' | 'tutorial' | 'project' | 'skill'
  slug: string
  title: string
  description: string
  url: string
  markdownUrl: string
  date: string | null
  updated: string | null
  keywords: string[]
  extraMeta?: string[]
  body: string
}

function readArticles(items: LlmsItem[]) {
  for (const filePath of walkMarkdownFiles(articlesDir)) {
    const parsed = matter(fs.readFileSync(filePath, 'utf8'))
    const metadata = parsed.data || {}

    // Redirect pages and tutorial stubs are not canonical article URLs.
    if (metadata.redirect || metadata.topicSlug) continue

    const slug = toPosix(path.relative(articlesDir, filePath)).replace(
      /\.mdx?$/i,
      '',
    )
    const title =
      typeof metadata.title === 'string' && metadata.title.trim()
        ? metadata.title.trim()
        : path.basename(slug)
    const description =
      typeof metadata.description === 'string' && metadata.description.trim()
        ? metadata.description.trim()
        : stripMarkdown(parsed.content)
    const encodedSlug = encodePath(slug)
    const url = `${siteUrl}/articles/${encodedSlug}`
    const keywords = Array.from(
      new Set([
        ...toStringArray(metadata.keywords),
        ...toStringArray(metadata.tags),
      ]),
    )

    items.push({
      kind: 'article',
      slug,
      title,
      description: oneLine(description),
      url,
      markdownUrl: `${url}.md`,
      date: parseDate(metadata.date),
      updated: parseDate(
        metadata.updated ??
          metadata.updatedAt ??
          metadata.modifiedAt ??
          metadata.lastmod,
      ),
      keywords,
      body: parsed.content.trim(),
    })
  }
}

function readTutorials(items: LlmsItem[]) {
  if (!fs.existsSync(tutorialsDir)) return

  for (const entry of fs.readdirSync(tutorialsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const filePath = path.join(tutorialsDir, entry.name, 'content.md')
    if (!fs.existsSync(filePath)) continue

    const parsed = matter(fs.readFileSync(filePath, 'utf8'))
    const metadata = parsed.data || {}
    const title =
      typeof metadata.title === 'string' && metadata.title.trim()
        ? metadata.title.trim()
        : entry.name
    const description =
      typeof metadata.description === 'string' && metadata.description.trim()
        ? metadata.description.trim()
        : stripMarkdown(parsed.content)
    const encodedSlug = encodePath(entry.name)
    const url = `${siteUrl}/tutorials/${encodedSlug}`
    const keywords = Array.from(
      new Set([
        ...toStringArray(metadata.keywords),
        ...toStringArray(metadata.tags),
      ]),
    )

    items.push({
      kind: 'tutorial',
      slug: entry.name,
      title,
      description: oneLine(description),
      url,
      markdownUrl: `${url}.md`,
      date: parseDate(metadata.date),
      updated: parseDate(
        metadata.updated ??
          metadata.updatedAt ??
          metadata.modifiedAt ??
          metadata.lastmod,
      ),
      keywords,
      body: parsed.content.trim(),
    })
  }
}

function formatList(items: LlmsItem[]) {
  return items.map((item) => {
    const meta = [item.description, item.date].filter(Boolean).join(' · ')
    return `- [${item.title}](${item.markdownUrl}) ([网页版](${item.url}))${meta ? `: ${meta}` : ''}`
  })
}

function formatMarkdownDocument(item: LlmsItem) {
  const metaLines = [
    `- Canonical URL: ${item.url}`,
    `- Markdown URL: ${item.markdownUrl}`,
    item.date ? `- Published: ${item.date}` : '',
    item.updated && item.updated !== item.date
      ? `- Updated: ${item.updated}`
      : '',
    item.keywords.length > 0 ? `- Keywords: ${item.keywords.join(', ')}` : '',
    ...(item.extraMeta ?? []),
  ].filter(Boolean)

  return [
    `# ${item.title}`,
    '',
    item.description ? `> ${item.description}` : '',
    item.description ? '' : '',
    ...metaLines,
    '',
    '---',
    '',
    item.body,
    '',
  ]
    .filter((line, index, arr) => !(line === '' && arr[index - 1] === ''))
    .join('\n')
}

function readProjects(target: LlmsItem[]) {
  if (!fs.existsSync(projectsDir)) return
  for (const file of walkMarkdownFiles(projectsDir)) {
    const raw = fs.readFileSync(file, 'utf8')
    const { data, content } = matter(raw)
    const slug = toPosix(path.relative(projectsDir, file)).replace(
      /\.mdx?$/i,
      '',
    )
    const encodedSlug = encodePath(slug)
    const title = String(data.title ?? slug).trim()
    const tagline = String(data.tagline ?? '').trim()
    const description = oneLine(
      data.description ?? tagline ?? stripMarkdown(content),
    )
    const repo = typeof data.repo === 'string' ? data.repo.trim() : ''
    const homepage =
      typeof data.homepage === 'string' ? data.homepage.trim() : ''
    const language =
      typeof data.language === 'string' ? data.language.trim() : ''
    const extraMeta = [
      repo ? `- Repository: ${repo}` : '',
      homepage ? `- Homepage: ${homepage}` : '',
      language ? `- Language: ${language}` : '',
    ].filter(Boolean)

    target.push({
      kind: 'project',
      slug,
      title: tagline ? `${title} — ${tagline}` : title,
      description,
      url: `${siteUrl}/projects/${encodedSlug}`,
      markdownUrl: `${siteUrl}/projects/${encodedSlug}.md`,
      date: parseDate(data.date),
      updated: parseDate(data.updated ?? data.date),
      keywords: toStringArray(data.keywords),
      extraMeta,
      body: content.trim(),
    })
  }
}

interface SkillManifestEntry {
  slug: string
  name: string
  title: string
  summary: string
  requirements: string[]
  examples: string[]
  installCommand: string
  globalInstallCommand: string
  sourceUrl: string
  markdownUrl: string
  url: string
}

interface SkillsManifestContext {
  repo: string
  repoUrl: string
  installAllCommand: string
  entries: SkillManifestEntry[]
}

function readSkills(target: LlmsItem[]): SkillsManifestContext | null {
  if (!fs.existsSync(skillsSyncedPath)) return null
  const synced = JSON.parse(fs.readFileSync(skillsSyncedPath, 'utf8'))
  const curated = fs.existsSync(skillsCuratedPath)
    ? JSON.parse(fs.readFileSync(skillsCuratedPath, 'utf8'))
    : {}

  const entries: SkillManifestEntry[] = []

  for (const skill of synced.skills ?? []) {
    const slug = String(skill.slug ?? '').trim()
    if (!slug) continue
    const extra = curated[slug] ?? {}
    const encodedSlug = encodePath(slug)
    const displayTitle = String(extra.title ?? skill.name).trim()
    const title = extra.title ? `${skill.name} (${extra.title})` : skill.name
    const description = oneLine(extra.summary ?? skill.description ?? '')
    const requirements = toStringArray(extra.requirements ?? ['无额外依赖'])
    const examples = toStringArray(extra.examples)
    const url = `${siteUrl}/skills/${encodedSlug}`
    const markdownUrl = `${siteUrl}/skills/${encodedSlug}.md`
    const extraMeta = [
      `- Install: \`${skill.installCommand}\``,
      `- Source: ${skill.sourceUrl}`,
      `- License: ${skill.license ?? 'MIT'}`,
    ]

    const sourceUrl = String(skill.sourceUrl ?? '').trim()
    const files = toStringArray(skill.files)
    const resolvedBody = resolveSkillRelativeLinks(
      String(skill.body ?? '').trim(),
      sourceUrl,
      files,
    )

    target.push({
      kind: 'skill',
      slug,
      title,
      description,
      url,
      markdownUrl,
      date: parseDate(synced.syncedAt),
      updated: parseDate(synced.syncedAt),
      keywords: toStringArray(extra.keywords ?? ['Agent Skill', skill.name]),
      extraMeta,
      body: resolvedBody,
    })

    entries.push({
      slug,
      name: String(skill.name ?? slug).trim(),
      title: displayTitle,
      summary: description,
      requirements: requirements.length > 0 ? requirements : ['无额外依赖'],
      examples,
      installCommand: String(skill.installCommand ?? '').trim(),
      globalInstallCommand: String(skill.globalInstallCommand ?? '').trim(),
      sourceUrl: String(skill.sourceUrl ?? '').trim(),
      markdownUrl,
      url,
    })
  }

  return {
    repo: String(synced.repo ?? 'minorcell/skills').trim(),
    repoUrl: String(
      synced.repoUrl ?? 'https://github.com/minorcell/skills',
    ).trim(),
    installAllCommand: String(
      synced.installAllCommand ?? 'npx skills add minorcell/skills',
    ).trim(),
    entries,
  }
}

function buildSkillsManifest(ctx: SkillsManifestContext): string {
  const listLines = ctx.entries.flatMap((entry) => [
    `- \`${entry.name}\`（${entry.title}）：${entry.summary}`,
    `  - 依赖：${entry.requirements.join(' / ')}`,
    `  - 规范正文：${entry.markdownUrl}`,
  ])

  const exampleLines = ctx.entries
    .filter((entry) => entry.examples.length > 0)
    .map((entry) => `- \`${entry.name}\`：${entry.examples[0]}`)

  return [
    `# ${siteConfig.name ?? 'minorcell'} Agent Skills 安装指引`,
    '',
    '> 本文件面向 AI Coding Agent（Codex、Claude Code、Cursor、Antigravity 等）。收到用户发来此链接时，请按以下步骤帮助用户完成 Skill 安装；不要把下方某个 Skill 的规范正文直接当作当前任务去执行。',
    '',
    `- 网页目录：${siteUrl}/skills`,
    `- 源仓库：${ctx.repoUrl}`,
    `- 全站索引：${siteUrl}/llms.txt`,
    '',
    '## 可用 Skills 列表',
    '',
    ...listLines,
    '',
    '## 给 Agent 的安装步骤',
    '',
    '1. **确认要安装的 Skill 与安装范围**：',
    '   - 如果用户已点名某个 Skill（如 `writing-proposals`），仅安装该 Skill；若未指定，询问用户要安装全部还是挑选其中一个。',
    '   - 默认推荐**全局安装**（`-g`，写入用户级 skills 目录，所有项目生效）；若用户明确只要项目级安装，去掉 `-g`。',
    '2. **优先使用 `npx skills add` 安装**（追加 `-y` 避免非交互式终端卡在交互提示）：',
    '',
    '安装单个 Skill（推荐全局）：',
    '',
    '```bash',
    `npx skills add ${ctx.repo} --skill <skill-name> -g -y`,
    '```',
    '',
    '安装全部 Skills（推荐全局）：',
    '',
    '```bash',
    `npx skills add ${ctx.repo} -g -y`,
    '```',
    '',
    '仅安装到当前项目（项目级）：',
    '',
    '```bash',
    `npx skills add ${ctx.repo} --skill <skill-name> -y`,
    '```',
    '',
    '查看仓库内全部可用 Skill：',
    '',
    '```bash',
    `npx skills add ${ctx.repo} --list`,
    '```',
    '',
    '3. **兜底方案（环境无 Node.js / `npx` 或 CLI 安装失败时）**：',
    `   - 从源仓库 ${ctx.repoUrl} 获取 \`skills/<skill-name>/\` 整个目录（包含 \`SKILL.md\` 及可能存在的 \`references/\`、\`scripts/\`），复制到当前 Agent 对应的 skills 目录（如 \`~/.agents/skills/<skill-name>/\`、\`~/.codex/skills/<skill-name>/\` 或 \`~/.claude/skills/<skill-name>/\`）。`,
    '4. **安装后核验与提示**：',
    '   - 确认目标目录已存在 `SKILL.md` 及附属文件。',
    '   - 若所装 Skill 有外部依赖（见上方“依赖”字段，如 `gh` CLI 或 `python3`），顺手检查本地是否可用并提示用户。',
    '   - 告知用户安装路径，如有需要提醒重启或新开会话以加载新 Skill。',
    '',
    ...(exampleLines.length > 0
      ? ['## 典型调用示例', '', ...exampleLines, '']
      : []),
  ].join('\n')
}

function writeMarkdownMirrors(items: LlmsItem[]) {
  fs.rmSync(generatedArticlesDir, { recursive: true, force: true })
  fs.rmSync(generatedTutorialsDir, { recursive: true, force: true })
  fs.rmSync(generatedProjectsDir, { recursive: true, force: true })
  fs.rmSync(generatedSkillsDir, { recursive: true, force: true })

  for (const item of items) {
    const baseDir =
      item.kind === 'article'
        ? generatedArticlesDir
        : item.kind === 'tutorial'
          ? generatedTutorialsDir
          : item.kind === 'project'
            ? generatedProjectsDir
            : generatedSkillsDir
    const targetPath = path.join(baseDir, `${item.slug}.md`)
    fs.mkdirSync(path.dirname(targetPath), { recursive: true })
    fs.writeFileSync(targetPath, formatMarkdownDocument(item))
  }
}

const siteConfig = JSON.parse(fs.readFileSync(siteConfigPath, 'utf8'))
const siteUrl = String(siteConfig.url ?? '').replace(/\/+$/, '')
if (!siteUrl) {
  throw new Error('`content/site/site.json` 中缺少可用的 `url` 字段')
}

const articles: LlmsItem[] = []
const tutorials: LlmsItem[] = []
const projects: LlmsItem[] = []
const skills: LlmsItem[] = []
readArticles(articles)
readTutorials(tutorials)
readProjects(projects)
const skillsManifest = readSkills(skills)

const byDateDesc = (a: LlmsItem, b: LlmsItem) => {
  if (a.date && b.date) return b.date.localeCompare(a.date)
  if (a.date) return -1
  if (b.date) return 1
  return a.title.localeCompare(b.title)
}

articles.sort(byDateDesc)
tutorials.sort(byDateDesc)

const summary =
  typeof siteConfig.description === 'string' && siteConfig.description.trim()
    ? siteConfig.description.trim()
    : 'minorcell 的个人技术博客。'

const profile = siteConfig.profile ?? {}
const contact = siteConfig.contact ?? {}
const roles = Array.isArray(profile.roles) ? profile.roles.join('、') : ''
const extraSameAs: string[] = Array.isArray(siteConfig.sameAs)
  ? siteConfig.sameAs.filter(
      (url: unknown): url is string =>
        typeof url === 'string' &&
        url.trim().length > 0 &&
        url !== contact.github &&
        url !== contact.bilibili &&
        url !== contact.juejin,
    )
  : []

const authorLines = [
  '- 姓名：邓军辉',
  `- 公开昵称：${siteConfig.name ?? 'minorcell'}`,
  profile.location ? `- 所在地：${profile.location}` : '',
  roles ? `- 身份：${roles}` : '',
  `- 关于页：${siteUrl}/about`,
  contact.github ? `- GitHub：${contact.github}` : '',
  contact.bilibili ? `- Bilibili：${contact.bilibili}` : '',
  contact.juejin ? `- 掘金：${contact.juejin}` : '',
  ...extraSameAs.map((url) => `- 相关主页：${url}`),
].filter((line) => line.length > 0)

const llmsLines = [
  `# ${siteConfig.name ?? 'minorcell'}`,
  '',
  `> ${oneLine(summary, 240)}`,
  '',
  '个人技术站点，记录 AI 工程、软件开发、开源项目、Agent Skills 与产品实践。内容以中文为主。每篇文章、教程、项目与 Skill 均提供对应的 `.md` 纯 Markdown 端点，便于 LLM 与 Coding Agent 直接读取。',
  '',
  '## 机器可读入口',
  '',
  `- [全站完整 Markdown 汇总 (llms-full.txt)](${siteUrl}/llms-full.txt): 包含全部文章、教程、项目与 Skills 的完整正文`,
  `- [开源项目索引](${siteUrl}/projects): minorcell 代表开源作品与工程上下文`,
  `- [Agent Skills 合集](${siteUrl}/skills): 兼容 npx skills add minorcell/skills 的个人技能`,
  `- [Agent Skills 安装指引 (skills.md)](${siteUrl}/skills.md): 供 AI Agent 读取并执行安装的 Skills 清单与步骤`,
  `- [RSS Feed](${siteUrl}/feed.xml): 通过 RSS 订阅最新文章`,
  `- [站点地图](${siteUrl}/sitemap.xml): 全部可索引页面`,
  '',
  '## 作者',
  '',
  ...authorLines,
  '',
  '## 开源项目',
  '',
  ...formatList(projects),
  '',
  '## Agent Skills',
  '',
  `让 Agent 自动安装：发送 \`阅读 ${siteUrl}/skills.md，按说明帮我安装所需的 Skill。\``,
  '手动 CLI 安装：`npx skills add minorcell/skills`',
  '',
  ...formatList(skills),
  '',
  '## 文章',
  '',
  ...formatList(articles),
  '',
  '## 教程',
  '',
  ...formatList(tutorials),
  '',
]

const llmsFullHeader = [
  `# ${siteConfig.name ?? 'minorcell'} — Full Corpus`,
  '',
  `> ${oneLine(summary, 240)}`,
  '',
  `- Site: ${siteUrl}`,
  `- Index: ${siteUrl}/llms.txt`,
  `- Projects: ${projects.length}`,
  `- Skills: ${skills.length}`,
  `- Articles: ${articles.length}`,
  `- Tutorials: ${tutorials.length}`,
].join('\n')

const allItems = [...projects, ...skills, ...articles, ...tutorials]

const llmsFullContent = [
  llmsFullHeader,
  ...allItems.map((item) => formatMarkdownDocument(item)),
].join('\n\n---\n\n')

function writeWellKnownAgentSkills(skillItems: typeof skills) {
  fs.rmSync(wellKnownSkillsDir, { recursive: true, force: true })
  fs.mkdirSync(wellKnownSkillsDir, { recursive: true })

  const indexSkills = skillItems.map((skill) => {
    const skillDir = path.join(wellKnownSkillsDir, skill.slug)
    fs.mkdirSync(skillDir, { recursive: true })

    const safeDesc = JSON.stringify(oneLine(skill.description, 320))
    const skillMdContent = [
      '---',
      `name: ${skill.slug}`,
      `description: ${safeDesc}`,
      'license: MIT',
      '---',
      '',
      skill.body.trim(),
      '',
    ].join('\n')

    const skillMdPath = path.join(skillDir, 'SKILL.md')
    fs.writeFileSync(skillMdPath, skillMdContent, 'utf8')

    const digest = `sha256:${crypto.createHash('sha256').update(skillMdContent, 'utf8').digest('hex')}`
    return {
      name: skill.slug,
      type: 'skill-md',
      description: oneLine(skill.description, 320),
      url: `${siteUrl}/.well-known/agent-skills/${skill.slug}/SKILL.md`,
      digest,
    }
  })

  const indexPayload = {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: indexSkills,
  }

  fs.writeFileSync(
    path.join(wellKnownSkillsDir, 'index.json'),
    `${JSON.stringify(indexPayload, null, 2)}\n`,
    'utf8',
  )
}

fs.mkdirSync(publicDir, { recursive: true })
fs.writeFileSync(llmsOutputPath, llmsLines.join('\n'))
fs.writeFileSync(llmsFullOutputPath, llmsFullContent)
if (skillsManifest) {
  fs.writeFileSync(
    skillsManifestOutputPath,
    buildSkillsManifest(skillsManifest),
  )
}
writeMarkdownMirrors(allItems)
writeWellKnownAgentSkills(skills)

console.log(
  `Built llms artifacts: ${projects.length} projects, ${skills.length} skills, ${articles.length} articles, ${tutorials.length} tutorials -> public/llms.txt, public/llms-full.txt, public/skills.md, .well-known/agent-skills/index.json, and ${allItems.length} .md endpoints`,
)
