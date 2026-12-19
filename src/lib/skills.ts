import syncedSnapshot from '../../content/skills/synced.json'
import curatedMap from '../../content/skills/curated.json'
import { resolveSkillRelativeLinks } from './skill-links'

interface SyncedSkillRecord {
  slug: string
  name: string
  description: string
  license: string
  repoUrl: string
  sourceUrl: string
  installCommand: string
  globalInstallCommand: string
  hasScripts: boolean
  hasReferences: boolean
  hasTests: boolean
  files: string[]
  body: string
}

interface CuratedSkillMeta {
  title?: string
  summary?: string
  category?: string
  requirements?: string[]
  examples?: string[]
  keywords?: string[]
  relatedArticles?: string[]
}

export interface SkillItem {
  slug: string
  name: string
  title: string
  summary: string
  description: string
  category: string
  license: string
  repoUrl: string
  sourceUrl: string
  installCommand: string
  globalInstallCommand: string
  requirements: string[]
  examples: string[]
  keywords: string[]
  relatedArticles: string[]
  hasScripts: boolean
  hasReferences: boolean
  hasTests: boolean
  files: string[]
  body: string
}

export const skillsCollectionMeta = {
  repo: syncedSnapshot.repo,
  repoUrl: syncedSnapshot.repoUrl,
  installAllCommand: syncedSnapshot.installAllCommand,
  syncedAt: syncedSnapshot.syncedAt,
}

const curated = curatedMap as Record<string, CuratedSkillMeta>

export function getAllSkills(): SkillItem[] {
  return (syncedSnapshot.skills as SyncedSkillRecord[]).map((skill) => {
    const extra = curated[skill.slug] ?? {}
    return {
      ...skill,
      body: resolveSkillRelativeLinks(skill.body, skill.sourceUrl, skill.files),
      title: extra.title ?? skill.name,
      summary: extra.summary ?? skill.description,
      category: extra.category ?? 'Agent Skill',
      requirements: extra.requirements ?? ['无额外依赖'],
      examples: extra.examples ?? [],
      keywords: extra.keywords ?? ['Agent Skill', skill.name],
      relatedArticles: extra.relatedArticles ?? [],
    }
  })
}

export function getSkillBySlug(slug: string): SkillItem | null {
  return getAllSkills().find((skill) => skill.slug === slug) ?? null
}
