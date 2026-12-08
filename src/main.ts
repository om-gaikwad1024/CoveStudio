import "lenis/dist/lenis.css"
import "./style.css"
import "./work.css"
import "./site.css"

import gsap from "gsap"
import Lenis from "lenis"
import { Stage } from "./gl/stage"
import { Globe, Tilt, elementInverse, globeUniforms } from "./hero"
import { initWork } from "./work/work"
import { Turn } from "./turn"
import { initShell } from "./shell"
import { preloadHome } from "./preload"
import { cardHTML, countText, loadLive, type FilmsDoc } from "./site/films"

const root = document.documentElement

// the cards' live list (saved from the admin panel) comes in while the page loads
const liveFilms = loadLive(6000)

/** the live cards replace the ones the page was built with, before the deck starts */
function applyFilms(doc: FilmsDoc) {
  const deck = document.querySelector(".work__deck")
  if (deck) deck.innerHTML = doc.cards.map(cardHTML).join("")
  document.querySelectorAll("[data-work-count]").forEach((el) => (el.textContent = countText(doc.work.length)))
}
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image()
    img.decoding = "async"
    img.onload = () => res(img)
    img.onerror = rej
    img.src = src
  })
}

/**
 * Decodes an image off the page (a detached copy of the same URL). In-page
 * images inside the still-hidden document can stall decode() indefinitely in
 * Chrome, so the loader never waits on those - and never waits forever.
 */
function decoded(img: HTMLImageElement, timeout = 2500) {
  const probe = new Image()
  probe.src = img.currentSrc || img.src
  const done = probe.decode ? probe.decode().catch(() => {}) : Promise.resolve()
  return Promise.race([done, new Promise<void>((r) => setTimeout(r, timeout))])
}

async function fontsReady() {
  try {
    // a missing font file must not hold the loader for long
    await Promise.race([
      Promise.all([
        document.fonts.load('500 100px "Helvetica Now Display"'),
        document.fonts.load('400 16px "Helvetica Now Display"'),
        document.fonts.load('700 16px "Helvetica Now Display"'),
      ]).then(() => document.fonts.ready),
      new Promise((r) => setTimeout(r, 1800)),
    ])
  } catch {
    /* fall back to system fonts */
  }
}

/** Entrance of the wordmark (0 hidden .. 1 whole), shared by the DOM and the GPU mark. */
const wipe = { u: 0 }

/**
 * The wordmark burns in the way the cat burns away: a soft front sweeps across
 * it from the top right to the bottom left, and behind the front it shimmers
 * in a heat haze that settles as it lands, with a warm glow that cools off.
 */
function burnIn(mark: HTMLElement, p: number) {
  const disp = document.querySelector("#heat-in feDisplacementMap")
  if (p >= 1) {
    mark.style.removeProperty("mask-image")
    mark.style.removeProperty("-webkit-mask-image")
    mark.style.filter = ""
    disp?.setAttribute("scale", "0")
    return
  }
  const f = -18 + p * 136 // the front's position along the diagonal, %
  const mask = `linear-gradient(to bottom left, #000 ${(f - 16).toFixed(1)}%, rgba(0,0,0,0.35) ${(f - 6).toFixed(1)}%, transparent ${f.toFixed(1)}%)`
  mark.style.setProperty("mask-image", mask)
  mark.style.setProperty("-webkit-mask-image", mask)
  const heat = Math.pow(1 - p, 1.4)
  disp?.setAttribute("scale", (64 * heat).toFixed(1))
  mark.style.filter = `url(#heat-in) drop-shadow(0 0 ${(6 + 22 * heat).toFixed(1)}px rgba(255, 140, 60, ${(0.75 * heat).toFixed(3)}))`
}

