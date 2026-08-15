import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { TbdHttpClient } from "../../src/tbd-crawler/TbdHttpClient.ts"
import type { TbdHttpRequest } from "../../src/tbd-crawler/types.ts"

const searchHtml = readFileSync(new URL("../fixtures/forum-search.html", import.meta.url), "utf8")

function createTransport(handler: (request: TbdHttpRequest) => string | Promise<string>) {
  const request = vi.fn(async (req: TbdHttpRequest) => ({ data: await handler(req) }))
  return { request }
}

function post(id: number, userName: string, userId: number, votes: number, content: string) {
  return `
    <div class="col s12 " style="margin-bottom: 5px;" id="post${id}">
      <div class="post-container z-depth-1">
        <p class="posted-on">
          <span class="tooltipped" data-tooltip="2021-05-31 09:34 PM" data-delay="50" data-position="right">Posted 5y 2mo ago</span>
          <span class="like-dislike right">
            <a onclick="takeRating(${id})" class="likebtn tooltipped forum-rating">
              <i class="material-icons">thumb_up</i> <span id="likesfor${id}">${votes}</span>
            </a>
          </span>
        </p>
        <div class="row">
          <div class="col l2 m3 posted-by hide-on-small-only">
            <span class='dl-sc-trg fx ' data-type='user' data-tid='${userId}' data-props='forum'>
              <a href="https://www.torrentbd.net/account-details.php?id=${userId}">
                <span class="tbdrank elite">${userName}</span>
              </a>
            </span>
          </div>
          <div class="col l10 m9 s12">
            <div class="col s12 post-body container">
              <div class="post-body" style="margin-top: 5px;">${content}</div>
            </div>
          </div>
        </div>
      </div>
    </div>`
}

function topicPage(title: string, pageNumber: number, totalPages: number, postsHtml: string) {
  const pageLinks = Array.from({ length: totalPages }, (_, i) => {
    const n = i + 1
    const active = n === pageNumber ? "active" : ""
    return `<li class="paginator ${active}"><a class="waves-effect" href="/forums.php?action=viewtopic&amp;topicid=123&amp;page=${n}" title="Page ${n}">${n}</a></li>`
  }).join("")
  return `
    <div class="frtt margin-b-20 forum-page-title">
      <h6>${title}</h6>
    </div>
    <div class="row">
      <div class="col s12 pagination-block pb1"><ul class="pagination-new">${pageLinks}</ul></div>
    </div>
    ${postsHtml}`
}

describe("TbdHttpClient.searchForumPosts", () => {
  it("posts to ajsearch.php with the right body, headers and cookies, and maps rows to JSON", async () => {
    const transport = createTransport(() => searchHtml)
    const client = new TbdHttpClient({ cookies: "session=abc", http: transport })

    const results = await client.searchForumPosts({ query: "bldc" })

    expect(results).toHaveLength(3)
    expect(results[0]).toEqual({
      id: 88886,
      title: "𖣘 BLDC ফ্যান ইউজ করলে প্লিজ রিভিউ দেন 𖣘",
      created_at: "2026-04-08",
      replies_count: 9,
    })

    expect(transport.request).toHaveBeenCalledTimes(1)
    const request = transport.request.mock.calls[0][0]
    expect(request.method).toBe("POST")
    expect(request.url).toBe("https://www.torrentbd.net/ajsearch.php")

    const body = request.body as URLSearchParams
    expect(body.get("kuddus_searchkey")).toBe("bldc")
    expect(body.get("kuddus_searchtype")).toBe("forums")
    expect(body.get("page")).toBe("1")

    expect(request.headers?.cookie).toBe("session=abc")
    expect(request.headers?.["x-requested-with"]).toBe("XMLHttpRequest")
    expect(request.headers?.["content-type"]).toBe(
      "application/x-www-form-urlencoded; charset=UTF-8",
    )
  })

  it("forwards the requested search page", async () => {
    const transport = createTransport(() => searchHtml)
    const client = new TbdHttpClient({ http: transport })

    await client.searchForumPosts({ query: "bldc", page: 2 })

    const request = transport.request.mock.calls[0][0]
    expect((request.body as URLSearchParams).get("page")).toBe("2")
  })

  it("uses a custom baseUrl", async () => {
    const transport = createTransport(() => searchHtml)
    const client = new TbdHttpClient({ http: transport, baseUrl: "http://localhost:8080/" })

    await client.searchForumPosts({ query: "x" })

    expect(transport.request.mock.calls[0][0].url).toBe("http://localhost:8080/ajsearch.php")
  })

  it("propagates transport errors", async () => {
    const transport = createTransport(() => {
      throw new Error("network down")
    })
    const client = new TbdHttpClient({ http: transport })

    await expect(client.searchForumPosts({ query: "bldc" })).rejects.toThrow("network down")
  })

  it("uses per-request cookies instead of the constructor cookies", async () => {
    const transport = createTransport(() => searchHtml)
    const client = new TbdHttpClient({ cookies: "constructor=cookie", http: transport })

    await client.searchForumPosts({ query: "bldc" }, "per=request")

    expect(transport.request.mock.calls[0][0].headers?.cookie).toBe("per=request")
  })
})

