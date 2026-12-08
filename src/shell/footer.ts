// Small living things: the studio's local clock, copy-the-email buttons, back
// to top, and buttons that lean toward the pointer (magnetic).

import gsap from "gsap"
import type Lenis from "lenis"

export function initClocks(root: ParentNode = document) {
  const clocks = Array.from(root.querySelectorAll<HTMLElement>("[data-clock]"))
  if (!clocks.length) return
  const fmt = new Map<string, Intl.DateTimeFormat>()
  const tick = () => {
    const now = new Date()
    for (const c of clocks) {
      const tz = c.dataset.clock || "UTC"
      let f = fmt.get(tz)
      if (!f) {
        try {
          f = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz, timeZoneName: "short" })
        } catch {
          f = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZoneName: "short" })
        }
        fmt.set(tz, f)
      }
      const parts = f.formatToParts(now)
      const h = parts.find((p) => p.type === "hour")?.value ?? "--"
      const m = parts.find((p) => p.type === "minute")?.value ?? "--"
      const z = parts.find((p) => p.type === "timeZoneName")?.value ?? ""
      const t = c.querySelector(".clock__t")
      const zz = c.querySelector(".clock__z")
      if (t) t.innerHTML = `${h}<span class="clock__c">:</span>${m}`
      if (zz) zz.textContent = z
    }
  }
  tick()
  setInterval(tick, 10000)
}

export function initCopy(root: ParentNode = document) {
  root.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((b) => {
    const done = b.querySelector<HTMLElement>(".copy__done")
    let t = 0
    b.addEventListener("click", async () => {
      const text = b.dataset.copy || ""
      let ok = false
      try {
        await navigator.clipboard.writeText(text)
        ok = true
      } catch {
        // no clipboard access: open the mail client instead
        location.href = `mailto:${text}`
      }
      if (!ok) return
      b.classList.add("is-copied")
      if (done) done.textContent = "Copied"
      clearTimeout(t)
      t = window.setTimeout(() => {
        b.classList.remove("is-copied")
        if (done) done.textContent = ""
      }, 1800)
    })
  })
}

export function initToTop(lenis: Lenis | null, root: ParentNode = document) {
  root.querySelectorAll<HTMLButtonElement>("[data-totop]").forEach((b) =>
    b.addEventListener("click", () => {
      if (lenis) lenis.scrollTo(0, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) })
      else window.scrollTo({ top: 0, behavior: "smooth" })
    }),
  )
}

/** Buttons that lean toward the pointer while it is near them (mouse and trackpad only). */
export function initMagnets(root: ParentNode = document) {
  if (matchMedia("(pointer: coarse)").matches) return
  root.querySelectorAll<HTMLElement>("[data-magnet]").forEach((el) => {
    const inner = el.querySelector<HTMLElement>(".magnet__in") ?? el
    const xTo = gsap.quickTo(inner, "x", { duration: 0.5, ease: "power3.out" })
    const yTo = gsap.quickTo(inner, "y", { duration: 0.5, ease: "power3.out" })
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect()
      xTo((e.clientX - (r.left + r.width / 2)) * 0.35)
      yTo((e.clientY - (r.top + r.height / 2)) * 0.35)
    })
    el.addEventListener("pointerleave", () => {
      xTo(0)
      yTo(0)
    })
  })
}
