// /api/admin — the admin panel's endpoint (a Vercel serverless function).
//
// Set in Vercel → Project → Settings → Environment Variables:
//   ADMIN_PASSWORD   the admin panel's password (long; a phrase of 4+ words is good)
// and connect a Blob store to the project (see _store.js). Without both the
// panel answers "not set up yet"; if the store can't be reached it answers
// "store" (see the function's logs in Vercel for why).
//
// POST JSON { action, ... }:
//   login  { password }      → sets the session cookie (30 days)
//   logout                   → clears it
//   load                     → { doc } the saved document (null before the first save)
//   save   { doc, rev }      → { doc } saved; 409 if it changed elsewhere since `rev`
//   upload { data }          → { url } a thumbnail (data: URL, JPEG/PNG/WebP, ≤ 1.5 MB)
//   lookup { url }           → { title, author } from YouTube for a pasted link
//
// Defences: the session is an HttpOnly, SameSite=Strict cookie signed with a
// key derived from the password (changing the password signs everyone out);
// password checks are constant-time and rate-limited; only this site may
// call it; every save is validated (see _films.js); uploads are checked by
// their bytes, not their name.

import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import { cleanDoc, isInvalid, uploadsIn, ytId } from "./_films.js"
import { authFrom, putThumb, readDoc, storeKind, sweepThumbs, writeDoc } from "./_store.js"

const COOKIE = "cove_admin"
const SESSION_S = 30 * 24 * 60 * 60
const MAX_BODY = 2_600_000
const MAX_IMAGE = 1_500_000

const tries = new Map()
let allTries = []

function send(res, status, body, extra = {}) {
  res.statusCode = status
  res.setHeader("content-type", "application/json; charset=utf-8")
  res.setHeader("cache-control", "no-store")
  res.setHeader("x-robots-tag", "noindex")
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v)
  res.end(JSON.stringify(body))
}

const password = () => process.env.ADMIN_PASSWORD || ""
const key = () => createHash("sha256").update(`cove-admin-v1|${password()}`).digest()
const sign = (v) => createHmac("sha256", key()).update(v).digest("base64url")
const sha = (s) => createHash("sha256").update(String(s)).digest()

function sameText(a, b) {
  return timingSafeEqual(sha(a), sha(b))
}

function cookieValue() {
  const exp = String(Math.floor(Date.now() / 1000) + SESSION_S)
  return `${exp}.${sign(exp)}`
}

function cookieHeader(value, maxAge) {
  const secure = storeKind() === "local" ? "" : "; Secure"
  return `${COOKIE}=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`
}

function signedIn(req) {
  const raw = String(req.headers.cookie || "")
    .split(/;\s*/)
    .find((c) => c.startsWith(COOKIE + "="))
  if (!raw) return false
  const [exp, mac] = raw.slice(COOKIE.length + 1).split(".")
  if (!exp || !mac || !/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false
  const want = sign(exp)
  return want.length === mac.length && timingSafeEqual(Buffer.from(want), Buffer.from(mac))
}

/** 8 wrong guesses per address per 15 minutes, and 40 in all, per instance */
function blocked(ip) {
  const now = Date.now()
  const win = 15 * 60 * 1000
  const mine = (tries.get(ip) || []).filter((t) => now - t < win)
  allTries = allTries.filter((t) => now - t < win)
  return mine.length >= 8 || allTries.length >= 40
}
function failed(ip) {
  const now = Date.now()
  tries.set(ip, [...(tries.get(ip) || []), now])
  allTries.push(now)
  if (tries.size > 5000) tries.clear()
}

async function readJson(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body
  if (typeof req.body === "string") return JSON.parse(req.body)
  let raw = ""
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > MAX_BODY) throw new Error("too large")
  }
  return JSON.parse(raw || "{}")
}

/** the image's real type, read from its first bytes */
function sniff(b) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ["jpg", "image/jpeg"]
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ["png", "image/png"]
  if (b.length > 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return ["webp", "image/webp"]
  return null
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("allow", "POST")
    return send(res, 405, { ok: false, error: "method" })
  }
  if (!String(req.headers["content-type"] || "").includes("application/json")) return send(res, 415, { ok: false, error: "type" })
  if (Number(req.headers["content-length"] || 0) > MAX_BODY) return send(res, 413, { ok: false, error: "size" })

  // only this site's own pages may call it
  const origin = String(req.headers.origin || "")
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "")
  let sameHost = false
  try {
    sameHost = !!origin && !!host && new URL(origin).host === host
  } catch {
    sameHost = false
  }
  if (!sameHost) return send(res, 403, { ok: false, error: "origin" })

  if (!password() || !storeKind()) return send(res, 503, { ok: false, error: "unconfigured" })

  let b
  try {
    b = await readJson(req)
  } catch {
    return send(res, 400, { ok: false, error: "json" })
  }
  const action = String(b.action || "")
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?"

  if (action === "login") {
    if (blocked(ip)) return send(res, 429, { ok: false, error: "rate" })
    const given = String(b.password || "").slice(0, 200)
    if (!given || !sameText(given, password())) {
      failed(ip)
      await new Promise((r) => setTimeout(r, 600))
      return send(res, 401, { ok: false, error: "password" })
    }
    return send(res, 200, { ok: true }, { "set-cookie": cookieHeader(cookieValue(), SESSION_S) })
  }
  if (action === "logout") return send(res, 200, { ok: true }, { "set-cookie": cookieHeader("", 0) })

  if (!signedIn(req)) return send(res, 401, { ok: false, error: "session" })

  const auth = authFrom(req)
  try {
    if (action === "load") return send(res, 200, { ok: true, doc: await readDoc(auth) })

    if (action === "save") {
      let doc
      try {
        doc = cleanDoc(b.doc)
      } catch (e) {
        if (isInvalid(e)) return send(res, 422, { ok: false, error: "invalid", message: e.message })
        throw e
      }
      const current = await readDoc(auth)
      const rev = Number(current?.rev || 0)
      if (Number(b.rev || 0) !== rev) return send(res, 409, { ok: false, error: "changed", doc: current })
      doc.rev = rev + 1
      await writeDoc(doc, auth)
      // old uploads nothing uses any more (best effort: a failure never fails the save)
      await sweepThumbs(uploadsIn(doc), auth).catch((e) => console.error("admin: sweep failed", e))
      return send(res, 200, { ok: true, doc })
    }

    if (action === "upload") {
      const m = String(b.data || "").match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/)
      if (!m) return send(res, 422, { ok: false, error: "image" })
      const bytes = Buffer.from(m[1], "base64")
      if (bytes.length > MAX_IMAGE) return send(res, 413, { ok: false, error: "size" })
      const kind = sniff(bytes)
      if (!kind) return send(res, 422, { ok: false, error: "image" })
      const url = await putThumb(bytes, kind[0], kind[1], auth)
      return send(res, 200, { ok: true, url })
    }

    if (action === "lookup") {
      const id = ytId(String(b.url || ""))
      if (!id) return send(res, 422, { ok: false, error: "link" })
      const ctl = new AbortController()
      const to = setTimeout(() => ctl.abort(), 6000)
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: ctl.signal }).catch(() => null)
      clearTimeout(to)
      if (!r || !r.ok) return send(res, 200, { ok: true, found: false })
      const j = await r.json().catch(() => ({}))
      return send(res, 200, { ok: true, found: true, title: String(j.title || "").slice(0, 90), author: String(j.author_name || "").slice(0, 60) })
    }
  } catch (err) {
    console.error("admin:", action, err)
    return send(res, 503, { ok: false, error: "store" })
  }

  return send(res, 400, { ok: false, error: "action" })
}