describe("TbdHttpClient.getForumPostDetails", () => {
  it("returns topic metadata, main post and comments for a single page", async () => {
    const html = topicPage(
      "Synthetic topic",
      1,
      1,
      post(101, "Alice", 1001, 10, "First post content") +
        post(102, "Bob", 1002, 5, "A reply content"),
    )
    const transport = createTransport(() => html)
    const client = new TbdHttpClient({ http: transport })

    const details = await client.getForumPostDetails(123)

    expect(transport.request).toHaveBeenCalledTimes(1)
    expect(details).toEqual({
      title: "Synthetic topic",
      user_name: "Alice",
      user_id: 1001,
      created_at: "2021-05-31 09:34 PM",
      replies_count: 1,
      id: 123,
      total_pages: 1,
      post_content: "First post content",
      comments: [
        {
          user_name: "Bob",
          user_id: 1002,
          comment_id: 102,
          content: "A reply content",
          vote_count: 5,
        },
      ],
    })
  })

  it("fetches every comment page and merges the comments", async () => {
    const page1Html = topicPage(
      "Multi page",
      1,
      2,
      post(101, "Alice", 1001, 10, "First") + post(102, "Bob", 1002, 5, "Reply one"),
    )
    const page2Html = topicPage(
      "Multi page",
      2,
      2,
      post(201, "Carol", 1003, 2, "Reply two") + post(202, "Dave", 1004, 0, "Reply three"),
    )
    const transport = createTransport((request) =>
      request.params?.page === "2" ? page2Html : page1Html,
    )
    const client = new TbdHttpClient({ http: transport })

    const details = await client.getForumPostDetails(123)

    expect(transport.request).toHaveBeenCalledTimes(2)
    expect(details.replies_count).toBe(3)
    expect(details.comments.map((comment) => comment.comment_id)).toEqual([102, 201, 202])
    expect(details.user_name).toBe("Alice")

    const secondRequest = transport.request.mock.calls[1][0]
    expect(secondRequest.method).toBe("GET")
    expect(secondRequest.url).toBe("https://www.torrentbd.net/forums.php")
    expect(secondRequest.params).toEqual({ action: "viewtopic", topicid: "123", page: "2" })
  })

  it("fetches only the requested page when { page } is provided", async () => {
    const page1Html = topicPage("T", 1, 3, post(101, "Alice", 1, 1, "A"))
    const page2Html = topicPage("T", 2, 3, post(201, "Bob", 2, 1, "B"))
    const transport = createTransport((request) =>
      request.params?.page === "2" ? page2Html : page1Html,
    )
    const client = new TbdHttpClient({ http: transport })

    const details = await client.getForumPostDetails(123, { page: 2 })

    expect(transport.request).toHaveBeenCalledTimes(1)
    expect(details.comments).toHaveLength(1)
    expect(details.comments[0].comment_id).toBe(201)
    expect(details.user_name).toBeNull()
    expect(details.user_id).toBeNull()
    expect(details.replies_count).toBe(1)
  })

  it("skips remaining pages when { allPages: false }", async () => {
    const page1Html = topicPage("T", 1, 4, post(101, "Alice", 1, 1, "A") + post(102, "Bob", 2, 1, "B"))
    const transport = createTransport(() => page1Html)
    const client = new TbdHttpClient({ http: transport })

    const details = await client.getForumPostDetails(123, { allPages: false })

    expect(transport.request).toHaveBeenCalledTimes(1)
    expect(details.comments).toHaveLength(1)
    expect(details.replies_count).toBe(1)
  })

  it("sends browser-like headers including the session cookie", async () => {
    const html = topicPage("T", 1, 1, post(1, "A", 1, 1, "x"))
    const transport = createTransport(() => html)
    const client = new TbdHttpClient({ cookies: "a=1; b=2", http: transport })

    await client.getForumPostDetails(9)

    const request = transport.request.mock.calls[0][0]
    expect(request.headers?.cookie).toBe("a=1; b=2")
    expect(request.headers?.accept).toContain("text/html")
    expect(request.headers?.referer).toBe("https://www.torrentbd.net/forums.php")
  })

  it("applies per-request cookies to every page it fetches", async () => {
    const page1Html = topicPage(
      "Multi page",
      1,
      2,
      post(101, "Alice", 1001, 10, "First"),
    )
    const page2Html = topicPage(
      "Multi page",
      2,
      2,
      post(201, "Carol", 1003, 2, "Reply two"),
    )
    const transport = createTransport((request) =>
      request.params?.page === "2" ? page2Html : page1Html,
    )
    const client = new TbdHttpClient({ http: transport })

    await client.getForumPostDetails(123, {}, "session=override")

    expect(transport.request).toHaveBeenCalledTimes(2)
    for (const call of transport.request.mock.calls) {
      expect(call[0].headers?.cookie).toBe("session=override")
    }
  })

  it("limits parallel page fetches to the configured concurrency", async () => {
    let active = 0
    let maxActive = 0
    const pageHtml = (page: number) =>
      topicPage("T", page, 6, post(1000 + page, `User${page}`, page, 1, `C${page}`))
    const transport = createTransport(async (request) => {
      active += 1
      maxActive = Math.max(maxActive, active)
      await new Promise((resolve) => setTimeout(resolve, 1))
      active -= 1
      return pageHtml(Number(request.params?.page))
    })
    const client = new TbdHttpClient({ http: transport, concurrency: 2 })

    const details = await client.getForumPostDetails(123)

    expect(maxActive).toBeLessThanOrEqual(2)
    expect(transport.request).toHaveBeenCalledTimes(6)
    expect(details.comments).toHaveLength(5)
    expect(details.replies_count).toBe(5)
  })
})
