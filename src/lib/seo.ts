import type { Metadata } from 'next'
import { siteContent } from '@/lib/site-content'

const baseUrl = siteContent.url.replace(/\/$/, '')
const defaultSocialImage = '/og-image.png'

export const siteAuthor = {
  name: 'minorcell',
  legalName: '邓军辉',
  github: siteContent.contact.github ?? 'https://github.com/minorcell',
  bilibili: siteContent.contact.bilibili,
  juejin: siteContent.contact.juejin,
  email: siteContent.contact.email,
  location: siteContent.profile.location,
  addressLocality: 'Shanghai',
  jobTitle: siteContent.profile.roles,
  aboutPath: '/about',
  description: siteContent.description,
}

export const defaultSeoKeywords = Array.from(
  new Set([
    ...siteContent.keywords,
    'minorcell',
    siteAuthor.legalName,
    '个人技术博客',
    'AI 工程',
    '软件开发',
    '工程实践',
    '技术判断',
    '前端开发',
    '全栈开发',
    'JavaScript',
    'TypeScript',
    'React',
    'Next.js',
    'AI Agent',
  ]),
)

const isHttpUrl = (value: string) => /^https?:\/\//i.test(value)

const normalizePath = (path = '/') => {
  if (isHttpUrl(path)) {
    try {
      const parsed = new URL(path)
      const cleanPathname =
        parsed.pathname.length > 1
          ? parsed.pathname.replace(/\/+$/, '')
          : parsed.pathname
      return `${parsed.origin}${cleanPathname}`
    } catch {
      return path.split(/[?#]/)[0]
    }
  }
  const clean = path.split(/[?#]/)[0] || '/'
  const withLeadingSlash = clean.startsWith('/') ? clean : `/${clean}`
  return withLeadingSlash.length > 1
    ? withLeadingSlash.replace(/\/+$/, '')
    : withLeadingSlash
}

export const toAbsoluteUrl = (path = '/') => {
  const normalized = normalizePath(path)
  if (isHttpUrl(normalized)) return normalized
  return `${baseUrl}${normalized}`
}

const dedupeKeywords = (keywords: string[] = []) =>
  Array.from(
    new Set(
      [...defaultSeoKeywords, ...keywords]
        .map((keyword) => keyword.trim())
        .filter((keyword) => keyword.length > 0),
    ),
  )

interface BuildMetadataOptions {
  title: string
  description: string
  path?: string
  keywords?: string[]
  image?: string
  noIndex?: boolean
}

export function buildPageMetadata({
  title,
  description,
  path = '/',
  keywords = [],
  image = defaultSocialImage,
  noIndex = false,
}: BuildMetadataOptions): Metadata {
  const canonicalPath = normalizePath(path)
  const canonicalUrl = toAbsoluteUrl(canonicalPath)
  const ogImage = toAbsoluteUrl(image)
  const keywordList = dedupeKeywords(keywords)
  const hasDefaultImage = image === defaultSocialImage

  const hasMarkdownMirror =
    !noIndex &&
    (canonicalPath === '/skills' ||
      canonicalPath.startsWith('/articles/') ||
      canonicalPath.startsWith('/tutorials/') ||
      canonicalPath.startsWith('/projects/') ||
      canonicalPath.startsWith('/skills/'))

  return {
    title,
    description,
    keywords: keywordList,
    alternates: {
      canonical: canonicalUrl,
      types: {
        'application/rss+xml': toAbsoluteUrl('/feed.xml'),
        ...(hasMarkdownMirror
          ? { 'text/markdown': toAbsoluteUrl(`${canonicalPath}.md`) }
          : {}),
      },
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      title,
      description,
      siteName: siteContent.name,
      locale: siteContent.locale.replace('-', '_'),
      images: [
        {
          url: ogImage,
          alt: title,
          // Only the generated social card has known dimensions. Article
          // covers are arbitrary uploads, so advertising 1200x630 for them
          // makes crawlers crop or reject the preview.
          ...(hasDefaultImage ? { width: 1200, height: 630 } : {}),
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [{ url: ogImage, alt: title }],
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          googleBot: {
            index: false,
            follow: false,
            'max-image-preview': 'none',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        },
  }
}

interface BuildArticleMetadataOptions extends BuildMetadataOptions {
  publishedTime?: string
  modifiedTime?: string
  section?: string
  tags?: string[]
}

export function buildArticleMetadata({
  title,
  description,
  path,
  keywords = [],
  image = defaultSocialImage,
  noIndex = false,
  publishedTime,
  modifiedTime,
  section,
  tags = [],
}: BuildArticleMetadataOptions): Metadata {
  const pageMetadata = buildPageMetadata({
    title,
    description,
    path,
    keywords: [...keywords, ...tags, section ?? ''],
    image,
    noIndex,
  })
  const canonicalPath = normalizePath(path)
  const canonicalUrl = toAbsoluteUrl(canonicalPath)
  const hasMarkdownMirror =
    !noIndex &&
    (canonicalPath.startsWith('/articles/') ||
      canonicalPath.startsWith('/tutorials/'))

  return {
    ...pageMetadata,
    alternates: {
      ...pageMetadata.alternates,
      canonical: canonicalUrl,
      types: {
        ...pageMetadata.alternates?.types,
        ...(hasMarkdownMirror
          ? { 'text/markdown': toAbsoluteUrl(`${canonicalPath}.md`) }
          : {}),
      },
    },
    category: section,
    authors: [
      {
        name: siteAuthor.legalName,
        url: toAbsoluteUrl(siteAuthor.aboutPath),
      },
    ],
    openGraph: {
      ...pageMetadata.openGraph,
      type: 'article',
      url: canonicalUrl,
      ...(publishedTime ? { publishedTime } : {}),
      ...(modifiedTime ? { modifiedTime } : {}),
      section,
      tags,
    },
  }
}
