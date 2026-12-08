// The admin panel (/admin): the home page's five cards and the Work page's
// videos, edited from a phone and live on the site within seconds (no
// redeploy). Everything goes through /api/admin, which checks the password,
// validates every save and stores the list (see api/admin.js).

import "./admin.css"
import { CATEGORIES, STILLS, esc, seedDoc, thumbFor, ytId, type Film, type FilmsDoc } from "../site/films"

type ListKey = "cards" | "work"

const app = document.getElementById("admin")!
let doc: FilmsDoc = seedDoc()
let tab: ListKey = "cards"
let busy = false

// a page reached through the site's lime transition: nothing to lift here
try {
  sessionStorage.removeItem("cove:pt")
} catch {
  /* private mode */
}

// ---------- talking to the server ----------
interface Reply {
  ok: boolean
  error?: string
  message?: string
  doc?: FilmsDoc | null
  url?: string
  found?: boolean
  title?: string
}

async function call(action: string, body: Record<string, unknown> = {}): Promise<{ status: number; r: Reply }> {
  try {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action, ...body }),
    })
    const r = (await res.json().catch(() => ({ ok: false, error: "json" }))) as Reply
    return { status: res.status, r }
  } catch {
    return { status: 0, r: { ok: false, error: "network" } }
  }
}

// ---------- start ----------
start()

async function start() {
  const { status, r } = await call("load")
  app.removeAttribute("aria-busy")
  if (status === 200 && r.ok) {
    doc = r.doc ?? seedDoc()
    dashboard()
  } else if (status === 401) login()
  else if (status === 503 && r.error === "unconfigured") notSetUp()
  else problem(status === 0 ? "Can't reach the site. Check your connection and reload." : "Something went wrong loading the panel. Reload to try again.")
}

function notSetUp() {
  app.innerHTML = `<main class="lg">
    <p class="lg__brand">Cove Studio</p>
    <h1 class="lg__h">Not set up yet</h1>
    <div class="lg__note">
      <p>The admin panel needs two things in Vercel (Project → Settings):</p>
      <ol>
        <li><b>Storage</b> → Create → <b>Blob</b> (public) → connect it to this project.</li>
        <li><b>Environment Variables</b> → add <code>ADMIN_PASSWORD</code> with a long password.</li>
      </ol>
      <p>Then redeploy once. After that, changes here never need a redeploy.</p>
    </div>
    <a class="lg__back" href="/">← Back to the site</a>
  </main>`
}

function problem(text: string) {
  app.innerHTML = `<main class="lg"><p class="lg__brand">Cove Studio</p><h1 class="lg__h">Admin</h1><p class="lg__note">${esc(text)}</p><a class="lg__back" href="/admin">Reload</a></main>`
}

// ---------- the password ----------
function login(message = "") {
  app.innerHTML = `<main class="lg">
    <p class="lg__brand">Cove Studio</p>
    <h1 class="lg__h">Admin</h1>
    <form class="lg__form" novalidate>
      <label class="f">
        <span class="f__l">Password</span>
        <input class="f__i" name="password" type="password" autocomplete="current-password" required autofocus />
      </label>
      <button class="btn btn--lime" type="submit">Enter</button>
      <p class="lg__err" role="alert">${esc(message)}</p>
    </form>
    <a class="lg__back" href="/">← Back to the site</a>
  </main>`
  const form = app.querySelector<HTMLFormElement>(".lg__form")!
  const err = app.querySelector<HTMLElement>(".lg__err")!
  const input = form.querySelector<HTMLInputElement>("input")!
  input.focus()
  form.addEventListener("submit", async (e) => {
    e.preventDefault()
    if (busy || !input.value) return
    busy = true
    const btn = form.querySelector<HTMLButtonElement>("button")!
    btn.disabled = true
    btn.textContent = "Checking…"
    const { status, r } = await call("login", { password: input.value })
    busy = false
    btn.disabled = false
    btn.textContent = "Enter"
    if (status === 200 && r.ok) {
      input.value = ""
      return start()
    }
    err.textContent =
      status === 429 ? "Too many tries. Wait 15 minutes and try again." : status === 401 ? "That's not the password." : "Couldn't check the password. Try again."
    input.select()
  })
}

