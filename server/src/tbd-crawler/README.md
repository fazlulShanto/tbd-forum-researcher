# TBD Forum Crawler

A client for the [torrentbd.net](https://www.torrentbd.net) forum that returns
parsed JSON instead of HTML. It can search forum topics and fetch a topic with
all of its comments (handling pagination).

## Modules

| File                | Responsibility                                            |
| ------------------- | --------------------------------------------------------- |
| `TbdHttpClient.ts`  | HTTP client: builds requests, parses responses, paginates |
| `forum-parser.ts`   | Pure HTML → JSON parsing (no I/O)                         |
| `types.ts`          | Public JSON shapes and client options                     |

`forum-parser.ts` is deliberately free of I/O and HTTP so it can be tested
against saved fixture HTML.

## JSON output

### Search result (`searchForumPosts`)

```jsonc
[
  {
    "title": "𖣘 BLDC ফ্যান ইউজ করলে প্লিজ রিভিউ দেন 𖣘",
    "created_at": "2026-04-08",
    "replies_count": 9,
    "id": 88886
  }
]
```

### Topic details (`getForumPostDetails`)

```jsonc
{
  "title": "Need Real IP Peer!",
  "user_name": "Jove",
  "user_id": 32218,
  "created_at": "2021-05-31 09:34 PM",
  "replies_count": 74,
  "id": 24659,
  "total_pages": 522,
  "post_content": "If you're a shared IP user ...",
  "comments": [
    {
      "user_name": "DB_Cooper",
      "user_id": 104832,
      "comment_id": 204564,
      "content": "Looking for real IP peer/user for this torrent: ...",
      "vote_count": 57
    }
  ]
}
```

Notes on the data:

- `created_at` is kept exactly as the site displays it: `YYYY-MM-DD` in search
  results, `YYYY-MM-DD hh:mm AM/PM` (from the post's `data-tooltip`) in topics.
- `total_pages` is the total comment-page count parsed from the pagination
  block, available on every page fetch (useful for paging UIs).
- `post_content` / `content` are plain text: HTML is stripped, line breaks are
  preserved, and entities (`&amp;`, `&#039;`, …) are decoded.
- Quoted content is removed from `content`/`post_content` (`[quote]` BBCode,
  `<blockquote>`, elements with a `quote` class), so replies don't repeat the
text they quote.
- `user_name` / `user_id` are `null` when the page doesn't expose them (e.g.
  deleted users).

## How the parsing works

### Search

`ajsearch.php` (POST, form-urlencoded) returns an HTML fragment containing a
`table.media-table`. Each `<tr>` is parsed for:

- the topic `id` and `title` from
  `<a href="forums.php?action=viewtopic&topicid=<id>">`,
- `Created: <date>` and `Replies: <n>` from the meta spans.

Search results also paginate via the `page` form field; pass `page` to
`searchForumPosts` to walk result pages.

### Topic pages

`forums.php?action=viewtopic&topicid=<id>&page=<n>` renders one page of posts:

- Every post lives in `<div class="col s12 " ... id="post<postId>">`. The
  parser finds all of these containers and slices the page between them.
- The **first post is the topic's main post** (`post_content`, topic author,
  topic `created_at`); every other post is a `comment`. On pages > 1 all posts
  are comments.
- Per post, the parser extracts:
  - `user_name` / `user_id` from the `account-details.php?id=<uid>` link and
    the `tbdrank` username span,
  - `created_at` from the `posted-on` span's `data-tooltip`,
  - `vote_count` from `#likesfor<postId>`,
  - `content` from the inner `<div class="post-body">` (balanced-tag scan, so
    nested `<div>`s inside a post would not break it).

### Pagination

The topic page has a `ul.pagination-new` block whose links carry
`title="Page <n>"`. The highest `n` is the total page count. The client fetches
every page (concurrency-limited) and merges the comments, so `replies_count`
equals the total number of comments.

## Client usage

```ts
import { TbdHttpClient } from "./TbdHttpClient.ts"

const client = new TbdHttpClient({
  cookies: process.env.TBD_COOKIES, // session cookies from a logged-in browser
})

// Search (array of search results)
const results = await client.searchForumPosts({ query: "bldc", page: 1 })

// Full topic — fetches every comment page by default
const topic = await client.getForumPostDetails(24659)

// Per-request cookies (e.g. from the x-tbd-cookies header) override the
// constructor cookies for that call and every page it fetches
const asUser = await client.searchForumPosts({ query: "bldc" }, "session=abc")

// A single comment page
const page3 = await client.getForumPostDetails(24659, { page: 3 })

// First page only, no follow-up fetches
const page1 = await client.getForumPostDetails(24659, { allPages: false })
```

### Options

| Option        | Default                       | Meaning                                        |
| ------------- | ----------------------------- | ---------------------------------------------- |
| `cookies`     | `""`                          | Session cookies required by the site           |
| `baseUrl`     | `https://www.torrentbd.net`   | Override for tests / mirrors                   |
| `concurrency` | `5`                           | Max parallel page fetches during "all pages"   |
| `http`        | axios adapter                 | Injectable transport (test seam)               |

## Examples and fixtures

- `search-forum-list.ts` / `single-forum-details.ts` are standalone scripts
  that hit the live site and regenerate the fixtures under `test/fixtures/`.
- `test/fixtures/*.html` are saved real responses used by the unit tests, so
  the parser and client are tested against genuine page structure without
  needing network access or live cookies.

## Tests

```bash
pnpm test          # run everything (vitest)
pnpm test -- --reporter=verbose
```

- `test/tbd-crawler/forum-parser.test.ts` — parser against the real fixtures.
- `test/tbd-crawler/TbdHttpClient.test.ts` — client behavior with a fake HTTP
  transport (request shape, headers, multi-page merging, concurrency cap).
- `test/api/tbd.service.test.ts` — service query forwarding + cookie config.
- `test/api/server.test.ts` — the Express routes over real HTTP with a fake
  service (auth, validation, error handling).
