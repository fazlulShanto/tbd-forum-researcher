// Typed client for the server's TBD forum endpoints.
// JSON shapes mirror server/src/tbd-crawler/types.ts.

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

const ADMIN_API_KEY_STORAGE_KEY = "tbd.adminApiKey"

export function getAdminApiKey(): string {
  try {
    return (
      localStorage.getItem(ADMIN_API_KEY_STORAGE_KEY) ??
      import.meta.env.VITE_ADMIN_API_KEY ??
      ""
    )
  } catch {
    return import.meta.env.VITE_ADMIN_API_KEY ?? ""
  }
}

export function setAdminApiKey(key: string): void {
  try {
    if (key) {
      localStorage.setItem(ADMIN_API_KEY_STORAGE_KEY, key)
    } else {
      localStorage.removeItem(ADMIN_API_KEY_STORAGE_KEY)
    }
  } catch {
    // storage unavailable; the request will simply go out without a key
  }
}

async function request<T>(path: string): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" }
  const apiKey = getAdminApiKey()
  if (apiKey) headers["x-admin-api-key"] = apiKey

  const response = await fetch(path, { headers })
  if (!response.ok) {
    let message = `Request failed with status ${response.status}`
    try {
      const body = (await response.json()) as { error?: string }
      if (body.error) message = body.error
    } catch {
      // non-JSON error body, keep the generic message
    }
    throw new Error(message)
  }
  return (await response.json()) as T
}

export function searchForumPosts(query: string, page = 1): Promise<SearchResult[]> {
  return request(`/api/forums/search?q=${encodeURIComponent(query)}&page=${page}`)
}

export interface GetForumPostDetailsOptions {
  page?: number
  allPages?: boolean
}

export function getForumPostDetails(
  topicId: number | string,
  options: GetForumPostDetailsOptions = {},
): Promise<ForumPostDetails> {
  const params = new URLSearchParams()
  if (options.page !== undefined) params.set("page", String(options.page))
  if (options.allPages !== undefined) params.set("allPages", String(options.allPages))
  const query = params.toString()
  return request(`/api/forums/topics/${topicId}${query ? `?${query}` : ""}`)
}
