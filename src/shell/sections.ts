// Behaviour for the content sections shared by the home and inner pages.

import gsap from "gsap"
import type Lenis from "lenis"

const fine = () => matchMedia("(hover: hover) and (pointer: fine)").matches

/**
 * Services index. Rows open and close their panel (one tap on a phone). With
 * a mouse, a picture of the service follows the pointer over the list,
 * leaning with its movement, and cross-fades as you move between rows.
 */
export function initServices(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>(".svc").forEach((sec) => {
    const rows = Array.from(sec.querySelectorAll<HTMLButtonElement>(".svc__row"))
    rows.forEach((row) => {
      const panel = document.getElementById(row.getAttribute("aria-controls") || "")
      if (!panel) return
      row.addEventListener("click", () => {
        const open = row.getAttribute("aria-expanded") === "true"
        row.setAttribute("aria-expanded", String(!open))
        row.closest(".svc__item")?.classList.toggle("is-open", !open)
        gsap.killTweensOf(panel)
        if (open) {
          gsap.to(panel, { height: 0, duration: 0.55, ease: "power3.inOut", onComplete: () => void ((panel.hidden = true), (panel.style.height = "")) })
        } else {
          panel.hidden = false
          gsap.fromTo(panel, { height: 0 }, { height: panel.scrollHeight, duration: 0.65, ease: "power3.inOut", onComplete: () => void (panel.style.height = "") })
        }
      })
    })
    if (sec.classList.contains("svc--full")) {
      rows.forEach((r) => r.closest(".svc__item")?.classList.add("is-open"))
      return
    }

    // the picture that follows the pointer
    const float = sec.querySelector<HTMLElement>(".svc__float")
    if (!float || !fine()) return
    const imgs = Array.from(float.querySelectorAll("img"))
    let front = 0
    let current = ""
    const pos = { x: 0, y: 0, tx: 0, ty: 0, rot: 0, on: 0, ton: 0 }
    const list = sec.querySelector<HTMLElement>(".svc__list")!
    const show = (src: string) => {
      if (src === current) return
      current = src
      front = 1 - front
      imgs[front].src = src
      imgs[front].classList.add("is-front")
      imgs[1 - front].classList.remove("is-front")
    }
    list.addEventListener("pointermove", (e) => {
      const r = sec.getBoundingClientRect()
      pos.tx = e.clientX - r.left
      pos.ty = e.clientY - r.top
      const row = (e.target as Element).closest<HTMLElement>(".svc__row")
      const item = row?.closest(".svc__item")
      pos.ton = row && !item?.classList.contains("is-open") ? 1 : 0
      if (row) show(row.dataset.img || "")
    })
    list.addEventListener("pointerleave", () => (pos.ton = 0))
    let first = true
    gsap.ticker.add((_t, dms) => {
      if (pos.on < 0.001 && pos.ton === 0) {
        if (float.style.opacity !== "0") float.style.opacity = "0"
        first = true
        return
      }
      const dt = Math.min(dms / 1000, 0.05)
      if (first) {
        pos.x = pos.tx
        pos.y = pos.ty
        first = false
      }
      const k = 1 - Math.exp(-dt * 10)
      const vx = (pos.tx - pos.x) * k
      pos.x += vx
      pos.y += (pos.ty - pos.y) * k
      pos.rot += (Math.max(-12, Math.min(12, vx * 0.6)) - pos.rot) * (1 - Math.exp(-dt * 8))
      pos.on += (pos.ton - pos.on) * (1 - Math.exp(-dt * 12))
      float.style.opacity = pos.on.toFixed(3)
      float.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${pos.rot.toFixed(2)}deg) scale(${(0.7 + 0.3 * pos.on).toFixed(3)})`
    })
  })
}

/** The manifesto: its words light up one after another as it scrolls through the screen. */
export function initManifesto(root: ParentNode = document) {
  const sec = root.querySelector<HTMLElement>("[data-manifesto]")
  if (!sec) return
  const bits = Array.from(sec.querySelectorAll<HTMLElement>(".mf__w, .mf__pic"))
  let lit = -1
  gsap.ticker.add(() => {
    const r = sec.getBoundingClientRect()
    const H = window.innerHeight
    if (r.bottom < 0 || r.top > H) return
    // from the section's top at 80% of the screen to its bottom at 60%
    const p = Math.min(1, Math.max(0, (H * 0.8 - r.top) / (r.height + H * 0.2)))
    const n = Math.round(p * bits.length * 1.15)
    if (n === lit) return
    lit = n
    bits.forEach((b, i) => b.classList.toggle("is-lit", i < n))
  })
}

/** The industries band: drifts on its own, runs faster with the scroll and turns with its direction. */
export function initMarquee(lenis: Lenis | null, root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>("[data-marquee]").forEach((track) => {
    const row = track.firstElementChild as HTMLElement | null
    if (!row) return
    let x = 0
    let dir = -1
    let on = false
    new IntersectionObserver((e) => (on = e[0].isIntersecting)).observe(track)
    gsap.ticker.add((_t, dms) => {
      if (!on) return
      const dt = Math.min(dms / 1000, 0.05)
      const v = lenis ? lenis.velocity : 0
      if (Math.abs(v) > 0.5) dir = v > 0 ? -1 : 1
      x += dir * (60 + Math.min(900, Math.abs(v) * 45)) * dt
      const w = row.scrollWidth / 2
      if (w > 0) {
        if (x <= -w) x += w
        if (x > 0) x -= w
      }
      row.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`
    })
  })
}

/** The process: a line fills down the steps as they scroll by, lighting each one it reaches. */
export function initProcess(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>("[data-process]").forEach((sec) => {
    const body = sec.querySelector<HTMLElement>(".proc__body")
    const fill = sec.querySelector<HTMLElement>(".proc__fill")
    const steps = Array.from(sec.querySelectorAll<HTMLElement>(".proc__step"))
    if (!body || !fill) return
    let last = -1
    gsap.ticker.add(() => {
      const r = body.getBoundingClientRect()
      const H = window.innerHeight
      if (r.bottom < -H * 0.2 || r.top > H * 1.2) return
      const p = Math.min(1, Math.max(0, (H * 0.6 - r.top) / r.height))
      if (Math.abs(p - last) < 0.001) return
      last = p
      fill.style.transform = `scaleY(${p.toFixed(4)})`
      const lineY = r.top + p * r.height
      steps.forEach((s) => s.classList.toggle("is-on", s.getBoundingClientRect().top < lineY + 8))
    })
  })
}

/** Quotes, when there is more than one: previous / next, and on their own every 7 s. */
export function initQuotes(root: ParentNode = document) {
  const sec = root.querySelector<HTMLElement>("[data-quotes]")
  if (!sec) return
  const qs = Array.from(sec.querySelectorAll<HTMLElement>("[data-quote]"))
  if (qs.length < 2) return
  let i = 0
  const go = (d: number) => {
    qs[i].classList.remove("is-on")
    i = (i + d + qs.length) % qs.length
    qs[i].classList.add("is-on")
  }
  sec.querySelectorAll<HTMLButtonElement>("[data-q]").forEach((b) => b.addEventListener("click", () => go(parseInt(b.dataset.q || "1"))))
  setInterval(() => {
    if (!document.hidden) go(1)
  }, 7000)
}
