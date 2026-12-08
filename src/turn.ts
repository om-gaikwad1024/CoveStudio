// The turn from the hero to the Works section, scrubbed by the scroll.
//
// The hero is a fixed layer lying over the Works section's first screen. Over
// the first TURN screens of scroll:
//  - everything in the hero rises toward a vanishing point high above the
//    screen and shrinks, as if flying up and away; each piece sits at its own
//    depth, so nearer pieces (the CD, the cone) travel faster than far ones
//    (the header), and the scene separates in parallax;
//  - a soft arched front (black, through deep green, to lime) lifts away from
//    the bottom of the screen, its middle hanging lowest, uncovering the Works
//    section underneath.
// Nothing here runs on time: every frame is a function of the scroll position,
// so the turn is exactly as fast as the hand on the wheel, trackpad or screen,
// and scrolling back plays it backwards.
//
// Performance: everything that moves per frame is a compositor-only change.
// The hero's dark ground is one fixed gradient image (the "curtain") that only
// slides up; each piece of the hero only moves, scales and fades. (Masking the
// hero's layers with a moving gradient was tried: re-rasterising three
// full-screen masks every frame dropped frames on integrated GPUs.)

/** Screens of scroll the turn takes. Keep in sync with --turn in work.css. */
export const TURN = 1.2

/** Where the soft front's opaque part ends (fraction of the ellipse); it is clear at 1. */
const SOLID = 0.72
/** the line the trail's two halves meet on: the middle of the soft band */
const MID = 0.86

export interface Ellipse {
  cx: number
  cy: number
  rx: number
  ry: number
}

interface Layer {
  el: HTMLElement
  /** how fast it recedes: nearer pieces larger */
  k: number
  /** its centre at rest, in its own box */
  ox: number
  oy: number
  /** its centre and half height at rest, on screen */
  cx: number
  cy: number
  hh: number
  /** last opacity written (so unchanged ones are not rewritten) */
  op: number
}

export class Turn {
  /** 0 the hero .. 1 the Works section in place */
  t = 0
  /** the front's ellipse on screen, for the trail and its mask */
  readonly e: Ellipse = { cx: 0, cy: 0, rx: 1, ry: 1 }
  private layers: Layer[] = []
  private W = 1
  /** the scroll's unit: the small viewport's height, like the CSS (svh) */
  private H = 1
  /** the screen the turn is drawn on: the fixed hero's height */
  private D = 1
  private shown = false
  private lastT = -1
  /** the hero's dark ground: a gradient ellipse that slides up off the screen */
  private curtain: HTMLElement
  private cy0 = 0
  private cy1 = 0

  constructor(
    private hero: HTMLElement,
    /** layers hidden once the turn is over (the hero, its objects, the header) */
    private layered: HTMLElement[],
    /** [element, depth] pairs that rise, shrink and fade */
    private depth: [HTMLElement, number][],
    /** the small viewport's height (the scroll lengths in the CSS are in svh) */
    private heightOf: () => number = () => window.innerHeight,
  ) {
    this.curtain = document.createElement("div")
    this.curtain.className = "hero__curtain"
    this.curtain.setAttribute("aria-hidden", "true")
    hero.prepend(this.curtain)
    this.measure()
  }

  /** Viewport height the turn is measured in (the small viewport, like the CSS). */
  get height() {
    return this.H
  }
  /** Page scroll at which the Works section is in place. */
  get end() {
    return Math.round(TURN * this.H)
  }

  measure() {
    this.W = window.innerWidth
    this.H = this.heightOf() || window.innerHeight
    // the hero is fixed at the viewport: its height is the screen the turn is drawn on
    this.D = this.hero.clientHeight || window.innerHeight
    const W = this.W
    const D = this.D

    // the front: an ellipse wider than the screen, its lower rim the soft
    // edge; it starts with every corner covered and lifts until the top
    // middle (the last part under it) is clear
    const e = this.e
    e.cx = W / 2
    // (never narrower than the screen is tall, so a phone sees the same wide bowl)
    e.rx = Math.max(W * 0.95, D * 0.8)
    e.ry = D * 1.25
    const side = (0.5 * W) / e.rx
    // (the corners start a little inside the solid part, so the screen is pure black at rest)
    const inner = SOLID - 0.06
    this.cy0 = D - e.ry * Math.sqrt(inner * inner - side * side)
    this.cy1 = -e.ry
    const c = this.curtain.style
    c.width = `${(2 * e.rx).toFixed(1)}px`
    c.height = `${(2 * e.ry).toFixed(1)}px`
    c.left = `${(e.cx - e.rx).toFixed(1)}px`

    for (const [el] of this.depth) {
      el.style.transform = ""
      el.style.transformOrigin = ""
      el.style.opacity = ""
    }
    this.layers = this.depth.map(([el, k]) => {
      const box = el.getBoundingClientRect()
      // a depth wrapper fills the screen; what it carries is its content
      // (data-at names the part to centre on, when the first child is not it)
      const at = el.dataset.at ? el.querySelector<HTMLElement>(el.dataset.at) : null
      const content = at ?? (el.classList.contains("depth") && el.firstElementChild instanceof HTMLElement ? el.firstElementChild : el)
      const r = content.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      return { el, k, cx, cy, hh: r.height / 2, ox: cx - box.left, oy: cy - box.top, op: 1 }
    })
    this.lastT = -1
  }

