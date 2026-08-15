import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  decodeEntities,
  extractText,
  parseForumSearch,
  parseForumTopicPage,
  parsePaginationTotalPages,
  stripQuotedContent,
} from "../../src/tbd-crawler/forum-parser.ts"

const searchHtml = readFileSync(new URL("../fixtures/forum-search.html", import.meta.url), "utf8")
const topicHtml = readFileSync(
  new URL("../fixtures/single-forum-details-output.html", import.meta.url),
  "utf8",
)

describe("parseForumSearch", () => {
  it("extracts title, created_at, replies_count and id from the results table", () => {
    const results = parseForumSearch(searchHtml)
    expect(results).toHaveLength(3)
    expect(results[0]).toEqual({
      id: 88886,
      title: "𖣘 BLDC ফ্যান ইউজ করলে প্লিজ রিভিউ দেন 𖣘",
      created_at: "2026-04-08",
      replies_count: 9,
    })
    expect(results[1]).toEqual({
      id: 73636,
      title: "Want to know if buying a BLDC fans is worth it",
      created_at: "2025-01-14",
      replies_count: 15,
    })
    expect(results[2]).toEqual({
      id: 61406,
      title: "35W BLDC ceiling fan",
      created_at: "2024-04-17",
      replies_count: 8,
    })
  })

  it("returns an empty array when there are no result rows", () => {
    expect(parseForumSearch("<html><body>no results</body></html>")).toEqual([])
  })
})

describe("parseForumTopicPage", () => {
  it("parses the title and total page count from a real topic page", () => {
    const page = parseForumTopicPage(topicHtml)
    expect(page.title).toBe("Need Real IP Peer!")
    expect(page.totalPages).toBe(522)
  })

  it("parses the main post (first post) fields", () => {
    const page = parseForumTopicPage(topicHtml)
    expect(page.mainPost).not.toBeNull()
    expect(page.mainPost?.id).toBe(204562)
    expect(page.mainPost?.user_name).toBe("Jove")
    expect(page.mainPost?.user_id).toBe(32218)
    expect(page.mainPost?.created_at).toBe("2021-05-31 09:34 PM")
    expect(page.mainPost?.content).toContain("If you're a shared IP user")
  })

  it("parses comments (remaining posts) with user info and vote counts", () => {
    const page = parseForumTopicPage(topicHtml)
    expect(page.comments).toHaveLength(74)
    const first = page.comments[0]
    expect(first.id).toBe(204564)
    expect(first.user_name).toBe("DB_Cooper")
    expect(first.user_id).toBe(104832)
    expect(first.vote_count).toBe(57)
    expect(first.content).toContain(
      "https://www.torrentbd.net/torrents-details.php?id=744975",
    )
    // every post container on the page was parsed (main post + comments)
    expect(page.comments.length + (page.mainPost ? 1 : 0)).toBe(75)
  })

  it("treats every post as a comment when includeMainPost is false", () => {
    const page = parseForumTopicPage(topicHtml, { includeMainPost: false })
    expect(page.mainPost).toBeNull()
    expect(page.comments).toHaveLength(75)
  })

  it("handles pages without any post containers", () => {
    const page = parseForumTopicPage("<html><body><p>nothing here</p></body></html>")
    expect(page.title).toBeNull()
    expect(page.totalPages).toBe(1)
    expect(page.mainPost).toBeNull()
    expect(page.comments).toEqual([])
  })
})

describe("parsePaginationTotalPages", () => {
  it("finds the last page number from a real topic page", () => {
    expect(parsePaginationTotalPages(topicHtml)).toBe(522)
  })

  it("defaults to 1 when there is no pagination", () => {
    expect(parsePaginationTotalPages(searchHtml)).toBe(1)
    expect(parsePaginationTotalPages("<div></div>")).toBe(1)
  })
})

describe("text helpers", () => {
  it("decodeEntities handles named, decimal and hex entities", () => {
    expect(decodeEntities("a&amp;b &#039;c&#39; &#x1F50D;")).toBe("a&b 'c' 🔍")
  })

  it("extractText strips tags and keeps line breaks", () => {
    expect(extractText("<p>Hello <b>world</b></p><br/> second line")).toBe(
      "Hello world\nsecond line",
    )
    expect(extractText("  <span class=\"tbdrank elite\">Jove <img src='x.png'></span>  ")).toBe(
      "Jove",
    )
  })
})

describe("stripQuotedContent", () => {
  it("removes [quote] BBCode with and without an author", () => {
    expect(stripQuotedContent('[quote="Jove"]original text[/quote]my reply')).toBe(
      "my reply",
    )
    expect(stripQuotedContent("[quote]original text[/quote]my reply")).toBe(
      "my reply",
    )
  })

  it("removes <blockquote> elements", () => {
    expect(
      stripQuotedContent("my reply <blockquote>quoted text</blockquote> and more"),
    ).toBe("my reply  and more")
  })

  it("removes elements whose class contains quote", () => {
    expect(
      stripQuotedContent(
        'my reply <div class="quote">quoted text</div> and more',
      ),
    ).toBe("my reply  and more")
    expect(
      stripQuotedContent('<span class="bb-quote">quoted</span>reply'),
    ).toBe("reply")
  })

  it("keeps the quoted text only when it is the actual content", () => {
    expect(stripQuotedContent("no quote here")).toBe("no quote here")
  })
})

describe("parseForumTopicPage with quotes", () => {
  it("drops quoted text from comment content, keeping only the reply", () => {
    const html = `
      <div class="col s12 " id="post100">
        <div class="col s12 post-body container">
          <div class="post-body" style="margin-top: 5px;">
            my reply [quote="Jove"]original text[/quote]
          </div>
        </div>
      </div>
      <div class="col s12 " id="post101">
        <div class="col s12 post-body container">
          <div class="post-body" style="margin-top: 5px;">
            <blockquote>quoted text</blockquote>second reply
          </div>
        </div>
      </div>
    `
    const page = parseForumTopicPage(html, { includeMainPost: false })
    expect(page.comments).toHaveLength(2)
    expect(page.comments[0].content).toBe("my reply")
    expect(page.comments[1].content).toBe("second reply")
  })
})
