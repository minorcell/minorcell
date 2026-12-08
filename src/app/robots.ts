import type { MetadataRoute } from 'next'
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

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      ...allowedCrawlers.map((userAgent) => ({
        userAgent,
        allow: '/',
        disallow: disallowedPaths,
      })),
      {
        userAgent: '*',
        allow: '/',
        disallow: disallowedPaths,
      },
    ],
    sitemap: [`${baseUrl}/sitemap.xml`],
    host: baseUrl,
  }
}
