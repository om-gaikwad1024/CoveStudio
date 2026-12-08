// A page's arrival, with the camera the Works section arrives with: every
// piece on the first screen rises out of the depth below — small, low,
// converging on a point under the screen — and grows into its place. Pieces
// lower on the screen are nearer and come from further, so the screen
// separates in depth as it lands.

import gsap from "gsap"

/** the vanishing point, in screens from the top (as VP_IN in work.ts) */
const VP = 1.9

/** the pieces that arrive: the header's parts and each section's blocks on the first screen */
const PIECES = ".site-header > *, main > section > *, main > .projects-wrap > *, main .projects > .proj"

export function depthIn(delay = 0): Promise<void> {
  const html = document.documentElement
  const W = window.innerWidth
  const H = window.innerHeight
  const vx = W / 2
  const vy = VP * H
  const els = Array.from(document.querySelectorAll<HTMLElement>(PIECES)).filter((el) => {
    if (el.closest(".projects") && !el.classList.contains("proj")) return false
    if (el.classList.contains("projects")) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && r.top < H * 1.05 && r.bottom > 0
  })
  if (!els.length) {
    html.classList.add("is-ready")
    return Promise.resolve()
  }
  // reads first
  const at = els.map((el) => {
    const r = el.getBoundingClientRect()
    return { el, cx: r.left + r.width / 2, cy: Math.min(r.top + r.height / 2, H) }
  })
  at.sort((a, b) => a.cy - b.cy)
  // then the starting places, before the page shows
  const tl = gsap.timeline({ delay })
  at.forEach(({ el, cx, cy }, i) => {
    // their own reveal (if any) is done by this
    if (el.hasAttribute("data-reveal")) el.classList.add("is-in")
    el.querySelectorAll("[data-reveal]").forEach((c) => {
      const r = c.getBoundingClientRect()
      if (r.top < H) c.classList.add("is-in")
    })
    el.classList.add("dz")
    const k = 0.45 + 0.9 * Math.min(1, Math.max(0, cy / H))
    const s = 1 / (1 + k)
    gsap.set(el, {
      transformOrigin: "50% 50%",
      x: vx + (cx - vx) * s - cx,
      y: vy + (cy - vy) * s - cy,
      scale: s,
      opacity: 0,
    })
    tl.to(el, { x: 0, y: 0, scale: 1, duration: 1.35, ease: "power3.out" }, i * 0.045)
    tl.to(el, { opacity: 1, duration: 0.5, ease: "power1.out" }, i * 0.045)
  })
  html.classList.add("is-ready")
  return new Promise((resolve) => {
    tl.eventCallback("onComplete", () => {
      for (const { el } of at) {
        gsap.set(el, { clearProps: "transform,opacity,transformOrigin" })
        el.classList.remove("dz")
      }
      resolve()
    })
  })
}
