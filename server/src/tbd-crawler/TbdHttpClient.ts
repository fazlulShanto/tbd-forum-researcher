import axios from "axios"
import type {
  ForumPostDetails,
  GetForumPostDetailsOptions,
  SearchForumPostsOptions,
  SearchResult,
  TbdHttp,
  TbdHttpClientOptions,
  TbdHttpRequest,
} from "./types.ts"
import type { ParsedPost } from "./forum-parser.ts"
import { parseForumSearch, parseForumTopicPage } from "./forum-parser.ts"

const DEFAULT_BASE_URL = "https://www.torrentbd.net"

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36"

const defaultHttp: TbdHttp = {
  async request(request: TbdHttpRequest) {
    if (request.method === "POST") {
      return axios.post(request.url, request.body, {
        params: request.params,
        headers: request.headers,
      })
    }
    return axios.get(request.url, {
      params: request.params,
      headers: request.headers,
    })
  },
}

/**
 * Client for the torrentbd.net forum. Returns parsed JSON:
 *
 * - `searchForumPosts` -> `SearchResult[]`
 * - `getForumPostDetails` -> `ForumPostDetails` (all comment pages by default)
 *
 * The site requires session cookies from a logged-in browser; pass them in the
 * constructor options.
 */
export class TbdHttpClient {
  private readonly cookies: string
  private readonly baseUrl: string
  private readonly concurrency: number
  private readonly http: TbdHttp

  constructor(options: TbdHttpClientOptions = {}) {
    this.cookies = options.cookies ?? ""
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "")
    this.concurrency = Math.max(1, options.concurrency ?? 5)
    this.http = options.http ?? defaultHttp
  }

  async searchForumPosts(
    options: SearchForumPostsOptions,
    cookies?: string,
  ): Promise<SearchResult[]> {
    const body = new URLSearchParams({
      page: String(options.page ?? 1),
      kuddus_searchkey: options.query,
      kuddus_searchtype: "forums",
      "searchParams[sortBy]": "",
      "searchParams[secondary_filters_extended]": "",
    })
    const response = await this.http.request({
      method: "POST",
      url: `${this.baseUrl}/ajsearch.php`,
      body,
      headers: this.searchHeaders(cookies),
    })
    return parseForumSearch(response.data)
  }

  async getForumPostDetails(
    topicId: number | string,
    options: GetForumPostDetailsOptions = {},
    cookies?: string,
  ): Promise<ForumPostDetails> {
    const startPage = options.page ?? 1
    const firstHtml = await this.fetchTopicPageHtml(topicId, startPage, cookies)
    const parsed = parseForumTopicPage(firstHtml, { includeMainPost: startPage === 1 })

    let comments: ParsedPost[] = parsed.comments
    const fetchAllPages =
      options.page === undefined && options.allPages !== false && parsed.totalPages > startPage
    if (fetchAllPages) {
      const remainingHtml = await this.fetchTopicPagesHtml(
        topicId,
        startPage + 1,
        parsed.totalPages,
        cookies,
      )
      for (const html of remainingHtml) {
        comments = comments.concat(parseForumTopicPage(html, { includeMainPost: false }).comments)
      }
    }

    return {
      title: parsed.title ?? "",
      user_name: parsed.mainPost?.user_name ?? null,
      user_id: parsed.mainPost?.user_id ?? null,
      created_at: parsed.mainPost?.created_at ?? "",
      replies_count: comments.length,
      id: Number(topicId),
      total_pages: parsed.totalPages,
      post_content: parsed.mainPost?.content ?? "",
      comments: comments.map((post) => ({
        user_name: post.user_name,
        user_id: post.user_id,
        comment_id: post.id,
        content: post.content,
        vote_count: post.vote_count,
      })),
    }
  }

  private async fetchTopicPageHtml(
    topicId: number | string,
    page: number,
    cookies?: string,
  ): Promise<string> {
    const response = await this.http.request({
      method: "GET",
      url: `${this.baseUrl}/forums.php`,
      params: { action: "viewtopic", topicid: String(topicId), page: String(page) },
      headers: this.topicHeaders(cookies),
    })
    return response.data
  }

  private async fetchTopicPagesHtml(
    topicId: number | string,
    from: number,
    to: number,
    cookies?: string,
  ): Promise<string[]> {
    const pages: number[] = []
    for (let page = from; page <= to; page++) pages.push(page)

    const results = new Array<string>(pages.length)
    let cursor = 0
    const worker = async (): Promise<void> => {
      while (cursor < pages.length) {
        const index = cursor
        cursor += 1
        results[index] = await this.fetchTopicPageHtml(topicId, pages[index], cookies)
      }
    }

    const workerCount = Math.min(this.concurrency, pages.length)
    await Promise.all(Array.from({ length: workerCount }, () => worker()))
    return results
  }

  private searchHeaders(cookies?: string): Record<string, string> {
    return {
      ...this.commonHeaders(cookies),
      accept: "*/*",
      "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "x-requested-with": "XMLHttpRequest",
    }
  }

  private topicHeaders(cookies?: string): Record<string, string> {
    return {
      ...this.commonHeaders(cookies),
      accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
      "sec-fetch-dest": "document",
      "sec-fetch-mode": "navigate",
      "sec-fetch-user": "?1",
      "upgrade-insecure-requests": "1",
    }
  }

  private commonHeaders(cookies?: string): Record<string, string> {
    const cookieHeader = cookies ?? this.cookies
    return {
      "accept-language": "en-US,en;q=0.9,bn;q=0.8,zh-CN;q=0.7,zh;q=0.6",
      "cache-control": "no-cache",
      pragma: "no-cache",
      referer: `${this.baseUrl}/forums.php`,
      "sec-ch-ua": '"Not=A?Brand";v="99", "Google Chrome";v="151", "Chromium";v="151"',
      "user-agent": USER_AGENT,
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
    }
  }
}
