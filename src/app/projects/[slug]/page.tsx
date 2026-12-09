import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CopyCommand } from '@/components/common/CopyCommand'
import { CopyPageButton } from '@/components/common/CopyPageButton'
import { SiteLink } from '@/components/common/SiteLink'
import { JsonLd } from '@/components/seo/JsonLd'
import { Icon } from '@/components/ui/icon'
import { getArticleBySlug, getTutorialBySlug } from '@/lib/content-parser'
import { renderMarkdown } from '@/lib/content-renderer/markdown'
import {
  getAllProjects,
  getProjectBySlug,
  PROJECT_CATEGORY_LABELS,
} from '@/lib/projects'
import { buildPageMetadata } from '@/lib/seo'
import {
  createBreadcrumbJsonLd,
  createSoftwareSourceCodeJsonLd,
} from '@/lib/structured-data'

interface Props {
  params: Promise<{
    slug: string
  }>
}

export async function generateStaticParams() {
  return getAllProjects().map((project) => ({ slug: project.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const project = getProjectBySlug(slug)
  if (!project) {
    return buildPageMetadata({
      title: '项目不存在',
      description: '请求的项目页面不存在。',
      path: `/projects/${slug}`,
      noIndex: true,
    })
  }

  return buildPageMetadata({
    title: `${project.metadata.title} - ${project.metadata.tagline}`,
    description: project.metadata.description,
    path: `/projects/${slug}`,
    keywords: [
      project.metadata.title,
      project.metadata.language,
      '开源项目',
      ...project.metadata.keywords,
    ],
  })
}

export default async function ProjectDetailPage({ params }: Props) {
  const { slug } = await params
  const project = getProjectBySlug(slug)
  if (!project) notFound()

  const { metadata, content } = project
  const { node: renderedContent } = await renderMarkdown(
    content,
    metadata.title,
  )

  const relatedArticles = metadata.relatedArticles
    .map((articleSlug) => getArticleBySlug(articleSlug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))

  const relatedTutorials = metadata.relatedTutorials
    .map((tutorialSlug) => getTutorialBySlug(tutorialSlug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))

  const breadcrumbJsonLd = createBreadcrumbJsonLd([
    { name: '首页', path: '/' },
    { name: '项目', path: '/projects' },
    { name: metadata.title, path: `/projects/${slug}` },
  ])

  const softwareJsonLd = createSoftwareSourceCodeJsonLd({
    name: metadata.title,
    description: metadata.description,
    path: `/projects/${slug}`,
    codeRepository: metadata.repo,
    programmingLanguage: metadata.language,
    keywords: metadata.keywords,
    sameAs: [metadata.homepage, metadata.video].filter((u): u is string =>
      Boolean(u),
    ),
    datePublished: metadata.date,
    dateModified: metadata.updated,
  })

  return (
    <div className="mx-auto w-full max-w-[1280px] px-5 pb-20 sm:px-8 sm:pb-28 lg:px-10">
      <JsonLd id={`project-breadcrumb-${slug}`} data={breadcrumbJsonLd} />
      <JsonLd id={`project-software-${slug}`} data={softwareJsonLd} />

      <article className="mx-auto w-full max-w-[780px]" data-pagefind-body>
        <header className="relative pt-8 sm:pt-14">
          <SiteLink
            href="/projects"
            className="type-caption inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
          >
            <Icon name="arrow-left-s-line" className="h-4 w-4" />
            <span>全部项目</span>
          </SiteLink>

          <div className="mt-5 sm:pr-14">
            <div className="type-caption flex flex-wrap items-center gap-x-2.5 gap-y-1 text-muted-foreground">
              <span className="font-medium text-link-accent">
                {PROJECT_CATEGORY_LABELS[metadata.category]}
              </span>
              <span aria-hidden="true">·</span>
              <span>{metadata.language}</span>
              {metadata.status === 'archived' ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>已归档</span>
                </>
              ) : null}
            </div>

            <h1 className="type-article-title m-0 mt-3">{metadata.title}</h1>
            <p className="type-article-deck mb-0 mt-4 max-w-[58ch] text-muted-foreground">
              {metadata.tagline}
            </p>

            {metadata.keywords.length > 0 ? (
              <span className="sr-only" data-pagefind-weight="10">
                关键词：{metadata.keywords.join('、')}
              </span>
            ) : null}
          </div>

          <CopyPageButton
            content={`# ${metadata.title}\n\n${metadata.description}\n\nGitHub: ${metadata.repo}\n\n${content}`}
            className="mt-5 sm:absolute sm:right-0 sm:top-20 sm:mt-0"
          />

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href={metadata.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="type-meta inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 font-medium text-primary-foreground hover:opacity-90"
            >
              <Icon name="github-line" className="h-4 w-4" />
              <span>GitHub 仓库</span>
            </a>

            {metadata.homepage ? (
              <a
                href={metadata.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="type-meta inline-flex h-10 items-center gap-1.5 rounded-md bg-card px-4 font-medium text-foreground hover:bg-surface-hover"
              >
                <span>在线访问</span>
                <Icon name="arrow-up-right-line" className="h-4 w-4" />
              </a>
            ) : null}

            {metadata.video ? (
              <a
                href={metadata.video}
                target="_blank"
                rel="noopener noreferrer"
                className="type-meta inline-flex h-10 items-center gap-1.5 rounded-md bg-card px-4 font-medium text-foreground hover:bg-surface-hover"
              >
                <Icon name="bilibili-line" className="h-4 w-4" />
                <span>演示视频</span>
              </a>
            ) : null}
          </div>

          {metadata.install ? (
            <CopyCommand
              command={metadata.install}
              label="安装命令"
              className="mt-6"
            />
          ) : null}
        </header>

        <div className="mt-10 sm:mt-14">
          <div className="article-markdown">{renderedContent}</div>
        </div>

        {relatedTutorials.length > 0 || relatedArticles.length > 0 ? (
          <section
            className="mt-16 border-t border-border pt-8"
            aria-labelledby="project-related-heading"
            data-pagefind-ignore
          >
            <h2 id="project-related-heading" className="type-section-title m-0">
              关联文章与教程
            </h2>
            <ul className="m-0 mt-4 list-none space-y-1 p-0">
              {relatedTutorials.map((tutorial) => (
                <li key={tutorial.slug}>
                  <SiteLink
                    href={`/tutorials/${tutorial.slug}`}
                    className="-mx-3 flex flex-col gap-1 rounded-lg px-3 py-3 hover:bg-surface-hover"
                  >
                    <span className="type-caption font-medium text-link-accent">
                      交互教程
                    </span>
                    <span className="type-headline text-foreground">
                      {tutorial.metadata.title}
                    </span>
                    {tutorial.metadata.description ? (
                      <span className="type-meta line-clamp-1 text-muted-foreground">
                        {tutorial.metadata.description}
                      </span>
                    ) : null}
                  </SiteLink>
                </li>
              ))}
              {relatedArticles.map((article) => (
                <li key={article.slug}>
                  <SiteLink
                    href={`/articles/${article.slug}`}
                    className="-mx-3 flex flex-col gap-1 rounded-lg px-3 py-3 hover:bg-surface-hover"
                  >
                    <span className="type-headline text-foreground">
                      {article.metadata.title}
                    </span>
                    {article.metadata.description ? (
                      <span className="type-meta line-clamp-1 text-muted-foreground">
                        {article.metadata.description}
                      </span>
                    ) : null}
                  </SiteLink>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>
    </div>
  )
}
