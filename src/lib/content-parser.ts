import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { parseTutorialContent, type TutorialStep } from '@/lib/step-parser'

export type { TutorialStep } from '@/lib/step-parser'

const root = process.cwd()

// ─── Types ───────────────────────────────────────────────────────────────────

export type ContentVariant = 'article' | 'tutorial'

export interface ContentMeta {
  title: string
  type: ContentVariant
  description?: string
  date?: string
  updated?: string
  tags?: string[]
  keywords: string[]
  image?: string
  order?: number
  topicSlug?: string
  redirect?: string
  [key: string]: unknown
}

export interface ArticleContent {
  type: 'article'
  slug: string
  metadata: ContentMeta
  content: string
}

export interface TutorialContent {
  type: 'tutorial'
  slug: string
  metadata: ContentMeta
  intro: string
  steps: TutorialStep[]
}

export type ContentItem = ArticleContent | TutorialContent

// ─── Internal helpers ────────────────────────────────────────────────────────

function mdFilesUnder(dir: string): string[] {
  if (!fs.existsSync(dir)) return []

  const files: string[] = []

  function walk(currentDir: string) {
    for (const entry of fs.readdirSync(currentDir)) {
      const full = path.join(currentDir, entry)
      if (fs.statSync(full).isDirectory()) {
        walk(full)
      } else if (/\.mdx?$/.test(entry)) {
        files.push(path.relative(dir, full))
      }
    }
  }

  walk(dir)
  return files
}

function extractFirstImage(markdown: string): string | undefined {
  const match = markdown.match(/!\[.*?\]\((.*?)\)/)
  return match ? match[1] : undefined
}

