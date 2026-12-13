import type { Metadata } from 'next'
import { SectionHero } from '@/components/common/SectionHero'
import { SiteLink } from '@/components/common/SiteLink'
import { JsonLd } from '@/components/seo/JsonLd'
import { SkillInstallBox } from '@/components/skills/SkillInstallBox'
import { Icon } from '@/components/ui/icon'
import { buildPageMetadata, toAbsoluteUrl } from '@/lib/seo'
import { getAllSkills, skillsCollectionMeta } from '@/lib/skills'
import {
  createBreadcrumbJsonLd,
  createCollectionPageJsonLd,
} from '@/lib/structured-data'

const skillsDescription =
  'minorcell 开源的 AI Coding Agent Skills 合集，兼容 Vercel Agent Skills（npx skills）规范，涵盖技术提案写作、产品设计 PRD、腾讯会议逐字稿导出与 GitHub 组织日报。'

export const metadata: Metadata = buildPageMetadata({
  title: 'Agent Skills 合集',
  description: skillsDescription,
  path: '/skills',
  keywords: [
    'Agent Skills',
    'npx skills',
    'Claude Code Skills',
    'Cursor Skills',
    'writing-proposals',
    'writing-product-design',
    'tencent-meeting-transcript',
    'github-daily-report',
  ],
})

export default function SkillsPage() {
  const skills = getAllSkills()
  const skillsManifestUrl = toAbsoluteUrl('/skills.md')
  const agentPrompt = `阅读 ${skillsManifestUrl}，按说明帮我安装所需的 Skill。`
  const cliCommands = [
    {
      label: '全局安装全部（推荐）',
      command: `${skillsCollectionMeta.installAllCommand} --global`,
    },
    {
      label: '项目级安装全部',
      command: skillsCollectionMeta.installAllCommand,
    },
  ]

  const breadcrumbJsonLd = createBreadcrumbJsonLd([
    { name: '首页', path: '/' },
    { name: 'Skills', path: '/skills' },
  ])
  const collectionPageJsonLd = createCollectionPageJsonLd({
    title: 'Agent Skills 合集',
    description: skillsDescription,
    path: '/skills',
    items: skills.map((skill) => ({
      name: `${skill.name} (${skill.title})`,
      path: `/skills/${skill.slug}`,
    })),
  })

  return (
    <div className="mx-auto w-full max-w-[1280px] px-5 pb-20 sm:px-8 sm:pb-28 lg:px-10">
      <JsonLd id="skills-breadcrumb" data={breadcrumbJsonLd} />
      <JsonLd id="skills-collection" data={collectionPageJsonLd} />

      <SectionHero
        title="Skills"
        countLabel={`${skills.length} 个 Agent Skill`}
        intro="面向 AI Coding Agent 的个人技能合集，兼容 npx skills 规范，不绑定特定 Agent，直接把沉淀好的工作流与判断规则装进你的开发环境。"
      />

      <section
        aria-label="安装方式"
        className="surface-panel mt-10 rounded-lg p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="type-headline m-0">安装 Skills</h2>
            <p className="type-meta mb-0 mt-1 text-muted-foreground">
              源仓库维护在{' '}
              <a
                href={skillsCollectionMeta.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link-accent hover:underline"
              >
                github.com/{skillsCollectionMeta.repo}
              </a>
              ，可直接发给 Agent 自动安装，或通过 CLI 手动安装。
            </p>
          </div>
          <a
            href={skillsCollectionMeta.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="type-meta inline-flex h-10 shrink-0 items-center gap-2 rounded-md bg-muted px-4 font-medium text-foreground hover:bg-surface-hover"
          >
            <Icon name="github-line" className="h-4 w-4" />
            <span>查看仓库</span>
          </a>
        </div>

        <SkillInstallBox
          agentPrompt={agentPrompt}
          cliCommands={cliCommands}
          className="mt-5"
        />
      </section>

      <ol className="mt-10 grid list-none gap-3 p-0 md:grid-cols-2">
        {skills.map((skill) => (
          <li key={skill.slug}>
            <SiteLink
              href={`/skills/${skill.slug}`}
              className="group surface-card flex h-full flex-col justify-between rounded-lg px-6 py-6 sm:px-7 sm:py-7"
            >
              <div>
                <div className="type-caption flex min-w-0 items-center gap-2.5 text-muted-foreground">
                  <span className="shrink-0 font-medium text-link-accent">
                    {skill.category}
                  </span>
                  <span className="shrink-0" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className="min-w-0 truncate"
                    title={skill.requirements.join(' / ')}
                  >
                    {skill.requirements.join(' / ')}
                  </span>
                </div>

                <h2 className="type-card-title m-0 mt-3">{skill.title}</h2>
                <p className="type-caption mb-0 mt-1 font-mono text-muted-foreground">
                  {skill.name}
                </p>

                <p className="type-meta mb-0 mt-3 line-clamp-2 text-muted-foreground">
                  {skill.summary}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-border/60">
                <code className="type-caption truncate font-mono text-muted-foreground">
                  {skill.installCommand}
                </code>
                <span className="type-caption inline-flex shrink-0 items-center gap-1 font-medium text-link-accent">
                  <span>详情</span>
                  <Icon
                    name="arrow-right-line"
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            </SiteLink>
          </li>
        ))}
      </ol>
    </div>
  )
}
