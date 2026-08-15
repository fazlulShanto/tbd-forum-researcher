# Server

Express API with a health check and authenticated endpoints for the
torrentbd.net forum crawler. Every request must be authenticated with an admin
API key.

## Setup

```bash
cp .env.example .env
# set a real ADMIN_API_KEY, e.g. `openssl rand -hex 32`
# optionally set TBD_COOKIES with session cookies from a logged-in torrentbd.net
# browser (otherwise the crawler has no session until cookies are set in the web app)
```

## Run

```bash
pnpm dev        # starts src/index.ts with tsx
pnpm typecheck  # tsc --noEmit
pnpm test       # vitest
```

## Serving the React app

In production the API also serves the built frontend, so one container (or one
port) is enough. The server looks for a built app (a directory containing
`index.html`) in this order:

1. the `CLIENT_DIST_DIR` environment variable
2. `../client/dist` relative to the server package (Docker layout)
3. `../dist` relative to the server package (local layout, vite output)

When found, static files are served publicly and any GET outside `/api` and
`/health` falls back to `index.html` (client-side routing). API endpoints and
`/health` still require the admin key.

## Docker

Build and run the whole app (client + API) in one container from the repo root:

```bash
docker build -t tbd-forum .
docker run --rm -p 3000:3000 -e ADMIN_API_KEY=change-me tbd-forum
```

Or with docker compose (reads `ADMIN_API_KEY`/`TBD_COOKIES` from your `.env`):

```bash
docker compose up -d --build
```

Point the VPS reverse proxy (nginx/caddy) at `http://localhost:3000`.

## API

All endpoints require `x-admin-api-key: <ADMIN_API_KEY>` (or
`Authorization: Bearer <ADMIN_API_KEY>`).

The web client can send its own forum session cookies per request via the
optional `x-tbd-cookies` header (base64-encoded). When present, the crawler
uses them instead of the server-side `TBD_COOKIES`:

```bash
# base64-encode the cookie string, e.g. `document.cookie` from a logged-in browser
COOKIES_B64=$(printf '%s' 'ufp=...; user=...; x_auth=...' | base64 -w0)
curl -H "x-admin-api-key: <ADMIN_API_KEY>" -H "x-tbd-cookies: $COOKIES_B64" \
  "http://localhost:3000/api/forums/search?q=bldc"
```

A malformed base64 header is rejected with `400`.

```bash
# Health check
curl -H "x-admin-api-key: <ADMIN_API_KEY>" http://localhost:3000/health

# Search forum posts -> [{ title, created_at, replies_count, id }]
curl -H "x-admin-api-key: <ADMIN_API_KEY>" \
  "http://localhost:3000/api/forums/search?q=bldc&page=1"

# Topic details with all comment pages by default
# -> { title, user_name, user_id, created_at, replies_count, id, total_pages, post_content, comments }
curl -H "x-admin-api-key: <ADMIN_API_KEY>" \
  "http://localhost:3000/api/forums/topics/24659"

# A single comment page, or page 1 without follow-up fetches
curl -H "x-admin-api-key: <ADMIN_API_KEY>" \
  "http://localhost:3000/api/forums/topics/24659?page=2"
curl -H "x-admin-api-key: <ADMIN_API_KEY>" \
  "http://localhost:3000/api/forums/topics/24659?allPages=false"
```

Validation failures return `400`, missing/invalid keys return `401`, unknown
routes return `404`, and crawler/network failures return `500`.

## Layout

```
src/api/            Express app, auth middleware, TbdForumService
src/tbd-crawler/    TbdHttpClient + HTML parser + types
test/               vitest tests and fixture HTML
```

See [`src/tbd-crawler/README.md`](src/tbd-crawler/README.md) for the crawler's
implementation details, JSON shapes and how the HTML is parsed.
