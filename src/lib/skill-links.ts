const EXTERNAL_OR_ABSOLUTE_RE = /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i
// Match either a standalone inline code span (`...`) or a markdown link whose
// label may itself contain inline code (e.g. `[`references/foo.md`](references/foo.md)`).
const INLINE_TOKEN_RE =
  /(`+[^`]*?`+)|(!?\[(?:[^\]`]|`[^`]*`)*\]\()([^)\s]+)([^)]*\))/g

function toGitHubUrl(
  sourceUrl: string,
  relativeTarget: string,
  files?: readonly string[],
): string {
  const base = sourceUrl.replace(/\/+$/, '')
  const match = relativeTarget.match(/^([^?#]+)([?#].*)?$/)
  if (!match) return relativeTarget

  const rawPath = match[1].replace(/^(?:\.\/)+/, '')
  const suffix = match[2] ?? ''
  if (!rawPath || rawPath === '..' || rawPath.startsWith('../')) {
    return relativeTarget
  }

  const normalizedPath = rawPath.replace(/\/+$/, '')
  const isDirectory =
    rawPath.endsWith('/') ||
    (Array.isArray(files) &&
      files.length > 0 &&
      !files.includes(normalizedPath) &&
      files.some((file) => file.startsWith(`${normalizedPath}/`)))

  const targetBase = isDirectory
    ? base
    : base.replace(/\/tree\/([^/]+)\//, '/blob/$1/')

  return `${targetBase}/${rawPath}${suffix}`
}

function rewriteInlineSegment(
  segment: string,
  sourceUrl: string,
  files?: readonly string[],
): string {
  return segment.replace(
    INLINE_TOKEN_RE,
    (
      full,
      codeSpan: string | undefined,
      prefix: string | undefined,
      href: string | undefined,
      closing: string | undefined,
    ) => {
      if (codeSpan !== undefined || !prefix || !href || closing === undefined) {
        return full
      }
      if (EXTERNAL_OR_ABSOLUTE_RE.test(href)) return full
      const resolved = toGitHubUrl(sourceUrl, href, files)
      return `${prefix}${resolved}${closing}`
    },
  )
}

/**
 * Rewrite relative file/directory links inside synced SKILL.md bodies
 * (e.g. `references/browser-capture.md`) to absolute GitHub URLs rooted at
 * `sourceUrl`, while preserving fenced code blocks and inline code spans.
 */
export function resolveSkillRelativeLinks(
  markdown: string,
  sourceUrl: string,
  files?: readonly string[],
): string {
  if (!markdown || !sourceUrl) return markdown

  const lines = markdown.split('\n')
  let activeFence: string | null = null

  const rewritten = lines.map((line) => {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/)
    if (fenceMatch) {
      const marker = fenceMatch[1]
      if (!activeFence) {
        activeFence = marker
      } else if (
        marker[0] === activeFence[0] &&
        marker.length >= activeFence.length
      ) {
        activeFence = null
      }
      return line
    }

    if (activeFence) return line
    return rewriteInlineSegment(line, sourceUrl, files)
  })

  return rewritten.join('\n')
}
