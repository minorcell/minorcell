interface AssetsFetcher {
  fetch(request: Request | string): Promise<Response>
}

interface Env {
  ASSETS: AssetsFetcher
}

const HOME_LINK_HEADER = [
  '</llms.txt>; rel="describedby"; type="text/plain"',
  '</sitemap.xml>; rel="sitemap"; type="application/xml"',
  '</feed.xml>; rel="alternate"; type="application/rss+xml"',
  '</skills.md>; rel="service-doc"; type="text/markdown"',
  '</.well-known/agent-skills/index.json>; rel="describedby"; type="application/json"',
].join(', ')

const MARKDOWN_PREFIXES = [
  '/articles/',
  '/projects/',
  '/tutorials/',
  '/skills/',
]

function wantsMarkdown(request: Request): boolean {
  const accept = request.headers.get('Accept')
  if (!accept) return false
  for (const rawPart of accept.split(',')) {
    const [mediaRange, ...params] = rawPart.trim().toLowerCase().split(';')
    if (mediaRange.trim() !== 'text/markdown') continue
    const qParam = params.map((p) => p.trim()).find((p) => p.startsWith('q='))
    if (qParam && Number.parseFloat(qParam.slice(2)) === 0) continue
    return true
  }
  return false
}

function resolveMarkdownAssetPath(pathname: string): string | null {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname

  if (normalized === '/') return '/llms.txt'
  if (normalized === '/skills') return '/skills.md'

  const matchedPrefix = MARKDOWN_PREFIXES.find((prefix) =>
    normalized.startsWith(prefix),
  )
  if (!matchedPrefix) return null

  const slug = normalized.slice(matchedPrefix.length)
  if (!slug || slug.includes('..')) return null
  const lastSegment = slug.slice(slug.lastIndexOf('/') + 1)
  if (!lastSegment || lastSegment.includes('.')) return null
  return `${normalized}.md`
}

function appendVaryAccept(headers: Headers): void {
  const existing = headers.get('Vary')
  if (!existing) {
    headers.set('Vary', 'Accept')
    return
  }
  const values = existing.split(',').map((v) => v.trim().toLowerCase())
  if (!values.includes('accept')) {
    headers.set('Vary', `${existing}, Accept`)
  }
}

const LEGACY_REDIRECTS: Record<string, string> = {
  '/skills/writing-product-design': '/skills/writing-proposals',
  '/skills/writing-product-design.md': '/skills/writing-proposals.md',
  '/.well-known/agent-skills/writing-product-design':
    '/.well-known/agent-skills/writing-proposals/SKILL.md',
  '/.well-known/agent-skills/writing-product-design/SKILL.md':
    '/.well-known/agent-skills/writing-proposals/SKILL.md',
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const normalizedPath =
      url.pathname.length > 1 && url.pathname.endsWith('/')
        ? url.pathname.slice(0, -1)
        : url.pathname
    const redirectTarget = LEGACY_REDIRECTS[normalizedPath]
    if (redirectTarget) {
      return Response.redirect(
        `${url.origin}${redirectTarget}${url.search}`,
        301,
      )
    }

    const isReadMethod = request.method === 'GET' || request.method === 'HEAD'
    const markdownAssetPath = isReadMethod
      ? resolveMarkdownAssetPath(url.pathname)
      : null

    if (markdownAssetPath && wantsMarkdown(request)) {
      const mdUrl = new URL(markdownAssetPath, url.origin)
      const mdResponse = await env.ASSETS.fetch(
        new Request(mdUrl.toString(), { method: request.method }),
      )

      if (mdResponse.ok) {
        const headers = new Headers(mdResponse.headers)
        headers.set('Content-Type', 'text/markdown; charset=utf-8')
        headers.set('Cache-Control', 'public, max-age=3600')
        headers.set('X-Content-Type-Options', 'nosniff')
        appendVaryAccept(headers)
        if (url.pathname === '/') {
          headers.set('Link', HOME_LINK_HEADER)
        }

        if (request.method === 'HEAD') {
          return new Response(null, { status: 200, headers })
        }

        const body = await mdResponse.text()
        headers.set('x-markdown-tokens', String(Math.ceil(body.length / 4)))
        return new Response(body, { status: 200, headers })
      }
    }

    const assetResponse = await env.ASSETS.fetch(request)
    if (!markdownAssetPath) {
      return assetResponse
    }

    const headers = new Headers(assetResponse.headers)
    appendVaryAccept(headers)
    if (
      assetResponse.status === 200 &&
      (headers.get('Content-Type') ?? '').includes('text/html')
    ) {
      headers.set(
        'Cache-Control',
        'public, max-age=300, stale-while-revalidate=3600',
      )
    }
    if (url.pathname === '/' && !headers.has('Link')) {
      headers.set('Link', HOME_LINK_HEADER)
    }
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    })
  },
}
