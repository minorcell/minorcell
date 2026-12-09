import type { MetadataRoute } from 'next'
import { getAllArticles, getAllTutorials } from '@/lib/content-parser'
import { getAllProjects } from '@/lib/projects'
import { getAllSkills } from '@/lib/skills'
import { siteContent } from '@/lib/site-content'

const baseUrl = siteContent.url.replace(/\/$/, '')
export const dynamic = 'force-static'

const toDate = (value?: string | Date) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const getLatestDate = (values: Array<string | Date | undefined>) => {
  const dates = values
    .map((value) => toDate(value))
    .filter((date): date is Date => Boolean(date))
  if (dates.length === 0) return new Date()

  return dates.reduce((latest, current) =>
    latest.getTime() >= current.getTime() ? latest : current,
  )
}

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllArticles()
  const tutorials = getAllTutorials()
  const projects = getAllProjects()
  const skills = getAllSkills()

  const latestBlogDate = getLatestDate(
    posts.flatMap((post) => [post.metadata.date, post.metadata.updated]),
  )
  const latestTopicDate = getLatestDate(
    tutorials.flatMap((tutorial) => [
      tutorial.metadata.date,
      tutorial.metadata.updated,
    ]),
  )
  const latestProjectDate = getLatestDate(
    projects.flatMap((project) => [
      project.metadata.date,
      project.metadata.updated,
    ]),
  )

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: latestBlogDate,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${baseUrl}/articles`,
      lastModified: latestBlogDate,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/tutorials`,
      lastModified: latestTopicDate,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/projects`,
      lastModified: latestProjectDate,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${baseUrl}/skills`,
      lastModified: latestBlogDate,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: latestBlogDate,
      changeFrequency: 'daily',
      priority: 0.8,
    },
  ]

  const articleRoutes: MetadataRoute.Sitemap = posts
    // Skip stub posts that defer to an interactive tutorial — their canonical URL
    // is the tutorial page, surfaced via tutorialRoutes below.
    .filter((post) => !post.metadata.topicSlug)
    .map((post) => ({
      url: `${baseUrl}/articles/${post.slug}`,
      lastModified:
        toDate(post.metadata.updated) ??
        toDate(post.metadata.date) ??
        undefined,
      changeFrequency: 'weekly',
      priority: 0.75,
    }))

  const tutorialRoutes: MetadataRoute.Sitemap = []
  for (const tutorial of tutorials) {
    const topicLatestDate = getLatestDate([
      tutorial.metadata.date,
      tutorial.metadata.updated,
    ])

    tutorialRoutes.push({
      url: `${baseUrl}/tutorials/${tutorial.slug}`,
      lastModified: topicLatestDate,
      changeFrequency: 'weekly',
      priority: 0.7,
    })
  }

  const projectRoutes: MetadataRoute.Sitemap = projects.map((project) => ({
    url: `${baseUrl}/projects/${project.slug}`,
    lastModified:
      toDate(project.metadata.updated) ??
      toDate(project.metadata.date) ??
      latestProjectDate,
    changeFrequency: 'monthly',
    priority: 0.75,
  }))

  const skillRoutes: MetadataRoute.Sitemap = skills.map((skill) => ({
    url: `${baseUrl}/skills/${skill.slug}`,
    lastModified: latestBlogDate,
    changeFrequency: 'weekly',
    priority: 0.75,
  }))

  return [
    ...staticRoutes,
    ...articleRoutes,
    ...tutorialRoutes,
    ...projectRoutes,
    ...skillRoutes,
  ]
}
