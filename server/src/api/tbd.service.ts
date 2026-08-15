import { TbdHttpClient } from "../tbd-crawler/TbdHttpClient.ts"
import type { ForumPostDetails, SearchResult } from "../tbd-crawler/types.ts"

export interface SearchForumQuery {
  query: string
  page?: number
}

export interface TopicDetailsQuery {
  topicId: number | string
  page?: number
  allPages?: boolean
}

/** Minimal surface the API routes need; lets tests inject a fake service. */
export interface TbdForumServiceLike {
  searchForumPosts(query: SearchForumQuery, cookies?: string): Promise<SearchResult[]>
  getForumPostDetails(
    query: TopicDetailsQuery,
    cookies?: string,
  ): Promise<ForumPostDetails>
}

/**
 * Thin wrapper around `TbdHttpClient` used by the API routes.
 *
 * Cookies come from the client's `x-tbd-cookies` header per request, or from
 * `TBD_COOKIES` (env) as the server-side default.
 */
export function resolveTbdCookies(): string {
  return process.env.TBD_COOKIES ?? ""
}

export class TbdForumService implements TbdForumServiceLike {
  private readonly client: TbdHttpClient

  constructor(client?: TbdHttpClient) {
    this.client = client ?? new TbdHttpClient({ cookies: resolveTbdCookies() })
  }

  searchForumPosts(query: SearchForumQuery, cookies?: string): Promise<SearchResult[]> {
    return this.client.searchForumPosts(
      { query: query.query, page: query.page },
      cookies,
    )
  }

  getForumPostDetails(
    query: TopicDetailsQuery,
    cookies?: string,
  ): Promise<ForumPostDetails> {
    return this.client.getForumPostDetails(
      query.topicId,
      { page: query.page, allPages: query.allPages },
      cookies,
    )
  }
}
