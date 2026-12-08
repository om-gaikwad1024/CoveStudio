// The deck's films. Each card with a YouTube link plays it embedded (YouTube's
// privacy-enhanced player), muted, while it is the card in front; the others
// hold still. One sound switch serves the whole deck: once the sound is on,
// whichever card is in front plays with sound. A player is created as its card
// comes near and removed once the card is far, so only two or three exist at
// a time. The players can't be touched (the page scrolls straight through
// them); they're driven through YouTube's postMessage API instead.

import { soundSvg } from "./icons"

const ORIGIN = "https://www.youtube-nocookie.com"

interface Film {
  card: HTMLElement
  id: string
  btn: HTMLButtonElement | null
  frame: HTMLIFrameElement | null
  ready: boolean
  /** what the player was last asked to do */
  playing: boolean
  muted: boolean
  hello: number
}

export class CardFilms {
  private films: Film[]
  private sound = false
  private front: Film | null = null

  constructor(cards: HTMLElement[]) {
    this.films = cards.map((card) => ({
      card,
      id: card.dataset.youtube || "",
      btn: card.querySelector<HTMLButtonElement>(".card__sound"),
      frame: null,
      ready: false,
      playing: true,
      muted: true,
      hello: 0,
    }))
    for (const f of this.films) {
      if (!f.btn) continue
      const ico = f.btn.querySelector(".card__sound-ico")
      if (ico) ico.innerHTML = soundSvg()
      f.btn.addEventListener("click", () => this.setSound(!this.sound))
    }
    window.addEventListener("message", this.onMessage)
    // a hidden tab never keeps playing (the loop restarts the front card on return)
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) return
      for (const f of this.films) {
        if (f.frame && f.ready) this.cmd(f, "pauseVideo")
        f.playing = false
      }
    })
  }

  /**
   * Every frame: `pos` is each card's place in the deck (0 in front, -1 still
   * growing, 1 peeled away), `active` whether the deck is on screen at all.
   */
  update(pos: number[], active: boolean) {
    this.front = null
    this.films.forEach((f, i) => {
      if (!f.id) return
      const s = pos[i]
      if (!f.frame && s > -1.6 && s < 1.3) this.mount(f)
      else if (f.frame && (s < -2.4 || s > 2)) this.unmount(f)
      if (!f.frame) return
      const want = active && Math.abs(s) < 0.5
      if (want) this.front = f
      const mute = !(want && this.sound)
      if (mute !== f.muted) {
        f.muted = mute
        if (f.ready) this.cmd(f, mute ? "mute" : "unMute")
      }
      if (want !== f.playing) {
        f.playing = want
        if (f.ready) this.cmd(f, want ? "playVideo" : "pauseVideo")
      }
    })
  }

  private setSound(on: boolean) {
    this.sound = on
    for (const f of this.films) {
      if (!f.btn) continue
      f.btn.classList.toggle("is-muted", !on)
      f.btn.setAttribute("aria-pressed", String(on))
      f.btn.setAttribute("aria-label", `${on ? "Mute" : "Turn sound on"}: ${f.card.dataset.title || "film"}`)
    }
    // inside the click itself, so the browser lets the sound start
    const f = this.front
    if (f?.ready) {
      f.muted = !on
      this.cmd(f, on ? "unMute" : "mute")
      if (on) this.cmd(f, "setVolume", [100])
      this.cmd(f, "playVideo")
    }
  }

  private mount(f: Film) {
    const q = new URLSearchParams({
      autoplay: "1",
      mute: "1",
      loop: "1",
      playlist: f.id,
      controls: "0",
      playsinline: "1",
      rel: "0",
      modestbranding: "1",
      iv_load_policy: "3",
      cc_load_policy: "0",
      disablekb: "1",
      fs: "0",
      enablejsapi: "1",
      origin: location.origin,
    })
    const fr = document.createElement("iframe")
    fr.className = "card__film"
    fr.src = `${ORIGIN}/embed/${encodeURIComponent(f.id)}?${q}`
    fr.title = f.card.dataset.title || "Film"
    fr.allow = "autoplay; encrypted-media; picture-in-picture"
    fr.referrerPolicy = "strict-origin-when-cross-origin"
    fr.tabIndex = -1
    f.frame = fr
    f.ready = false
    f.playing = true // it autoplays
    f.muted = true
    // YouTube answers once it hears from the page; say hello until it does
    fr.addEventListener("load", () => {
      let tries = 0
      clearInterval(f.hello)
      f.hello = window.setInterval(() => {
        if (f.ready || f.frame !== fr || ++tries > 40) return clearInterval(f.hello)
        fr.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: f.id, channel: "widget" }), ORIGIN)
      }, 250)
    })
    f.card.insertBefore(fr, f.btn ?? f.card.querySelector(".card__meta"))
  }

  private unmount(f: Film) {
    clearInterval(f.hello)
    f.frame?.remove()
    f.frame = null
    f.ready = false
    f.card.classList.remove("is-live")
  }

  private cmd(f: Film, func: string, args: unknown[] = []) {
    f.frame?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), ORIGIN)
  }

  private onMessage = (e: MessageEvent) => {
    if (e.origin !== ORIGIN || typeof e.data !== "string") return
    const f = this.films.find((x) => x.frame && x.frame.contentWindow === e.source)
    if (!f) return
    let d: { event?: string; info?: unknown }
    try {
      d = JSON.parse(e.data)
    } catch {
      return
    }
    if (!f.ready && (d.event === "onReady" || d.event === "initialDelivery" || d.event === "infoDelivery")) {
      f.ready = true
      clearInterval(f.hello)
      // no captions over the card's own title; then match what the deck wants now
      this.cmd(f, "unloadModule", ["captions"])
      this.cmd(f, "unloadModule", ["cc"])
      this.cmd(f, f.muted ? "mute" : "unMute")
      this.cmd(f, f.playing ? "playVideo" : "pauseVideo")
    }
    let state: number | undefined
    if (d.event === "onStateChange" && typeof d.info === "number") state = d.info
    else if (d.info && typeof (d.info as { playerState?: unknown }).playerState === "number") state = (d.info as { playerState: number }).playerState
    // shown once a picture is actually moving (1 playing), kept through pauses (2)
    if (state === 1 && !f.card.classList.contains("is-live")) {
      f.card.classList.add("is-live")
      // the captions module loads with the picture: unload it once more now
      this.cmd(f, "unloadModule", ["captions"])
      this.cmd(f, "unloadModule", ["cc"])
    }
  }
}
