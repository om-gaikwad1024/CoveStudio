// Where the films list and uploaded thumbnails live.
//
// On Vercel: a Vercel Blob store connected to the project (Vercel → Storage →
// Create → Blob, public access → Connect). Connecting it sets either
// BLOB_STORE_ID (newer stores: each request then carries a short-lived
// Vercel OIDC token, passed on here) or BLOB_READ_WRITE_TOKEN (older ones).
// Either is all this needs.
//
// While developing (`npm run dev`): a folder on disk, .cove-store/, which the
// dev server serves at /__store/ (see vite.config.ts).
//
// Files starting with "_" in api/ are not routes on Vercel.

import { promises as fs } from "node:fs"
import { join, dirname } from "node:path"

const DOC = "cove/films.json"
const THUMBS = "cove/thumbs/"
const local = () => process.env.COVE_DEV_STORE || ""

/** "blob" on Vercel, "local" in development, "" when nothing is set up */
export function storeKind() {
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return "blob"
  if (local()) return "local"
  return ""
}

/**
 * The store's credentials for this request: the OIDC token Vercel sends with
 * every request to a function, with the store's id. (Older stores use
 * BLOB_READ_WRITE_TOKEN, which the library reads by itself.)
 */
export function authFrom(req) {
  const oidcToken = String(req?.headers?.["x-vercel-oidc-token"] || "").trim()
  const storeId = String(process.env.BLOB_STORE_ID || "").trim()
  return oidcToken && storeId ? { oidcToken, storeId } : {}
}

/** an uploaded thumbnail's address is one of ours */
export function isOurUpload(src) {
  if (typeof src !== "string" || src.length > 400) return false
  if (storeKind() === "local") return /^\/__store\/cove\/thumbs\/[\w.-]+$/.test(src)
  try {
    const u = new URL(src)
    return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com") && u.pathname.startsWith("/" + THUMBS)
  } catch {
    return false
  }
}

/** the saved films document, or null before the first save */
export async function readDoc(auth = {}) {
  if (storeKind() === "local") {
    try {
      return JSON.parse(await fs.readFile(join(local(), DOC), "utf8"))
    } catch {
      return null
    }
  }
  const { get } = await import("@vercel/blob")
  // straight from storage, never an older cached copy
  const r = await get(DOC, { access: "public", useCache: false, ...auth })
  if (!r || r.statusCode !== 200 || !r.stream) return null
  const text = await new Response(r.stream).text()
  return JSON.parse(text)
}

export async function writeDoc(doc, auth = {}) {
  const body = JSON.stringify(doc)
  if (storeKind() === "local") {
    const f = join(local(), DOC)
    await fs.mkdir(dirname(f), { recursive: true })
    await fs.writeFile(f, body)
    return
  }
  const { put } = await import("@vercel/blob")
  await put(DOC, body, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
    ...auth,
  })
}

/** stores an image and answers its public address */
export async function putThumb(bytes, ext, type, auth = {}) {
  const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${ext}`
  if (storeKind() === "local") {
    const f = join(local(), THUMBS, name)
    await fs.mkdir(dirname(f), { recursive: true })
    await fs.writeFile(f, bytes)
    return `/__store/${THUMBS}${name}`
  }
  const { put } = await import("@vercel/blob")
  const r = await put(THUMBS + name, bytes, { access: "public", addRandomSuffix: false, contentType: type, cacheControlMaxAge: 31536000, ...auth })
  return r.url
}

/**
 * Removes uploaded thumbnails no film uses any more. Uploads younger than an
 * hour are kept: they may belong to an edit that isn't saved yet.
 */
export async function sweepThumbs(used, auth = {}) {
  const keep = new Set(used)
  const hour = Date.now() - 60 * 60 * 1000
  if (storeKind() === "local") {
    const dir = join(local(), THUMBS)
    let names = []
    try {
      names = await fs.readdir(dir)
    } catch {
      return
    }
    for (const n of names) {
      const src = `/__store/${THUMBS}${n}`
      const st = await fs.stat(join(dir, n)).catch(() => null)
      if (st && !keep.has(src) && st.mtimeMs < hour) await fs.unlink(join(dir, n)).catch(() => {})
    }
    return
  }
  const { list, del } = await import("@vercel/blob")
  let cursor
  const gone = []
  do {
    const r = await list({ prefix: THUMBS, cursor, limit: 1000, ...auth })
    for (const b of r.blobs) if (!keep.has(b.url) && new Date(b.uploadedAt).getTime() < hour) gone.push(b.url)
    cursor = r.hasMore ? r.cursor : undefined
  } while (cursor)
  if (gone.length) await del(gone, auth)
}
