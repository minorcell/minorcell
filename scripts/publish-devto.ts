#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

const API_BASE = 'https://dev.to/api'

interface CliArgs {
  filePath: string
  draft: boolean
  dryRun: boolean
  updateId?: number
}

interface DevtoArticleSummary {
  id: number
  title: string
  url: string
  canonical_url?: string | null
  published: boolean
}

function usage(): never {
  console.error(`Usage:
  pnpm publish:devto <markdown-file> [--draft] [--update <article-id>] [--dry-run]

Environment:
  DEVTO_API_KEY   Required. Dev.to (Forem) API key from https://dev.to/settings/extensions

Frontmatter fields supported:
  title           Required. Article title
  canonical_url   Recommended. Canonical URL on minorcell.dev (also accepts \`canonical\`)
  tags            Up to 4 alphanumeric lowercase tags
  cover_image     Optional cover image URL (also accepts \`main_image\` or \`image\`)
  description     Optional summary
  series          Optional Dev.to series name
  published       Boolean (default true unless --draft is passed)
  devto_id        Optional existing Dev.to article ID to update`)
  process.exit(1)
}

function parseArgs(argv: string[]): CliArgs {
  let filePath = ''
  let draft = false
  let dryRun = false
  let updateId: number | undefined

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--draft') {
      draft = true
    } else if (arg === '--dry-run') {
      dryRun = true
    } else if (arg === '--update') {
      const next = argv[++i]
      if (!next || !/^\d+$/.test(next)) {
        console.error('Error: --update requires a numeric article ID.')
        usage()
      }
      updateId = Number(next)
    } else if (arg === '-h' || arg === '--help') {
      usage()
    } else if (!arg.startsWith('-') && !filePath) {
      filePath = arg
    } else {
      console.error(`Unknown argument: ${arg}`)
      usage()
    }
  }

  if (!filePath) usage()
  return { filePath, draft, dryRun, updateId }
}

function normalizeTags(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : []

  return Array.from(
    new Set(
      list
        .map((item) =>
          String(item)
            .toLowerCase()
            .replace(/[^a-z0-9]/g, ''),
        )
        .filter(Boolean),
    ),
  ).slice(0, 4)
}

async function findExistingByCanonical(
  apiKey: string,
  canonicalUrl: string,
): Promise<DevtoArticleSummary | null> {
  const response = await fetch(`${API_BASE}/articles/me/all?per_page=100`, {
    headers: {
      'api-key': apiKey,
      Accept: 'application/vnd.forem.api-v1+json',
    },
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) return null
  const articles = (await response.json()) as DevtoArticleSummary[]
  const target = canonicalUrl.replace(/\/+$/, '')
  return (
    articles.find(
      (item) =>
        typeof item.canonical_url === 'string' &&
        item.canonical_url.replace(/\/+$/, '') === target,
    ) ?? null
  )
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const resolvedPath = path.resolve(process.cwd(), args.filePath)
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`File not found: ${resolvedPath}`)
  }

  const raw = fs.readFileSync(resolvedPath, 'utf8')
  const { data, content } = matter(raw)
  const fm = data as Record<string, unknown>

  const title = typeof fm.title === 'string' ? fm.title.trim() : ''
  if (!title) {
    throw new Error('Frontmatter is missing required `title`.')
  }

  const canonicalUrl =
    (typeof fm.canonical_url === 'string' && fm.canonical_url.trim()) ||
    (typeof fm.canonical === 'string' && fm.canonical.trim()) ||
    undefined

  const mainImage =
    (typeof fm.cover_image === 'string' && fm.cover_image.trim()) ||
    (typeof fm.main_image === 'string' && fm.main_image.trim()) ||
    (typeof fm.image === 'string' && fm.image.trim()) ||
    undefined

  const description =
    typeof fm.description === 'string' && fm.description.trim()
      ? fm.description.trim()
      : undefined

  const series =
    typeof fm.series === 'string' && fm.series.trim()
      ? fm.series.trim()
      : undefined

  const published = args.draft ? false : fm.published !== false
  const tags = normalizeTags(fm.tags)

  const articlePayload: Record<string, unknown> = {
    title,
    published,
    body_markdown: content.trim(),
    ...(tags.length > 0 ? { tags } : {}),
    ...(canonicalUrl ? { canonical_url: canonicalUrl } : {}),
    ...(mainImage ? { main_image: mainImage } : {}),
    ...(description ? { description } : {}),
    ...(series ? { series } : {}),
  }

  if (args.dryRun) {
    console.log(
      JSON.stringify(
        {
          mode: 'dry-run',
          article: {
            ...articlePayload,
            body_markdown: `<${String(articlePayload.body_markdown).length} chars>`,
          },
        },
        null,
        2,
      ),
    )
    return
  }

  const apiKey = process.env.DEVTO_API_KEY?.trim()
  if (!apiKey) {
    throw new Error(
      'Missing DEVTO_API_KEY environment variable. Run `source ~/.zshrc` or export DEVTO_API_KEY first.',
    )
  }

  let targetId =
    args.updateId ?? (typeof fm.devto_id === 'number' ? fm.devto_id : undefined)

  if (!targetId && canonicalUrl) {
    const existing = await findExistingByCanonical(apiKey, canonicalUrl)
    if (existing) {
      targetId = existing.id
      console.log(
        `Found existing Dev.to article #${existing.id} matching canonical_url; updating in place.`,
      )
    }
  }

  const method = targetId ? 'PUT' : 'POST'
  const endpoint = targetId
    ? `${API_BASE}/articles/${targetId}`
    : `${API_BASE}/articles`

  const response = await fetch(endpoint, {
    method,
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/vnd.forem.api-v1+json',
    },
    body: JSON.stringify({ article: articlePayload }),
    signal: AbortSignal.timeout(30_000),
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Dev.to API ${method} failed (${response.status}): ${text}`)
  }

  const result = (await response.json()) as DevtoArticleSummary
  console.log(
    `${targetId ? 'Updated' : 'Created'} Dev.to article #${result.id} (${result.published ? 'published' : 'draft'}): ${result.url}`,
  )
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
})
