#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const outputPath = path.join(root, 'content', 'skills', 'synced.json')
const repoOwner = 'minorcell'
const repoName = 'skills'
const repoBranch = 'main'

function unquoteYamlScalar(value: string): string {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    const inner = trimmed.slice(1, -1)
    if (trimmed.startsWith('"')) {
      return inner
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\')
    }
    return inner.replace(/''/g, "'")
  }
  return trimmed
}

function parseFrontmatter(raw: string): {
  data: Record<string, string>
  content: string
} {
  const normalized = raw.replace(/\r\n/g, '\n')
  if (!normalized.startsWith('---\n')) {
    return { data: {}, content: normalized }
  }

  const endIndex = normalized.indexOf('\n---\n', 4)
  if (endIndex === -1) {
    return { data: {}, content: normalized }
  }

  const header = normalized.slice(4, endIndex)
  const content = normalized.slice(endIndex + 5)
  const data: Record<string, string> = {}
  const lines = header.split('\n')

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (!match) continue

    const [, key, rest] = match
    const trimmedRest = rest.trim()
    if (
      trimmedRest === '|' ||
      trimmedRest === '>' ||
      trimmedRest === '|-' ||
      trimmedRest === '>-'
    ) {
      const folded = trimmedRest.startsWith('>')
      const blockLines: string[] = []
      while (
        i + 1 < lines.length &&
        (/^\s+/.test(lines[i + 1]) || lines[i + 1] === '')
      ) {
        i += 1
        blockLines.push(lines[i].replace(/^\s+/, ''))
      }
      data[key] = (folded ? blockLines.join(' ') : blockLines.join('\n')).trim()
    } else {
      data[key] = unquoteYamlScalar(trimmedRest)
    }
  }

  return { data, content }
}

export interface SyncedSkill {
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

export interface SyncedSkillsSnapshot {
  repo: string
  repoUrl: string
  installAllCommand: string
  syncedAt: string
  skills: SyncedSkill[]
}

function listRelativeFiles(dir: string, baseDir = dir): string[] {
  const result: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      result.push(...listRelativeFiles(full, baseDir))
    } else {
      result.push(path.relative(baseDir, full).replace(/\\/g, '/'))
    }
  }
  return result.sort()
}

function syncFromLocal(skillsDir: string): SyncedSkill[] {
  const entries = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name))

  const skills: SyncedSkill[] = []

  for (const entry of entries) {
    const skillDir = path.join(skillsDir, entry.name)
    const skillMdPath = path.join(skillDir, 'SKILL.md')
    if (!fs.existsSync(skillMdPath)) continue

    const raw = fs.readFileSync(skillMdPath, 'utf8')
    const { data, content } = parseFrontmatter(raw)
    const files = listRelativeFiles(skillDir)

    skills.push({
      slug: entry.name,
      name: String(data.name ?? entry.name).trim(),
      description: String(data.description ?? '').trim(),
      license: String(data.license ?? 'MIT').trim(),
      repoUrl: `https://github.com/${repoOwner}/${repoName}`,
      sourceUrl: `https://github.com/${repoOwner}/${repoName}/tree/${repoBranch}/skills/${entry.name}`,
      installCommand: `npx skills add ${repoOwner}/${repoName} --skill ${entry.name}`,
      globalInstallCommand: `npx skills add ${repoOwner}/${repoName} --skill ${entry.name} --global`,
      hasScripts: files.some((file) => file.startsWith('scripts/')),
      hasReferences: files.some((file) => file.startsWith('references/')),
      hasTests: files.some((file) => file.startsWith('tests/')),
      files,
      body: content.trim(),
    })
  }

  return skills
}

async function fetchJson<T>(url: string, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'minorcell-site-sync',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) {
    throw new Error(`GitHub request failed (${response.status}): ${url}`)
  }
  return response.json() as Promise<T>
}

