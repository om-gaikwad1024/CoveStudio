// The films document and the rules every save must pass. The site (cards and
// the Work page) and the admin panel read the same shape; see
// src/site/films.ts for the browser's copy of these rules.
//
// {
//   rev: 3,                       // goes up by one with every save
//   cards: [Film × 5],            // the home page's five cards
//   work:  [Film × 0..60],        // the Work page, in order
// }
// Film: { id, url, title, client, category, year, shape: "tall" | "wide", thumb }
//   thumb: ""  → YouTube's own thumbnail
//          "/img/stills/still-03.webp" → one of the site's stills
//          an uploaded image's address (see _store.js)

import { isOurUpload } from "./_store.js"

export const CATEGORIES = ["Campaign", "Brand", "Reels", "Social", "Web"]
export const STILLS = Array.from({ length: 10 }, (_, i) => `/img/stills/still-${String(i + 1).padStart(2, "0")}.webp`)
export const MAX_WORK = 60

/** The YouTube video id in any of its link forms, or "". */
export function ytId(url) {
  if (!url) return ""
  const m =
    String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/) ||
    String(url).match(/^([\w-]{11})$/)
  return m ? m[1] : ""
}

const text = (s, max) =>
  String(s ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)

class Invalid extends Error {}
export const isInvalid = (e) => e instanceof Invalid

function film(f, where) {
  if (!f || typeof f !== "object") throw new Invalid(`${where}: not a film`)
  const id = text(f.id, 40)
  if (!/^[a-z0-9-]{1,40}$/.test(id)) throw new Invalid(`${where}: bad id`)
  const rawUrl = text(f.url, 300)
  const yt = ytId(rawUrl)
  if (rawUrl && !yt) throw new Invalid(`${where}: that isn't a YouTube link`)
  const category = CATEGORIES.includes(f.category) ? f.category : CATEGORIES[0]
  const shape = f.shape === "wide" ? "wide" : "tall"
  const thumb = typeof f.thumb === "string" ? f.thumb : ""
  if (thumb && !STILLS.includes(thumb) && !isOurUpload(thumb)) throw new Invalid(`${where}: unknown thumbnail`)
  return {
    id,
    // kept in one plain form
    url: yt ? (shape === "tall" ? `https://youtube.com/shorts/${yt}` : `https://youtu.be/${yt}`) : "",
    title: text(f.title, 90),
    client: text(f.client, 60),
    category,
    year: text(f.year, 12),
    shape,
    thumb,
  }
}

/** a clean copy of a document sent by the admin panel, or throws */
export function cleanDoc(d) {
  if (!d || typeof d !== "object") throw new Invalid("no document")
  if (!Array.isArray(d.cards) || d.cards.length !== 5) throw new Invalid("there must be exactly five cards")
  if (!Array.isArray(d.work)) throw new Invalid("no work list")
  if (d.work.length > MAX_WORK) throw new Invalid(`at most ${MAX_WORK} videos on the Work page`)
  const cards = d.cards.map((f, i) => film(f, `card ${i + 1}`))
  const work = d.work.map((f, i) => film(f, `video ${i + 1}`))
  const ids = new Set()
  for (const f of [...cards, ...work]) {
    if (ids.has(f.id)) throw new Invalid("two films share an id")
    ids.add(f.id)
  }
  return { rev: 0, cards, work }
}

/** every uploaded thumbnail a document uses */
export const uploadsIn = (doc) => [...(doc?.cards || []), ...(doc?.work || [])].map((f) => f.thumb).filter((t) => t && isOurUpload(t))