// ---------- the dashboard ----------
const two = (n: number) => String(n).padStart(2, "0")

function dashboard() {
  app.innerHTML = `<header class="top">
      <a class="top__brand" href="/">Cove <span>Content</span></a>
      <div class="top__act">
        <a class="top__link" href="/" target="_blank" rel="noopener">View site ↗</a>
        <button class="top__link" type="button" data-logout>Log out</button>
      </div>
    </header>
    <nav class="tabs" role="tablist" aria-label="Lists">
      <button class="tab" role="tab" type="button" data-tab="cards">Home cards <sup data-n="cards"></sup></button>
      <button class="tab" role="tab" type="button" data-tab="work">Work page <sup data-n="work"></sup></button>
    </nav>
    <main class="lists">
      <section class="panel" data-panel="cards" role="tabpanel">
        <p class="hint">The five cards on the home page, in this order. Each one plays its video muted, with a button for sound.</p>
        <ol class="rows" data-rows="cards"></ol>
      </section>
      <section class="panel" data-panel="work" role="tabpanel">
        <button class="add" type="button" data-add><span aria-hidden="true">+</span> Add a video</button>
        <p class="hint">The Work page, in this order. Shorts show as tall tiles, videos as wide ones. A video plays in its tile when tapped.</p>
        <ol class="rows" data-rows="work"></ol>
      </section>
    </main>
    <p class="toast" role="status" aria-live="polite"></p>`

  app.addEventListener("click", onClick)
  draw()
}

function draw() {
  for (const key of ["cards", "work"] as ListKey[]) {
    const ol = app.querySelector<HTMLElement>(`[data-rows="${key}"]`)!
    const list = doc[key]
    ol.innerHTML = list.length
      ? list.map((f, i) => rowHTML(key, f, i, list.length)).join("")
      : `<li class="rows__empty">No videos yet. Add your first one above.</li>`
    app.querySelector(`[data-n="${key}"]`)!.textContent = two(list.length)
    const panel = app.querySelector<HTMLElement>(`[data-panel="${key}"]`)!
    panel.hidden = key !== tab
    const t = app.querySelector<HTMLElement>(`[data-tab="${key}"]`)!
    t.setAttribute("aria-selected", String(key === tab))
    t.classList.toggle("is-on", key === tab)
  }
}

function rowHTML(key: ListKey, f: Film, i: number, n: number) {
  const t = thumbFor(f, true)
  const id = ytId(f.url)
  const sub = [f.client, f.category, f.year].filter(Boolean).join(" · ")
  return `<li class="row">
      <button class="row__main" type="button" data-edit="${key}:${i}" aria-label="Edit ${esc(f.title || "untitled video")}">
        <span class="row__pic row__pic--${f.shape}"><img src="${esc(t.src)}" alt="" loading="lazy" decoding="async"${t.fallback ? ` data-fallback="${esc(t.fallback)}"` : ""} /></span>
        <span class="row__txt">
          <span class="row__n">${two(i + 1)}</span>
          <span class="row__t">${esc(f.title || "Untitled")}</span>
          ${sub ? `<span class="row__s">${esc(sub)}</span>` : ""}
          <span class="row__l${id ? "" : " is-missing"}">${id ? `${f.shape === "tall" ? "Short" : "Video"} · ${esc(id)}` : "No YouTube link yet"}</span>
        </span>
      </button>
      <span class="row__move">
        <button type="button" data-move="${key}:${i}:-1" aria-label="Move up"${i === 0 ? " disabled" : ""}>↑</button>
        <button type="button" data-move="${key}:${i}:1" aria-label="Move down"${i === n - 1 ? " disabled" : ""}>↓</button>
      </span>
    </li>`
}

