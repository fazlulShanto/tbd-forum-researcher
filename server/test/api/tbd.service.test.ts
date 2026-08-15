import { describe, expect, it, vi } from "vitest"
import { TbdForumService, resolveTbdCookies } from "../../src/api/tbd.service.ts"
import { TbdHttpClient } from "../../src/tbd-crawler/TbdHttpClient.ts"
import type { TbdHttpRequest } from "../../src/tbd-crawler/types.ts"
import { USER_COKKIE } from "../../src/utils/constants.ts"

const searchHtml = `<table class="media-table forum-table">
  <tr>
    <td>
      <a href="forums.php?action=viewtopic&topicid=88886" target="_blank">BLDC fan review</a>
      <div style="font-size: .9em; margin: 6px auto;">
        <span class="mr-10">Created: 2026-04-08</span>
        <span class="mr-10">Replies: 9</span>
      </div>
    </td>
  </tr>
</table>`

const topicHtml = `
  <div class="frtt margin-b-20 forum-page-title"><h6>Test topic</h6></div>
  <div class="col s12 " style="margin-bottom: 5px;" id="post1">
    <div class="post-container z-depth-1">
      <p class="posted-on">
        <span class="tooltipped" data-tooltip="2021-05-31 09:34 PM" data-position="right">Posted 5y 2mo ago</span>
        <span class="like-dislike right"><a class="likebtn"><i class="material-icons">thumb_up</i> <span id="likesfor1">10</span></a></span>
      </p>
      <div class="col l2 m3 posted-by hide-on-small-only">
        <span class='dl-sc-trg fx ' data-type='user' data-tid='7' data-props='forum'>
          <a href="https://www.torrentbd.net/account-details.php?id=7"><span class="tbdrank elite">Alice</span></a>
        </span>
      </div>
      <div class="col s12 post-body container"><div class="post-body" style="margin-top: 5px;">Hello world</div></div>
    </div>
  </div>`

function makeTransport() {
  const request = vi.fn(async (_req: TbdHttpRequest) => ({ data: searchHtml }))
  return { transport: { request }, request }
}

describe("resolveTbdCookies", () => {
  it("prefers TBD_COOKIES from the environment", () => {
    process.env.TBD_COOKIES = "session=env-cookie"
    expect(resolveTbdCookies()).toBe("session=env-cookie")
    delete process.env.TBD_COOKIES
  })

  it("falls back to USER_COKKIE from constants", () => {
    delete process.env.TBD_COOKIES
    expect(resolveTbdCookies()).toBe(USER_COKKIE)
  })
})

describe("TbdForumService", () => {
  it("forwards the search query and page", async () => {
    const { transport, request } = makeTransport()
    const service = new TbdForumService(new TbdHttpClient({ http: transport }))

    const results = await service.searchForumPosts({ query: "bldc", page: 2 })

    expect(results).toHaveLength(1)
    expect(results[0]).toEqual({
      id: 88886,
      title: "BLDC fan review",
      created_at: "2026-04-08",
      replies_count: 9,
    })
    const httpRequest = request.mock.calls[0][0]
    expect((httpRequest.body as URLSearchParams).get("kuddus_searchkey")).toBe("bldc")
    expect((httpRequest.body as URLSearchParams).get("page")).toBe("2")
  })

  it("defaults the search page to 1", async () => {
    const { transport, request } = makeTransport()
    const service = new TbdForumService(new TbdHttpClient({ http: transport }))

    await service.searchForumPosts({ query: "bldc" })

    expect((request.mock.calls[0][0].body as URLSearchParams).get("page")).toBe("1")
  })

  it("forwards per-request cookies to the crawler as the cookie header", async () => {
    const { transport, request } = makeTransport()
    const service = new TbdForumService(new TbdHttpClient({ http: transport }))

    await service.searchForumPosts({ query: "bldc" }, "session=from-user; user=42")

    expect(request.mock.calls[0][0].headers?.cookie).toBe(
      "session=from-user; user=42",
    )
  })

  it("forwards topicId, page and allPages to the topic endpoint", async () => {
    const { transport, request } = makeTransport()
    const service = new TbdForumService(new TbdHttpClient({ http: transport }))

    const details = await service.getForumPostDetails({
      topicId: "24659",
      page: 3,
      allPages: false,
    })

    const httpRequest = request.mock.calls[0][0]
    expect(httpRequest.method).toBe("GET")
    expect(httpRequest.params).toEqual({ action: "viewtopic", topicid: "24659", page: "3" })
    expect(details.id).toBe(24659)
  })

  it("fetches all pages by default when allPages is undefined", async () => {
    const service = new TbdForumService(
      new TbdHttpClient({
        http: { request: vi.fn(async () => ({ data: topicHtml })) },
      }),
    )

    const details = await service.getForumPostDetails({ topicId: 123 })

    expect(details.title).toBe("Test topic")
    expect(details.user_name).toBe("Alice")
    expect(details.post_content).toBe("Hello world")
    expect(details.comments).toEqual([])
    expect(details.replies_count).toBe(0)
  })
})
