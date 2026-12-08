// Films: the home page's five cards and the Work page's bento grid, drawn from
// one document. At build time the pages are drawn from content/site.ts; in
// the browser the live document (saved from the admin panel, served by
// /api/films) replaces them. The same functions draw both, so the two never
// differ. The rules mirror api/_films.js, which has the final say.

import { site, type Film } from "../../content/site"
import { ICONS, pixelSvg } from "../work/icons"

export type { Film }

export interface FilmsDoc {
  rev: number
  cards: Film[]
  work: Film[]
}

export const CATEGORIES: Film["category"][] = ["Campaign", "Brand", "Reels", "Social", "Web"]
/** the stills offered as thumbnails in the admin panel */
export const STILLS = Array.from({ length: 10 }, (_, i) => `/img/stills/still-${String(i + 1).padStart(2, "0")}.webp`)

export const esc = (s: string | number) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
const two = (n: number) => String(n).padStart(2, "0")

/** The YouTube video id in any of its link forms, or "". */
export function ytId(url: string): string {
  if (!url) return ""
  const m =
    url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/) ||
    url.match(/^([\w-]{11})$/)
  return m ? m[1] : ""
}

/** the list the site was built with */
export const seedDoc = (): FilmsDoc => ({
  rev: 0,
  cards: site.films.cards.map((f) => ({ ...f })),
  work: site.films.work.map((f) => ({ ...f })),
})

/**
 * A film's picture: its chosen still or upload, else YouTube's own (the
 * upright frame for a Short, the widest for a video), with a fallback for
 * videos that don't have that size.
 */
export function thumbFor(f: Film, upright: boolean): { src: string; fallback: string } {
  if (f.thumb) return { src: f.thumb, fallback: "" }
  const id = ytId(f.url)
  if (!id) return { src: STILLS[0], fallback: "" }
  const hq = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
  return upright && f.shape === "tall" ? { src: `https://i.ytimg.com/vi/${id}/oar2.jpg`, fallback: hq } : { src: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, fallback: hq }
}

const fb = (t: { fallback: string }) => (t.fallback ? ` data-fallback="${esc(t.fallback)}"` : "")

/** one of the home page's cards (see work/cardFilms.ts for its film) */
export function cardHTML(f: Film): string {
  const id = ytId(f.url)
  const t = thumbFor(f, true)
  const sound = id
    ? `<button class="card__sound is-muted" type="button" aria-pressed="false" aria-label="Turn sound on: ${esc(f.title)}"><span class="card__sound-ico"></span><span class="card__sound-t">Sound</span></button>`
    : ""
  const meta = [f.client, f.year].filter(Boolean).join(" — ")
  return `<div class="card" data-title="${esc(f.title)}"${id ? ` data-youtube="${esc(id)}"` : ""}><img class="card__img" src="${esc(t.src)}"${fb(t)} alt="" width="1080" height="1920" loading="lazy" decoding="async" draggable="false" />${sound}<span class="card__meta"><span class="card__t">${esc(f.title)}</span>${meta ? `<span class="card__c">${esc(meta)}</span>` : ""}</span></div>`
}

/** one tile of the Work page's bento grid; it plays its film in place when pressed */
export function tileHTML(f: Film, i: number): string {
  const id = ytId(f.url)
  const t = thumbFor(f, true)
  const w = site.workPage
  const play = id
    ? `<button class="proj__play" type="button" data-yt="${esc(id)}" data-title="${esc(f.title)}" aria-label="Play ${esc(f.title)}"><span class="proj__watch">${pixelSvg(ICONS.play, "pxi")}<span>${esc(w.watch)}</span></span></button>`
    : ""
  return `<li class="proj proj--${f.shape}${id ? " has-film" : ""}" data-category="${esc(f.category)}" data-reveal style="--d:${i % 3}">
          <figure class="media proj__media"><img src="${esc(t.src)}"${fb(t)} alt="" width="${f.shape === "tall" ? 1080 : 1280}" height="${f.shape === "tall" ? 1920 : 720}" loading="lazy" decoding="async" /></figure>
          ${play}
          <div class="proj__meta">
            <span class="proj__n">(${two(i + 1)})</span>
            <span class="proj__t">${esc(f.title)}</span>
            <span class="proj__c">${esc([f.client, f.category, f.year].filter(Boolean).join(" · "))}</span>
          </div>
        </li>`
}

/** the Work page's filters: All, then each category in use, with counts */
export function filtersHTML(work: Film[]): string {
  const w = site.workPage
  const cats = CATEGORIES.filter((c) => work.some((f) => f.category === c))
  return [`<button class="chip is-on" type="button" data-filter="*" aria-pressed="true">${esc(w.allFilter)} <sup>${work.length}</sup></button>`]
    .concat(cats.map((c) => `<button class="chip" type="button" data-filter="${esc(c)}" aria-pressed="false">${esc(c)} <sup>${work.filter((f) => f.category === c).length}</sup></button>`))
    .join("")
}

export const countText = (n: number) => `(${two(n)})`

/** a document from the network, if it looks right (the server has checked it properly) */
export function asDoc(v: unknown): FilmsDoc | null {
  const d = v as FilmsDoc
  if (!d || typeof d !== "object" || !Array.isArray(d.cards) || !Array.isArray(d.work) || d.cards.length !== 5) return null
  const ok = (f: Film) => f && typeof f.id === "string" && typeof f.url === "string" && typeof f.title === "string" && typeof f.thumb === "string"
  return d.cards.every(ok) && d.work.every(ok) ? d : null
}

/** The live document, or null (not saved yet, offline, or slower than `wait` ms). */
export async function loadLive(wait = 2500): Promise<FilmsDoc | null> {
  try {
    const ctl = new AbortController()
    const to = setTimeout(() => ctl.abort(), wait)
    const r = await fetch("/api/films", { signal: ctl.signal, cache: "no-cache", headers: { accept: "application/json" } })
    clearTimeout(to)
    if (!r.ok) return null
    const j = await r.json()
    return asDoc(j?.doc)
  } catch {
    return null
  }
}
