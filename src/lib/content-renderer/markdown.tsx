import { Fragment, jsx, jsxs } from 'react/jsx-runtime'
import React from 'react'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkRehype from 'remark-rehype'
import rehypeRaw from 'rehype-raw'
import rehypeSlug from 'rehype-slug'
import rehypeShiki from '@shikijs/rehype'
import { toJsxRuntime } from 'hast-util-to-jsx-runtime'
import type { Element, ElementContent, Root, RootContent } from 'hast'
import { ContentImage } from '@/components/common/ContentImage'
import { CodeBlock } from '@/components/common/CodeBlock'
import { MermaidChart } from '@/components/common/MermaidChart'
import { CODE_THEME } from '@/lib/content-renderer/highlight'
import imageDimensionsJson from '../../../content/site/image-dimensions.json'

const imageDimensions = imageDimensionsJson as Record<
  string,
  { width: number; height: number }
>

export interface TocHeading {
  id: string
  text: string
  level: 2 | 3
}

export interface RenderedMarkdown {
  node: React.ReactNode
  headings: TocHeading[]
}

// ─── Hast helpers ────────────────────────────────────────────────────────────

function isElement(node: unknown): node is Element {
  return (
    typeof node === 'object' &&
    node !== null &&
    (node as Element).type === 'element'
  )
}

function visitElements(node: Root | RootContent, fn: (el: Element) => void) {
  if (node.type === 'root') {
    for (const child of node.children) visitElements(child, fn)
    return
  }
  if (!isElement(node)) return
  fn(node)
  for (const child of node.children) visitElements(child, fn)
}

function textContent(node: Element | ElementContent): string {
  if (node.type === 'text') return node.value
  if (isElement(node)) return node.children.map(textContent).join('')
  return ''
}

// ─── Custom rehype plugins ───────────────────────────────────────────────────

/**
 * Articles written as standalone markdown often repeat the frontmatter title
 * as an H1. The page already renders that title as the only H1, so drop the
 * duplicate before it becomes a second (demoted) heading.
 */
function rehypeDropDuplicateTitle(title?: string) {
  return (tree: Root) => {
    const expected = title?.trim()
    if (!expected) return

    const index = tree.children.findIndex(
      (child) =>
        isElement(child) &&
        child.tagName === 'h1' &&
        textContent(child).trim() === expected,
    )

    if (index !== -1) tree.children.splice(index, 1)
  }
}

/**
 * Attach intrinsic width/height from the build-time dimension map so the
 * browser reserves exact aspect-ratio space before remote images load (CLS = 0).
 */
function rehypeImageDimensions() {
  return (tree: Root) => {
    visitElements(tree, (el) => {
      if (el.tagName !== 'img') return
      const src = el.properties?.src
      if (typeof src !== 'string') return
      const dims = imageDimensions[src]
      if (!dims) return
      if (!el.properties?.width && !el.properties?.height) {
        el.properties = {
          ...el.properties,
          width: dims.width,
          height: dims.height,
        }
      }
    })
  }
}

/**
 * The first content image is usually the article cover and the LCP candidate.
 * Keep it eager/high-priority; later images stay lazy by default.
 */
function rehypePrioritizeFirstImage() {
  let prioritized = false
  return (tree: Root) => {
    visitElements(tree, (el) => {
      if (prioritized || el.tagName !== 'img') return
      prioritized = true
      el.properties = {
        ...el.properties,
        loading: 'eager',
        fetchPriority: 'high',
      }
    })
  }
}

/** Replace mermaid code fences with a placeholder the client island picks up. */
function rehypeMermaid() {
  return (tree: Root) => {
    visitElements(tree, (el) => {
      if (el.tagName !== 'pre') return
      const code = el.children.find(
        (child): child is Element =>
          isElement(child) && child.tagName === 'code',
      )
      if (!code) return
      const className = code.properties?.className
      const classes = Array.isArray(className) ? className : []
      if (!classes.includes('language-mermaid')) return

      el.tagName = 'div'
      el.properties = {
        className: ['mermaid-chart'],
        'data-chart': textContent(code),
      }
      el.children = []
    })
  }
}

/** Collect h2/h3 (with rehype-slug ids) for the table of contents. */
function rehypeCollectHeadings(headings: TocHeading[]) {
  return (tree: Root) => {
    visitElements(tree, (el) => {
      if (el.tagName !== 'h2' && el.tagName !== 'h3') return
      const id = el.properties?.id
      if (typeof id !== 'string' || !id) return
      headings.push({
        id,
        text: textContent(el).trim(),
        level: el.tagName === 'h2' ? 2 : 3,
      })
    })
  }
}

// ─── JSX component overrides ─────────────────────────────────────────────────

// Keep a single H1 per page: markdown content renders under the page title.
function HeadingOne(props: React.ComponentProps<'h1'>) {
  // oxlint-disable-next-line jsx-a11y/heading-has-content
  return <h2 {...props} />
}

// A paragraph whose only child is an image becomes a figure, so images get
// block spacing instead of inline paragraph flow.
function Paragraph({ children, ...props }: React.ComponentProps<'p'>) {
  const nodes = React.Children.toArray(children)
  const onlyChild = nodes.length === 1 ? nodes[0] : null

  if (
    onlyChild &&
    React.isValidElement(onlyChild) &&
    (onlyChild.type === ContentImage || onlyChild.type === 'img')
  ) {
    return <figure className="my-8">{onlyChild}</figure>
  }

  return <p {...props}>{children}</p>
}

// Route mermaid placeholders to the client island; leave other divs alone.
function SmartDiv({ children, ...props }: React.ComponentProps<'div'>) {
  const chart = (props as Record<string, unknown>)['data-chart']
  if (typeof chart === 'string') {
    return <MermaidChart chart={chart} />
  }
  return <div {...props}>{children}</div>
}

// Wrap tables in a horizontal scroll container so wide cells never overflow
// into the right-hand table of contents or break mobile layouts.
function Table({ children, ...props }: React.ComponentProps<'table'>) {
  return (
    <div className="article-table-wrap">
      <table {...props}>{children}</table>
    </div>
  )
}

const components = {
  h1: HeadingOne,
  p: Paragraph,
  img: ContentImage,
  pre: CodeBlock,
  div: SmartDiv,
  table: Table,
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Render markdown to React at build time (RSC / static export).
 * Shiki highlighting runs here too — no markdown, shiki, or renderer JS is
 * shipped to the browser; only small client islands (zoom, copy, mermaid).
 */
export async function renderMarkdown(
  markdown: string,
  title?: string,
): Promise<RenderedMarkdown> {
  const headings: TocHeading[] = []

  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeDropDuplicateTitle, title)
    .use(rehypeImageDimensions)
    .use(rehypePrioritizeFirstImage)
    .use(rehypeMermaid)
    .use(rehypeShiki, { theme: CODE_THEME })
    .use(rehypeSlug)
    .use(rehypeCollectHeadings, headings)

  const hast = (await processor.run(processor.parse(markdown))) as Root

  const node = toJsxRuntime(hast, {
    Fragment,
    jsx,
    jsxs,
    components,
  })

  return { node, headings }
}
