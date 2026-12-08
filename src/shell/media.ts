// Pictures load behind a skeleton (pixel squares pulsing in the brand's
// voice, see site.css) and come in from a little depth when ready. A YouTube
// thumbnail that has no high-resolution version falls back to the standard one.

export function initMedia(root: ParentNode = document) {
  root.querySelectorAll<HTMLImageElement>("figure.media img, .mf__pic img").forEach((img) => {
    const fig = img.closest<HTMLElement>("figure.media, .mf__pic")
    if (!fig) return
    const done = () => {
      // YouTube serves a 120×90 grey placeholder when there is no maxres thumbnail
      if (img.dataset.fallback && img.naturalWidth > 0 && img.naturalWidth <= 120) {
        const fb = img.dataset.fallback
        delete img.dataset.fallback
        img.src = fb
        return
      }
      fig.classList.add("is-ready")
    }
    const fail = () => {
      if (img.dataset.fallback) {
        const fb = img.dataset.fallback
        delete img.dataset.fallback
        img.src = fb
        return
      }
      fig.classList.add("is-ready", "is-broken")
    }
    img.addEventListener("load", done)
    img.addEventListener("error", fail)
    if (img.complete) {
      if (img.naturalWidth > 0) done()
      else if (img.getAttribute("src")) fail()
    }
  })
}
