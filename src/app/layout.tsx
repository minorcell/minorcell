import type { Metadata } from 'next'
import './globals.css'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { DocumentWheelScroll } from '@/components/layout/DocumentWheelScroll'
import { ExternalLinkGuard } from '@/components/layout/ExternalLinkGuard'
import { WebMcpTools } from '@/components/layout/WebMcpTools'
import { JsonLd } from '@/components/seo/JsonLd'
import { siteContent } from '@/lib/site-content'
import {
  buildPageMetadata,
  defaultSeoKeywords,
  siteAuthor,
  toAbsoluteUrl,
} from '@/lib/seo'
import {
  createOrganizationJsonLd,
  createPersonJsonLd,
  createWebsiteJsonLd,
} from '@/lib/structured-data'

const rootMetadata = buildPageMetadata({
  title: siteContent.title,
  description: siteContent.description,
  path: '/',
  keywords: defaultSeoKeywords,
})

export const metadata: Metadata = {
  metadataBase: new URL(siteContent.url),
  applicationName: siteContent.name,
  title: {
    default: siteContent.title,
    template: `%s | ${siteContent.name}`,
  },
  description: rootMetadata.description,
  keywords: rootMetadata.keywords,
  authors: [
    {
      name: siteAuthor.legalName,
      url: toAbsoluteUrl(siteAuthor.aboutPath),
    },
  ],
  creator: siteAuthor.legalName,
  publisher: siteContent.name,
  category: 'technology',
  referrer: 'origin-when-cross-origin',
  alternates: rootMetadata.alternates,
  openGraph: rootMetadata.openGraph,
  twitter: rootMetadata.twitter,
  robots: rootMetadata.robots,
  manifest: '/manifest.json',
  verification: {
    other: {
      'baidu-site-verification': 'codeva-Q8rw4GYw6I',
    },
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    shortcut: ['/favicon.ico'],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const websiteJsonLd = createWebsiteJsonLd()
  const organizationJsonLd = createOrganizationJsonLd()
  const personJsonLd = createPersonJsonLd()

  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <JsonLd id="website-jsonld" data={websiteJsonLd} />
        <JsonLd id="organization-jsonld" data={organizationJsonLd} />
        <JsonLd id="person-jsonld" data={personJsonLd} />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = window.localStorage.getItem('minorcell-theme')
                  var useDark = saved === 'dark' ? true : saved === 'light' ? false : window.matchMedia('(prefers-color-scheme: dark)').matches
                  document.documentElement.classList.toggle('dark', useDark)
                  document.documentElement.style.colorScheme = useDark ? 'dark' : 'light'
                } catch {}
                try {
                  var params = new URLSearchParams(window.location.search)
                  var removed = false
                  var trackingKeys = ['source', 'ref', 'from', 'spm', 'fbclid', 'gclid']
                  for (var i = 0; i < trackingKeys.length; i++) {
                    if (params.has(trackingKeys[i])) {
                      params.delete(trackingKeys[i])
                      removed = true
                    }
                  }
                  Array.from(params.keys()).forEach(function(key) {
                    if (key.indexOf('utm_') === 0) {
                      params.delete(key)
                      removed = true
                    }
                  })
                  if (removed) {
                    var nextQuery = params.toString()
                    var cleanUrl = window.location.pathname + (nextQuery ? '?' + nextQuery : '') + window.location.hash
                    window.history.replaceState(null, '', cleanUrl)
                  }
                } catch {}
              })()
            `,
          }}
        />
      </head>
      <body className="relative min-h-screen bg-background text-foreground">
        <a className="skip-link" href="#main">
          跳到正文
        </a>
        <DocumentWheelScroll />
        <ExternalLinkGuard />
        <WebMcpTools />
        <div className="relative z-10 flex min-h-screen flex-col">
          <Navbar />
          <main id="main" tabIndex={-1} className="relative flex-1">
            {children}
          </main>
          <Footer />
        </div>
      </body>
    </html>
  )
}
