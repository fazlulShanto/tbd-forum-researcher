import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express"
import fs from "node:fs"
import path from "node:path"
import { adminAuth } from "./middlewares.ts"
import cors from "cors"
import { TBD_COOKIES_HEADER } from "../utils/constants.ts"
import { TbdForumService, type TbdForumServiceLike } from "./tbd.service.ts"

class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export interface AppOptions {
  /** Injectable for tests; defaults to a service backed by TBD_COOKIES/USER_COOKIE. */
  tbdService?: TbdForumServiceLike
  /**
   * Directory of the built React app (must contain index.html). When set, the
   * API also serves the frontend. Defaults to CLIENT_DIST_DIR or the standard
   * locations next to the server package (../client/dist, ../dist).
   * Pass null to disable static serving even when a directory is present.
   */
  clientDistDir?: string | null
}

/**
 * Decodes the optional `x-tbd-cookies` header (base64-encoded session cookies
 * sent by the web client). Returns:
 * - `undefined` when the header is absent (fall back to env/config cookies)
 * - the decoded cookie string when valid
 * - `null` when the header is present but not valid base64
 */
export function decodeTbdCookiesHeader(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined
  const compact = value.replace(/\s+/g, "")
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) return null
  try {
    const decoded = Buffer.from(compact, "base64").toString("utf8")
    if (!decoded.trim()) return null
    // Strict check: only accept input that was actually base64-encoded text.
    if (Buffer.from(decoded, "utf8").toString("base64") !== compact) return null
    return decoded
  } catch {
    return null
  }
}

/**
 * Locates the built React app to serve. Checks, in order:
 *   1. CLIENT_DIST_DIR
 *   2. <repo>/client/dist (Docker layout)
 *   3. <repo>/dist (local layout: vite outputs to the repo root)
 * Returns null when none of them contains an index.html.
 */
function resolveClientDistDir(): string | null {
  // This file lives at <server>/src/api (dev) or <server>/dist/api (compiled).
  const serverPackageRoot = path.resolve(import.meta.dirname, "..", "..")
  const candidates = [
    process.env.CLIENT_DIST_DIR,
    path.resolve(serverPackageRoot, "..", "client", "dist"),
    path.resolve(serverPackageRoot, "..", "dist"),
  ].filter((p): p is string => Boolean(p))

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "index.html"))) return candidate
  }
  return null
}

function parsePositiveInt(value: unknown): number | null {
  if (typeof value !== "string" || value.trim() === "") return null
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : null
}

function parseBoolean(value: unknown): boolean | null {
  if (typeof value !== "string") return null
  if (value === "true" || value === "1") return true
  if (value === "false" || value === "0") return false
  return null
}

export function createApp(options: AppOptions = {}): express.Express {
  const app = express()
  const tbdService = options.tbdService ?? new TbdForumService()

  app.disable("x-powered-by")
  app.use(cors())
  app.use(express.json())

  // Serve the built React app. Mounted before adminAuth so the public site and
  // its assets are reachable without an admin key; /api and /health stay behind
  // auth and keep their JSON responses.
  const clientDistDir = options.clientDistDir ?? resolveClientDistDir()
  if (clientDistDir) {
    app.use(express.static(clientDistDir))
    app.use((req, res, next) => {
      if (
        (req.method === "GET" || req.method === "HEAD") &&
        !req.path.startsWith("/api") &&
        req.path !== "/health"
      ) {
        res.sendFile(path.join(clientDistDir, "index.html"))
        return
      }
      next()
    })
  }

  app.use(adminAuth)

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() })
  })

  const requestCookies = (req: Request): string | undefined => {
    const cookies = decodeTbdCookiesHeader(req.header(TBD_COOKIES_HEADER))
    if (cookies === null) {
      throw new HttpError(400, "Invalid cookies: x-tbd-cookies must be base64-encoded")
    }
    return cookies
  }

  app.get("/api/forums/search", async (req, res) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : ""
    if (!query) {
      res.status(400).json({ error: "Missing required query parameter: q" })
      return
    }

    const page = parsePositiveInt(req.query.page)
    if (req.query.page !== undefined && page === null) {
      res
        .status(400)
        .json({ error: "Invalid 'page': must be a positive integer" })
      return
    }

    const cookies = requestCookies(req)
    const results = await tbdService.searchForumPosts(
      { query, page: page ?? undefined },
      ...(cookies === undefined ? [] : [cookies]),
    )
    res.json(results)
  })

  app.get("/api/forums/topics/:topicId", async (req, res) => {
    const { topicId } = req.params
    if (!/^\d+$/.test(topicId)) {
      res
        .status(400)
        .json({ error: "Invalid topicId: must be a positive integer" })
      return
    }

    const page = parsePositiveInt(req.query.page)
    if (req.query.page !== undefined && page === null) {
      res
        .status(400)
        .json({ error: "Invalid 'page': must be a positive integer" })
      return
    }

    const allPages = parseBoolean(req.query.allPages)
    if (req.query.allPages !== undefined && allPages === null) {
      res
        .status(400)
        .json({ error: "Invalid 'allPages': must be true or false" })
      return
    }      const cookies = requestCookies(req)
      const details = await tbdService.getForumPostDetails(
        {
          topicId,
          page: page ?? undefined,
          allPages: allPages ?? undefined,
        },
        ...(cookies === undefined ? [] : [cookies]),
      )
      res.json(details)
  })

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" })
  })

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    console.error(err)
    res.status(500).json({ error: "Internal server error" })
  })

  return app
}
