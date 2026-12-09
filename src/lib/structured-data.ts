import { siteContent } from '@/lib/site-content'
import { siteAuthor, toAbsoluteUrl } from '@/lib/seo'

interface BreadcrumbItem {
  name: string
  path: string
}

interface ArticleJsonLdOptions {
  type: 'BlogPosting' | 'TechArticle'
  title: string
  description: string
  path: string
  publishedTime?: string
  modifiedTime?: string
  image?: string
  section?: string
  keywords?: string[]
}

interface CollectionPageJsonLdOptions {
  title: string
  description: string
  path: string
  items: Array<{
    name: string
    path: string
  }>
}

const websiteUrl = siteContent.url.replace(/\/$/, '')
const websiteId = `${websiteUrl}/#website`
const personId = `${websiteUrl}/#person`
const organizationId = `${websiteUrl}/#organization`
const logoUrl = toAbsoluteUrl('/android-chrome-512x512.png')

const profileSameAs = Array.from(
  new Set(
    [
      ...(siteContent.sameAs ?? []),
      siteAuthor.github,
      siteAuthor.bilibili,
      siteAuthor.juejin,
    ].filter((url): url is string => Boolean(url)),
  ),
)

const organizationJsonLd = {
  '@type': 'Organization',
  '@id': organizationId,
  name: siteContent.name,
  url: websiteUrl,
  sameAs: profileSameAs,
  logo: {
    '@type': 'ImageObject',
    url: logoUrl,
    width: 512,
    height: 512,
  },
}

export function createWebsiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': websiteId,
    name: siteContent.name,
    url: websiteUrl,
    inLanguage: siteContent.locale,
    description: siteContent.description,
    author: { '@id': personId },
    publisher: organizationJsonLd,
  }
}

export function createOrganizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    ...organizationJsonLd,
  }
}

export function createPersonJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': personId,
    name: siteAuthor.legalName,
    alternateName: siteAuthor.name,
    url: toAbsoluteUrl(siteAuthor.aboutPath),
    description: siteAuthor.description,
    image: logoUrl,
    jobTitle: siteAuthor.jobTitle,
    address: {
      '@type': 'PostalAddress',
      addressLocality: siteAuthor.addressLocality,
      addressCountry: 'CN',
    },
    homeLocation: {
      '@type': 'Place',
      name: siteAuthor.location,
      address: {
        '@type': 'PostalAddress',
        addressLocality: siteAuthor.addressLocality,
        addressCountry: 'CN',
      },
    },
    sameAs: profileSameAs,
    email: siteAuthor.email,
    knowsAbout: siteContent.keywords,
  }
}

export function createBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path),
    })),
  }
}

export function createProfilePageJsonLd() {
  const aboutUrl = toAbsoluteUrl(siteAuthor.aboutPath)

  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    '@id': `${aboutUrl}#profile`,
    url: aboutUrl,
    name: `关于 | ${siteContent.name}`,
    description: siteAuthor.description,
    inLanguage: siteContent.locale,
    mainEntity: { '@id': personId },
    isPartOf: { '@id': websiteId },
  }
}

export function createArticleJsonLd({
  type,
  title,
  description,
  path,
  publishedTime,
  modifiedTime,
  image = '/og-image.png',
  section,
  keywords = [],
}: ArticleJsonLdOptions) {
  const articleUrl = toAbsoluteUrl(path)
  const resolvedPublished = publishedTime || undefined
  const resolvedModified = modifiedTime || resolvedPublished
  const resolvedKeywords = Array.from(
    new Set(keywords.map((item) => item.trim()).filter(Boolean)),
  )

  return {
    '@context': 'https://schema.org',
    '@type': type,
    '@id': `${articleUrl}#article`,
    url: articleUrl,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    headline: title,
    description,
    inLanguage: siteContent.locale,
    ...(resolvedPublished ? { datePublished: resolvedPublished } : {}),
    ...(resolvedModified ? { dateModified: resolvedModified } : {}),
    image: [toAbsoluteUrl(image)],
    articleSection: section,
    ...(resolvedKeywords.length > 0 ? { keywords: resolvedKeywords } : {}),
    author: {
      '@type': 'Person',
      '@id': personId,
      name: siteAuthor.legalName,
      alternateName: siteAuthor.name,
      url: toAbsoluteUrl(siteAuthor.aboutPath),
    },
    publisher: organizationJsonLd,
    isPartOf: {
      '@type': 'WebSite',
      '@id': websiteId,
      name: siteContent.name,
      url: websiteUrl,
    },
  }
}

interface SoftwareSourceCodeJsonLdOptions {
  name: string
  description: string
  path: string
  codeRepository: string
  programmingLanguage?: string
  applicationCategory?: string
  license?: string
  keywords?: string[]
  sameAs?: string[]
  datePublished?: string
  dateModified?: string
}

export function createSoftwareSourceCodeJsonLd({
  name,
  description,
  path,
  codeRepository,
  programmingLanguage,
  applicationCategory = 'DeveloperApplication',
  license,
  keywords = [],
  sameAs = [],
  datePublished,
  dateModified,
}: SoftwareSourceCodeJsonLdOptions) {
  const pageUrl = toAbsoluteUrl(path)
  const resolvedKeywords = Array.from(
    new Set(keywords.map((item) => item.trim()).filter(Boolean)),
  )
  const resolvedSameAs = Array.from(
    new Set(sameAs.map((item) => item.trim()).filter(Boolean)),
  )

  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    '@id': `${pageUrl}#software`,
    name,
    description,
    url: pageUrl,
    codeRepository,
    inLanguage: siteContent.locale,
    applicationCategory,
    ...(programmingLanguage ? { programmingLanguage } : {}),
    ...(license ? { license } : {}),
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    ...(resolvedKeywords.length > 0 ? { keywords: resolvedKeywords } : {}),
    ...(resolvedSameAs.length > 0 ? { sameAs: resolvedSameAs } : {}),
    author: {
      '@type': 'Person',
      '@id': personId,
      name: siteAuthor.legalName,
      alternateName: siteAuthor.name,
      url: toAbsoluteUrl(siteAuthor.aboutPath),
    },
    isPartOf: {
      '@type': 'WebSite',
      '@id': websiteId,
      name: siteContent.name,
      url: websiteUrl,
    },
  }
}

export function createCollectionPageJsonLd({
  title,
  description,
  path,
  items,
}: CollectionPageJsonLdOptions) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url: toAbsoluteUrl(path),
    inLanguage: siteContent.locale,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        url: toAbsoluteUrl(item.path),
      })),
    },
  }
}
