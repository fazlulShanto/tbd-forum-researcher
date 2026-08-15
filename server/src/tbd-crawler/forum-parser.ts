// Pure HTML parsing helpers for torrentbd.net forum pages.
// Kept free of I/O so it can be unit-tested against fixture HTML.

import type { SearchResult } from "./types.ts"

export interface ParsedPost {
  id: number
  user_name: string | null
  user_id: number | null
  created_at: string
  vote_count: number
  content: string
}

export interface ParsedTopicPage {
  title: string | null
  totalPages: number
  mainPost: ParsedPost | null
  comments: ParsedPost[]
}

const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}

export function decodeEntities(html: string): string {
  return html.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith("#")) {
      const hex = entity[1] === "x" || entity[1] === "X"
      const code = parseInt(hex ? entity.slice(2) : entity.slice(1), hex ? 16 : 10)
      return Number.isNaN(code) ? match : String.fromCodePoint(code)
    }
    return HTML_ENTITIES[entity.toLowerCase()] ?? match
  })
}

/** Extracts plain text from an HTML fragment, preserving line breaks. */
export function extractText(html: string): string {
  return decodeEntities(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|td|center|h[1-6]|table|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim()
}

/**
 * Removes quoted content from a post body so a reply doesn't repeat the text
 * it quotes. Handles the BBCode the forum stores posts as ([quote="Name"]…[/quote])
 * and the HTML it renders (<blockquote>, elements with a "quote" class).
 */
export function stripQuotedContent(html: string): string {
  return html
    .replace(/\[quote(?:=[^\]]*)?\][\s\S]*?\[\/quote\]/gi, "")
    .replace(/<blockquote[^>]*>[\s\S]*?<\/blockquote>/gi, "")
    .replace(
      /<([a-z][a-z0-9]*)[^>]*class="[^"]*\bquote\b[^"]*"[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
}

/** Returns the inner HTML of the first element matching openTagRe, or null. */
function extractFirstElement(html: string, openTagRe: RegExp): string | null {
  const open = openTagRe.exec(html)
  if (!open) return null
  const start = open.index + open[0].length
  let depth = 1
  let i = start
  while (i < html.length) {
    const lt = html.indexOf("<", i)
    if (lt === -1) return null
    const gt = html.indexOf(">", lt)
    if (gt === -1) return null
    const tag = html.slice(lt, gt + 1)
    if (/^<div[\s>]/i.test(tag)) {
      depth += 1
    } else if (/^<\/div\s*>/i.test(tag)) {
      depth -= 1
      if (depth === 0) return html.slice(start, lt)
    }
    i = gt + 1
  }
  return null
}

function firstCapture(html: string, re: RegExp): string | null {
  const m = re.exec(html)
  return m ? m[1] : null
}

function firstNumber(html: string, re: RegExp): number | null {
  const value = firstCapture(html, re)
  return value === null ? null : Number(value)
}

function parsePost(html: string, id: number): ParsedPost {
  const userBlock = /<span class="tbdrank[^"]*">([\s\S]*?)<\/span>/.exec(html)
  return {
    id,
    user_name: userBlock ? extractText(userBlock[1]) : null,
    user_id: firstNumber(html, /account-details\.php\?id=(\d+)/),
    created_at:
      firstCapture(html, /data-tooltip="(\d{4}-\d{2}-\d{2} \d{2}:\d{2} (?:AM|PM))"/) ?? "",
    vote_count: firstNumber(html, /id="likesfor\d+">(\d+)<\/span>/) ?? 0,
    content: extractText(
      stripQuotedContent(extractFirstElement(html, /<div class="post-body"[^>]*>/) ?? ""),
    ),
  }
}

/**
 * Parses a forum topic page (`forums.php?action=viewtopic&topicid=...`).
 *
 * The first post container is the topic's main post; the rest are comments.
 * Pass `includeMainPost: false` for pages after the first so every post on
 * the page is treated as a comment.
 */
export function parseForumTopicPage(
  html: string,
  options: { includeMainPost?: boolean } = {},
): ParsedTopicPage {
  const includeMainPost = options.includeMainPost ?? true

  const titleMatch =
    /class="frtt margin-b-20 forum-page-title">\s*<h6>([\s\S]*?)<\/h6>/.exec(html)
  const totalPages = parsePaginationTotalPages(html)

  const starts: Array<{ start: number; end: number; id: number }> = []
  const postStartRe = /<div class="col s12[^"]*"[^>]*id="post(\d+)"/g
  let match: RegExpExecArray | null
  while ((match = postStartRe.exec(html)) !== null) {
    starts.push({ start: match.index, end: match.index + match[0].length, id: Number(match[1]) })
  }

  const posts: ParsedPost[] = []
  for (let i = 0; i < starts.length; i++) {
    const chunkEnd = i + 1 < starts.length ? starts[i + 1].start : html.length
    posts.push(parsePost(html.slice(starts[i].end, chunkEnd), starts[i].id))
  }

  const [mainPost, ...comments] = posts
  return {
    title: titleMatch ? extractText(titleMatch[1]) : null,
    totalPages,
    mainPost: includeMainPost ? mainPost ?? null : null,
    comments: includeMainPost ? comments : posts,
  }
}

/** Parses the rows of the ajax search fragment returned by `ajsearch.php`. */
export function parseForumSearch(html: string): SearchResult[] {
  const results: SearchResult[] = []
  const rowRe = /<tr>([\s\S]*?)<\/tr>/g
  let rowMatch: RegExpExecArray | null
  while ((rowMatch = rowRe.exec(html)) !== null) {
    const row = rowMatch[1]
    const link = /<a href="forums\.php\?action=viewtopic&topicid=(\d+)"[^>]*>([\s\S]*?)<\/a>/.exec(
      row,
    )
    if (!link) continue
    const created = /Created:\s*(\d{4}-\d{2}-\d{2})/.exec(row)
    const replies = /Replies:\s*(\d+)/.exec(row)
    results.push({
      id: Number(link[1]),
      title: extractText(link[2]),
      created_at: created?.[1] ?? "",
      replies_count: replies ? Number(replies[1]) : 0,
    })
  }
  return results
}

/** Returns the highest `title="Page N"` in the pagination block (1 if absent). */
export function parsePaginationTotalPages(html: string): number {
  const pageRe = /title="Page (\d+)"/g
  let max = 1
  let match: RegExpExecArray | null
  while ((match = pageRe.exec(html)) !== null) {
    const page = Number(match[1])
    if (page > max) max = page
  }
  return max
}
