import type { Metadata } from 'next'
import { SectionHero } from '@/components/common/SectionHero'
import { SiteLink } from '@/components/common/SiteLink'
import { JsonLd } from '@/components/seo/JsonLd'
import { Icon } from '@/components/ui/icon'
import {
  getAllProjects,
  PROJECT_CATEGORY_LABELS,
  type ProjectCategory,
} from '@/lib/projects'
import { buildPageMetadata } from '@/lib/seo'
import {
  createBreadcrumbJsonLd,
  createCollectionPageJsonLd,
} from '@/lib/structured-data'

const projectsDescription =
  'minorcell 的开源项目与独立作品索引：涵盖 AI Coding Agent、开发工具、桌面与电视端应用，以及 Web 创意交互实验。'

export const metadata: Metadata = buildPageMetadata({
  title: '开源项目与作品',
  description: projectsDescription,
  path: '/projects',
  keywords: [
    '开源项目',
    'minorcell 开源',
    'AI Agent',
    'mini-claude-code',
    'memo-code',
    'hub-io',
    'spider',
    'aquaregia',
    'dilidili',
  ],
})

const CATEGORY_ORDER: ProjectCategory[] = ['agent', 'tool', 'experiment']

export default function ProjectsPage() {
  const projects = getAllProjects()
  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    label: PROJECT_CATEGORY_LABELS[category],
    items: projects.filter((project) => project.metadata.category === category),
  })).filter((group) => group.items.length > 0)

  const breadcrumbJsonLd = createBreadcrumbJsonLd([
    { name: '首页', path: '/' },
    { name: '项目', path: '/projects' },
  ])
  const collectionPageJsonLd = createCollectionPageJsonLd({
    title: '开源项目与作品',
    description: projectsDescription,
    path: '/projects',
    items: projects.map((project) => ({
      name: project.metadata.title,
      path: `/projects/${project.slug}`,
    })),
  })

  return (
    <div className="mx-auto w-full max-w-[1280px] px-5 pb-20 sm:px-8 sm:pb-28 lg:px-10">
      <JsonLd id="projects-breadcrumb" data={breadcrumbJsonLd} />
      <JsonLd id="projects-collection" data={collectionPageJsonLd} />

      <SectionHero
        title="项目"
        countLabel={`${projects.length} 个代表作`}
        intro="这里收录我正在维护或曾经完整落地过的开源项目。不只是仓库链接，也记录为什么要做、核心取舍，以及背后的文章与教程。"
      />

      <div className="mt-14 space-y-16 sm:mt-20">
        {grouped.map((group) => (
          <section
            key={group.category}
            aria-labelledby={`project-group-${group.category}`}
          >
            <div className="mb-6 flex items-baseline justify-between gap-4">
              <h2
                id={`project-group-${group.category}`}
                className="type-section-title m-0"
              >
                {group.label}
              </h2>
              <span className="type-caption text-muted-foreground">
                {group.items.length} 个项目
              </span>
            </div>

            <ol className="grid list-none gap-3 p-0 md:grid-cols-2">
              {group.items.map((project) => (
                <li key={project.slug}>
                  <SiteLink
                    href={`/projects/${project.slug}`}
                    className="group surface-card flex h-full flex-col justify-between rounded-lg px-6 py-6 sm:px-7 sm:py-7"
                  >
                    <div>
                      <div className="type-caption flex flex-wrap items-center gap-x-2.5 gap-y-1 text-muted-foreground">
                        <span className="font-medium text-link-accent">
                          {project.metadata.language}
                        </span>
                        {project.metadata.status === 'archived' ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>已归档</span>
                          </>
                        ) : null}
                        {project.metadata.homepage ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>在线体验</span>
                          </>
                        ) : null}
                      </div>

                      <h3 className="type-card-title m-0 mt-3">
                        {project.metadata.title}
                      </h3>

                      <p className="type-meta mb-0 mt-2 font-medium text-foreground/85">
                        {project.metadata.tagline}
                      </p>

                      <p className="type-meta mb-0 mt-2.5 line-clamp-2 text-muted-foreground">
                        {project.metadata.description}
                      </p>
                    </div>

                    <div className="type-caption mt-5 inline-flex items-center gap-1 font-medium text-link-accent">
                      <span>查看项目上下文</span>
                      <Icon
                        name="arrow-right-line"
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      />
                    </div>
                  </SiteLink>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      <section className="surface-panel mt-16 rounded-lg px-6 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="type-headline m-0">也在找面向 Agent 的 Skills？</h2>
            <p className="type-meta mb-0 mt-1.5 text-muted-foreground">
              我的个人 Agent Skills 已作为独立一等资源整理在站内，支持通过{' '}
              <code>npx skills add minorcell/skills</code> 一键安装。
            </p>
          </div>
          <SiteLink
            href="/skills"
            className="type-meta inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md bg-primary px-4 font-medium text-primary-foreground hover:opacity-90"
          >
            <span>浏览 Skills</span>
            <Icon name="arrow-right-line" className="h-4 w-4" />
          </SiteLink>
        </div>
      </section>
    </div>
  )
}
