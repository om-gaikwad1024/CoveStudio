// The Works section.
//
// 1. Arrival, scrubbed by the hero's turn (turn.ts): as the hero rises away
//    and the soft front uncovers the section, a small reel card rises, flies
//    into its frame and resolves out of pixels, exactly as far as the page has
//    been scrolled; the heading flickers in letter by letter; the cat spins
//    once. Word one starts exactly on the reel's left edge and word two's I
//    ends on it, so M, edge and I share one vertical line.
// 2. Scroll: over two screens of scrolling the reel grows to fill the screen
//    (looping its first 20 s), the heading folds into one row and leaves, the
//    cat climbs to the top right and becomes the logo. Then project cards rise
//    straight up and peel away like sticky notes, alternating left and right,
//    with a small "next" card at the bottom right.
// 3. Hover: the reel pixelates and the cat turns further right.
//    Click: the same picture zooms to fill the screen, goes to black, and the
//    film starts from the top a second later, fading in, with sound.

import gsap from "gsap"
import type Lenis from "lenis"
import { VideoGL, type ReelRect } from "./videoGL"
import { Title, flickerWords, splitWords } from "./title"
import { Player } from "./player"
import { CardFilms } from "./cardFilms"
import { ICONS, pixelSvg } from "./icons"
import type { Cat3D } from "./cat3d"
import type { Turn } from "../turn"

/** the heading's two words when the page does not name them (content/site.ts does) */
const WORDS: [string, string] = ["MARKETING", "STUDIO"]
/** letters drawn as their pixel glyphs: the A, and the S and O of STUDIO */
const PIXEL_AT: [number[], number[]] = [[1], [0, 5]]

/** Which letters are drawn as pixel glyphs (only A, S and O have them): word one's A, word two's S and O. */
function pixelLetters(w: [string, string]): [number[], number[]] {
  const one = w[0].indexOf("A")
  const s = w[1].indexOf("S")
  const o = w[1].lastIndexOf("O")
  return [one >= 0 ? [one] : [], [s, o].filter((i) => i >= 0)]
}
/** the reel loops its first seconds while it is part of the page */
const LOOP_END = 20
/** a card is the shape of a Short (9:16) */
const CARD_ASPECT = 9 / 16
/** screens of scrolling for the reel to grow, then to hold full screen */
const GROW = 2
/**
 * Screens of scrolling past the turn's end in which nothing moves yet: the
 * page settles back onto the section if it comes to rest in here.
 */
const HOLD = 0.1
/** the cat's canvas is this much larger than the cat (room for its bob); must match cat3d.ts */
const CAT_FRAME = 1.15
/** screens of scrolling per card */
const CARD_UNIT = 0.9
/** card scroll offset: where card 0 is when the cards' screen first pins */
const CARD_LEAD = 1.25
/** the cat looks a little left at rest and a little right when hovered */
const CAT_REST = -30 * (Math.PI / 180)
const CAT_HOVER = 30 * (Math.PI / 180)

/** the depth camera's vanishing points, in screens from the top: below (arrivals) and above (exits, as the hero's turn) */
const VP_IN = 1.9
const VP_OUT = -1.15

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const lerpRect = (a: ReelRect, b: ReelRect, t: number): ReelRect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
  r: lerp(a.r, b.r, t),
})

export interface WorkOptions {
  lenis: Lenis
  /** hands the section the page's scroll gate (it may shorten a gesture; false: take it) */
  setScrollGate: (g: (e: { deltaY: number; event: Event }) => boolean) => void
  /** the hero's turn: how far the hero has turned away (0..1) and where it ends */
  turn: Turn
  /** the cat model's bytes, already fetched by the loader (null: fetch it here) */
  catModel?: ArrayBuffer | null
  /** where the cat stands in the hero (it travels from there to the section's corner) */
  catSlot: HTMLElement
  /** the reel or a card has taken the whole screen (the page's own canvas steps aside) */
  onCinema: (on: boolean) => void
}

