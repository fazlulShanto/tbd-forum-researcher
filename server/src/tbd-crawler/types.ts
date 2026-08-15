export interface SearchForumPostsOptions {
  /** The search keyword. */
  query: string
  /** 1-based search result page (default 1). */
  page?: number
}

export interface SearchResult {
  title: string
  created_at: string
  replies_count: number
  id: number
}

export interface ForumComment {
  user_name: string | null
  user_id: number | null
  comment_id: number
  content: string
  vote_count: number
}

export interface ForumPostDetails {
  title: string
  user_name: string | null
  user_id: number | null
  created_at: string
  replies_count: number
  id: number
  total_pages: number
  post_content: string
  comments: ForumComment[]
}

export interface GetForumPostDetailsOptions {
  /**
   * Fetch only this 1-based page of comments instead of every page.
   * When set, the topic's main post is only included for page 1.
   */
  page?: number
  /**
   * When true (the default) every comment page is fetched and merged, so
   * `replies_count` reflects the whole topic. Ignored when `page` is set.
   */
  allPages?: boolean
}

export interface TbdHttpRequest {
  method: "GET" | "POST"
  url: string
  params?: Record<string, string | number>
  body?: unknown
  headers?: Record<string, string>
}

export interface TbdHttp {
  request(request: TbdHttpRequest): Promise<{ data: string }>
}

export interface TbdHttpClientOptions {
  /** Session cookies required by torrentbd.net (e.g. copied from a logged-in browser). */
  cookies?: string
  /** Base URL, defaults to https://www.torrentbd.net */
  baseUrl?: string
  /** Max parallel page fetches while downloading every comment page (default 5). */
  concurrency?: number
  /** Injectable HTTP transport, mostly useful for tests. */
  http?: TbdHttp
}
