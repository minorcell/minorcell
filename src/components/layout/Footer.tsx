import { Icon } from '@/components/ui/icon'
import { siteContent } from '@/lib/site-content'

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="mt-auto bg-card/55">
      <div className="type-caption mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 py-7 text-muted-foreground sm:px-8 lg:px-10">
        <span>&copy; {currentYear} minorcell </span>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {/* feed.xml and llms.txt are static public files, not Next.js pages */}
          {/* oxlint-disable-next-line next/no-html-link-for-pages */}
          <a
            href="/feed.xml"
            className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground"
          >
            <Icon name="rss-line" className="h-3.5 w-3.5" />
            RSS
          </a>
          {/* oxlint-disable-next-line next/no-html-link-for-pages */}
          <a
            href="/llms.txt"
            className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground"
          >
            <Icon name="article-line" className="h-3.5 w-3.5" />
            llms.txt
          </a>
          {siteContent.contact.github ? (
            <a
              href={siteContent.contact.github}
              target="_blank"
              rel="me noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground"
            >
              <Icon name="github-line" className="h-3.5 w-3.5" />
              GitHub
            </a>
          ) : null}
          {siteContent.contact.devto ? (
            <a
              href={siteContent.contact.devto}
              target="_blank"
              rel="me noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground"
            >
              <Icon name="terminal-box-line" className="h-3.5 w-3.5" />
              Dev.to
            </a>
          ) : null}
          {siteContent.contact.reddit ? (
            <a
              href={siteContent.contact.reddit}
              target="_blank"
              rel="me noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground"
            >
              <Icon name="reddit-line" className="h-3.5 w-3.5" />
              Reddit
            </a>
          ) : null}
          {siteContent.contact.bilibili ? (
            <a
              href={siteContent.contact.bilibili}
              target="_blank"
              rel="me noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground"
            >
              <Icon name="bilibili-line" className="h-3.5 w-3.5" />
              哔哩哔哩
            </a>
          ) : null}
          {siteContent.contact.juejin ? (
            <a
              href={siteContent.contact.juejin}
              target="_blank"
              rel="me noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground"
            >
              <Icon name="quill-pen-line" className="h-3.5 w-3.5" />
              掘金
            </a>
          ) : null}
          {siteContent.contact.email ? (
            <a
              href={`mailto:${siteContent.contact.email}`}
              className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground"
            >
              <Icon name="mail-line" className="h-3.5 w-3.5" />
              邮件
            </a>
          ) : null}
        </div>
      </div>
    </footer>
  )
}
