// Page transitions, with the hero turn's curtain (the soft black → green → lime
// ellipse). Leaving: the curtain rises from below like a hill and covers the
// page, then the next page loads. Arriving: the next page starts covered (an
// inline script marks it before the first paint, see ARRIVE_SCRIPT) and the
// curtain lifts off it like the turn's front, its middle hanging lowest.
//
// Left alone: modifier-clicks, new tabs, downloads, other sites, links to the
// page you are on (and its #hashes), and files.

import gsap from "gsap"

const KEY = "cove:pt"

export interface Transitions {
  /** Lifts the curtain off a page reached through a transition (resolves at once otherwise). */
  arrive(): Promise<void>
  /** Shows how much of the page has loaded while the curtain is down (0..1), or null to hide it. */
  progress(p: number | null): void
  /** Covers the page and goes to `href`. */
  leave(href: string): void
  /** true while this page was reached through a transition and is still covered */
  readonly covered: boolean
}

export function initTransitions(): Transitions {
  const html = document.documentElement
  const pt = document.querySelector<HTMLElement>(".pt")
  const cur = pt?.querySelector<HTMLElement>(".pt__curtain") ?? null
  const pct = pt?.querySelector<HTMLElement>(".pt__pct") ?? null
  let leaving = false

  const half = () => (cur ? cur.offsetHeight / 2 : innerHeight)

  function leave(href: string) {
    if (!pt || !cur) {
      location.assign(href)
      return
    }
    if (leaving) return
    leaving = true
    try {
      sessionStorage.setItem(KEY, "1")
    } catch {
      /* private mode: the next page simply appears */
    }
    pt.classList.add("is-on")
    gsap.fromTo(
      cur,
      { y: innerHeight / 2 + half() },
      { y: 0, duration: 0.85, ease: "power3.inOut", onComplete: () => location.assign(href) },
    )
  }

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
    if (!a) return
    if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return
    const url = new URL(a.href, location.href)
    if (url.origin !== location.origin) return
    if (url.protocol !== "http:" && url.protocol !== "https:") return
    const here = location.pathname.replace(/\/(index\.html)?$/, "") || "/"
    const there = url.pathname.replace(/\/(index\.html)?$/, "") || "/"
    if (here === there && url.search === location.search) return // this page (or one of its #hashes)
    if (/\.[a-z0-9]+$/i.test(url.pathname) && !/\.html$/i.test(url.pathname)) return // a file
    e.preventDefault()
    leave(url.href)
  })

  // pages in the back / forward cache come back as they were left: uncover them
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return
    leaving = false
    try {
      sessionStorage.removeItem(KEY)
    } catch {}
    html.classList.remove("pt-arrive")
    pt?.classList.remove("is-on", "is-loading")
    if (cur) gsap.set(cur, { y: 0 })
  })

  // warm the next page while the pointer is on its link
  const warmed = new Set<string>()
  document.addEventListener(
    "pointerover",
    (e) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!a || a.target === "_blank") return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin || warmed.has(url.pathname) || url.pathname === location.pathname) return
      warmed.add(url.pathname)
      const l = document.createElement("link")
      l.rel = "prefetch"
      l.href = url.pathname
      document.head.appendChild(l)
    },
    { passive: true },
  )

  return {
    get covered() {
      return html.classList.contains("pt-arrive")
    },
    leave,
    progress(p) {
      if (!pt) return
      pt.classList.toggle("is-loading", p !== null)
      if (pct && p !== null) pct.textContent = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`
    },
    arrive() {
      if (!html.classList.contains("pt-arrive") || !pt || !cur) {
        html.classList.remove("pt-arrive")
        return Promise.resolve()
      }
      try {
        sessionStorage.removeItem(KEY)
      } catch {}
      pt.classList.add("is-on")
      pt.classList.remove("is-loading")
      return new Promise<void>((resolve) => {
        gsap.fromTo(
          cur,
          { y: 0 },
          {
            y: -(innerHeight / 2 + half()),
            duration: 1.15,
            ease: "power3.inOut",
            onComplete: () => {
              pt.classList.remove("is-on")
              html.classList.remove("pt-arrive")
              gsap.set(cur, { y: 0 })
              resolve()
            },
          },
        )
      })
    },
  }
}
