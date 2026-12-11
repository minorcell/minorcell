import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CopyPageButton } from '@/components/common/CopyPageButton'
import { SiteLink } from '@/components/common/SiteLink'
import { JsonLd } from '@/components/seo/JsonLd'
import { SkillInstallBox } from '@/components/skills/SkillInstallBox'
import { Icon } from '@/components/ui/icon'
import { getArticleBySlug } from '@/lib/content-parser'
import { renderMarkdown } from '@/lib/content-renderer/markdown'
import { buildPageMetadata, toAbsoluteUrl } from '@/lib/seo'
import { getAllSkills, getSkillBySlug } from '@/lib/skills'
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
  return getAllSkills().map((skill) => ({ slug: skill.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const skill = getSkillBySlug(slug)
  if (!skill) {
    return buildPageMetadata({
      title: 'Skill 不存在',
      description: '请求的 Skill 页面不存在。',
      path: `/skills/${slug}`,
      noIndex: true,
    })
  }

  return buildPageMetadata({
    title: `${skill.title} (${skill.name})`,
    description: skill.description,
    path: `/skills/${slug}`,
    keywords: [skill.name, skill.title, 'Agent Skill', ...skill.keywords],
  })
}

export default async function SkillDetailPage({ params }: Props) {
  const { slug } = await params
  const skill = getSkillBySlug(slug)
  if (!skill) notFound()

  const { node: renderedSkill } = await renderMarkdown(skill.body, skill.title)
  const skillsManifestUrl = toAbsoluteUrl('/skills.md')
  const agentPrompt = `阅读 ${skillsManifestUrl}，按说明帮我安装 ${skill.name} 这个 Skill。`
  const cliCommands = [
    {
      label: '全局安装（推荐，写入用户级 skills 目录）',
      command: skill.globalInstallCommand,
    },
    {
      label: '项目级安装（仅当前仓库）',
      command: skill.installCommand,
    },
  ]

  const relatedArticles = skill.relatedArticles
    .map((articleSlug) => getArticleBySlug(articleSlug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))

  const breadcrumbJsonLd = createBreadcrumbJsonLd([
    { name: '首页', path: '/' },
    { name: 'Skills', path: '/skills' },
    { name: skill.name, path: `/skills/${slug}` },
  ])

  const softwareJsonLd = createSoftwareSourceCodeJsonLd({
    name: skill.name,
    description: skill.description,
    path: `/skills/${slug}`,
    codeRepository: skill.sourceUrl,
    programmingLanguage: skill.hasScripts ? 'Markdown / Python' : 'Markdown',
    license: `https://opensource.org/licenses/${skill.license}`,
    keywords: [skill.name, skill.title, 'Agent Skill', ...skill.keywords],
    sameAs: [skill.sourceUrl, skill.repoUrl],
  })

  return (
    <div className="mx-auto w-full max-w-[1280px] px-5 pb-20 sm:px-8 sm:pb-28 lg:px-10">
      <JsonLd id={`skill-breadcrumb-${slug}`} data={breadcrumbJsonLd} />
      <JsonLd id={`skill-software-${slug}`} data={softwareJsonLd} />

      <article className="mx-auto w-full max-w-[780px]" data-pagefind-body>
        <header className="relative pt-8 sm:pt-14">
          <SiteLink
            href="/skills"
            className="type-caption inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
          >
            <Icon name="arrow-left-s-line" className="h-4 w-4" />
            <span>全部 Skills</span>
          </SiteLink>

          <div className="mt-5 sm:pr-14">
            <div className="type-caption flex flex-wrap items-center gap-x-2.5 gap-y-1 text-muted-foreground">
              <span className="font-medium text-link-accent">
                {skill.category}
              </span>
              <span aria-hidden="true">·</span>
              <span>{skill.requirements.join(' / ')}</span>
              <span aria-hidden="true">·</span>
              <span>{skill.license} License</span>
            </div>

            <h1 className="type-article-title m-0 mt-3">{skill.title}</h1>
            <p className="type-caption mb-0 mt-2 font-mono text-muted-foreground">
              {skill.name}
            </p>
            <p className="type-article-deck mb-0 mt-4 max-w-[58ch] text-muted-foreground">
              {skill.summary}
            </p>

            <span className="sr-only" data-pagefind-weight="10">
              关键词：{skill.keywords.join('、')}
            </span>
          </div>

          <CopyPageButton
            content={`# ${skill.title} (${skill.name})\n\n${skill.description}\n\n安装：\`${skill.installCommand}\`\n\n${skill.body}`}
            className="mt-5 sm:absolute sm:right-0 sm:top-20 sm:mt-0"
          />

          <div className="mt-7 rounded-lg bg-card p-4 sm:p-5">
            <SkillInstallBox
              agentPrompt={agentPrompt}
              cliCommands={cliCommands}
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={skill.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="type-meta inline-flex h-10 items-center gap-2 rounded-md bg-card px-4 font-medium text-foreground hover:bg-surface-hover"
            >
              <Icon name="github-line" className="h-4 w-4" />
              <span>查看 GitHub 源码</span>
            </a>

            <a
              href={`/skills/${slug}.md`}
              className="type-meta inline-flex h-10 items-center gap-1.5 rounded-md bg-card px-4 font-medium text-foreground hover:bg-surface-hover"
            >
              <Icon name="article-line" className="h-4 w-4" />
              <span>纯 Markdown (SKILL.md)</span>
            </a>
          </div>
        </header>

        {skill.examples.length > 0 ? (
          <section className="mt-10 rounded-lg bg-card p-5 sm:p-6">
            <h2 className="type-headline m-0">典型调用示例</h2>
            <ul className="m-0 mt-3 list-none space-y-2 p-0">
              {skill.examples.map((example) => (
                <li
                  key={example}
                  className="type-meta rounded-md bg-muted/60 px-3.5 py-2.5 text-foreground/90"
                >
                  {example}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between gap-4 border-b border-border pb-3">
            <h2 className="type-section-title m-0">SKILL.md 规范正文</h2>
            <span className="type-caption text-muted-foreground">
              同步自 minorcell/skills
            </span>
          </div>
          <div className="article-markdown">{renderedSkill}</div>
        </section>

        {relatedArticles.length > 0 ? (
          <section
            className="mt-16 border-t border-border pt-8"
            aria-labelledby="skill-related-heading"
            data-pagefind-ignore
          >
            <h2 id="skill-related-heading" className="type-section-title m-0">
              关联文章
            </h2>
            <ul className="m-0 mt-4 list-none space-y-1 p-0">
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
