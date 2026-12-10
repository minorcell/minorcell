import type { Metadata } from 'next'
import { SiteLink } from '@/components/common/SiteLink'
import { JsonLd } from '@/components/seo/JsonLd'
import { Icon } from '@/components/ui/icon'
import { getFeaturedProjects } from '@/lib/projects'
import { buildPageMetadata } from '@/lib/seo'
import { getAllSkills } from '@/lib/skills'
import {
  createBreadcrumbJsonLd,
  createProfilePageJsonLd,
} from '@/lib/structured-data'
import {
  GITHUB_SNAPSHOT_URL,
  parseGitHubSnapshot,
} from '@/lib/github-profile'
import type { GitHubSnapshot } from '@/lib/github-profile'
import { AboutIdentity } from './identity'
import GitHubProfile from './github-profile'

export const metadata: Metadata = buildPageMetadata({
  title: '关于',
  description:
    'minorcell（邓军辉），在上海做产品架构师和 FDE。这里是公开档案、开源项目、Agent Skills、GitHub 贡献记录，以及 Bilibili 和掘金。',
  path: '/about',
  keywords: [
    'GitHub',
    '开源项目',
    'Agent Skills',
    'minorcell',
    '邓军辉',
    '上海',
    '产品架构师',
    'FDE',
  ],
})

async function loadInitialSnapshot(
  development: boolean,
): Promise<GitHubSnapshot | null> {
  const { readFile } = await import('node:fs/promises')
  const { resolve } = await import('node:path')
  try {
    return parseGitHubSnapshot(
      JSON.parse(
        await readFile(
          resolve(process.cwd(), 'content/site/github.local.json'),
          'utf8',
        ),
      ),
    )
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    if (development) {
      console.warn(
        'Local GitHub snapshot missing. Run pnpm github:sync to generate it.',
      )
      return null
    }
  }

  try {
    const response = await fetch(GITHUB_SNAPSHOT_URL, {
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) return null
    const parsed = parseGitHubSnapshot(await response.json())
    return parsed.profile.login === 'minorcell' ? parsed : null
  } catch {
    return null
  }
}

export default async function AboutPage() {
  const development = process.env.NODE_ENV === 'development'
  const initialSnapshot = await loadInitialSnapshot(development)
  const featuredProjects = getFeaturedProjects(4)
  const skills = getAllSkills()
  const breadcrumbJsonLd = createBreadcrumbJsonLd([
    { name: '首页', path: '/' },
    { name: '关于', path: '/about' },
  ])
  const profilePageJsonLd = createProfilePageJsonLd()

  return (
    <div className="mx-auto w-full max-w-[1280px] px-5 pb-16 sm:px-8 sm:pb-24 lg:px-10">
      <JsonLd id="about-breadcrumb" data={breadcrumbJsonLd} />
      <JsonLd id="about-profile" data={profilePageJsonLd} />
      <AboutIdentity />

      <section
        aria-label="代表作品与 Skills"
        className="mt-10 grid gap-3 md:grid-cols-2"
      >
        <div className="rounded-lg bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="type-headline m-0">代表开源项目</h2>
            <SiteLink
              href="/projects"
              className="type-caption inline-flex items-center gap-1 font-medium text-link-accent"
            >
              <span>全部项目</span>
              <Icon name="arrow-right-line" className="h-3.5 w-3.5" />
            </SiteLink>
          </div>
          <ul className="m-0 mt-3 list-none space-y-2 p-0">
            {featuredProjects.map((project) => (
              <li key={project.slug}>
                <SiteLink
                  href={`/projects/${project.slug}`}
                  className="type-meta flex items-baseline justify-between gap-3 rounded-md px-2 py-1.5 -mx-2 hover:bg-surface-hover"
                >
                  <span className="font-medium text-foreground">
                    {project.metadata.title}
                  </span>
                  <span className="type-caption truncate text-muted-foreground">
                    {project.metadata.tagline}
                  </span>
                </SiteLink>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="type-headline m-0">Agent Skills</h2>
            <SiteLink
              href="/skills"
              className="type-caption inline-flex items-center gap-1 font-medium text-link-accent"
            >
              <span>全部 Skills</span>
              <Icon name="arrow-right-line" className="h-3.5 w-3.5" />
            </SiteLink>
          </div>
          <ul className="m-0 mt-3 list-none space-y-2 p-0">
            {skills.map((skill) => (
              <li key={skill.slug}>
                <SiteLink
                  href={`/skills/${skill.slug}`}
                  className="type-meta flex items-baseline justify-between gap-3 rounded-md px-2 py-1.5 -mx-2 hover:bg-surface-hover"
                >
                  <span className="font-mono text-sm font-medium text-foreground">
                    {skill.name}
                  </span>
                  <span className="type-caption truncate text-muted-foreground">
                    {skill.title}
                  </span>
                </SiteLink>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <GitHubProfile
        key={initialSnapshot?.fetchedAt ?? 'remote'}
        development={development}
        localSnapshot={initialSnapshot}
      />
    </div>
  )
}