async function syncFromGitHub(): Promise<SyncedSkill[]> {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  const treeResponse = await fetchJson<{
    tree: Array<{ path: string; type: string }>
  }>(
    `https://api.github.com/repos/${repoOwner}/${repoName}/git/trees/${repoBranch}?recursive=1`,
    token,
  )

  const filesBySkill = new Map<string, string[]>()
  for (const item of treeResponse.tree ?? []) {
    if (item.type !== 'blob') continue
    if (!item.path.startsWith('skills/')) continue
    const rel = item.path.slice('skills/'.length)
    const slashIndex = rel.indexOf('/')
    if (slashIndex === -1) continue
    const slug = rel.slice(0, slashIndex)
    const fileRel = rel.slice(slashIndex + 1)
    if (!slug || slug.startsWith('.') || fileRel.startsWith('.')) continue
    const list = filesBySkill.get(slug) ?? []
    list.push(fileRel)
    filesBySkill.set(slug, list)
  }

  const slugs = Array.from(filesBySkill.keys()).sort((a, b) =>
    a.localeCompare(b),
  )

  const skills: SyncedSkill[] = []

  for (const slug of slugs) {
    const files = (filesBySkill.get(slug) ?? []).sort()
    if (!files.includes('SKILL.md')) continue

    const rawUrl = `https://raw.githubusercontent.com/${repoOwner}/${repoName}/${repoBranch}/skills/${slug}/SKILL.md`
    const res = await fetch(rawUrl, { signal: AbortSignal.timeout(30_000) })
    if (!res.ok) continue

    const raw = await res.text()
    const { data, content } = parseFrontmatter(raw)

    skills.push({
      slug,
      name: String(data.name ?? slug).trim(),
      description: String(data.description ?? '').trim(),
      license: String(data.license ?? 'MIT').trim(),
      repoUrl: `https://github.com/${repoOwner}/${repoName}`,
      sourceUrl: `https://github.com/${repoOwner}/${repoName}/tree/${repoBranch}/skills/${slug}`,
      installCommand: `npx skills add ${repoOwner}/${repoName} --skill ${slug}`,
      globalInstallCommand: `npx skills add ${repoOwner}/${repoName} --skill ${slug} --global`,
      hasScripts: files.some((file) => file.startsWith('scripts/')),
      hasReferences: files.some((file) => file.startsWith('references/')),
      hasTests: files.some((file) => file.startsWith('tests/')),
      files,
      body: content.trim(),
    })
  }

  return skills
}

async function main() {
  const localCandidates = [
    process.env.SKILLS_REPO_DIR
      ? path.join(process.env.SKILLS_REPO_DIR, 'skills')
      : null,
    path.resolve(root, '..', 'skills', 'skills'),
  ].filter((candidate): candidate is string => Boolean(candidate))

  const localDir = localCandidates.find((candidate) => fs.existsSync(candidate))

  const skills = localDir ? syncFromLocal(localDir) : await syncFromGitHub()

  if (skills.length === 0) {
    throw new Error('No skills discovered during sync')
  }

  const nextPayload = {
    repo: `${repoOwner}/${repoName}`,
    repoUrl: `https://github.com/${repoOwner}/${repoName}`,
    installAllCommand: `npx skills add ${repoOwner}/${repoName}`,
    skills,
  }

  if (fs.existsSync(outputPath)) {
    try {
      const existing = JSON.parse(
        fs.readFileSync(outputPath, 'utf8'),
      ) as Partial<SyncedSkillsSnapshot>
      const existingPayload = {
        repo: existing.repo,
        repoUrl: existing.repoUrl,
        installAllCommand: existing.installAllCommand,
        skills: existing.skills,
      }
      if (JSON.stringify(existingPayload) === JSON.stringify(nextPayload)) {
        console.log(
          `Skills snapshot up to date (${skills.length} skills, source: ${localDir ? `local (${localDir})` : 'GitHub'})`,
        )
        return
      }
    } catch {
      // Overwrite invalid existing snapshot.
    }
  }

  const snapshot: SyncedSkillsSnapshot = {
    ...nextPayload,
    syncedAt: new Date().toISOString(),
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8')

  console.log(
    `Synced ${skills.length} skills from ${localDir ? `local (${localDir})` : 'GitHub'} -> ${path.relative(root, outputPath)}`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
