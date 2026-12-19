#!/usr/bin/env node

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const outDir = path.join(root, 'out')
const siteConfigPath = path.join(root, 'content', 'site', 'site.json')

const siteConfig = JSON.parse(fs.readFileSync(siteConfigPath, 'utf8'))
const siteUrl = String(siteConfig.url ?? '').replace(/\/+$/, '')

if (!siteUrl) {
  throw new Error('Missing `url` in content/site/site.json')
}

const errors: string[] = []
const assert = (condition: boolean, message: string) => {
  if (!condition) errors.push(message)
}

function hasUnresolvedRelativeSkillLink(markdown: string): boolean {
  const lines = markdown.split('\n')
  let activeFence: string | null = null
  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/)
    if (fenceMatch) {
      const marker = fenceMatch[1]
      if (!activeFence) {
        activeFence = marker
      } else if (
        marker[0] === activeFence[0] &&
        marker.length >= activeFence.length
      ) {
        activeFence = null
      }
      continue
    }
    if (activeFence) continue
    const stripped = line.replace(/`+[^`]*?`+/g, '')
    if (/\]\((?:\.\/)*(?:references|scripts)\//.test(stripped)) {
      return true
    }
  }
  return false
}

assert(fs.existsSync(outDir), 'Build output directory `out/` does not exist')

// 1. Required SEO & GEO root artifacts
const requiredFiles = [
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
  'llms-full.txt',
  'skills.md',
  'feed.xml',
]

for (const file of requiredFiles) {
  const fullPath = path.join(outDir, file)
  const exists = fs.existsSync(fullPath)
  assert(exists, `Missing required SEO/GEO file: out/${file}`)
  if (exists) {
    const content = fs.readFileSync(fullPath, 'utf8')
    assert(content.trim().length > 0, `Empty SEO/GEO file: out/${file}`)
    // Check structured metadata/index files for legacy domain leaks (prose corpus llms-full.txt may legitimately quote old URLs in migration articles)
    if (file !== 'llms-full.txt') {
      assert(
        !content.includes('https://mcell.top') &&
          !content.includes('http://mcell.top'),
        `Legacy URL mcell.top leaked into out/${file}`,
      )
      assert(
        !content.includes('https://minorcell.top') &&
          !content.includes('http://minorcell.top'),
        `Legacy URL minorcell.top leaked into out/${file}`,
      )
    }
  }
}

// 2. robots.txt must explicitly allow major search & AI bots and point to sitemap
const robotsPath = path.join(outDir, 'robots.txt')
if (fs.existsSync(robotsPath)) {
  const robots = fs.readFileSync(robotsPath, 'utf8')
  for (const token of [
    'Googlebot',
    'OAI-SearchBot',
    'PerplexityBot',
    'Claude-SearchBot',
    'Content-Signal:',
    `Sitemap: ${siteUrl}/sitemap.xml`,
  ]) {
    assert(
      robots.includes(token),
      `robots.txt missing expected entry: ${token}`,
    )
  }
}

// 2.5 .well-known/agent-skills/index.json must exist with valid schema & SHA-256 digests
const skillsIndexPath = path.join(
  outDir,
  '.well-known',
  'agent-skills',
  'index.json',
)
assert(
  fs.existsSync(skillsIndexPath),
  'Missing Agent Skills discovery index: out/.well-known/agent-skills/index.json',
)
if (fs.existsSync(skillsIndexPath)) {
  const indexData = JSON.parse(fs.readFileSync(skillsIndexPath, 'utf8')) as {
    $schema?: string
    skills?: Array<{
      name: string
      type: string
      url: string
      digest: string
    }>
  }
  assert(
    indexData.$schema ===
      'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    'Invalid $schema in .well-known/agent-skills/index.json',
  )
  assert(
    Array.isArray(indexData.skills) && indexData.skills.length > 0,
    '.well-known/agent-skills/index.json contains 0 skills',
  )
  for (const skill of indexData.skills ?? []) {
    const skillPath = path.join(
      outDir,
      '.well-known',
      'agent-skills',
      skill.name,
      'SKILL.md',
    )
    assert(
      fs.existsSync(skillPath),
      `Missing skill file referenced by index.json: out/.well-known/agent-skills/${skill.name}/SKILL.md`,
    )
    if (fs.existsSync(skillPath)) {
      const content = fs.readFileSync(skillPath, 'utf8')
      const expectedDigest = `sha256:${crypto.createHash('sha256').update(content, 'utf8').digest('hex')}`
      assert(
        skill.digest === expectedDigest,
        `Digest mismatch for skill ${skill.name}: got ${skill.digest}, expected ${expectedDigest}`,
      )
      assert(
        !hasUnresolvedRelativeSkillLink(content),
        `Unresolved relative link in out/.well-known/agent-skills/${skill.name}/SKILL.md`,
      )
    }
  }
}

// 3. sitemap.xml URLs must be clean, match siteUrl, and have matching HTML + .md mirrors
const sitemapPath = path.join(outDir, 'sitemap.xml')
if (fs.existsSync(sitemapPath)) {
  const sitemap = fs.readFileSync(sitemapPath, 'utf8')
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  assert(locs.length > 0, 'sitemap.xml contains 0 URLs')

  for (const loc of locs) {
    assert(
      loc.startsWith(siteUrl),
      `sitemap.xml URL does not start with ${siteUrl}: ${loc}`,
    )
    assert(!loc.includes('?'), `sitemap.xml URL contains query string: ${loc}`)

    const pathname = loc.slice(siteUrl.length) || '/'
    const htmlRel =
      pathname === '/' ? 'index.html' : `${pathname.slice(1)}.html`
    const htmlPath = path.join(outDir, htmlRel)
    assert(
      fs.existsSync(htmlPath),
      `sitemap.xml URL missing built HTML file: out/${htmlRel}`,
    )

    if (fs.existsSync(htmlPath)) {
      const html = fs.readFileSync(htmlPath, 'utf8')
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
      const expectedCanonical =
        pathname === '/' ? siteUrl : `${siteUrl}${pathname}`
      assert(
        canonical === expectedCanonical ||
          canonical === `${expectedCanonical}/`,
        `Canonical mismatch on out/${htmlRel}: got ${canonical ?? 'none'}, expected ${expectedCanonical}`,
      )

      const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? ''
      assert(
        !title.includes('Minor Cell'),
        `Legacy brand variant "Minor Cell" found in <title> of out/${htmlRel}`,
      )

      if (
        pathname.startsWith('/articles/') ||
        pathname.startsWith('/tutorials/') ||
        pathname.startsWith('/projects/') ||
        pathname.startsWith('/skills/')
      ) {
        const mdRel = `${pathname.slice(1)}.md`
        assert(
          fs.existsSync(path.join(outDir, mdRel)),
          `Missing Markdown mirror for ${pathname}: out/${mdRel}`,
        )
        assert(
          html.includes(`type="text/markdown" href="${siteUrl}${pathname}.md"`),
          `Missing <link rel="alternate" type="text/markdown"> in out/${htmlRel}`,
        )
        if (pathname.startsWith('/skills/')) {
          assert(
            !/href="(?:\.\/)?(?:references|scripts)\//.test(html),
            `Unresolved relative skill link in out/${htmlRel}`,
          )
          const mdPath = path.join(outDir, mdRel)
          if (fs.existsSync(mdPath)) {
            const mdContent = fs.readFileSync(mdPath, 'utf8')
            assert(
              !hasUnresolvedRelativeSkillLink(mdContent),
              `Unresolved relative skill link in out/${mdRel}`,
            )
          }
        }
      }
    }
  }

  if (errors.length === 0) {
    console.log(
      `SEO/GEO verification passed: ${locs.length} sitemap URLs, canonicals, titles, robots.txt, llms artifacts, and .md mirrors verified.`,
    )
  }
}

if (errors.length > 0) {
  console.error(`SEO/GEO verification failed with ${errors.length} issue(s):`)
  for (const error of errors) {
    console.error(`  - ${error}`)
  }
  process.exit(1)
}