export function initWork(opts: WorkOptions) {
  const found = document.querySelector<HTMLElement>(".work")
  if (!found) return null
  const root: HTMLElement = found
  const { lenis, turn } = opts
  const q = <T extends Element = HTMLElement>(s: string, from: ParentNode = root) => from.querySelector(s) as T
  const html = document.documentElement

  const introWrap = q(".work__intro")
  const stage = q(".work__stage")
  const glCanvas = q<HTMLCanvasElement>(".work__gl")
  const reel = q<HTMLVideoElement>(".work__src")
  const blurb = q(".work__blurb")
  const hit = q<HTMLButtonElement>(".work__hit")
  const chip = q(".work__chip")
  const win = q(".wt-win")
  const dif = q(".wt--dif")
  const bar = q(".work__bar")
  const barIn = q(".work__bar-in")
  const cardsWrap = q(".work__cards")
  const deck = Array.from(root.querySelectorAll<HTMLElement>(".card"))
  const counter = q(".work__count-n")
  const cardsText = q(".work__cards-text")
  const cursor = document.querySelector<HTMLElement>(".work-cursor")!
  const catCanvas = document.querySelector<HTMLCanvasElement>(".work-cat")!
  const player = new Player(document.querySelector<HTMLElement>(".player")!)

  const poster = new Image()
  poster.decoding = "async"
  poster.src = "/video/work-poster.webp"

  // medium, thickened a hair by a text stroke (see title.ts): weight without heaviness
  const named = (root.dataset.words || "").trim().split(/\s+/)
  const words: [string, string] = named.length === 2 && named[0] && named[1] ? [named[0].toUpperCase(), named[1].toUpperCase()] : WORDS
  const title = new Title([q(".wt--ink"), dif], words, words === WORDS ? PIXEL_AT : pixelLetters(words), 100)
  const gl = new VideoGL(glCanvas, reel, poster)
  const coarse = matchMedia("(pointer: coarse)").matches
  if (coarse) root.classList.add("is-touch")

  // icons
  cursor.innerHTML = pixelSvg(ICONS.open, "pxi")
  chip.innerHTML = pixelSvg(ICONS.open, "pxi")
  root.querySelectorAll(".work__tag-icon").forEach((el) => (el.innerHTML = pixelSvg(ICONS.tag, "pxi")))
  root.querySelectorAll(".work__sq").forEach((el) => (el.innerHTML = pixelSvg(ICONS.square, "pxi")))

  // small type flickers in word by word
  const blurbWords = splitWords(blurb)
  const barWords = splitWords(barIn)
  gsap.set([...blurbWords, ...barWords], { opacity: 0 })
  title.hideAll()

  // ---------- geometry ----------
  let W = 1
  let H = 1
  let narrow = false
  let frame: ReelRect = { x: 0, y: 0, w: 0, h: 0, r: 0 }
  let full: ReelRect = frame
  let pre: ReelRect = frame
  let cat0 = { x: 0, y: 0, s: 100 }
  let dock = { x: 0, y: 0, s: 48 }
  let pixSize = 20
  let lineGap = 0
  let mergeShift = 0
  let exitReach = 0
  let cardW = 300
  let cardH = 420
  let barH = 40
  /** the blurb's centre at rest, in the stage's (screen) px */
  let blurbC = { x: 0, y: 0 }
  let lastBarTf = "-"
  let lastCtTf = "-"
  const dpr = () => Math.min(window.devicePixelRatio || 1, 1.5)
  let cat: Cat3D | null = null
  let catBase = 100
  /** 0 hidden .. 1 shown: the cat's appearance in the Works corner */
  let workCat = 0
  const slamPrev = { x: -9999, y: -9999, on: false }
  /** where the hero cat is on screen (for clicks and its backdrop) */
  let catHero = { x: 0, y: 0, s: 0, on: false }
  /** 0 whole .. 1 burnt away: the hero cat's entrance (the turn burns it on top of this) */
  const heroCat = { out: 0 }
  /** seconds for the cat to burn in on the hero's entrance */
  const BURN_TIME = 1.4
  let catRes = 0
  const catDpr = Math.min(window.devicePixelRatio || 1, 1.25)
  const scrollHint = document.querySelector<HTMLElement>(".hero__scroll")

  function layout() {
    W = stage.clientWidth
    H = stage.clientHeight
    narrow = W / H <= 1
    title.invalidate()
    const m = title.metrics()
    const g = narrow ? Math.max(14, W * 0.045) : Math.max(10, W * 0.0085)
    root.style.setProperty("--g", `${g}px`)
    let f: number, x1: number, y1: number, x2: number, y2: number
    if (!narrow) {
      const L = g
      const R = W - g
      const inkW1 = m.r1 - m.l1
      const inkW2 = m.r2 - m.l2
      // one size for both words, so that word one fills edge → right margin
      // and word two's prefix fills left margin → edge
      f = (100 * (R - L)) / (inkW1 + inkW2)
      f = Math.min(f, (0.2 * H) / (m.cap / 100))
      const s = f / 100
      const V = R - s * inkW1
      const capH = s * m.cap
      const bo = title.baselineOffset(f)
      // the letters touch the top edge and the reel starts right under them
      const capTop1 = 0
      x1 = V - s * m.l1
      y1 = capTop1 + capH - bo
      const top = capTop1 + capH
      const capTop2 = top + capH * 0.55
      x2 = V - s * m.r2
      y2 = capTop2 + capH - bo
      const bottom = Math.min(H * 0.7, top + H * 0.52)
      frame = { x: V, y: top, w: R - V, h: bottom - top, r: 0 }
      root.style.setProperty("--v", `${V}px`)
      blurb.style.left = `${V}px`
      blurb.style.top = `${bottom + H * 0.055}px`
      const cs = Math.min(W * 0.105, H * 0.22)
      cat0 = { x: R - cs * 0.96, y: H - cs - H * 0.012, s: cs }
      lineGap = capTop2 - capTop1
      // when word two climbs onto word one's row, word one steps right to make room for the last letter
      mergeShift = s * (m.r2full - m.r2) + f * 0.2
      exitReach = capTop1 + capH + f * 0.4 + H * 0.04
    } else {
      const inkW1 = m.r1 - m.l1
      const inkW2 = m.r2full - m.l2
      f = (100 * (W - 2 * g)) / Math.max(inkW1, inkW2)
      const s = f / 100
      const capH = s * m.cap
      const bo = title.baselineOffset(f)
      const capTop1 = Math.max(6, H * 0.008)
      x1 = g - s * m.l1
      y1 = capTop1 + capH - bo
      const capTop2 = capTop1 + capH * 1.24
      x2 = g - s * m.l2
      y2 = capTop2 + capH - bo
      const bTop = capTop2 + capH + H * 0.028
      blurb.style.left = `${g}px`
      blurb.style.top = `${bTop}px`
      const top = bTop + blurb.offsetHeight + H * 0.03
      const bottom = H - Math.max(64, H * 0.095)
      frame = { x: g, y: top, w: W - 2 * g, h: Math.max(120, bottom - top), r: 0 }
      root.style.setProperty("--v", `${g}px`)
      const cs = W * 0.24
      cat0 = { x: W - g - cs * 0.86, y: frame.y + frame.h - cs * 0.8, s: cs }
      lineGap = 0
      mergeShift = 0
      exitReach = capTop2 + capH + f * 0.4 + H * 0.04
    }
    title.place(f, x1, y1, x2, y2)
    blurbC = {
      x: parseFloat(blurb.style.left) + blurb.offsetWidth / 2,
      y: parseFloat(blurb.style.top) + blurb.offsetHeight / 2,
    }
    dif.style.width = `${W}px`
    dif.style.height = `${H}px`
    full = { x: 0, y: 0, w: W, h: H, r: 0 }
    const pw = narrow ? W * 0.46 : Math.max(220, W * 0.17)
    const ph = pw * (narrow ? 1.15 : 0.5)
    pre = { x: (W - pw) / 2, y: H + 8, w: pw, h: ph, r: 14 }
    const ds = clamp(W * 0.036, 42, 66)
    dock = { x: W - g - ds, y: Math.max(8, g * 0.9), s: ds }
    pixSize = narrow ? 14 : clamp(W * 0.012, 14, 26)
    // a card at full size: about 78% of the screen tall
    cardH = Math.min(H * 0.78, (W * (narrow ? 0.82 : 0.5)) / CARD_ASPECT)
    cardW = cardH * CARD_ASPECT
    root.style.setProperty("--cw", `${cardW}px`)
    barH = barIn.offsetHeight || 40
    gl.resize(W, H, dpr())
    // the canvas is sized for the cat at its largest (in the hero); smaller
    // places are a scale of it, and the drawing buffer follows the scale
    catBase = Math.max(opts.catSlot.offsetHeight, cat0.s, 40)
    catCanvas.style.width = catCanvas.style.height = `${(catBase * CAT_FRAME).toFixed(1)}px`
    // one drawing-buffer size for the whole journey (resizing it mid-scroll stutters)
    catRes = Math.round(catBase * CAT_FRAME * catDpr)
    cat?.setSize(catRes)
    lastWin = ""
  }

  // ---------- state ----------
  const intro = { p: 0, started: false, done: false }
  const catShow = { v: 0 }
  let catSpun = false
  let catLoading = false
  const ptr = { x: -9999, y: -9999, in: false }
  const cur = { x: -9999, y: -9999, s: 0 }
  let hoverAmt = 0
  let lastWin = ""
  let lastGlitch = 0
  let nextGlitch = 3
  let activeCard = -1
  let time = 0
  let lastRect: ReelRect = frame
  let stageTop = 0
  /** the reel full screen as the player: zoom 0..1 from `from`, brightness for the fade through black */
  const cinema = { on: false, zoom: 0, bright: 1, from: frame as ReelRect }

  window.addEventListener("pointerdown", (e) => {
    if (!catHero.on || !cat) return
    const dx = catHero.x - e.clientX
    const dy = catHero.y - e.clientY
    const r = catHero.s * 0.38
    // a click is a blow on the spot that was clicked
    if (Math.abs(dx) < r && Math.abs(dy) < r * 1.1) cat.slam(-dx / catHero.s, -dy / catHero.s)
  })

  window.addEventListener(
    "pointermove",
    (e) => {
      ptr.x = e.clientX
      ptr.y = e.clientY
      ptr.in = e.pointerType !== "touch"
    },
    { passive: true },
  )
  html.addEventListener("pointerleave", () => (ptr.in = false))

  /** the reel's rect while it arrives: up from below, then into its frame */
  function flyRect(): ReelRect {
    if (intro.p >= 1) return frame
    const p = intro.p
    const mid: ReelRect = { x: (W - pre.w) / 2, y: H * 0.52 - pre.h / 2, w: pre.w, h: pre.h, r: pre.r }
    if (p < 0.38) return lerpRect(pre, mid, outCubic(p / 0.38))
    return lerpRect(mid, frame, inOut((p - 0.38) / 0.62))
  }

  function playReel() {
    if (reel.paused) reel.play().catch(() => {})
  }

  /**
   * The section's arrival. Where the reel is comes from the turn (scrubbed, see
   * tick); what plays on its own clock is only the flicker of the type and the
   * cat's spin, which never hold the page.
   */
  function startIntro() {
    if (intro.started) return
    intro.started = true
    loadMedia()
    playReel()
  }
  let flickered = false
  function flickerIn() {
    if (flickered) return
    flickered = true
    const tl = gsap.timeline({ onComplete: () => void (intro.done = true) })
    title.flickerIn(tl, 0, 0.5)
    flickerWords(tl, blurbWords, 0.35, 0.5)
    flickerWords(tl, barWords, 0.15, 0.6)
    tl.call(() => spinCat(), [], 0.05)
  }

  function spinCat() {
    if (!cat?.ready || catSpun) return
    catSpun = true
    gsap.fromTo(cat.spin, { turn: -1 }, { turn: 0, duration: 1.9, ease: "power3.out" })
  }

  let mediaLoaded = false
  function loadMedia() {
    if (mediaLoaded) return
    mediaLoaded = true
    reel.preload = "auto"
    if (!reel.getAttribute("src")) reel.src = reel.dataset.src!
    reel.load()
  }

  function loadCat() {
    if (catLoading) return
    catLoading = true
    import("./cat3d")
      .then(({ Cat3D }) => {
        cat = new Cat3D(catCanvas)
        cat.setSize(catRes)
        return cat.load(opts.catModel ?? "/models/cat.glb")
      })
      .then(() => {
        root.classList.add("has-cat")
        catEntrance()
        if (intro.started) spinCat()
      })
      .catch((err) => console.warn("Cove: cat model unavailable", err))
  }

  /** The hero's entrance brings the cat in: it burns in, as it burns away (waits for the model). */
  let catEntranceDue = false
  function showCat() {
    catEntranceDue = true
    if (cat?.ready) catEntrance()
  }
  function catEntrance() {
    if (!catEntranceDue) return
    catEntranceDue = false
    catShow.v = 1
    heroCat.out = 1
    gsap.to(heroCat, { out: 0, duration: BURN_TIME, ease: "sine.inOut" })
  }

  // ---------- the reel becomes the player ----------
  function setCinema(on: boolean) {
    root.classList.toggle("is-cinema", on)
    html.classList.toggle("is-cinema", on)
    opts.onCinema(on)
  }

  function openReel() {
    if (cinema.on || !intro.started) return
    cinema.on = true
    cinema.from = { ...lastRect, y: lastRect.y + stageTop }
    cinema.zoom = 0
    cinema.bright = 1
    lenis.stop()
    setCinema(true)
    // the click is the gesture that allows sound; keep it silent until the restart
    reel.muted = false
    reel.volume = 0
    playReel()
    gsap.killTweensOf(cinema)
    gsap
      .timeline()
      .to(cinema, { zoom: 1, duration: 1.05, ease: "power3.inOut" }, 0)
      .to(cinema, { bright: 0, duration: 0.5, ease: "power1.in" }, 0.7)
      .call(() => {
        reel.pause()
        reel.currentTime = 0
      }, [], 1.25)
      // a second of black, then the film from the top, fading in
      .call(() => {
        reel.volume = 1
        playReel()
        player.attach(reel, hit, closeReel)
      }, [], 2.25)
      .to(cinema, { bright: 1, duration: 1.8, ease: "power1.inOut" }, 2.25)
  }

  function closeReel() {
    if (!cinema.on) return
    player.detach()
    gsap.killTweensOf(cinema)
    gsap
      .timeline({
        onComplete: () => {
          cinema.on = false
          setCinema(false)
          lenis.start()
        },
      })
      .to(cinema, { bright: 0, duration: 0.35, ease: "power1.in" }, 0)
      .call(() => {
        reel.muted = true
        reel.currentTime = 0
        playReel()
      }, [], 0.36)
      .to(cinema, { zoom: 0, duration: 0.95, ease: "power3.inOut" }, 0.4)
      .to(cinema, { bright: 1, duration: 0.6, ease: "power1.out" }, 0.5)
  }

  hit.addEventListener("click", openReel)

  // ---------- cards: their films, and their thumbnails until the film plays ----------
  const films = new CardFilms(deck)
  // a video with no portrait thumbnail (not a Short) falls back to the standard one;
  // YouTube answers a missing size with a 120×90 grey placeholder or an error
  deck.forEach((card) => {
    const img = card.querySelector("img")
    if (!img) return
    const swap = () => {
      const fb = img.dataset.fallback
      if (!fb) return
      delete img.dataset.fallback
      img.src = fb
    }
    img.addEventListener("error", swap)
    img.addEventListener("load", () => img.naturalWidth <= 120 && swap())
  })

  // ---------- resting places: one gesture, one step ----------
  // The page rests at the top (the hero), where the turn ends (the Works
  // section in place) and at each card. Between neighbouring resting places
  // the page follows the hand exactly (wheel, trackpad or finger, all through
  // Lenis); two rules keep it from feeling loose:
  //  - leash: one gesture never carries the page past the next resting place
  //    in its direction (a hard flick still lands on the next card, not three
  //    further on); a trackpad's inertia tail just runs out against it;
  //  - settle: when the hand lets go between two resting places of a snapping
  //    stretch (the turn, the cards), the page eases on to the next one in the
  //    direction it was moved, or back if it barely moved. It is a change of
  //    target for the same smoothing, so it never starts or stops abruptly,
  //    and any new input takes over at once.
  // The stretch where the reel grows is free: it rests wherever it is left.
  const N_CARDS = deck.length
  /** Page scroll at which card i rests. */
  const restY = (i: number) => Math.round(window.scrollY + cardsWrap.getBoundingClientRect().top - H + (CARD_LEAD + i) * H * CARD_UNIT)
  /** resting places, top to bottom, and whether the stretch below each one snaps */
  function rests(): { y: number; snapBelow: boolean }[] {
    const r = [
      { y: 0, snapBelow: true },
      { y: turn.end, snapBelow: false },
    ]
    for (let i = 0; i < N_CARDS; i++) r.push({ y: restY(i), snapBelow: i < N_CARDS - 1 })
    return r
  }
  const gesture = { from: 0, lo: -Infinity, hi: Infinity, lastAt: 0, lastDy: 0, armed: false }

  /** where a settle is gliding to (Lenis reports a programmatic glide's target as where it is now) */
  let settleTo: number | null = null
  /** Where the page is headed: a settle's resting place while it glides, else Lenis' target. */
  const headed = () => (settleTo !== null && lenis.isScrolling === "smooth" ? settleTo : lenis.targetScroll)

  /** A new gesture starts from where the page is headed: its leash is the resting places around that. */
  function startGesture() {
    const x = headed()
    settleTo = null
    const R = rests()
    let lo = -Infinity
    let hi = Infinity
    for (const r of R) {
      if (r.y < x - 2) lo = r.y
      if (r.y > x + 2 && hi === Infinity) hi = r.y
    }
    gesture.from = x
    gesture.lo = lo
    gesture.hi = hi
  }

  /** Where the page should come to rest, or null to leave it where it is. */
  function settleTarget(): number | null {
    const x = lenis.targetScroll
    const R = rests()
    for (let i = 0; i < R.length - 1; i++) {
      const a = R[i].y
      const b = R[i + 1].y
      if (x <= a + 1 || x >= b - 1) continue
      if (!R[i].snapBelow) {
        // the free stretch: only the short hold just past the turn's end snaps back
        if (i === 1 && x < a + HOLD * H) return a
        return null
      }
      const moved = x - gesture.from
      const L = b - a
      if (moved > L * 0.06) return b
      if (moved < -L * 0.06) return a
      return x - a < b - x ? a : b
    }
    return null
  }

  // the page's scroll gate: every wheel and touch event passes through here first
  opts.setScrollGate((e) => {
    if (cinema.on) return true
    const ev = e.event
    const now = performance.now()
    const dy = e.deltaY
    // a new gesture: a finger landing, or a wheel after a pause, or a fresh
    // flick rising out of the last one's inertia tail
    const fresh =
      ev.type === "touchstart" ||
      (ev.type === "wheel" && (now - gesture.lastAt > 160 || Math.abs(dy) > Math.abs(gesture.lastDy) * 2.5 + 8))
    if (fresh) startGesture()
    gesture.lastAt = now
    gesture.lastDy = dy
    gesture.armed = true
    if (ev.type === "touchstart" || dy === 0) return true
    const at = lenis.targetScroll
    if (ev.type === "touchend") {
      // letting go: Lenis throws the page on with the finger's speed; the throw
      // stops at the leash
      const to = at + lenis.velocity * (lenis.options.touchInertiaMultiplier ?? 35)
      if (to > gesture.hi || to < gesture.lo) {
        settleTo = clamp(to, gesture.lo, gesture.hi)
        lenis.scrollTo(settleTo, { lerp: lenis.options.syncTouchLerp ?? 0.075 })
        return false
      }
      return true
    }
    if (at + dy > gesture.hi) e.deltaY = Math.max(0, gesture.hi - at)
    else if (at + dy < gesture.lo) e.deltaY = Math.min(0, gesture.lo - at)
    // the gesture has reached its resting place: the page must not scroll natively either
    if (e.deltaY === 0 && ev.cancelable) ev.preventDefault()
    return true
  })
  // keys scroll the page natively; a key also counts as a gesture to settle after
  window.addEventListener("keydown", () => {
    startGesture()
    gesture.lastAt = performance.now()
    gesture.armed = true
  })

  // ---------- the frame loop ----------
  // All layout reads happen first, then all writes, so a frame never forces
  // the browser to lay the page out twice.
  function tick(_: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 1 / 20)
    time += dt

    // ---- reads ----
    // The section starts at the top of the page, under the hero; it counts as
    // "arrived" where the turn ends. rr / ir are where it would be if it began
    // there (so the reel's growth and the rest read as before); the real boxes
    // place the pinned layers.
    const turnEnd = turn.end
    const rrReal = root.getBoundingClientRect()
    const irReal = introWrap.getBoundingClientRect()
    const rr = { top: rrReal.top + turnEnd, bottom: rrReal.bottom }
    const ir = { top: irReal.top + turnEnd, bottom: irReal.bottom }
    const tt = turn.t
    const cardsR = cardsWrap.getBoundingClientRect()
    const slotR = opts.catSlot.getBoundingClientRect()
    const near = rrReal.top < H * 1.1 && rr.bottom > -H * 0.1
    let onHit = false
    let onCard: HTMLElement | null = null
    if (near && ptr.in && !coarse && !cinema.on) {
      const el = document.elementFromPoint(ptr.x, ptr.y)
      onHit = !!el?.closest(".work__hit") && intro.started
      onCard = (el?.closest(".card") as HTMLElement) || null
    }

    // ---- writes ----
    html.classList.toggle("in-work", rr.top < 70 && rr.bottom > 70)
    // the menu button shows once the heading has gone (the bottom row's links cover the first screen)
    html.classList.toggle("show-menu", tt >= 1 && -ir.top > H * (HOLD + GROW * 0.45))

    // phase A progress (after the hold), shared by the cat and the section
    stageTop = Math.min(Math.max(irReal.top, 0), irReal.bottom - H)
    const p = clamp((-ir.top - HOLD * H) / (H * GROW))

    // ---- depth: the same camera as the hero's turn ----
    // Things arrive rising out of the depth below (small, low, converging on a
    // point under the screen, they grow and climb into place) and leave rising
    // away into the depth above (toward the hero's vanishing point). `k` is
    // how near a piece is: nearer pieces travel further for the same scroll.
    // The section arrives with the turn's last 70%, landing exactly as it ends.
    const arrive = tt >= 1 ? 0 : 1 - smooth(clamp((tt - 0.3) / 0.7))
    const depthAt = (k: number, leave: number) =>
      arrive > 0
        ? { s: 1 / (1 + k * arrive), vx: W / 2, vy: VP_IN * H }
        : { s: 1 / (1 + k * leave), vx: W / 2, vy: VP_OUT * H }
    /** transform for a box centred at (cx, cy) placed at depth d, after moving it by (mx, my) */
    const depthTf = (d: { s: number; vx: number; vy: number }, cx: number, cy: number, mx = 0, my = 0) => {
      const x = d.vx + (cx + mx - d.vx) * d.s - cx
      const y = d.vy + (cy + my - d.vy) * d.s - cy
      return d.s > 0.9999 && !mx && !my ? "" : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${d.s.toFixed(4)})`
    }

    // ---- the cat ----
    // It never travels between sections. In the hero it stands in its place
    // and rises away with the hero, burning away as it goes (the first 55% of
    // the turn); it burns back in at the section's corner as the turn ends
    // (later it climbs to the logo's place). All of it follows the scroll, so
    // scrolling back plays it backwards.
    const heroOut = Math.max(heroCat.out, clamp(tt / 0.55))
    workCat = tt >= 1 ? 1 : clamp((tt - 0.62) / 0.38)
    const inHero = heroOut < 0.999
    let ccx: number
    let ccy: number
    let cs: number
    if (inHero) {
      ccx = slotR.left + slotR.width / 2
      ccy = slotR.top + slotR.height / 2
      cs = slotR.height
    } else {
      const ec = inOut(clamp(p / 0.85))
      const endLift = Math.min(0, cardsR.bottom - H)
      ccx = lerp(cat0.x + cat0.s / 2, dock.x + dock.s / 2, ec)
      ccy = lerp(cat0.y + stageTop + cat0.s / 2, dock.y + endLift + dock.s / 2, ec)
      cs = lerp(cat0.s, dock.s, ec)
      if (arrive > 0) {
        // (nearest of the section's pieces: it comes from furthest)
        const d = depthAt(1.3, 0)
        ccx = d.vx + (ccx - d.vx) * d.s
        ccy = d.vy + (ccy - d.vy) * d.s
        cs *= d.s
      }
    }
    const dissolve = inHero ? heroOut : 1 - inOut(workCat)
    let onCat = false
    if (ptr.in && !coarse && !cinema.on && dissolve < 0.5) {
      const r = cs * 0.38
      onCat = Math.abs(ptr.x - ccx) < r && Math.abs(ptr.y - ccy) < r * 1.1
    }
    // a slam: the pointer arriving on the hero cat fast is a blow on the spot it
    // lands on (the cat flashes there and a heat ring spreads from it)
    const pdt = Math.max(1 / 240, dt)
    const pdx = ptr.x - slamPrev.x
    const pdy = ptr.y - slamPrev.y
    const speed = Math.hypot(pdx, pdy) / pdt
    if (inHero && onCat && !slamPrev.on && speed > 900 && slamPrev.x > -9000) cat?.slam((ptr.x - ccx) / cs, (ptr.y - ccy) / cs)
    slamPrev.x = ptr.x
    slamPrev.y = ptr.y
    slamPrev.on = onCat
    catHero = { x: ccx, y: ccy, s: cs, on: inHero && dissolve < 0.5 }
    const catOn = !!cat?.ready && catShow.v > 0.001 && dissolve < 0.999 && ccy - cs < H && ccy + cs > 0 && !cinema.on
    catCanvas.style.visibility = catOn ? "visible" : "hidden"
    if (catOn && cat) {
      const half = (catBase * CAT_FRAME) / 2
      catCanvas.style.transform = `translate3d(${(ccx - half).toFixed(1)}px, ${(ccy - half).toFixed(1)}px, 0) scale(${(cs / catBase).toFixed(4)})`
      catCanvas.style.opacity = String(catShow.v)
      // matte grey with the heat wave in the hero, the sketch in the Works section
      cat.gold = inHero ? 1 : 0
      cat.dissolve = dissolve
      cat.setHatchScale((cs * CAT_FRAME * (window.devicePixelRatio || 1)) / Math.max(1, catRes))
      // in the hero the cat turns to face the pointer, wherever it is; in its
      // corner it turns to look at what you are pointing at
      if (inHero) {
        cat.look = ptr.in ? { x: clamp((ptr.x - ccx) / (W * 0.45), -1, 1), y: clamp((ptr.y - ccy) / (H * 0.55), -1, 1) } : null
        if (!ptr.in) cat.yawTarget = CAT_REST
      } else {
        cat.look = null
        cat.yawTarget = onHit || onCard || onCat ? CAT_HOVER : CAT_REST
      }
      cat.update(dt)
    }

    if (scrollHint) scrollHint.style.opacity = String(1 - clamp(window.scrollY / (H * 0.18)))

    // ---- settle: the hand has let go between two resting places ----
    if (gesture.armed && performance.now() - gesture.lastAt > 110 && !lenis.isTouching && !cinema.on && !lenis.isStopped) {
      gesture.armed = false
      const to = settleTarget()
      if (to !== null && Math.abs(to - lenis.targetScroll) > 0.5) {
        settleTo = to
        lenis.scrollTo(to, { lerp: 0.055 })
      }
    }

    if (!near && !cinema.on) {
      if (!reel.paused && !(cardsR.top <= 1 && cardsR.bottom >= H - 1)) reel.pause()
      cursor.style.opacity = "0"
      return
    }
    // the arrival follows the turn: the reel card starts rising a quarter of
    // the way in and lands in its frame as the turn ends; the type flickers in
    // once the section is mostly uncovered
    if (!intro.started && tt > 0) startIntro()
    intro.p = clamp((tt - 0.25) / 0.75)
    if (tt > 0.6) flickerIn()

    // the reel loops its opening while it is part of the page
    if (!cinema.on && reel.currentTime >= LOOP_END) reel.currentTime = 0

    // ---- phase A: the reel grows to the whole screen over two screens of scroll ----
    const e = inOut(p)
    const introVisible = ir.bottom > 0 && ir.top < H
    let rect = lerpRect(flyRect(), full, e)
    lastRect = rect

    // heading: the second word climbs onto the first word's row, then both leave
    const conv = narrow ? 0 : inOut(clamp(p / 0.5))
    const exitK = inOut(clamp((p - 0.28) / 0.6))
    const exitY = -exitK * exitReach
    // the heading is the farthest piece: it arrives gently and recedes as it leaves
    title.offset(conv * mergeShift, exitY, 0, -conv * lineGap + exitY * 1.04, depthAt(0.8, exitK * 0.7))
    // the blurb sits nearer: it rises from further below and recedes faster
    const blurbOut = clamp(p * 2.6)
    blurb.style.transform = depthTf(depthAt(1.15, blurbOut * 0.9), blurbC.x, blurbC.y, 0, -e * H * 0.32)
    blurb.style.opacity = String(1 - blurbOut)

    // the white heading shows only through a window the size of the reel
    const wx = rect.x.toFixed(1)
    const wy = rect.y.toFixed(1)
    const ww = rect.w.toFixed(1)
    const wh = rect.h.toFixed(1)
    const key = `${wx},${wy},${ww},${wh}`
    if (key !== lastWin) {
      lastWin = key
      win.style.transform = `translate3d(${wx}px, ${wy}px, 0)`
      win.style.width = `${ww}px`
      win.style.height = `${wh}px`
      dif.style.transform = `translate3d(${-rect.x}px, ${-rect.y}px, 0)`
      hit.style.transform = win.style.transform
      hit.style.width = win.style.width
      hit.style.height = win.style.height
    }
    chip.style.transform = `translate3d(${(rect.x + rect.w / 2).toFixed(1)}px, ${(rect.y + rect.h / 2).toFixed(1)}px, 0)`
    hit.tabIndex = intro.started ? 0 : -1

    // ---- the reel ----
    hoverAmt += ((onHit ? 1 : 0) - hoverAmt) * (1 - Math.exp(-dt * 9))
    if (cinema.on) {
      // full screen from wherever it was: the canvas is fixed to the viewport now
      rect = lerpRect(cinema.from, { x: 0, y: 0, w: W, h: H, r: 0 }, cinema.zoom)
      gl.render(rect, pixSize, hoverAmt * (1 - cinema.zoom), 0, cinema.bright)
    } else if (introVisible) {
      if (intro.started) playReel()
      const ip = intro.p
      const introAmt = 1 - clamp((ip - 0.3) / 0.62)
      const sweep = (1 - clamp(ip / 0.95)) * 1.3
      const pix = lerp(pixSize * 1.7, pixSize, clamp(ip * 1.2))
      const amt = Math.max(introAmt, hoverAmt)
      if (intro.started) gl.render(rect, pix, amt, sweep)
      else gl.clear()
    } else if (!reel.paused) reel.pause()

    // ---- idle hiccups in the heading ----
    if (intro.done && introVisible && p < 0.25 && time - lastGlitch > nextGlitch) {
      lastGlitch = time
      nextGlitch = 2.4 + Math.random() * 3
      title.glitch()
      if (Math.random() < 0.35) gsap.delayedCall(0.12, () => title.glitch())
    }

    // ---- cards (after the reference recording) ----
    // A card appears small near the middle and grows as you scroll, its top
    // climbing until it sits on the top edge of the screen. Then it is peeled
    // off like a sticky note: it pivots on its top edge, the bottom lifts
    // toward you and up, it twists and leaves through a top corner, one card
    // to the left, the next to the right, while the next card is already
    // growing underneath.
    const u = (H - cardsR.top) / (H * CARD_UNIT)
    const N = deck.length
    const cx0 = W * 0.5
    const deckPos: number[] = []
    deck.forEach((card, i) => {
      const s = u - CARD_LEAD - i // -1 appearing .. 0 full size .. 1 peeled away
      deckPos.push(s)
      const show = s > -1 && s < 1.02
      card.style.visibility = show ? "visible" : "hidden"
      if (!show) return
      // even cards leave to the left, odd ones to the right
      const side = i % 2 === 0 ? -1 : 1
      let ty: number
      let sc: number
      let tx = 0
      let rx = 0
      let rz = 0
      // at rest the card is centred on the screen
      const restTop = (H - cardH) / 2
      if (s <= 0) {
        // grow: from 45% size, a little below the middle, to full size centred
        const k = inOut(clamp(s + 1))
        sc = lerp(0.45, 1, k)
        const smallTop = H * 0.56 - (cardH * 0.45) / 2
        ty = lerp(smallTop, restTop, k)
      } else {
        // peel: slides up off the screen, bottom swings up toward you, twists out to its side
        const k = s
        const e2 = k * k
        sc = 1 + k * 0.05
        ty = restTop - k * (H * 0.1 + restTop * 0.6) - e2 * (H * 0.32 + restTop)
        rx = Math.min(70, k * 48 + e2 * 18)
        rz = side * (k * 15 + e2 * 7)
        tx = side * (k * W * 0.07 + e2 * W * 0.16)
      }
      card.style.transform =
        `translate3d(${(cx0 - cardW / 2 + tx).toFixed(1)}px, ${ty.toFixed(1)}px, 0) ` +
        `rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${sc.toFixed(4)})`
      // the card being peeled lies on top of the one growing beneath it
      card.style.zIndex = String(10 + N - i)
    })
    // the card in front plays its film while the deck is on screen
    films.update(deckPos, cardsR.top < H && cardsR.bottom > 0 && !cinema.on)
    const act = Math.round(clamp(u - CARD_LEAD - 0.35, 0, N - 1))
    if (act !== activeCard) {
      activeCard = act
      counter.textContent = `(${String(act + 1).padStart(2, "0")}—${String(N).padStart(2, "0")})`
    }
    // the cards' words arrive out of the depth as their screen comes up, and
    // recede into the depth above as it leaves after the last card
    const cIn = cardsR.top > 0 ? clamp(cardsR.top / H) : 0
    const cOut = cardsR.bottom < H ? clamp((H - cardsR.bottom) / H) : 0
    let ctTf = ""
    if (cIn > 0) {
      // the layer is not pinned yet: its own top is the cards' top
      const sIn = 1 / (1 + 0.9 * smooth(cIn))
      ctTf = `scale(${sIn.toFixed(4)})`
      cardsText.style.transformOrigin = `50% ${(VP_IN * H - cardsR.top).toFixed(1)}px`
    } else if (cOut > 0) {
      const sOut = 1 / (1 + 0.9 * smooth(cOut))
      ctTf = `scale(${sOut.toFixed(4)})`
      // (the layer stays pinned to the top until the cards' bottom passes it)
      cardsText.style.transformOrigin = `50% ${(VP_OUT * H - Math.min(0, cardsR.bottom)).toFixed(1)}px`
    }
    // it fades as it recedes, and is gone before the next section comes under it
    const ctOp = cOut > 0 ? 1 - smooth(clamp(cOut * 1.5)) : 1
    if (ctTf !== lastCtTf) {
      lastCtTf = ctTf
      cardsText.style.transform = ctTf
      cardsText.style.opacity = ctOp >= 1 ? "" : ctOp.toFixed(3)
      cardsText.style.visibility = ctOp <= 0.001 ? "hidden" : ""
    }

    // ---- the bottom row: ink on the ground, white over the reel or the cards ----
    // (it arrives out of the depth with the section; it never leaves)
    const barTf = arrive > 0 ? depthTf(depthAt(0.6, 0), W / 2, H - barH / 2) : ""
    if (barTf !== lastBarTf) {
      lastBarTf = barTf
      barIn.style.transform = barTf
    }
    const barTop = H - barH
    const overReel = rect.y + rect.h + stageTop > barTop + barH * 0.4 && rect.x < W * 0.6 && introVisible
    const overCards = cardsR.top < barTop + barH * 0.5
    bar.classList.toggle("is-light", overReel || overCards)

    // ---- the cursor chip ----
    // the chip promises a film: only the reel plays one (the cards are placeholders)
    const want = onHit
    cur.s += ((want ? 1 : 0) - cur.s) * (1 - Math.exp(-dt * 14))
    if (cur.x < -9000) {
      cur.x = ptr.x
      cur.y = ptr.y
    }
    cur.x += (ptr.x - cur.x) * (1 - Math.exp(-dt * 18))
    cur.y += (ptr.y - cur.y) * (1 - Math.exp(-dt * 18))
    cursor.style.opacity = cur.s > 0.01 ? "1" : "0"
    cursor.style.transform = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0) scale(${cur.s.toFixed(3)})`
    root.classList.toggle("is-pointing", want)
  }

  layout()
  loadCat()
  gsap.ticker.add(tick)
  let rT = 0
  window.addEventListener("resize", () => {
    clearTimeout(rT)
    rT = window.setTimeout(layout, 90)
  })
  // the web font may land after the first measure
  document.fonts?.ready.then(() => layout())
  // start fetching while the visitor is still on the hero, once they scroll
  const early = () => {
    if (window.scrollY > 30) {
      loadMedia()
      window.removeEventListener("scroll", early)
    }
  }
  window.addEventListener("scroll", early, { passive: true })
  window.setTimeout(loadMedia, 5000)

  return { layout, showCat }
}
