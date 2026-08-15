import { type NextFunction, type Request, type Response } from "express"
import crypto from "node:crypto"
import { ADMIN_API_KEY_HEADER } from "../utils/constants.ts"
/**
 * Requires ADMIN_API_KEY to be sent with every request, either via the
 * `x-admin-api-key` header or an `Authorization: Bearer <key>` header.
 */

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function adminAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const expected = process.env.ADMIN_API_KEY
  if (!expected) {
    res
      .status(500)
      .json({ error: "Server misconfigured: ADMIN_API_KEY is not set" })
    return
  }

  const authHeader = req.header("authorization")
  const provided =
    req.header(ADMIN_API_KEY_HEADER) ??
    (authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined)

  if (!provided || !safeEqual(provided, expected)) {
    res.status(401).json({ error: "Unauthorized" })
    return
  }

  next()
}
