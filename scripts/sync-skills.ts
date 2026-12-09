#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

const root = process.cwd()
const outputPath = path.join(root, 'content', 'skills', 'synced.json')
const repoOwner = 'minorcell'
const repoName = 'skills'
const repoBranch = 'main'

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
    const { data, content } = matter(raw)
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
  const dirs = await fetchJson<Array<{ name: string; type: string }>>(
    `https://api.github.com/repos/${repoOwner}/${repoName}/contents/skills?ref=${repoBranch}`,
    token,
  )

  const skillDirs = dirs
    .filter((item) => item.type === 'dir' && !item.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name))

  const skills: SyncedSkill[] = []

  for (const dir of skillDirs) {
    const treeItems = await fetchJson<Array<{ name: string; type: string }>>(
      `https://api.github.com/repos/${repoOwner}/${repoName}/contents/skills/${dir.name}?ref=${repoBranch}`,
      token,
    )
    const rawUrl = `https://raw.githubusercontent.com/${repoOwner}/${repoName}/${repoBranch}/skills/${dir.name}/SKILL.md`
    const res = await fetch(rawUrl, { signal: AbortSignal.timeout(30_000) })
    if (!res.ok) continue

    const raw = await res.text()
    const { data, content } = matter(raw)
    const topNames = treeItems.map((item) => item.name)

    skills.push({
      slug: dir.name,
      name: String(data.name ?? dir.name).trim(),
      description: String(data.description ?? '').trim(),
      license: String(data.license ?? 'MIT').trim(),
      repoUrl: `https://github.com/${repoOwner}/${repoName}`,
      sourceUrl: `https://github.com/${repoOwner}/${repoName}/tree/${repoBranch}/skills/${dir.name}`,
      installCommand: `npx skills add ${repoOwner}/${repoName} --skill ${dir.name}`,
      globalInstallCommand: `npx skills add ${repoOwner}/${repoName} --skill ${dir.name} --global`,
      hasScripts: topNames.includes('scripts'),
      hasReferences: topNames.includes('references'),
      hasTests: topNames.includes('tests'),
      files: topNames.sort(),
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

  const snapshot: SyncedSkillsSnapshot = {
    repo: `${repoOwner}/${repoName}`,
    repoUrl: `https://github.com/${repoOwner}/${repoName}`,
    installAllCommand: `npx skills add ${repoOwner}/${repoName}`,
    syncedAt: new Date().toISOString(),
    skills,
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
