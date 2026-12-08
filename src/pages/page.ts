// The inner pages (Work, Studio, Contact, Privacy, Terms, 404): smooth scroll,
// the ink trail, the shared shell, and each page's own behaviour.

import "lenis/dist/lenis.css"
import "../style.css"
import "../site.css"

import gsap from "gsap"
import Lenis from "lenis"
import { Stage } from "../gl/stage"
import { initShell } from "../shell"
import { depthIn } from "../shell/depth"
import { initMedia } from "../shell/media"
import { initReveals } from "../shell/reveal"
import { countText, filtersHTML, loadLive, seedDoc, tileHTML, type Film } from "../site/films"

const html = document.documentElement
const page = html.dataset.page || ""

document.addEventListener("dragstart", (e) => {
  if ((e.target as Element)?.closest?.("img, a")) e.preventDefault()
})

if ("scrollRestoration" in history) history.scrollRestoration = "manual"

const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.3, smoothWheel: true, syncTouch: true })
gsap.ticker.add((t) => lenis.raf(t * 1000))
gsap.ticker.lagSmoothing(0)

// the ink trail: mouse and trackpad only, so phones and tablets skip the GPU work
const canvas = document.querySelector<HTMLCanvasElement>("#gl")
if (canvas && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  try {
    const stage = new Stage({ canvas })
    stage.loaderT = null
    canvas.style.mixBlendMode = "difference"
    stage.start()
  } catch {
    canvas.remove()
  }
} else canvas?.remove()

const shell = initShell(lenis)

// a #hash in the address: land on it once the page is laid out
const goHash = () => {
  if (!location.hash) return
  const t = document.querySelector(decodeURIComponent(location.hash))
  if (t) lenis.scrollTo(t as HTMLElement, { offset: -90, immediate: true, force: true })
}

if (page === "contact") {
  initContact()
  initFaq()
}

// The Work page shows the live list from the admin panel. It waits briefly
// for it (under the curtain, if it came through a transition); if the list is
// slower than that, the page opens with the list it was built with and the
// live one replaces it quietly when it comes.
const work = page === "work" ? initWork() : null
const live = work ? loadLive(8000) : Promise.resolve(null)
const fonts = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 900))])
const firstLive = Promise.race([live, new Promise<null>((r) => setTimeout(() => r(null), 1500))])

// the page is ready: lift the curtain if it came through a transition
Promise.all([fonts, firstLive]).then(([, doc]) => {
  if (work && doc) work.show(doc.work)
  else if (work) live.then((late) => late && work.show(late.work))
  goHash()
  // the page arrives out of the depth; under the curtain it starts as the
  // curtain begins to lift, so it rises into the space the lime uncovers
  const covered = shell.transitions.covered
  depthIn(covered ? 0.32 : 0.05)
  shell.transitions.arrive()
})