// ---------- the page's entrance, played once the screen has flooded black ----------
function entrance(showCat: () => void) {
  const tl = gsap.timeline({ paused: true })
  const chrome = gsap.utils.toArray<HTMLElement>(".chrome__in > *")
  const mark = $(".hero__wordmark")

  tl.addLabel("open", 0)
    .call(() => root.classList.remove("is-loading"), [], 0)
    // the wordmark burns in through a heat haze (its transform belongs to the tilt)
    .call(() => burnIn(mark, 0), [], "open")
    .set(mark, { opacity: 1 }, "open")
    .fromTo(
      wipe,
      { u: 0 },
      {
        u: 1,
        duration: 1.4,
        ease: "sine.inOut",
        onUpdate: () => burnIn(mark, wipe.u),
        onComplete: () => burnIn(mark, 1),
      },
      "open",
    )
    // the header and the objects arrive out of the depth below, like everything else on the site
    .fromTo(
      chrome,
      { opacity: 0, y: 46, scale: 0.82 },
      { opacity: 1, y: 0, scale: 1, duration: 1.2, ease: "power3.out", stagger: 0.07, clearProps: "transform" },
      "open+=0.1",
    )
    .fromTo(
      [".hero__services", ".hero__case", ".hero__cone"],
      { opacity: 0, y: 110, scale: 0.7 },
      { opacity: 1, y: 0, scale: 1, duration: 1.35, ease: "power3.out", stagger: 0.09, clearProps: "transform" },
      "open+=0.25",
    )
    // the cat burns in with it
    .call(showCat, [], "open")
  return tl
}

// nothing on the page is draggable (images, or a selection carrying them)
document.addEventListener("dragstart", (e) => e.preventDefault())