  /** The front's opacity (1 hero, 0 Works) at a point on screen. */
  alphaAt(x: number, y: number) {
    if (this.t <= 0) return 1
    if (this.t >= 1) return 0
    const { cx, cy, rx, ry } = this.e
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
    return 1 - Math.min(1, Math.max(0, (d - SOLID) / (1 - SOLID)))
  }

  /** The line the trail splits on, as a polygon of the hero's side (above it). */
  splitPolygon(steps = 24) {
    const { cx, cy, rx, ry } = this.e
    const pts: string[] = []
    for (let i = 0; i <= steps; i++) {
      const x = this.W - (this.W * i) / steps
      const q = MID * MID - ((x - cx) / rx) ** 2
      const y = q > 0 ? cy + ry * Math.sqrt(q) : -1
      pts.push(`${x.toFixed(1)}px ${Math.max(-1, Math.min(this.D + 1, y)).toFixed(1)}px`)
    }
    return pts
  }

  /** Paints the front into the trail's mask, so letters it has uncovered drop out of the ink. */
  paintMask(ctx: CanvasRenderingContext2D) {
    if (this.t <= 0) return
    const { cx, cy, rx, ry } = this.e
    ctx.translate(cx, cy)
    ctx.scale(rx, ry)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, "rgba(0,0,0,0)")
    g.addColorStop(SOLID, "rgba(0,0,0,0)")
    g.addColorStop(1, "rgba(0,0,0,1)")
    ctx.fillStyle = g
    ctx.fillRect(-4, -4, 8, 8)
  }

  /** Sets the turn for a scroll position. Returns true if anything changed. */
  apply(scrollY: number) {
    const t = Math.min(1, Math.max(0, scrollY / (TURN * this.H)))
    if (t === this.lastT) return false
    this.lastT = t
    this.t = t
    const e = this.e
    e.cy = this.cy0 + (this.cy1 - this.cy0) * t

    const show = t < 1
    if (show !== this.shown) {
      this.shown = show
      for (const el of this.layered) el.style.visibility = show ? "" : "hidden"
      // while the hero covers any of the screen, the reel waits under it
      document.documentElement.classList.toggle("is-turning", show)
    }
    if (!show) return true

    // the curtain only slides (its top edge sits a radius above the centre)
    this.curtain.style.transform = `translate3d(0, ${(e.cy - e.ry).toFixed(2)}px, 0)`

    // depth: each piece moves toward a vanishing point high above the screen
    // as it shrinks (a point at scale s sits at vp + (rest - vp) * s), and
    // fades out as the front passes over its lower half
    const vx = this.W / 2
    const vy = -1.15 * this.D
    for (const L of this.layers) {
      if (t <= 0) {
        L.el.style.transform = ""
        if (L.op !== 1) L.el.style.opacity = ""
        L.op = 1
        continue
      }
      const s = 1 / (1 + L.k * t)
      const x = vx + (L.cx - vx) * s
      const y = vy + (L.cy - vy) * s
      L.el.style.transformOrigin = `${L.ox.toFixed(1)}px ${L.oy.toFixed(1)}px`
      L.el.style.transform = `translate3d(${(x - L.cx).toFixed(2)}px, ${(y - L.cy).toFixed(2)}px, 0) scale(${s.toFixed(4)})`
      const a = this.alphaAt(x, y + L.hh * s * 0.5)
      const op = Math.round(a * a * (3 - 2 * a) * 100) / 100
      if (op !== L.op) {
        L.op = op
        L.el.style.opacity = op >= 1 ? "" : String(op)
      }
    }
    return true
  }
}
