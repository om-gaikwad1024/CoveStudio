// GET /api/films — the films document the site shows (the home page's cards and
// the Work page), as last saved from the admin panel.
//
// Answers { ok: true, doc } — doc is null until the first save, and the site
// then keeps the list it was built with (content/site.ts). Vercel's edge
// keeps a copy for 15 s (browsers keep none), so a save shows on the site
// within seconds while a busy day still costs only a few reads from storage.

import { authFrom, readDoc, storeKind } from "./_store.js"

export default async function handler(req, res) {
  res.setHeader("content-type", "application/json; charset=utf-8")
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405
    res.setHeader("allow", "GET")
    return res.end(JSON.stringify({ ok: false, error: "method" }))
  }
  if (!storeKind()) {
    res.setHeader("cache-control", "public, max-age=0, must-revalidate")
    res.setHeader("vercel-cdn-cache-control", "max-age=300")
    return res.end(JSON.stringify({ ok: true, doc: null }))
  }
  try {
    const doc = await readDoc(authFrom(req))
    // Vercel's edge keeps it briefly; browsers always ask again (never an older list)
    res.setHeader("vercel-cdn-cache-control", "max-age=15, stale-while-revalidate=600")
    res.setHeader("cache-control", "public, max-age=0, must-revalidate")
    res.end(JSON.stringify({ ok: true, doc }))
  } catch (err) {
    console.error("films: read failed", err)
    res.statusCode = 503
    res.setHeader("cache-control", "no-store")
    res.end(JSON.stringify({ ok: false, error: "store" }))
  }
}
