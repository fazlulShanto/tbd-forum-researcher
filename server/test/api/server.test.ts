import type { AddressInfo } from "node:net"
import type { Express } from "express"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createApp } from "../../src/api/server.ts"
import type {
  SearchForumQuery,
  TbdForumServiceLike,
  TopicDetailsQuery,
} from "../../src/api/tbd.service.ts"
import type { ForumPostDetails, SearchResult } from "../../src/tbd-crawler/types.ts"

const API_KEY = "test-admin-key"

function startApp(app: Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      const address = server.address() as AddressInfo
      resolve({
        baseUrl: `http://127.0.0.1:${address.port}`,
        close: () => new Promise((res) => server.close(() => res(undefined))),
      })
    })
  })
}

describe("createApp forum endpoints", () => {
  let baseUrl: string
  let close: () => Promise<void>
  let searchMock: ReturnType<typeof vi.fn<(query: SearchForumQuery) => Promise<SearchResult[]>>>
  let detailsMock: ReturnType<typeof vi.fn<(query: TopicDetailsQuery) => Promise<ForumPostDetails>>>
  let service: TbdForumServiceLike

  beforeEach(async () => {
    process.env.ADMIN_API_KEY = API_KEY
    searchMock = vi.fn<(query: SearchForumQuery) => Promise<SearchResult[]>>()
    detailsMock = vi.fn<(query: TopicDetailsQuery) => Promise<ForumPostDetails>>()
    service = { searchForumPosts: searchMock, getForumPostDetails: detailsMock }
    const started = await startApp(createApp({ tbdService: service }))
    baseUrl = started.baseUrl
    close = started.close
  })

  afterEach(async () => {
    await close()
    delete process.env.ADMIN_API_KEY
  })

  async function get(path: string, withAuth = true): Promise<Response> {
    return fetch(`${baseUrl}${path}`, {
      headers: withAuth ? { "x-admin-api-key": API_KEY } : {},
    })
  }

  it("requires the admin key (401 without it)", async () => {
    const response = await get("/api/forums/search?q=bldc", false)
    expect(response.status).toBe(401)
    expect(searchMock).not.toHaveBeenCalled()
  })

  it("GET /api/forums/search returns the search results as JSON", async () => {
    const results = [
      { id: 88886, title: "BLDC fan review", created_at: "2026-04-08", replies_count: 9 },
    ]
    searchMock.mockResolvedValue(results)

    const response = await get("/api/forums/search?q=bldc&page=2")

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(results)
    expect(searchMock).toHaveBeenCalledWith({ query: "bldc", page: 2 })
  })

  it("defaults the search page when not provided", async () => {
    searchMock.mockResolvedValue([])

    await get("/api/forums/search?q=bldc")

    expect(searchMock).toHaveBeenCalledWith({ query: "bldc", page: undefined })
  })

  it("rejects a search without q", async () => {
    const response = await get("/api/forums/search")
    expect(response.status).toBe(400)
    expect(searchMock).not.toHaveBeenCalled()
  })

  it("rejects an invalid search page", async () => {
    const response = await get("/api/forums/search?q=bldc&page=abc")
    expect(response.status).toBe(400)
    expect(searchMock).not.toHaveBeenCalled()
  })

  it("GET /api/forums/topics/:topicId returns topic details", async () => {
    const details = {
      id: 24659,
      title: "Need Real IP Peer!",
      user_name: "Jove",
      user_id: 32218,
      created_at: "2021-05-31 09:34 PM",
      replies_count: 1,
      total_pages: 522,
      post_content: "hello",
      comments: [
        {
          user_name: "Bob",
          user_id: 1,
          comment_id: 2,
          content: "hi",
          vote_count: 3,
        },
      ],
    }
    detailsMock.mockResolvedValue(details)

    const response = await get("/api/forums/topics/24659?page=3&allPages=false")

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(details)
    expect(detailsMock).toHaveBeenCalledWith({
      topicId: "24659",
      page: 3,
      allPages: false,
    })
  })

  it("defaults topic query params", async () => {
    detailsMock.mockResolvedValue({
      id: 24659,
      title: "T",
      user_name: null,
      user_id: null,
      created_at: "",
      replies_count: 0,
      total_pages: 1,
      post_content: "",
      comments: [],
    })

    await get("/api/forums/topics/24659")

    expect(detailsMock).toHaveBeenCalledWith({
      topicId: "24659",
      page: undefined,
      allPages: undefined,
    })
  })

  it("rejects a non-numeric topicId", async () => {
    const response = await get("/api/forums/topics/not-a-number")
    expect(response.status).toBe(400)
    expect(detailsMock).not.toHaveBeenCalled()
  })

  it("rejects an invalid allPages value", async () => {
    const response = await get("/api/forums/topics/24659?allPages=yes")
    expect(response.status).toBe(400)
    expect(detailsMock).not.toHaveBeenCalled()
  })

  it("returns 500 when the crawler fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    searchMock.mockRejectedValue(new Error("network down"))

    const response = await get("/api/forums/search?q=bldc")

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: "Internal server error" })
  })

  it("returns 404 for unknown routes", async () => {
    const response = await get("/api/nope")
    expect(response.status).toBe(404)
  })

  it("GET /health still works", async () => {
    const response = await get("/health")
    expect(response.status).toBe(200)
    const body = (await response.json()) as { status: string }
    expect(body.status).toBe("ok")
  })

  it("decodes base64 session cookies from x-tbd-cookies and passes them to the service", async () => {
    searchMock.mockResolvedValue([])
    const base64Cookies = Buffer.from("session=abc; user=1", "utf8").toString("base64")

    const response = await fetch(`${baseUrl}/api/forums/search?q=bldc`, {
      headers: {
        "x-admin-api-key": API_KEY,
        "x-tbd-cookies": base64Cookies,
      },
    })

    expect(response.status).toBe(200)
    expect(searchMock).toHaveBeenCalledWith(
      { query: "bldc", page: undefined },
      "session=abc; user=1",
    )
  })

  it("rejects a malformed x-tbd-cookies header with 400", async () => {
    const response = await fetch(`${baseUrl}/api/forums/search?q=bldc`, {
      headers: {
        "x-admin-api-key": API_KEY,
        "x-tbd-cookies": "not-base64!!!",
      },
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: expect.stringContaining("cookies") })
    expect(searchMock).not.toHaveBeenCalled()
  })
})
