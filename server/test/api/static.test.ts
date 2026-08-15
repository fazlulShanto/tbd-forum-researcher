import type { AddressInfo } from "node:net"
import type { Express } from "express"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { createApp } from "../../src/api/server.ts"
import type { TbdForumServiceLike } from "../../src/api/tbd.service.ts"

const API_KEY = "test-admin-key"

const stubService: TbdForumServiceLike = {
  searchForumPosts: async () => [],
  getForumPostDetails: async () => {
    throw new Error("not exercised by these tests")
  },
}

describe("createApp static serving", () => {
  let baseUrl: string
  let close: () => Promise<void>
  let distDir: string

  beforeEach(async () => {
    process.env.ADMIN_API_KEY = API_KEY

    // Build a fake client dist so tests don't need a real vite build.
    distDir = fs.mkdtempSync(path.join(os.tmpdir(), "client-dist-"))
    fs.writeFileSync(path.join(distDir, "index.html"), "<!doctype html><title>app</title>")
    fs.mkdirSync(path.join(distDir, "assets"))
    fs.writeFileSync(path.join(distDir, "assets", "app.js"), "console.log(1)")

    const app: Express = createApp({ tbdService: stubService, clientDistDir: distDir })
    const server = await new Promise<ReturnType<Express["listen"]>>((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s))
    })
    const address = server.address() as AddressInfo
    baseUrl = `http://127.0.0.1:${address.port}`
    close = () => new Promise((res) => server.close(() => res(undefined)))
  })

  afterEach(async () => {
    await close()
    fs.rmSync(distDir, { recursive: true, force: true })
    delete process.env.ADMIN_API_KEY
  })

  async function get(pathname: string, withAuth = true): Promise<Response> {
    return fetch(`${baseUrl}${pathname}`, {
      headers: withAuth ? { "x-admin-api-key": API_KEY } : {},
    })
  }

  it("serves index.html at / without an admin key", async () => {
    const response = await get("/", false)
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<!doctype html>")
  })

  it("falls back to index.html for unknown client-side routes", async () => {
    const response = await get("/topics/123", false)
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<title>app</title>")
  })

  it("serves static assets", async () => {
    const response = await get("/assets/app.js", false)
    expect(response.status).toBe(200)
    expect(await response.text()).toBe("console.log(1)")
  })

  it("keeps /api routes JSON (404, not index.html)", async () => {
    const response = await get("/api/nope", false)
    expect(response.status).toBe(401)
  })

  it("keeps /api routes authenticated and JSON with a key", async () => {
    const response = await get("/api/nope", true)
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: "Not found" })
  })

  it("still serves /health with a key", async () => {
    const response = await get("/health", true)
    expect(response.status).toBe(200)
    const body = (await response.json()) as { status: string }
    expect(body.status).toBe("ok")
  })
})