async function boot() {
  // Smooth scroll for the whole page. The page always opens at the top, so the
  // sections play in order; scrolling waits until the loader has finished.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual"
  window.scrollTo(0, 0)
  // Every wheel / touch gesture passes a gate first (see work.ts): it may
  // shorten the gesture so one gesture never runs past the next resting place.
  // Touch is driven by Lenis too (syncTouch), so a finger, a wheel and a
  // trackpad all move the page through the same smoothing.
  let scrollGate: ((e: { deltaY: number; event: Event }) => boolean) | null = null
  const lenis = new Lenis({
    lerp: 0.075,
    wheelMultiplier: 0.85,
    touchMultiplier: 1.4,
    smoothWheel: true,
    syncTouch: true,
    virtualScroll: (e) => (scrollGate ? scrollGate(e as { deltaY: number; event: Event }) : true),
  })
  gsap.ticker.add((t) => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
  lenis.stop()

  // menu, page transitions, film player, reveals and the sections after the cards
  const shell = initShell(lenis)
  // reached through a page transition: the curtain is down instead of the white loader
  const arriving = shell.transitions.covered

  // The hero -> Works turn, scrubbed by the scroll (see turn.ts). Nearer pieces
  // (larger numbers) rise and shrink faster than far ones.
  const heroEl = $(".hero")
  const depths = Array.from(document.querySelectorAll<HTMLElement>(".hero .depth, .hero-objects .depth"))
  // (the wordmark starts out moving about as fast as the scroll; the CD, the
  // nearest, about twice as fast; the header, the farthest, about half)
  const depthOf = (el: HTMLElement) => {
    if (el.querySelector(".hero__mark")) return 0.85
    if (el.querySelector(".hero__cat")) return 1.0
    if (el.querySelector(".hero__services")) return 1.15
    if (el.querySelector(".hero__case")) return 1.35
    if (el.querySelector(".hero__cone")) return 1.25
    return 1
  }
  const turn = new Turn(
    heroEl,
    [heroEl, $(".hero-objects"), $(".chrome")],
    [[$(".chrome__in"), 0.6], ...depths.map((el) => [el, depthOf(el)] as [HTMLElement, number])],
    () => $(".work__stage").clientHeight || window.innerHeight,
  )
  lenis.on("scroll", () => turn.apply(lenis.scroll))
  turn.apply(0)

  const canvas = $<HTMLCanvasElement>("#gl")
  const loader = $(".loader")
  const loaderIcon = $(".loader__icon")

  let stage: Stage | null = null
  try {
    stage = new Stage({ canvas })
  } catch (err) {
    console.warn("Cove: running without WebGL", err)
    root.classList.add("no-gl")
    canvas.remove()
  }

  // living chrome and objects
  const globe = new Globe($<SVGSVGElement>(".globe"))
  const wordmark = new Tilt($(".hero__wordmark"), { maxX: 7, maxY: 9, reach: 1.25, shift: 6, perspective: 1400 })
  const cdCase = new Tilt($(".hero__case-tilt"), { maxX: 14, maxY: 18, reach: 1.6, shift: 4, perspective: 600, float: true })
  const cone = new Tilt($(".hero__cone img"), { maxX: 10, maxY: 16, reach: 1.6, shift: 4, perspective: 600, float: true })

  // The CD: hovering spins the disc up and plays it on a loop; leaving winds it
  // down to a stop where it is, like a real player. Safari cannot draw WebM
  // with alpha, so it gets a version flattened onto the page colour.
  const caseEl = $(".hero__case")
  const cd = $<HTMLVideoElement>(".hero__cd")
  const safari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent)
  const cdSrc = safari ? "/img/cd-play.mp4" : "/img/cd-play.webm"
  const IDLE_FRAME = 2.75 // the lime cat disc, same as the still
  let cdTarget = 0
  let cdRate = 0
  let cdStarted = false
  const loadCd = () => {
    if (cd.src) return
    cd.src = cdSrc
    cd.preload = "auto"
    cd.addEventListener("loadedmetadata", () => {
      if (!cdStarted) cd.currentTime = IDLE_FRAME
    }, { once: true })
  }
  caseEl.addEventListener("pointerenter", () => {
    loadCd()
    cdTarget = 1
    if (cd.paused) {
      cd.playbackRate = Math.max(0.0625, cdRate || 0.2)
      cd.play().then(() => {
        cdStarted = true
        caseEl.classList.add("has-played")
      }).catch(() => {})
    }
  })
  caseEl.addEventListener("pointerleave", () => (cdTarget = 0))
  const spinCd = (dt: number) => {
    if (cd.paused && cdTarget === 0) return
    // spin-up is quicker than the wind-down, as with a real disc
    const k = 1 - Math.exp(-dt * (cdTarget > cdRate ? 4.5 : 3))
    cdRate += (cdTarget - cdRate) * k
    if (cdTarget === 0 && cdRate < 0.07) {
      cd.pause()
      cdRate = 0
      return
    }
    cd.playbackRate = Math.max(0.0625, cdRate)
  }
  if (stage) stage.start()

  const markEl = $(".hero__wordmark")
  const globeSvg = $<SVGSVGElement>(".globe")
  const badge = $(".chrome__badge")
  const tick = (dt: number) => {
    globe.update(dt)
    const ptr = stage?.ptr ?? lastPtr
    wordmark.update(dt, ptr)
    cdCase.update(dt, ptr)
    cone.update(dt, ptr)
    spinCd(dt)
    if (!stage) return
    // hand the moving marks to the GPU, so the ink drags and colours them without a mask repaint
    const L = stage.live
    const dpr = stage.deviceScale
    const H = stage.deviceHeight
    elementInverse(markEl, dpr, H, L.markInv)
    stage.markShownPx = markEl.offsetWidth * dpr
    L.markOn = root.classList.contains("is-loading") ? 0 : parseFloat(getComputedStyle(markEl).opacity) || 0
    // (where the turn's front has uncovered it, the mark is gone from the page too)
    if (turn.t > 0) {
      const mr = markEl.parentElement!.getBoundingClientRect()
      L.markOn *= turn.alphaAt(mr.left + mr.width / 2, mr.top + mr.height / 2)
    }
    L.markClip = wipe.u
    const g = globeUniforms(globe, globeSvg, dpr, H)
    let gOp = badge.offsetParent ? parseFloat(getComputedStyle(badge).opacity) || 0 : 0
    if (turn.t > 0) {
      const br = badge.getBoundingClientRect()
      gOp *= turn.alphaAt(br.left + br.width / 2, br.top + br.height / 2)
    }
    if (g) {
      L.globe = [g.globe[0], g.globe[1], g.globe[2], root.classList.contains("is-loading") ? 0 : gOp]
      L.mer = [g.mer[0], g.mer[1], g.mer[2]]
    }
  }
  const lastPtr = { x: -9999, y: -9999, over: false, down: false }
  if (!stage) {
    window.addEventListener("pointermove", (e) => Object.assign(lastPtr, { x: e.clientX, y: e.clientY, over: true }))
    gsap.ticker.add((_, d) => tick(d / 1000))
  }

  // Wait for what the first screen needs, the 3D cat included, and show how
  // far along it is (on the loader, or on the curtain after a page transition).
  const pctEl = document.querySelector<HTMLElement>(".loader__pct")
  const barEl = document.querySelector<HTMLElement>(".loader__bar i")
  const showPct = (p: number) => {
    if (pctEl) pctEl.textContent = `${Math.round(p * 100)}%`
    if (barEl) barEl.style.transform = `scaleX(${p.toFixed(3)})`
    if (arriving) shell.transitions.progress(p)
  }
  const minWait = new Promise((r) => setTimeout(r, arriving ? 250 : 700))
  const pre = await Promise.race([
    preloadHome(
      [
        loadImage("/img/cat-icon.webp").catch(() => null),
        decoded($<HTMLImageElement>(".hero__wordmark")),
        decoded($<HTMLImageElement>(".hero__case-img")),
        decoded($<HTMLImageElement>(".hero__cone img")),
        fontsReady(),
        minWait,
      ],
      showPct,
    ),
    // a very slow connection never holds the page for ever: the cat then follows on its own
    new Promise<{ catModel: null }>((r) => setTimeout(() => r({ catModel: null }), 20000)),
  ])
  showPct(1)
  if (stage) stage.setMarkImage($<HTMLImageElement>(".hero__wordmark"))
  stage?.mask.invalidateFonts()
  // the front also wipes the letters it has uncovered out of the ink's mask
  stage?.mask.addSource({ paint: (ctx) => turn.paintMask(ctx) })
  turn.measure()
  turn.apply(lenis.scroll)
  // One ink trail for the whole page, one rule (see gl/stage.ts): white ink
  // laid over everything in "difference", so whatever lies under it inverts.
  // It steps aside only while a film fills the screen.
  let stageOn = true
  let cinema = false
  let entranceLive = true
  const syncStage = () => {
    if (!stage || stage.loaderT !== null) return
    const difEl = document.getElementById("gl-dif")
    if (cinema && stageOn) {
      stageOn = false
      stage.stop()
      canvas.style.visibility = "hidden"
      if (difEl) difEl.style.visibility = "hidden"
    } else if (!cinema && !stageOn) {
      stageOn = true
      canvas.style.visibility = ""
      if (difEl) difEl.style.visibility = ""
      stage.start()
    }
    // while the hero is turning away its type moves every frame: the ink's
    // picture of it is repainted every frame, and once more when it settles
    stage.maskLive = entranceLive || (turn.t > 0 && turn.t < 1)
    stage.mask.dirty = true
  }
  lenis.on("scroll", syncStage)
  window.addEventListener("resize", () => {
    turn.measure()
    turn.apply(lenis.scroll)
    syncStage()
    stage?.mask.invalidateFonts()
  })
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !stageOn) stage?.stop()
  })

  // the cards: the live list if it has come (it nearly always has by now)
  const films = await Promise.race([liveFilms, new Promise<null>((r) => setTimeout(() => r(null), 400))])
  if (films) applyFilms(films)

  // the Works section measures its type now that the fonts are in
  let work: ReturnType<typeof initWork> = null
  try {
    work = initWork({
      lenis,
      setScrollGate: (g) => (scrollGate = g),
      turn,
      catModel: pre.catModel,
      catSlot: $(".hero__cat"),
      onCinema: (on) => {
        cinema = on
        syncStage()
      },
    })
  } catch (err) {
    console.warn("Cove: works section failed to start", err)
  }

  const tl = entrance(() => work?.showCat())

  if (!stage) {
    gsap.to(loader, { opacity: 0, duration: 0.5, onComplete: () => loader.remove() })
    tl.play()
    lenis.start()
    shell.transitions.arrive()
    return
  }

  // The cat gives a little jump and drops into a bead; the bead floods outward
  // in black until the screen is dark; then the page enters on black.
  const END_AT = stage.loaderDuration()
  gsap
    .timeline()
    .to(loaderIcon, { scale: 1.16, duration: 0.14, ease: "power2.out" })
    .to(loaderIcon, { scale: 0, duration: 0.2, ease: "power3.in" })

  // dev only: ?freeze=0.6 holds the loader at that second
  const freeze = import.meta.env.DEV ? parseFloat(new URLSearchParams(location.search).get("freeze") || "") : NaN
  if (import.meta.env.DEV) (window as any).__cove = { stage, tl, lenis, turn }

  // Over the hero the ink is the original trail (#gl, normal blending). Over
  // the Works section the same pixels are shown through #gl-dif in
  // "difference", so they invert the section underneath. While the turn's
  // front is on screen both show, each clipped to its side of the front's
  // middle line; otherwise only one does.
  const dif = $<HTMLCanvasElement>("#gl-dif")
  const difCtx = dif.getContext("2d")
  let inkReady = false
  let lastSplit = ""
  stage.afterFrame = () => {
    if (!inkReady) return
    const t = turn.t
    const mode = t <= 0 ? "hero" : t >= 1 ? "page" : "split"
    const key = mode === "split" ? `split:${t.toFixed(4)}` : mode
    if (key !== lastSplit) {
      lastSplit = key
      canvas.style.mixBlendMode = mode === "page" ? "difference" : ""
      dif.style.display = mode === "split" ? "block" : "none"
      if (mode === "split") {
        const W = window.innerWidth
        const H = window.innerHeight
        const line = turn.splitPolygon().join(", ")
        canvas.style.clipPath = `polygon(0px 0px, ${W}px 0px, ${line})`
        dif.style.clipPath = `polygon(${line}, 0px ${H}px, ${W}px ${H}px)`
      } else canvas.style.clipPath = ""
    }
    if (mode === "split" && difCtx) {
      if (dif.width !== canvas.width) dif.width = canvas.width
      if (dif.height !== canvas.height) dif.height = canvas.height
      difCtx.clearRect(0, 0, dif.width, dif.height)
      difCtx.drawImage(canvas, 0, 0)
    }
  }

  stage.maskLive = true
  const opened = () => {
    tl.eventCallback("onComplete", () => {
      entranceLive = false
      stage!.maskLive = turn.t > 0 && turn.t < 1
      stage!.mask.dirty = true
      // the hero's pieces are at rest now: measure where they stand
      turn.measure()
      turn.apply(lenis.scroll)
      loadCd()
      syncStage()
    })
  }
  if (arriving) {
    // no white loader: the curtain lifts off the hero as it enters
    loader.remove()
    stage.loaderT = null
    inkReady = true
    stage.onFrame = (dt) => tick(dt)
    shell.transitions.progress(null)
    tl.play()
    lenis.start()
    opened()
    shell.transitions.arrive()
    return
  }
  stage.loaderT = 0
  let done = false
  stage.onFrame = (dt) => {
    tick(dt)
    if (stage!.loaderT === null) return
    if (!isNaN(freeze)) {
      stage!.loaderT = freeze
      return
    }
    stage!.loaderT += dt
    if (!done && stage!.loaderT >= END_AT) {
      done = true
      stage!.loaderT = null
      loader.remove()
      // the loader is over: from here the ink follows the hero's edge
      inkReady = true
      tl.play()
      lenis.start()
      opened()
    }
  }
}

boot()
