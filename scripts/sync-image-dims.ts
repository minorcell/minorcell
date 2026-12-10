#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const root = process.cwd()
const contentDirs = [
  path.join(root, 'content', 'articles'),
  path.join(root, 'content', 'tutorials'),
  path.join(root, 'content', 'projects'),
]
const outputPath = path.join(root, 'content', 'site', 'image-dimensions.json')

interface ImageDims {
  width: number
  height: number
}

function walkMarkdown(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  const files: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...walkMarkdown(full))
    } else if (/\.mdx?$/i.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

function extractImageUrls(markdown: string): string[] {
  const urls: string[] = []
  const mdRegex = /!\[[^\]]*]\((https?:\/\/[^)\s]+)\)/g
  let match: RegExpExecArray | null
  while ((match = mdRegex.exec(markdown)) !== null) {
    urls.push(match[1])
  }
  const htmlRegex = /<img[^>]+src=["'](https?:\/\/[^"']+)["']/gi
  while ((match = htmlRegex.exec(markdown)) !== null) {
    urls.push(match[1])
  }
  return urls
}

async function fetchImageDims(url: string): Promise<ImageDims | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'minorcell-image-dims/1.0' },
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    const meta = await sharp(buf).metadata()
    if (meta.width && meta.height) {
      return { width: meta.width, height: meta.height }
    }
    return null
  } catch {
    return null
  }
}

async function main() {
  const existing: Record<string, ImageDims> = fs.existsSync(outputPath)
    ? JSON.parse(fs.readFileSync(outputPath, 'utf8'))
    : {}

  const allUrls = new Set<string>()
  for (const dir of contentDirs) {
    for (const file of walkMarkdown(dir)) {
      const content = fs.readFileSync(file, 'utf8')
      for (const url of extractImageUrls(content)) {
        allUrls.add(url)
      }
    }
  }

  const missing = [...allUrls].filter((url) => !existing[url])
  console.log(
    `Discovered ${allUrls.size} remote images (${missing.length} new to measure).`,
  )

  const concurrency = 6
  let index = 0
  let measured = 0
  let failed = 0

  async function worker() {
    while (index < missing.length) {
      const url = missing[index++]
      const dims = await fetchImageDims(url)
      if (dims) {
        existing[url] = dims
        measured++
      } else {
        failed++
        console.warn(`  [skip] could not measure: ${url}`)
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, missing.length) }, () =>
      worker(),
    ),
  )

  const sorted = Object.fromEntries(
    Object.entries(existing)
      .filter(([url]) => allUrls.has(url))
      .sort(([a], [b]) => a.localeCompare(b)),
  )

  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8')
  console.log(
    `Saved ${Object.keys(sorted).length} image dimensions (${measured} measured, ${failed} skipped) -> ${path.relative(root, outputPath)}`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
