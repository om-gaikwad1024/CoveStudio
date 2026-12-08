// The full-screen menu: lime, giant numbered links rising in one by one.
// Opens from any [data-menu-open] button; Esc, the close button or a link
// closes it. Focus stays inside while it is open and returns to the button
// that opened it; the page does not scroll underneath.

import type Lenis from "lenis"

export function initMenu(lenis: Lenis | null) {
  const menu = document.getElementById("menu")
  if (!menu) return
  const openers = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-menu-open]"))
  const closer = menu.querySelector<HTMLButtonElement>("[data-menu-close]")
  let opener: HTMLElement | null = null
  let hideT = 0

  const focusables = () =>
    Array.from(menu.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")).filter((el) => el.offsetParent !== null)

  function open(from: HTMLElement) {
    if (menu!.classList.contains("is-open")) return
    clearTimeout(hideT)
    opener = from
    menu!.hidden = false
    // lay it out closed first, so the opening transition runs from there
    void menu!.offsetWidth
    menu!.classList.add("is-open")
    openers.forEach((b) => b.setAttribute("aria-expanded", "true"))
    document.documentElement.classList.add("menu-open")
    lenis?.stop()
    setTimeout(() => focusables()[0]?.focus({ preventScroll: true }), 60)
  }

  function close(restore = true) {
    if (!menu!.classList.contains("is-open")) return
    menu!.classList.remove("is-open")
    openers.forEach((b) => b.setAttribute("aria-expanded", "false"))
    document.documentElement.classList.remove("menu-open")
    lenis?.start()
    hideT = window.setTimeout(() => (menu!.hidden = true), 650)
    if (restore) opener?.focus({ preventScroll: true })
  }

  openers.forEach((b) => b.addEventListener("click", () => open(b)))
  closer?.addEventListener("click", () => close())
  menu.addEventListener("click", (e) => {
    const a = (e.target as Element).closest("a[href]")
    // a link to somewhere else plays the page transition over the open menu;
    // a link to this page (or a part of it) just closes the menu
    if (a && new URL((a as HTMLAnchorElement).href).pathname === location.pathname) close(false)
  })
  document.addEventListener("keydown", (e) => {
    if (!menu.classList.contains("is-open")) return
    if (e.key === "Escape") {
      e.preventDefault()
      close()
    } else if (e.key === "Tab") {
      const f = focusables()
      if (!f.length) return
      const first = f[0]
      const last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  })
  // coming back from the back / forward cache: closed
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) close(false)
  })
}
