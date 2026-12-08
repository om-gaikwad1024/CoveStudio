// The shell every page shares: menu, page transitions, reveals,
// pictures, the footer's living bits, and the content sections' behaviour.

import type Lenis from "lenis"
import { initTransitions, type Transitions } from "./transition"
import { initMenu } from "./menu"
import { initMedia } from "./media"
import { initParallax, initReveals } from "./reveal"
import { initClocks, initCopy, initMagnets, initToTop } from "./footer"
import { initManifesto, initMarquee, initProcess, initQuotes, initServices } from "./sections"

export interface Shell {
  transitions: Transitions
}

export function initShell(lenis: Lenis | null): Shell {
  const transitions = initTransitions()
  initMenu(lenis)
  initMedia()
  initReveals()
  initParallax()
  initClocks()
  initCopy()
  initToTop(lenis)
  initMagnets()
  initServices()
  initManifesto()
  initMarquee(lenis)
  initProcess()
  initQuotes()
  initHeader(lenis)
  return { transitions }
}

/** The inner pages' header steps out of the way scrolling down and comes back scrolling up. */
function initHeader(lenis: Lenis | null) {
  const h = document.querySelector<HTMLElement>("[data-header]")
  if (!h || !lenis) return
  let hidden = false
  lenis.on("scroll", () => {
    const y = lenis.scroll
    const hide = y > 160 && lenis.direction > 0 && !document.documentElement.classList.contains("menu-open")
    const show = y < 160 || lenis.direction < 0
    if (hide && !hidden) {
      hidden = true
      h.classList.add("is-hidden")
    } else if (show && hidden) {
      hidden = false
      h.classList.remove("is-hidden")
    }
  })
  // keyboard users always find it
  h.addEventListener("focusin", () => {
    hidden = false
    h.classList.remove("is-hidden")
  })
}
