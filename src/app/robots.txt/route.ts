import { siteContent } from '@/lib/site-content'

const baseUrl = siteContent.url.replace(/\/$/, '')

export const dynamic = 'force-static'

const disallowedPaths = ['/admin/', '/private/']

const allowedCrawlers = [
  'Googlebot',
  'Bingbot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  'PerplexityBot',
  'Claude-SearchBot',
  'ClaudeBot',
  'anthropic-ai',
  'Applebot-Extended',
]

function buildRobotsTxt(): string {
  const sections: string[] = allowedCrawlers.map((userAgent) =>
    [
      `User-agent: ${userAgent}`,
      'Allow: /',
      ...disallowedPaths.map((p) => `Disallow: ${p}`),
    ].join('\n'),
  )

  sections.push(
    [
      'User-agent: *',
      'Content-Signal: search=yes, ai-input=yes, ai-train=yes',
      'Allow: /',
      ...disallowedPaths.map((p) => `Disallow: ${p}`),
    ].join('\n'),
  )

  sections.push(`Host: ${baseUrl}\nSitemap: ${baseUrl}/sitemap.xml`)

  return `${sections.join('\n\n')}\n`
}

export function GET(): Response {
  return new Response(buildRobotsTxt(), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  })
}
