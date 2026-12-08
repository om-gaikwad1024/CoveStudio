// Things arrive as they come into view, with the site's one camera: out of a
// little depth below (a touch smaller and lower), then in place.
//   [data-reveal]          the element rises in (site.css: .is-in)
//   [data-reveal="words"]  each word rises in after the one before
//   [data-count="33"]      the number counts up once it is seen
//   [data-parallax="0.12"] the element drifts against the scroll (fraction of its offset)

import gsap from "gsap"

export function initReveals(root: ParentNode = document) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const el = e.target as HTMLElement
        el.classList.add("is-in")
        io.unobserve(el)
        el.querySelectorAll<HTMLElement>("[data-count]").forEach(count)
        if (el.hasAttribute("data-count")) count(el)
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  )
  root.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => io.observe(el))
  // counters outside a revealed block
  root.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
    if (!el.closest("[data-reveal]")) io.observe(el)
  })
}

function count(el: HTMLElement) {
  if (el.dataset.counted) return
  el.dataset.counted = "1"
  const to = parseFloat(el.dataset.count || "0")
  const o = { v: 0 }
  gsap.to(o, {
    v: to,
    duration: 1.6,
    ease: "power3.out",
    onUpdate: () => void (el.textContent = String(Math.round(o.v))),
  })
}

/** Parallax for [data-parallax] elements: only those on screen are measured and moved. */
export function initParallax(root: ParentNode = document) {
  const els = Array.from(root.querySelectorAll<HTMLElement>("[data-parallax]"))
  if (!els.length) return
  const on = new Set<HTMLElement>()
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => (e.isIntersecting ? on.add(e.target as HTMLElement) : on.delete(e.target as HTMLElement))),
    { rootMargin: "20% 0px 20% 0px" },
  )
  els.forEach((el) => io.observe(el))
  const last = new WeakMap<HTMLElement, string>()
  gsap.ticker.add(() => {
    if (!on.size) return
    const H = window.innerHeight
    // reads first, then writes
    const moves: [HTMLElement, number][] = []
    on.forEach((el) => {
      const r = el.getBoundingClientRect()
      const k = parseFloat(el.dataset.parallax || "0.1")
      moves.push([el, (r.top + r.height / 2 - H / 2) * -k])
    })
    for (const [el, y] of moves) {
      const t = `translate3d(0, ${y.toFixed(1)}px, 0)`
      if (last.get(el) !== t) {
        last.set(el, t)
        el.style.transform = t
      }
    }
  })
}