async function onClick(e: Event) {
  const el = (e.target as Element).closest<HTMLElement>("button, a")
  if (!el) return
  if (el.dataset.tab) {
    tab = el.dataset.tab as ListKey
    draw()
    return
  }
  if (el.hasAttribute("data-logout")) {
    await call("logout")
    login()
    return
  }
  if (el.hasAttribute("data-add")) {
    if (doc.work.length >= 60) return toast("The Work page holds up to 60 videos.")
    const f: Film = { id: newId(), url: "", title: "", client: "", category: "Reels", year: String(new Date().getFullYear()), shape: "tall", thumb: "" }
    editor("work", -1, f)
    return
  }
  if (el.dataset.edit) {
    const [key, i] = el.dataset.edit.split(":")
    const k = key as ListKey
    editor(k, Number(i), { ...doc[k][Number(i)] })
    return
  }
  if (el.dataset.move) {
    if (busy) return
    const [key, i, d] = el.dataset.move.split(":")
    const k = key as ListKey
    const a = Number(i)
    const b = a + Number(d)
    const next = structuredClone(doc)
    if (b < 0 || b >= next[k].length) return
    ;[next[k][a], next[k][b]] = [next[k][b], next[k][a]]
    await save(next, "Order saved.")
  }
}

const newId = () => `v-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

// images that YouTube doesn't have in that size fall back (one listener for all)
document.addEventListener(
  "error",
  (e) => {
    const img = e.target as HTMLImageElement
    if (img.tagName !== "IMG" || !img.dataset.fallback) return
    const fb = img.dataset.fallback
    delete img.dataset.fallback
    img.src = fb
  },
  true,
)

// ---------- saving ----------
async function save(next: FilmsDoc, done: string): Promise<boolean> {
  if (busy) return false
  busy = true
  app.classList.add("is-saving")
  toast("Saving…", true)
  const { status, r } = await call("save", { doc: next, rev: doc.rev })
  busy = false
  app.classList.remove("is-saving")
  if (status === 200 && r.ok && r.doc) {
    doc = r.doc
    draw()
    toast(`${done} Live on the site in a few seconds.`)
    return true
  }
  if (status === 401) {
    login("You were signed out. Enter the password again, then redo the change.")
    return false
  }
  if (status === 409) {
    doc = r.doc ?? doc
    draw()
    toast("This was changed on another device, so here's the latest version. Please make your change again.")
    return false
  }
  if (status === 422) toast(`Not saved: ${r.message || "something in it isn't valid"}.`)
  else toast("Not saved: couldn't reach the site. Check your connection and try again.")
  return false
}

let toastTimer = 0
function toast(text: string, stay = false) {
  const t = app.querySelector<HTMLElement>(".toast")
  if (!t) return
  t.textContent = text
  t.classList.add("is-on")
  clearTimeout(toastTimer)
  if (!stay) toastTimer = window.setTimeout(() => t.classList.remove("is-on"), 4200)
}

// ---------- the editor ----------
function editor(key: ListKey, index: number, film: Film) {
  const isNew = index < 0
  const draft = { ...film }
  const sheet = document.createElement("dialog")
  sheet.className = "sheet"
  const stillOpts = STILLS.map(
    (s, i) => `<label class="th"><input type="radio" name="thumb" value="${esc(s)}" /><span class="th__pic"><img src="${esc(s.replace(/\.webp$/, "-sm.webp"))}" alt="Still ${i + 1}" loading="lazy" /></span></label>`,
  ).join("")
  sheet.innerHTML = `<form class="ed" method="dialog" novalidate>
      <header class="ed__top">
        <button class="ed__x" type="button" data-cancel>Cancel</button>
        <h2 class="ed__h">${isNew ? "New video" : key === "cards" ? `Card ${two(index + 1)}` : "Edit video"}</h2>
        <button class="btn btn--lime ed__save" type="submit">Save</button>
      </header>
      <div class="ed__body">
        <div class="ed__preview"><span class="ed__pic"><img alt="" /></span></div>

        <label class="f">
          <span class="f__l">YouTube link</span>
          <input class="f__i" name="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste a YouTube or Shorts link" />
          <small class="f__m" data-url-msg></small>
        </label>

        <fieldset class="seg">
          <legend class="f__l">Shape</legend>
          <label><input type="radio" name="shape" value="tall" /><span>Short <em>tall</em></span></label>
          <label><input type="radio" name="shape" value="wide" /><span>Video <em>wide</em></span></label>
        </fieldset>

        <label class="f">
          <span class="f__l">Title</span>
          <input class="f__i" name="title" maxlength="90" autocomplete="off" />
          <small class="f__m" data-title-msg></small>
        </label>

        <div class="f2">
          <label class="f"><span class="f__l">Client</span><input class="f__i" name="client" maxlength="60" autocomplete="off" /></label>
          <label class="f"><span class="f__l">Year</span><input class="f__i" name="year" maxlength="12" inputmode="numeric" autocomplete="off" /></label>
        </div>

        <fieldset class="chips">
          <legend class="f__l">Category</legend>
          ${CATEGORIES.map((c) => `<label><input type="radio" name="category" value="${esc(c)}" /><span>${esc(c)}</span></label>`).join("")}
        </fieldset>

        <fieldset class="thumbs">
          <legend class="f__l">Thumbnail</legend>
          <div class="thumbs__grid" data-thumbs>
            <label class="th"><input type="radio" name="thumb" value="" /><span class="th__pic th__pic--yt" data-yt-pic><span>YouTube</span></span></label>
            ${stillOpts}
            <span class="th th--up"><input id="ed-up" type="file" accept="image/*" /><label class="th__pic th__pic--up" for="ed-up"><span data-up-t>Upload</span></label></span>
          </div>
          <small class="f__m" data-up-msg></small>
        </fieldset>

        ${key === "work" && !isNew ? `<button class="danger" type="button" data-delete>Delete this video</button>` : ""}
      </div>
    </form>`
  document.body.appendChild(sheet)
  document.documentElement.classList.add("has-sheet")
  const form = sheet.querySelector<HTMLFormElement>("form")!
  const $ = <T extends Element = HTMLInputElement>(s: string) => form.querySelector(s) as T
  const field = (n: string) => form.elements.namedItem(n) as HTMLInputElement

  // an uploaded image already in use is offered as its own choice
  const addUpload = (src: string) => {
    form.querySelector(".th--mine")?.remove()
    const l = document.createElement("label")
    l.className = "th th--mine"
    l.innerHTML = `<input type="radio" name="thumb" value="${esc(src)}" /><span class="th__pic"><img src="${esc(src)}" alt="Your image" /></span>`
    $<HTMLElement>("[data-thumbs]").insertBefore(l, form.querySelector(".th--up"))
  }
  if (draft.thumb && !STILLS.includes(draft.thumb)) addUpload(draft.thumb)

  field("url").value = draft.url
  field("title").value = draft.title
  field("client").value = draft.client
  field("year").value = draft.year
  const check = (name: string, value: string) => {
    const r = form.querySelector<HTMLInputElement>(`input[name="${name}"][value="${CSS.escape(value)}"]`)
    if (r) r.checked = true
  }
  check("shape", draft.shape)
  check("category", draft.category)
  check("thumb", draft.thumb)

  const read = () => {
    draft.url = field("url").value.trim()
    draft.title = field("title").value.trim()
    draft.client = field("client").value.trim()
    draft.year = field("year").value.trim()
    draft.shape = (new FormData(form).get("shape") as Film["shape"]) || "tall"
    draft.category = (new FormData(form).get("category") as Film["category"]) || "Reels"
    draft.thumb = String(new FormData(form).get("thumb") ?? "")
  }
  const preview = () => {
    read()
    const t = thumbFor(draft, true)
    const pic = $<HTMLElement>(".ed__pic")
    pic.className = `ed__pic ed__pic--${draft.shape}`
    const img = $<HTMLImageElement>(".ed__pic img")
    if (img.getAttribute("src") !== t.src) {
      if (t.fallback) img.dataset.fallback = t.fallback
      else delete img.dataset.fallback
      img.src = t.src
    }
    const id = ytId(draft.url)
    const yt = $<HTMLElement>("[data-yt-pic]")
    yt.style.backgroundImage = id ? `url("https://i.ytimg.com/vi/${id}/hqdefault.jpg")` : ""
    yt.classList.toggle("has-pic", !!id)
  }
  preview()

  // a pasted link: check it, guess the shape, and fetch the title from YouTube
  let lookedUp = ""
  const urlMsg = $<HTMLElement>("[data-url-msg]")
  const onUrl = async () => {
    const v = field("url").value.trim()
    const id = ytId(v)
    urlMsg.className = "f__m"
    if (!v) {
      urlMsg.textContent = "Without a link the tile shows its thumbnail only."
      return preview()
    }
    if (!id) {
      urlMsg.textContent = "That isn't a YouTube link."
      urlMsg.classList.add("is-err")
      return preview()
    }
    if (/\/shorts\//.test(v)) check("shape", "tall")
    else if (/[?&]v=|\/live\/|\/embed\//.test(v)) check("shape", "wide")
    urlMsg.textContent = "Link OK."
    preview()
    if (lookedUp === id) return
    lookedUp = id
    const { r } = await call("lookup", { url: v })
    if (lookedUp !== id) return
    if (r.ok && r.found && r.title) {
      urlMsg.textContent = `Found: “${r.title}”`
      if (!field("title").value.trim()) {
        field("title").value = r.title
        $<HTMLElement>("[data-title-msg]").textContent = "Filled in from YouTube. Change it if you like."
      }
    } else if (r.ok) urlMsg.textContent = "Link OK. (YouTube didn't share its title: it may be private or not live yet.)"
  }
  let urlTimer = 0
  field("url").addEventListener("input", () => {
    clearTimeout(urlTimer)
    urlTimer = window.setTimeout(onUrl, 450)
  })
  field("url").addEventListener("change", onUrl)
  form.addEventListener("change", (e) => {
    if ((e.target as HTMLInputElement).type !== "file") preview()
  })

  // a photo from the phone: made smaller here, then stored
  const up = $<HTMLInputElement>("#ed-up")
  const upMsg = $<HTMLElement>("[data-up-msg]")
  up.addEventListener("change", async () => {
    const file = up.files?.[0]
    up.value = ""
    if (!file) return
    upMsg.className = "f__m"
    upMsg.textContent = "Preparing the image…"
    const data = await shrink(file).catch(() => "")
    if (!data) {
      upMsg.textContent = "That file couldn't be read as an image. Try a JPEG or PNG."
      upMsg.classList.add("is-err")
      return
    }
    upMsg.textContent = "Uploading…"
    const { status, r } = await call("upload", { data })
    if (status === 200 && r.ok && r.url) {
      addUpload(r.url)
      check("thumb", r.url)
      preview()
      upMsg.textContent = "Uploaded. Save to use it."
    } else {
      upMsg.textContent = status === 401 ? "You were signed out. Close this, sign in and try again." : "The upload didn't go through. Try again."
      upMsg.classList.add("is-err")
    }
  })

  const close = () => {
    sheet.close()
    sheet.remove()
    document.documentElement.classList.remove("has-sheet")
  }
  $<HTMLButtonElement>("[data-cancel]").addEventListener("click", close)
  sheet.addEventListener("cancel", (e) => {
    e.preventDefault()
    close()
  })
  form.querySelector<HTMLButtonElement>("[data-delete]")?.addEventListener("click", async () => {
    if (!confirm(`Delete “${film.title || "this video"}” from the Work page?`)) return
    const next = structuredClone(doc)
    next.work.splice(index, 1)
    if (await save(next, "Deleted.")) close()
  })
  form.addEventListener("submit", async (e) => {
    e.preventDefault()
    read()
    if (draft.url && !ytId(draft.url)) {
      field("url").focus()
      return
    }
    if (!draft.title) {
      $<HTMLElement>("[data-title-msg]").textContent = "Give it a title."
      $<HTMLElement>("[data-title-msg]").classList.add("is-err")
      field("title").focus()
      return
    }
    const next = structuredClone(doc)
    if (isNew) next.work.unshift({ ...draft })
    else next[key][index] = { ...draft }
    if (await save(next, isNew ? "Added." : "Saved.")) close()
  })

  sheet.showModal()
  if (isNew) field("url").focus()
}

/** a phone photo made small enough to store: at most 1440 px on its long side, WebP (or JPEG) */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file)
  for (const [side, q] of [
    [1440, 0.82],
    [1080, 0.72],
    [800, 0.65],
  ] as const) {
    const s = Math.min(1, side / Math.max(bmp.width, bmp.height))
    const c = document.createElement("canvas")
    c.width = Math.round(bmp.width * s)
    c.height = Math.round(bmp.height * s)
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height)
    let data = c.toDataURL("image/webp", q)
    if (!data.startsWith("data:image/webp")) data = c.toDataURL("image/jpeg", q)
    if (data.length < 1_900_000) return data
  }
  throw new Error("too large")
}