function parseDate(value: unknown): string | undefined {
  if (!value) return undefined
  const d = new Date(value as string | Date)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

// ─── Article parsing ────────────────────────────────────────────────────────

const ARTICLES_DIR = path.join(root, 'content', 'articles')

function parseArticle(slug: string, fullPath: string): ArticleContent {
  const raw = fs.readFileSync(fullPath, 'utf8')
  const { data, content } = matter(raw)
  const fm = data as Record<string, unknown>

  return {
    type: 'article',
    slug,
    metadata: {
      ...fm,
      title: (fm.title as string) || path.basename(slug),
      type: (fm.type as ContentVariant) || 'article',
      date: parseDate(fm.date),
      description: fm.description as string | undefined,
      image: (fm.image as string) || extractFirstImage(content),
      order: fm.order as number | undefined,
      topicSlug: fm.topicSlug as string | undefined,
      tags: fm.tags as string[] | undefined,
      keywords: Array.isArray(fm.keywords) ? fm.keywords : [],
      updated: parseDate(
        fm.updated ?? fm.updatedAt ?? fm.modifiedAt ?? fm.lastmod,
      ),
    } as ContentMeta,
    content,
  }
}

// ─── Tutorial parsing ───────────────────────────────────────────────────────

const TUTORIALS_DIR = path.join(root, 'content', 'tutorials')

function parseTutorial(slug: string, fullPath: string): TutorialContent | null {
  const raw = fs.readFileSync(fullPath, 'utf8')
  const { data, content } = matter(raw)
  const fm = data as Record<string, unknown>

  if (fm.type !== 'interactive') return null

  const tutorialDir = path.dirname(fullPath)
  const { intro, steps } = parseTutorialContent(content, tutorialDir)

  return {
    type: 'tutorial',
    slug,
    metadata: {
      ...fm,
      title: (fm.title as string) || slug,
      type: 'tutorial',
      date: parseDate(fm.date),
      updated: parseDate(
        fm.updated ?? fm.updatedAt ?? fm.modifiedAt ?? fm.lastmod,
      ),
      description: fm.description as string | undefined,
      tags: fm.tags as string[] | undefined,
      keywords: Array.isArray(fm.keywords) ? fm.keywords : [],
    } as ContentMeta,
    intro,
    steps,
  }
}

function findTutorialSlugs(): string[] {
  if (!fs.existsSync(TUTORIALS_DIR)) return []
  return fs
    .readdirSync(TUTORIALS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
}

// ─── Public API ──────────────────────────────────────────────────────────────

export function getAllArticles(options?: {
  includeRedirects?: boolean
}): ArticleContent[] {
  const slugs = mdFilesUnder(ARTICLES_DIR)
  return slugs
    .map((slug) => {
      const realSlug = slug.replace(/\.mdx?$/, '')
      const fullPath = path.join(ARTICLES_DIR, slug)
      return parseArticle(realSlug, fullPath)
    })
    .filter((a) => options?.includeRedirects || !getRedirectTarget(a))
    .sort((a, b) => {
      const da = a.metadata.date ? new Date(a.metadata.date).getTime() : 0
      const db = b.metadata.date ? new Date(b.metadata.date).getTime() : 0
      if (db !== da) return db - da
      const oa = a.metadata.order ?? 0
      const ob = b.metadata.order ?? 0
      if (oa !== ob) return ob - oa
      return a.slug.localeCompare(b.slug)
    })
}

const relatedTerms = (article: ArticleContent) =>
  new Set(
    [...(article.metadata.tags ?? []), ...(article.metadata.keywords ?? [])]
      .map((term) => term.trim().toLowerCase())
      .filter(Boolean),
  )

/**
 * Pick a few articles that share tags or keywords with the current one. Falls
 * back to the newest posts so every article still gets internal links.
 */
export function getRelatedArticles(
  article: ArticleContent,
  limit = 3,
): ArticleContent[] {
  const pool = getAllArticles().filter(
    (item) => item.slug !== article.slug && !item.metadata.topicSlug,
  )
  const terms = relatedTerms(article)

  const ranked = pool
    .map((item) => {
      const candidateTerms = relatedTerms(item)
      let score = 0
      for (const term of terms) {
        if (candidateTerms.has(term)) score += 1
      }
      return { item, score }
    })
    .sort((a, b) => b.score - a.score)

  const picked = ranked.filter((entry) => entry.score > 0).slice(0, limit)

  if (picked.length < limit) {
    const seen = new Set(picked.map((entry) => entry.item.slug))
    for (const entry of ranked) {
      if (picked.length >= limit) break
      if (seen.has(entry.item.slug)) continue
      picked.push(entry)
      seen.add(entry.item.slug)
    }
  }

  return picked.map((entry) => entry.item)
}

export function getArticleBySlug(slug: string): ArticleContent | null {
  const realSlug = slug.replace(/\.mdx?$/, '')
  // Try .md then .mdx
  for (const ext of ['.md', '.mdx']) {
    const fullPath = path.join(ARTICLES_DIR, `${realSlug}${ext}`)
    if (fs.existsSync(fullPath)) {
      return parseArticle(realSlug, fullPath)
    }
  }
  return null
}

export function getAllTutorials(): TutorialContent[] {
  return findTutorialSlugs()
    .map((slug) => {
      const fullPath = path.join(TUTORIALS_DIR, slug, 'content.md')
      if (!fs.existsSync(fullPath)) return null
      return parseTutorial(slug, fullPath)
    })
    .filter((t): t is TutorialContent => t !== null)
    .sort((a, b) => {
      const da = a.metadata.date ? new Date(a.metadata.date).getTime() : 0
      const db = b.metadata.date ? new Date(b.metadata.date).getTime() : 0
      return db - da
    })
}

export function getTutorialBySlug(slug: string): TutorialContent | null {
  const fullPath = path.join(TUTORIALS_DIR, slug, 'content.md')
  if (!fs.existsSync(fullPath)) return null
  return parseTutorial(slug, fullPath)
}

export function getAllContent(): ContentItem[] {
  return [...getAllArticles(), ...getAllTutorials()]
}

// ─── Stub detection ─────────────────────────────────────────────────────────

export function isStubArticle(item: ContentItem): item is ArticleContent {
  if (item.type !== 'article') return false
  const ts = item.metadata.topicSlug
  return typeof ts === 'string' && ts.trim().length > 0
}

export function getStubTargetSlug(item: ArticleContent): string | undefined {
  const ts = item.metadata.topicSlug
  if (typeof ts !== 'string') return undefined
  const trimmed = ts.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function getRedirectTarget(item: ContentItem): string | undefined {
  if (item.type !== 'article') return undefined
  const target = item.metadata.redirect
  if (typeof target !== 'string') return undefined
  const trimmed = target.trim()
  return trimmed.startsWith('/') ? trimmed : undefined
}

// ─── URL generation ─────────────────────────────────────────────────────────

export function getContentHref(item: ContentItem): string {
  if (item.type === 'tutorial') {
    return `/tutorials/${item.slug}`
  }
  const targetSlug = getStubTargetSlug(item)
  if (targetSlug) {
    return `/tutorials/${targetSlug}`
  }
  const redirectTarget = getRedirectTarget(item)
  if (redirectTarget) {
    return redirectTarget
  }
  return `/articles/${item.slug}`
}
