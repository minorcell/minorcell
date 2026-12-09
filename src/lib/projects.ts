import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

const PROJECTS_DIR = path.join(process.cwd(), 'content', 'projects')

export type ProjectCategory = 'agent' | 'tool' | 'experiment'
export type ProjectStatus = 'active' | 'archived'

export const PROJECT_CATEGORY_LABELS: Record<ProjectCategory, string> = {
  agent: 'AI Agent 与工具链',
  tool: '实用工具与客户端',
  experiment: '创意交互与实验',
}

export interface ProjectMeta {
  title: string
  tagline: string
  description: string
  category: ProjectCategory
  status: ProjectStatus
  featured: boolean
  order: number
  language: string
  repo: string
  homepage?: string
  video?: string
  install?: string
  keywords: string[]
  relatedArticles: string[]
  relatedTutorials: string[]
  date?: string
  updated?: string
}

export interface ProjectItem {
  slug: string
  metadata: ProjectMeta
  content: string
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
}

function parseDate(value: unknown): string | undefined {
  if (!value) return undefined
  const date = new Date(value as string | Date)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

function parseProject(slug: string, fullPath: string): ProjectItem {
  const raw = fs.readFileSync(fullPath, 'utf8')
  const { data, content } = matter(raw)
  const fm = data as Record<string, unknown>

  const category: ProjectCategory =
    fm.category === 'tool' || fm.category === 'experiment'
      ? fm.category
      : 'agent'
  const status: ProjectStatus = fm.status === 'archived' ? 'archived' : 'active'

  return {
    slug,
    metadata: {
      title: String(fm.title ?? slug).trim(),
      tagline: String(fm.tagline ?? '').trim(),
      description: String(fm.description ?? '').trim(),
      category,
      status,
      featured: Boolean(fm.featured),
      order: typeof fm.order === 'number' ? fm.order : 99,
      language: String(fm.language ?? 'TypeScript').trim(),
      repo: String(fm.repo ?? '').trim(),
      homepage:
        typeof fm.homepage === 'string' && fm.homepage.trim()
          ? fm.homepage.trim()
          : undefined,
      video:
        typeof fm.video === 'string' && fm.video.trim()
          ? fm.video.trim()
          : undefined,
      install:
        typeof fm.install === 'string' && fm.install.trim()
          ? fm.install.trim()
          : undefined,
      keywords: toStringArray(fm.keywords),
      relatedArticles: toStringArray(fm.relatedArticles),
      relatedTutorials: toStringArray(fm.relatedTutorials),
      date: parseDate(fm.date),
      updated: parseDate(fm.updated ?? fm.date),
    },
    content: content.trim(),
  }
}

export function getAllProjects(): ProjectItem[] {
  if (!fs.existsSync(PROJECTS_DIR)) return []

  return fs
    .readdirSync(PROJECTS_DIR)
    .filter((file) => /\.mdx?$/i.test(file))
    .map((file) => {
      const slug = file.replace(/\.mdx?$/i, '')
      return parseProject(slug, path.join(PROJECTS_DIR, file))
    })
    .sort((a, b) => {
      if (a.metadata.order !== b.metadata.order) {
        return a.metadata.order - b.metadata.order
      }
      return a.slug.localeCompare(b.slug)
    })
}

export function getFeaturedProjects(limit = 4): ProjectItem[] {
  return getAllProjects()
    .filter((project) => project.metadata.featured)
    .slice(0, limit)
}

export function getProjectBySlug(slug: string): ProjectItem | null {
  for (const ext of ['.md', '.mdx']) {
    const fullPath = path.join(PROJECTS_DIR, `${slug}${ext}`)
    if (fs.existsSync(fullPath)) {
      return parseProject(slug, fullPath)
    }
  }
  return null
}
