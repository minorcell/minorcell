'use client'

import { useEffect } from 'react'

interface WebMcpToolDefinition {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  annotations?: { readOnlyHint?: boolean }
  execute: (
    args: Record<string, unknown>,
  ) => Promise<{ content: Array<{ type: 'text'; text: string }> }>
}

interface ModelContextLike {
  registerTool?: (tool: WebMcpToolDefinition) => void | Promise<void>
  unregisterTool?: (name: string) => void | Promise<void>
}

interface PagefindModule {
  init?: () => Promise<void>
  search: (query: string) => Promise<{
    results: Array<{
      data: () => Promise<{
        url: string
        meta?: { title?: string }
        excerpt?: string
      }>
    }>
  }>
}

function getModelContext(): ModelContextLike | undefined {
  if (typeof document !== 'undefined') {
    const docCtx = (document as unknown as { modelContext?: ModelContextLike })
      .modelContext
    if (docCtx?.registerTool) return docCtx
  }
  if (typeof navigator !== 'undefined') {
    const navCtx = (navigator as unknown as { modelContext?: ModelContextLike })
      .modelContext
    if (navCtx?.registerTool) return navCtx
  }
  return undefined
}

async function runPagefindSearch(query: string, limit: number) {
  const pagefindPath = '/pagefind/pagefind.js'
  const mod = (await import(
    /* webpackIgnore: true */ pagefindPath
  )) as PagefindModule
  if (mod.init) await mod.init()
  const searchRes = await mod.search(query)
  const top = searchRes.results.slice(0, limit)
  const items = await Promise.all(
    top.map(async (item) => {
      const data = await item.data()
      return {
        title: data.meta?.title ?? data.url,
        url: data.url,
        excerpt: (data.excerpt ?? '').replace(/<[^>]+>/g, ''),
      }
    }),
  )
  return items
}

export function WebMcpTools() {
  useEffect(() => {
    const modelContext = getModelContext()
    if (!modelContext?.registerTool) return

    const tools: WebMcpToolDefinition[] = [
      {
        name: 'search_site',
        description:
          'Search articles, tutorials, open-source projects, and Agent Skills on minorcell.dev.',
        annotations: { readOnlyHint: true },
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Search keywords (Chinese or English)',
            },
            limit: {
              type: 'number',
              description:
                'Max number of results to return (default 5, max 10)',
            },
          },
          required: ['query'],
        },
        execute: async (args) => {
          const query = String(args.query ?? '').trim()
          if (!query) {
            return { content: [{ type: 'text', text: '[]' }] }
          }
          const rawLimit = Number(args.limit ?? 5)
          const limit = Number.isFinite(rawLimit)
            ? Math.min(Math.max(Math.trunc(rawLimit), 1), 10)
            : 5
          const items = await runPagefindSearch(query, limit)
          return {
            content: [{ type: 'text', text: JSON.stringify(items, null, 2) }],
          }
        },
      },
      {
        name: 'get_site_index',
        description:
          'Fetch the structured Markdown index (/llms.txt) of all articles, tutorials, projects, and skills on minorcell.dev.',
        annotations: { readOnlyHint: true },
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: async () => {
          const res = await fetch('/llms.txt')
          const text = await res.text()
          return { content: [{ type: 'text', text }] }
        },
      },
      {
        name: 'list_agent_skills',
        description:
          'Fetch the Agent Skills discovery index (/.well-known/agent-skills/index.json) published on minorcell.dev.',
        annotations: { readOnlyHint: true },
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: async () => {
          const res = await fetch('/.well-known/agent-skills/index.json')
          const text = await res.text()
          return { content: [{ type: 'text', text }] }
        },
      },
    ]

    for (const tool of tools) {
      Promise.resolve(modelContext.registerTool(tool)).catch(() => {})
    }

    return () => {
      if (!modelContext.unregisterTool) return
      for (const tool of tools) {
        Promise.resolve(modelContext.unregisterTool(tool.name)).catch(() => {})
      }
    }
  }, [])

  return null
}
