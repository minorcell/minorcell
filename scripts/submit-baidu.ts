import { execFileSync } from 'node:child_process'

const siteUrl = (process.env.SITE_URL ?? 'https://minorcell.dev').replace(
  /\/$/,
  '',
)
const token = process.env.BAIDU_PUSH_TOKEN?.trim()
const dailyLimit = Number(process.env.BAIDU_DAILY_LIMIT ?? '10')
const mode = process.env.BAIDU_PUSH_MODE ?? 'changed'

if (!token) {
  console.log('BAIDU_PUSH_TOKEN is not set; skipping Baidu URL submission.')
  process.exit(0)
}

const decodeXml = (value: string) =>
  value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")

const fetchSitemapUrls = async () => {
  const response = await fetch(`${siteUrl}/sitemap.xml`)
  if (!response.ok) {
    throw new Error(`Unable to fetch sitemap: HTTP ${response.status}`)
  }

  const xml = await response.text()
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
    decodeXml(match[1]),
  )
}

const changedFiles = () => {
  const before = process.env.GITHUB_EVENT_BEFORE
  const commit = process.env.GITHUB_SHA

  if (!before || !commit || /^0+$/.test(before)) return []

  return execFileSync('git', ['diff', '--name-only', before, commit], {
    encoding: 'utf8',
  })
    .split('\n')
    .map((file) => file.trim())
    .filter(Boolean)
}

const urlForChangedFile = (file: string) => {
  if (file.startsWith('content/articles/')) {
    const slug = file.slice('content/articles/'.length).replace(/\.mdx?$/, '')
    return `${siteUrl}/articles/${slug}`
  }

  if (file.startsWith('content/tutorials/')) {
    const slug = file.slice('content/tutorials/'.length).split('/')[0]
    return `${siteUrl}/tutorials/${slug}`
  }

  return null
}

const pickRotatingSlice = (urls: string[], limit: number) => {
  if (urls.length <= limit) return urls
  const totalBatches = Math.ceil(urls.length / limit)
  const dayNumber = Math.floor(Date.now() / 86_400_000)
  const batchIndex = dayNumber % totalBatches
  const start = batchIndex * limit
  return urls.slice(start, start + limit)
}

const allSitemapUrls = await fetchSitemapUrls()
const sitemapSet = new Set(allSitemapUrls)

let targetUrls: string[] = []

if (mode === 'rotate') {
  targetUrls = pickRotatingSlice(allSitemapUrls, dailyLimit)
} else {
  const changed = changedFiles()
  const changedUrls = changed
    .map(urlForChangedFile)
    .filter((url): url is string => Boolean(url && sitemapSet.has(url)))
  targetUrls = Array.from(new Set(changedUrls)).slice(0, dailyLimit)
}

if (targetUrls.length === 0) {
  console.log('No eligible URLs to submit to Baidu; skipping.')
  process.exit(0)
}

// Baidu's legacy endpoint expects raw `site=https://...` without percent-encoding `://`.
const endpoint = `http://data.zz.baidu.com/urls?site=${siteUrl}&token=${encodeURIComponent(token)}`

const response = await fetch(endpoint, {
  method: 'POST',
  headers: {
    'content-type': 'text/plain',
  },
  body: `${targetUrls.join('\n')}\n`,
})

const rawBody = await response.text()
let payload: {
  success?: number
  remain?: number
  error?: number
  message?: string
} = {}

try {
  payload = JSON.parse(rawBody)
} catch {
  // Keep rawBody for diagnostics.
}

if (!response.ok) {
  if (payload.message === 'over quota') {
    console.log(
      `Baidu daily quota reached (over quota); skipped ${targetUrls.length} URL(s) without failing workflow.`,
    )
    process.exit(0)
  }
  throw new Error(
    `Baidu push request failed: HTTP ${response.status} ${rawBody}`,
  )
}

console.log(
  `Submitted ${payload.success ?? targetUrls.length} URL(s) to Baidu (remaining daily quota: ${payload.remain ?? 'unknown'}).`,
)