// ---------- Work: the bento grid, its filters, films that play in place ----------
function initWork() {
  const list = document.querySelector<HTMLElement>("[data-projects]")
  const filtersBox = document.querySelector<HTMLElement>("[data-filters]")
  if (!list || !filtersBox) return null
  const empty = document.querySelector<HTMLElement>(".projects__empty")
  let shownJson = JSON.stringify(seedDoc().work)

  // a tile plays its film right where it is: YouTube's privacy-enhanced player
  // takes the picture's place (nothing from YouTube loads before the tap), and
  // starting another tile or filtering stops it
  let playing: HTMLElement | null = null
  const stop = () => {
    if (!playing) return
    playing.querySelector(".proj__film")?.remove()
    playing.classList.remove("is-playing")
    playing = null
  }
  list.addEventListener("click", (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>(".proj__play")
    const tile = btn?.closest<HTMLElement>(".proj")
    if (!btn || !tile || !btn.dataset.yt) return
    stop()
    const q = new URLSearchParams({ autoplay: "1", rel: "0", modestbranding: "1", playsinline: "1", fs: "0", iv_load_policy: "3" })
    const fr = document.createElement("iframe")
    fr.className = "proj__film"
    fr.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(btn.dataset.yt)}?${q}`
    fr.title = btn.dataset.title || "Film"
    fr.allow = "autoplay; encrypted-media; picture-in-picture"
    fr.referrerPolicy = "strict-origin-when-cross-origin"
    tile.appendChild(fr)
    tile.classList.add("is-playing")
    playing = tile
    fr.focus()
  })

  /** re-lays the grid with a soft fade, so a change never jumps */
  const relayout = (change: () => void) => {
    stop()
    gsap.to(list, {
      opacity: 0,
      y: 12,
      duration: 0.22,
      ease: "power2.in",
      onComplete: () => {
        change()
        lenis.resize()
        gsap.fromTo(list, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" })
      },
    })
  }

  filtersBox.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("[data-filter]")
    if (!b || b.classList.contains("is-on")) return
    filtersBox.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((x) => {
      x.classList.toggle("is-on", x === b)
      x.setAttribute("aria-pressed", String(x === b))
    })
    const f = b.dataset.filter
    relayout(() => {
      let shown = 0
      list.querySelectorAll<HTMLElement>(".proj").forEach((it) => {
        const on = f === "*" || it.dataset.category === f
        it.hidden = !on
        if (on) {
          it.classList.add("is-in")
          shown++
        }
      })
      if (empty) empty.hidden = shown > 0
    })
  })

  /** puts a list on the page (only if it differs from what is there) */
  function show(films: Film[]) {
    const json = JSON.stringify(films)
    if (json === shownJson) return
    shownJson = json
    const swap = () => {
      list!.innerHTML = films.map(tileHTML).join("")
      filtersBox!.innerHTML = filtersHTML(films)
      document.querySelectorAll("[data-work-count]").forEach((el) => (el.textContent = countText(films.length)))
      if (empty) empty.hidden = films.length > 0
      initMedia(list!)
      initReveals(list!)
      lenis.resize()
    }
    // before the page has arrived the swap is invisible; after, it fades
    if (document.documentElement.classList.contains("is-ready")) relayout(swap)
    else {
      stop()
      swap()
    }
  }

  return { show }
}

// ---------- Contact: the form ----------
function initContact() {
  const form = document.querySelector<HTMLFormElement>("[data-contact]")
  if (!form) return
  const status = form.querySelector<HTMLElement>(".cform__status")!
  const btn = form.querySelector<HTMLButtonElement>("button[type=submit]")!
  const btnT = btn.querySelector<HTMLElement>(".btn__t")!
  const t = form.querySelector<HTMLInputElement>("input[name=t]")!
  t.value = String(Date.now())

  const fieldErr = (el: HTMLInputElement | HTMLTextAreaElement): string => {
    const v = el.value.trim()
    if (el.required && !v) return "Required"
    if (el.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "That email doesn't look right"
    if (el.minLength > 0 && v && v.length < el.minLength) return `A little more, please (${el.minLength}+ characters)`
    return ""
  }
  const check = (el: HTMLInputElement | HTMLTextAreaElement) => {
    const msg = fieldErr(el)
    const box = el.closest(".field")
    box?.classList.toggle("is-error", !!msg)
    const out = box?.querySelector(".field__err")
    if (out) out.textContent = msg
    el.setAttribute("aria-invalid", String(!!msg))
    return !msg
  }
  const fields = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(".field input, .field textarea"))
  fields.forEach((el) => {
    el.addEventListener("blur", () => el.value && check(el))
    el.addEventListener("input", () => el.closest(".field")?.classList.contains("is-error") && check(el))
  })

  let busy = false
  form.addEventListener("submit", async (e) => {
    e.preventDefault()
    if (busy) return
    // the hidden door to the admin panel (the panel itself asks for the password)
    if (await isAdminDoor(form)) {
      shell.transitions.leave("/admin")
      return
    }
    const bad = fields.filter((el) => !check(el))
    if (bad.length) {
      bad[0].focus()
      return
    }
    busy = true
    form.classList.add("is-sending")
    btn.disabled = true
    btnT.textContent = btn.dataset.sending || "Sending…"
    status.className = "cform__status"
    status.textContent = ""
    const data = new FormData(form)
    const body = {
      name: String(data.get("name") || ""),
      email: String(data.get("email") || ""),
      company: String(data.get("company") || ""),
      services: data.getAll("services").map(String),
      budget: String(data.get("budget") || ""),
      message: String(data.get("message") || ""),
      website: String(data.get("website") || ""),
      t: Number(data.get("t") || 0),
    }
    let ok = false
    try {
      const ctl = new AbortController()
      const to = setTimeout(() => ctl.abort(), 15000)
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: ctl.signal,
      })
      clearTimeout(to)
      ok = res.ok && (await res.json().catch(() => ({ ok: false }))).ok === true
    } catch {
      ok = false
    }
    busy = false
    form.classList.remove("is-sending")
    btn.disabled = false
    btnT.textContent = btn.dataset.label || "Send"
    if (ok) {
      form.classList.add("is-sent")
      status.classList.add("is-ok")
      status.textContent = status.dataset.ok || "Sent."
      form.reset()
      t.value = String(Date.now())
      status.focus?.()
    } else {
      // the endpoint is down or not set up yet: offer the same message by email
      const mail = status.dataset.mail || ""
      const subject = encodeURIComponent(`Project enquiry — ${body.name}`)
      const text = encodeURIComponent(
        `${body.message}\n\n— ${body.name}${body.company ? `, ${body.company}` : ""}\n${body.email}\n${body.services.length ? `Services: ${body.services.join(", ")}\n` : ""}${body.budget ? `Budget: ${body.budget}` : ""}`,
      )
      status.classList.add("is-err")
      status.innerHTML = ""
      status.append(document.createTextNode(`${status.dataset.err || "That didn't go through."} `))
      const a = document.createElement("a")
      a.className = "u-link"
      a.href = `mailto:${mail}?subject=${subject}&body=${text}`
      a.textContent = `Email ${mail}`
      status.append(a)
    }
  })
}

/**
 * Name "admin", the studio's email, and "Coveadmin" as the project (or the
 * company) open the admin panel instead of sending. Only a fingerprint of the
 * words is kept here; the panel's real lock is its password (api/admin.js).
 */
const DOOR = "6e5d4176c26a18e6929c00873e2dac4b5bb077cfb199735f48b5147cdd592a69"
async function isAdminDoor(form: HTMLFormElement): Promise<boolean> {
  const v = (n: string) => String(new FormData(form).get(n) || "").trim().toLowerCase()
  if (v("name") !== "admin" || !crypto?.subtle) return false
  const hex = async (s: string) =>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  for (const code of [v("message"), v("company")]) {
    if (code && (await hex(`admin|${v("email")}|${code}`)) === DOOR) return true
  }
  return false
}

// ---------- Contact: questions ----------
function initFaq() {
  document.querySelectorAll<HTMLButtonElement>(".faq__q").forEach((q) => {
    const a = document.getElementById(q.getAttribute("aria-controls") || "")
    if (!a) return
    q.addEventListener("click", () => {
      const open = q.getAttribute("aria-expanded") === "true"
      q.setAttribute("aria-expanded", String(!open))
      q.closest(".faq__item")?.classList.toggle("is-open", !open)
      gsap.killTweensOf(a)
      if (open) gsap.to(a, { height: 0, duration: 0.5, ease: "power3.inOut", onComplete: () => void ((a.hidden = true), (a.style.height = "")) })
      else {
        a.hidden = false
        gsap.fromTo(a, { height: 0 }, { height: a.scrollHeight, duration: 0.55, ease: "power3.inOut", onComplete: () => void (a.style.height = "") })
      }
    })
  })
}
