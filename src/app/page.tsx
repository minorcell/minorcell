import type { Metadata } from 'next'
import { Icon } from '@/components/ui/icon'
import { SiteLink } from '@/components/common/SiteLink'
import {
  getAllContent,
  getContentHref,
  getStubTargetSlug,
  isStubArticle,
} from '@/lib/content-parser'
import { getFeaturedProjects } from '@/lib/projects'
import { buildPageMetadata } from '@/lib/seo'
import { getAllSkills } from '@/lib/skills'
import { siteContent } from '@/lib/site-content'

const homeMetadata = buildPageMetadata({
  title: siteContent.title,
  description: siteContent.description,
  path: '/',
  keywords: [
    'AI Agent',
    'AI 工程',
    '软件开发',
    '工程实践',
    '技术判断',
    '产品开发',
    '前端开发',
    '全栈开发',
  ],
})

export const metadata: Metadata = {
  ...homeMetadata,
  title: {
    absolute: siteContent.title,
  },
}

const formatDate = (value: string) => {
  const date = new Date(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}.${month}.${day}`
}

export default function HomePage() {
  const allContent = getAllContent()
  const stubbedSlugs = new Set(
    allContent.filter(isStubArticle).map(getStubTargetSlug).filter(Boolean),
  )
  const posts = allContent
    .filter(
      (item) => !(item.type === 'tutorial' && stubbedSlugs.has(item.slug)),
    )
    .sort(
      (a, b) =>
        new Date(b.metadata.date ?? new Date()).getTime() -
        new Date(a.metadata.date ?? new Date()).getTime(),
    )
    .slice(0, 7)

  const [featuredPost, ...recentPosts] = posts
  const featuredProjects = getFeaturedProjects(4)
  const featuredSkills = getAllSkills().slice(0, 4)

  return (
    <div className="mx-auto w-full max-w-[1280px] px-5 pb-20 sm:px-8 sm:pb-28 lg:px-10">
      <header className="grid min-h-[440px] items-center gap-8 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_520px] lg:gap-10 lg:py-20">
        <div className="flex flex-col justify-center">
          <h1 className="type-display m-0 text-foreground">minorcell</h1>
          <p className="type-intro mb-0 mt-7 max-w-[42ch] text-muted-foreground">
            <span aria-hidden="true">👋</span>
            ，我是
            <span> </span>
            <a
              href={
                siteContent.contact.github ?? 'https://github.com/minorcell'
              }
              target="_blank"
              rel="me noopener noreferrer"
              className="text-link-accent hover:underline"
            >
              minorcell
            </a>
            ，这是我的个人站点，这里写代码，也写判断。记录真实问题、技术选择，以及把想法做成产品的过程。
          </p>
        </div>
      </header>

      <section aria-labelledby="latest-heading">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 id="latest-heading" className="type-section-title m-0">
            最新发布
          </h2>
          <SiteLink
            href="/articles"
            className="group type-meta inline-flex min-h-11 items-center gap-1.5 font-medium text-link-accent"
          >
            全部文章
            <Icon
              name="arrow-right-line"
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            />
          </SiteLink>
        </div>

        {featuredPost ? (
          <div>
            <SiteLink
              href={getContentHref(featuredPost)}
              className="surface-card relative isolate block overflow-hidden rounded-lg p-6 sm:p-9"
            >
              {featuredPost.metadata.image ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden md:block md:w-[48%] md:opacity-85 lg:w-[46%]"
                  style={{
                    maskImage:
                      'linear-gradient(108deg, transparent 0%, transparent 15%, rgba(0, 0, 0, 0.5) 31%, #000 46%)',
                    WebkitMaskImage:
                      'linear-gradient(108deg, transparent 0%, transparent 15%, rgba(0, 0, 0, 0.5) 31%, #000 46%)',
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={featuredPost.metadata.image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              ) : null}

              <div className="relative z-10 md:max-w-[62%] lg:max-w-[60%]">
                <div className="type-caption flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                  <span className="font-medium text-link-accent">
                    {featuredPost.type === 'tutorial' ||
                    isStubArticle(featuredPost)
                      ? '教程'
                      : '文章'}
                  </span>
                  {featuredPost.metadata.date ? (
                    <time>{formatDate(featuredPost.metadata.date)}</time>
                  ) : null}
                </div>
                <h3 className="type-feature-title m-0 mt-4 max-w-[24ch]">
                  {featuredPost.metadata.title}
                </h3>
                {featuredPost.metadata.description ? (
                  <p className="type-supporting mb-0 mt-4 max-w-[62ch] text-muted-foreground">
                    {featuredPost.metadata.description}
                  </p>
                ) : null}
              </div>
            </SiteLink>
          </div>
        ) : (
          <p className="py-12 text-muted-foreground">暂无内容</p>
        )}

        {recentPosts.length > 0 ? (
          <ol className="mt-4 grid list-none gap-2 p-0 md:grid-cols-2">
            {recentPosts.map((post) => (
              <li key={post.slug}>
                <div className="h-full">
                  <SiteLink
                    href={getContentHref(post)}
                    className="surface-row block h-full rounded-lg px-5 py-5 sm:px-6 sm:py-6"
                  >
                    <div className="type-caption text-muted-foreground">
                      {post.metadata.date
                        ? formatDate(post.metadata.date)
                        : null}
                    </div>
                    <h3 className="type-headline m-0 mt-2">
                      {post.metadata.title}
                    </h3>
                    {post.metadata.description ? (
                      <p className="type-meta mb-0 mt-2 line-clamp-2 text-muted-foreground">
                        {post.metadata.description}
                      </p>
                    ) : null}
                  </SiteLink>
                </div>
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      {featuredProjects.length > 0 ? (
        <section aria-labelledby="projects-heading" className="mt-20 sm:mt-24">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 id="projects-heading" className="type-section-title m-0">
              开源项目
            </h2>
            <SiteLink
              href="/projects"
              className="group type-meta inline-flex min-h-11 items-center gap-1.5 font-medium text-link-accent"
            >
              全部项目
              <Icon
                name="arrow-right-line"
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              />
            </SiteLink>
          </div>

          <ol className="grid list-none gap-3 p-0 md:grid-cols-2">
            {featuredProjects.map((project) => (
              <li key={project.slug}>
                <SiteLink
                  href={`/projects/${project.slug}`}
                  className="surface-card block h-full rounded-lg px-5 py-5 sm:px-6 sm:py-6"
                >
                  <div className="type-caption flex items-center gap-2 text-muted-foreground">
                    <span className="font-medium text-link-accent">
                      {project.metadata.language}
                    </span>
                    {project.metadata.status === 'archived' ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>已归档</span>
                      </>
                    ) : null}
                  </div>
                  <h3 className="type-headline m-0 mt-2">
                    {project.metadata.title}
                  </h3>
                  <p className="type-meta mb-0 mt-2 line-clamp-2 text-muted-foreground">
                    {project.metadata.tagline}
                  </p>
                </SiteLink>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {featuredSkills.length > 0 ? (
        <section aria-labelledby="skills-heading" className="mt-20 sm:mt-24">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 id="skills-heading" className="type-section-title m-0">
              Agent Skills
            </h2>
            <SiteLink
              href="/skills"
              className="group type-meta inline-flex min-h-11 items-center gap-1.5 font-medium text-link-accent"
            >
              全部 Skills
              <Icon
                name="arrow-right-line"
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              />
            </SiteLink>
          </div>

          <ol className="grid list-none gap-3 p-0 md:grid-cols-2">
            {featuredSkills.map((skill) => (
              <li key={skill.slug}>
                <SiteLink
                  href={`/skills/${skill.slug}`}
                  className="surface-card block h-full rounded-lg px-5 py-5 sm:px-6 sm:py-6"
                >
                  <div className="type-caption flex items-center gap-2 text-muted-foreground">
                    <span className="font-medium text-link-accent">
                      {skill.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{skill.name}</span>
                  </div>
                  <h3 className="type-headline m-0 mt-2">{skill.title}</h3>
                  <p className="type-meta mb-0 mt-2 line-clamp-2 text-muted-foreground">
                    {skill.summary}
                  </p>
                </SiteLink>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <nav
        aria-label="栏目导航"
        className="mt-20 grid gap-3 sm:mt-24 sm:grid-cols-2 lg:grid-cols-5"
      >
        {siteContent.sections.map((section) => (
          <div key={section.path} className="h-full">
            <SiteLink
              href={section.path}
              className="surface-card block h-full rounded-lg px-5 py-5"
            >
              <h2 className="type-headline m-0">{section.label}</h2>
              <p className="type-meta mb-0 mt-2 line-clamp-2 text-muted-foreground">
                {section.description}
              </p>
            </SiteLink>
          </div>
        ))}
      </nav>
    </div>
  )
}
