// Build-time rendering: every page's HTML is filled from content/site.ts.
//
// Each page's HTML file holds markers like <!--@header--> and names itself in
// <html data-page="work">. The `site-pages` plugin in vite.config.ts replaces
// every marker with the markup below, both in `npm run dev` and in the build,
// so the shipped pages are plain static HTML (fast first paint, readable by
// search engines) and the client scripts only add behaviour.

import { site } from "../../content/site"
import { ICONS, pixelSvg } from "../work/icons"
import { cardHTML, countText, esc, filtersHTML, tileHTML, ytId } from "./films"

export { esc, ytId }

export type PageKey = "home" | "work" | "studio" | "contact" | "privacy" | "terms" | "notFound"

const PATHS: Record<PageKey, string> = {
  home: "/",
  work: "/work",
  studio: "/studio",
  contact: "/contact",
  privacy: "/privacy",
  terms: "/terms",
  notFound: "/404",
}

/**
 * The one inline script on every page (allowed by its hash in the CSP, see
 * vercel.json): a page reached through a page transition starts covered, so
 * the curtain can lift off it instead of the page flashing in.
 */
export const ARRIVE_SCRIPT = `document.documentElement.classList.add("js");try{if(sessionStorage.getItem("cove:pt"))document.documentElement.classList.add("pt-arrive")}catch(e){}`

/**
 * Styles every page needs before its stylesheet arrives: the page stays
 * hidden until it is styled (never a flash of raw HTML; a fallback shows it
 * after 4 s whatever happens), and the transition curtain is fully drawn
 * from the first paint, so a page reached through a transition is covered
 * in lime from its very first frame.
 */
const CRITICAL_CSS = [
  ".skip:not(:focus){position:fixed;top:-200px}",
  "html.js body{visibility:hidden;animation:cove-show 0s 4s forwards}",
  "@keyframes cove-show{to{visibility:visible}}",
  ".loader{visibility:visible}",
  ".pt{position:fixed;inset:0;z-index:300;overflow:hidden;visibility:hidden;pointer-events:none}",
  "html.pt-arrive .pt,.pt.is-on{visibility:visible;pointer-events:auto}",
  ".pt__curtain{position:absolute;left:50%;top:-75vh;width:max(190vw,160vh);height:250vh;margin-left:calc(max(190vw,160vh)/-2);will-change:transform;" +
    "background:radial-gradient(closest-side,#e7ff00 0,#e7ff00 64%,#d6f000 72%,rgba(176,214,0,.82) 79%,rgba(112,166,12,.5) 87%,rgba(52,112,22,.22) 94%,rgba(30,80,20,0) 100%)}",
  ".pt__load{position:absolute;left:50%;top:50%;display:flex;flex-direction:column;align-items:center;gap:14px;transform:translate(-50%,-50%);opacity:0;transition:opacity .4s;color:#0a0a0b;font:500 12px/1 Helvetica,Arial,sans-serif;letter-spacing:.16em}",
  ".pt.is-loading .pt__load{opacity:1}",
  ".pt__load img{width:40px;height:auto}",
].join("")

// ---------- helpers ----------
const ico = (name: keyof typeof ICONS, cls = "pxi") => pixelSvg(ICONS[name], cls)
const two = (n: number) => String(n).padStart(2, "0")
const isExternal = (href: string) => /^https?:\/\//.test(href)
const linkAttrs = (href: string) => (isExternal(href) ? ` href="${esc(href)}" target="_blank" rel="noopener noreferrer"` : ` href="${esc(href)}"`)

/** the small twin of a still (used on phones) */
const small = (src: string) => (/\/stills\/still-\d+\.webp$/.test(src) ? src.replace(/\.webp$/, "-sm.webp") : "")

/** A picture with a skeleton until it has loaded (see shell/media.ts). */
function media(src: string, alt: string, cls = "", sizes = "(max-width: 760px) 100vw, 50vw", eager = false) {
  const sm = small(src)
  const srcset = sm ? ` srcset="${esc(sm)} 640w, ${esc(src)} 1280w" sizes="${esc(sizes)}"` : ""
  return `<figure class="media ${cls}"><img src="${esc(src)}"${srcset} alt="${esc(alt)}" width="1280" height="720" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" /></figure>`
}

/** Words of a heading wrapped so they can rise in one by one. */
const words = (text: string) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => `<span class="w"><span class="w__in" style="--i:${i}">${esc(w)}</span></span>`)
    .join(" ")

const label = (text: string, n?: string) =>
  `<p class="label">${ico("square", "pxi label__sq")}<span>${esc(text)}</span>${n ? `<sup>${esc(n)}</sup>` : ""}</p>`

// ---------- head ----------
function head(page: PageKey) {
  const seo = site.seo[page]
  const title = page === "home" ? seo.title : `${seo.title} — ${site.brand.titleSuffix}`
  const description = seo.description || site.brand.description
  const url = site.brand.url.replace(/\/$/, "") + (PATHS[page] === "/" ? "/" : PATHS[page])
  const og = site.brand.url.replace(/\/$/, "") + site.brand.ogImage
  return `<meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    ${page === "notFound" ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${esc(url)}" />`}
    <meta name="theme-color" content="#0A0A0B" />
    <meta property="og:site_name" content="${esc(site.brand.name)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(og)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" type="image/png" href="/img/favicon.png" />
    <link rel="apple-touch-icon" href="/img/favicon.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <style>${CRITICAL_CSS}</style>
    <script>${ARRIVE_SCRIPT}</script>`
}

// ---------- shared chrome ----------
function header(page: PageKey) {
  const links = site.nav
    .map((l) => `<a class="nav-link"${linkAttrs(l.href)}${PATHS[page] === l.href ? ' aria-current="page"' : ""}><span class="nav-link__in" data-text="${esc(l.label)}">${esc(l.label)}</span></a>`)
    .join("")
  return `<header class="site-header" data-header>
      <a class="site-header__logo" href="/" aria-label="${esc(site.brand.name)}, home"><img src="/img/cat-icon.webp" width="54" height="54" alt="" draggable="false" /></a>
      <nav class="site-header__nav" aria-label="Primary">${links}</nav>
      <a class="pill pill--lime site-header__cta"${linkAttrs(site.navCta.href)}><span class="pill__label">${esc(site.navCta.label)}</span></a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" data-menu-open><span class="menu-btn__label">Menu</span>${ico("menu", "pxi menu-btn__ico")}</button>
    </header>`
}

/** The full-screen menu (phones, tablets, and the home page once the hero has turned away). */
function menu() {
  const links = site.nav
    .concat([{ label: "Home", href: "/" }])
    .map((l, i) => `<li><a class="menu__link"${linkAttrs(l.href)} style="--i:${i}"><span class="menu__n">(${two(i + 1)})</span><span class="menu__t">${esc(l.label)}</span></a></li>`)
    .join("")
  const socials = site.contact.socials.map((s) => `<a${linkAttrs(s.href)}>${esc(s.label)}</a>`).join("")
  return `<div class="menu" id="menu" role="dialog" aria-modal="true" aria-label="Menu" hidden>
      <div class="menu__top">
        <a class="menu__logo" href="/" aria-label="${esc(site.brand.name)}, home"><img src="/img/cat-icon.webp" width="54" height="54" alt="" draggable="false" /></a>
        <button class="menu-btn menu-btn--close" type="button" data-menu-close><span class="menu-btn__label">Close</span>${ico("close", "pxi menu-btn__ico")}</button>
      </div>
      <ul class="menu__list">${links}</ul>
      <div class="menu__foot">
        <a class="menu__mail" href="mailto:${esc(site.contact.email)}">${esc(site.contact.email)}</a>
        <div class="menu__socials">${socials}</div>
      </div>
    </div>`
}

/** The page-transition curtain (see shell/transition.ts). */
const curtain = () =>
  `<div class="pt" aria-hidden="true"><div class="pt__curtain"></div><div class="pt__load"><img src="/img/cat-icon.webp" width="40" height="40" alt="" /><span class="pt__pct"></span></div></div>`

function footer() {
  const f = site.footer
  const c = site.contact
  const nav = site.nav.map((l) => `<li><a class="u-link"${linkAttrs(l.href)}>${esc(l.label)}</a></li>`).join("")
  const socials = c.socials.map((s) => `<li><a class="u-link"${linkAttrs(s.href)}>${esc(s.label)} ${ico("external", "pxi u-link__ext")}</a></li>`).join("")
  const legal = f.legal.map((l) => `<a class="u-link"${linkAttrs(l.href)}>${esc(l.label)}</a>`).join("")
  return `<footer class="site-footer" data-footer>
      <div class="footer-cta">
        ${label(site.cta.label)}
        <h2 class="footer-cta__h display" data-reveal="words">${words(site.cta.heading)}</h2>
        <a class="magnet" data-magnet${linkAttrs(site.cta.href)}><span class="magnet__in"><span class="magnet__t">${esc(site.cta.button)}</span>${ico("arrow", "pxi magnet__ico")}</span></a>
      </div>
      <div class="footer-grid">
        <div class="footer-col">
          <p class="footer-note">${esc(f.note)}</p>
        </div>
        <div class="footer-col"><p class="footer-h">Pages</p><ul>${nav}</ul></div>
        <div class="footer-col">
          <p class="footer-h">Say hello</p>
          <button class="copy" type="button" data-copy="${esc(c.email)}"><span class="copy__t">${esc(c.email)}</span>${ico("copy", "pxi copy__ico")}<span class="copy__done" aria-live="polite"></span></button>
          ${c.phone ? `<p><a class="u-link" href="tel:${esc(c.phone.replace(/[^\d+]/g, ""))}">${esc(c.phone)}</a></p>` : ""}
        </div>
        <div class="footer-col"><p class="footer-h">Follow</p><ul>${socials}</ul></div>
        <div class="footer-col">
          <p class="footer-h">${esc(c.city)}</p>
          <p class="clock" data-clock="${esc(c.timezone)}"><span class="clock__t">--:--</span> <span class="clock__z"></span></p>
        </div>
      </div>
      <div class="footer-base">
        <p>© <span data-year>${new Date().getFullYear()}</span> ${esc(f.copyright)}</p>
        <p class="footer-legal">${legal}</p>
        <button class="totop" type="button" data-totop>Back to top ${ico("up", "pxi totop__ico")}</button>
      </div>
      <div class="footer-mark" aria-hidden="true"><img src="/img/cove-studio.webp" width="2172" height="724" alt="" loading="lazy" draggable="false" /></div>
    </footer>`
}

// ---------- home (hero + Works pieces) ----------
function heroNav() {
  return site.nav
    .map((l) => `<a class="pill" data-ink="pill"${linkAttrs(l.href)}><span class="pill__label" data-ink="text">${esc(l.label)}</span></a>`)
    .join("\n        ")
}

function heroServices() {
  return site.hero.services.map((s) => `<li data-ink="text">${esc(s)}</li>`).join("")
}

// the home deck: five cards, each playing its film (see work/cardFilms.ts)
const deckCards = () => site.films.cards.map(cardHTML).join("\n              ")

function cardsText() {
  const n = site.films.cards.length
  return `<p class="work__count"><span class="work__sq"></span><span class="work__count-n">(01—${two(n)})</span></p>
            <p class="work__label work__label--sel"><span class="work__sq"></span>${esc(site.works.selectedLabel)} <sup>(${two(n)})</sup></p>
            <a class="work__label work__label--all" href="/work">${esc(site.works.allLabel)} <sup data-work-count>${countText(site.films.work.length)}</sup> ${ico("arrow", "pxi work__all-ico")}</a>`
}

function barIn() {
  const w = site.works
  const links = w.barLinks.map((l, i) => `<a${linkAttrs(l.href)}>${esc(l.label)}${i < w.barLinks.length - 1 ? "," : ""}</a>`).join(" ")
  return `<p class="work__tag"><span class="work__tag-icon"></span>${esc(w.tag)}</p>
            <nav class="work__nav" aria-label="Section">${links}</nav>
            <a class="work__contact"${linkAttrs(w.barContact.href)}>${esc(w.barContact.label)}</a>`
}

// ---------- home: after the cards ----------
function manifesto() {
  const m = site.manifesto
  let i = 0
  const html = m.text
    .split(/(\[img:\d+\])/)
    .map((part) => {
      const im = part.match(/^\[img:(\d+)\]$/)
      if (im) {
        const src = `/img/stills/still-${two(+im[1])}-sm.webp`
        return `<span class="mf__pic" style="--i:${i++}"><img src="${src}" alt="" width="640" height="360" loading="lazy" decoding="async" /></span>`
      }
      return part
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => `<span class="mf__w" style="--i:${i++}">${esc(w)}</span>`)
        .join(" ")
    })
    .join(" ")
  return `<section class="mf" data-manifesto aria-label="${esc(m.label)}">
      ${label(m.label)}
      <p class="mf__text">${html}</p>
      <a class="arrow-link"${linkAttrs(m.link.href)}><span>${esc(m.link.label)}</span>${ico("arrow", "pxi arrow-link__ico")}</a>
    </section>`
}

function servicesIndex(full = false) {
  const rows = site.services
    .map((s, i) => {
      const dl = s.deliverables.map((d) => `<li>${esc(d)}</li>`).join("")
      return `<li class="svc__item" data-svc="${i}">
          <button class="svc__row" type="button" aria-expanded="${full ? "true" : "false"}" aria-controls="svc-${i}" data-img="${esc(s.image)}">
            <span class="svc__n">(${two(i + 1)})</span>
            <span class="svc__t">${esc(s.title)}</span>
            <span class="svc__l">${esc(s.line)}</span>
            ${ico("plus", "pxi svc__ico")}
          </button>
          <div class="svc__panel" id="svc-${i}"${full ? "" : " hidden"}>
            <div class="svc__panel-in">
              <p class="svc__text">${esc(s.text)}</p>
              <ul class="svc__dl">${dl}</ul>
              ${media(s.image, s.title, "svc__img", "(max-width: 760px) 100vw, 40vw")}
            </div>
          </div>
        </li>`
    })
    .join("")
  return `<section class="svc${full ? " svc--full" : ""}" id="services">
      <div class="svc__head">
        ${label(full ? site.studioPage.servicesLabel : site.servicesIntro.label, `(${two(site.services.length)})`)}
        <h2 class="svc__h display" data-reveal="words">${words(site.servicesIntro.heading)}</h2>
      </div>
      <ol class="svc__list">${rows}</ol>
      <figure class="svc__float" aria-hidden="true"><img alt="" /><img alt="" /></figure>
    </section>`
}

function band() {
  const items = site.industries.map((s) => `<span class="band__i">${esc(s)}</span><span class="band__s" aria-hidden="true">${ico("square", "pxi")}</span>`).join("")
  const stats = site.stats
    .map(
      (s) =>
        `<div class="stat" data-reveal><p class="stat__v"><span data-count="${esc(s.value)}">0</span>${esc(s.suffix)}</p><p class="stat__l">${esc(s.label)}</p></div>`,
    )
    .join("")
  return `<section class="band" aria-label="Industries and numbers">
      <div class="band__track" data-marquee aria-hidden="true"><div class="band__row">${items}${items}</div></div>
      <p class="sr-only">Industries: ${esc(site.industries.join(", "))}</p>
      <div class="stats">${stats}</div>
    </section>`
}

function process() {
  const p = site.process
  const steps = p.steps
    .map(
      (s, i) =>
        `<li class="proc__step" data-step="${i}"><span class="proc__n">(${two(i + 1)})</span><h3 class="proc__t">${esc(s.title)}</h3><p class="proc__x">${esc(s.text)}</p></li>`,
    )
    .join("")
  return `<section class="proc" data-process>
      <div class="proc__head">
        ${label(p.label)}
        <h2 class="proc__h display" data-reveal="words">${words(p.heading)}</h2>
      </div>
      <div class="proc__body">
        <div class="proc__line" aria-hidden="true"><span class="proc__fill"></span></div>
        <ol class="proc__list">${steps}</ol>
      </div>
    </section>`
}

function quotes() {
  if (!site.testimonials.length) return ""
  const q = site.testimonials
    .map(
      (t, i) =>
        `<figure class="quote${i === 0 ? " is-on" : ""}" data-quote><blockquote><p>“${esc(t.quote)}”</p></blockquote><figcaption><span>${esc(t.name)}</span> — ${esc(t.role)}</figcaption></figure>`,
    )
    .join("")
  return `<section class="quotes" data-quotes>${label("Kind words")}<div class="quotes__in">${q}</div>${
    site.testimonials.length > 1 ? `<div class="quotes__nav"><button type="button" data-q="-1" aria-label="Previous quote">←</button><button type="button" data-q="1" aria-label="Next quote">→</button></div>` : ""
  }</section>`
}

function homeSections() {
  return `<div class="after" data-after>${manifesto()}${servicesIndex()}${band()}${process()}${quotes()}</div>`
}

// ---------- inner pages ----------
function pageHero(title: string, intro: string, extra = "") {
  return `<section class="page-hero">
      <h1 class="page-hero__h display" data-reveal="words">${words(title)}${extra}</h1>
      <p class="page-hero__intro" data-reveal>${esc(intro)}</p>
    </section>`
}

// The Work page: a bento grid (Shorts tall, videos wide), live from the admin
// panel once it has been saved there (see pages/page.ts)
function workPage() {
  const w = site.workPage
  const work = site.films.work
  return `${pageHero(w.heading, w.intro, ` <sup class="page-hero__count" data-work-count>${countText(work.length)}</sup>`)}
    <section class="projects-wrap">
      <div class="toolbar" role="toolbar" aria-label="${esc(w.filtersLabel)}">
        <div class="toolbar__filters" data-filters>${filtersHTML(work)}</div>
      </div>
      <ul class="projects" data-projects>${work.map(tileHTML).join("")}</ul>
      <p class="projects__empty" hidden>${esc(w.empty)}</p>
    </section>`
}

function studioPage() {
  const s = site.studioPage
  const about = s.about.map((p) => `<p data-reveal>${esc(p)}</p>`).join("")
  const pics = s.images.map((src, i) => `<div class="collage__i collage__i--${i}" data-parallax="${[0.12, -0.08, 0.18][i] ?? 0.1}">${media(src, "", "", "(max-width: 760px) 90vw, 40vw")}</div>`).join("")
  const principles = s.principles
    .map((p, i) => `<li class="prin" data-reveal style="--d:${i}"><span class="prin__n">(${two(i + 1)})</span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`)
    .join("")
  const team = s.team.length
    ? `<section class="team">${label("People")}<ul class="team__list">${s.team.map((m) => `<li class="member" data-reveal>${media(m.image, m.name, "member__img")}<p class="member__n">${esc(m.name)}</p><p class="member__r">${esc(m.role)}</p></li>`).join("")}</ul></section>`
    : ""
  return `${pageHero(s.heading, s.statement)}
    <section class="about">
      <div class="about__text">${label("About")}${about}</div>
      <div class="collage">${pics}</div>
    </section>
    ${servicesIndex(true)}
    <section class="prins">${label(s.principlesLabel)}<ol class="prins__list">${principles}</ol></section>
    ${band()}
    ${process()}
    ${team}`
}

function contactPage() {
  const c = site.contactPage
  const f = c.form
  const svcs = site.services.map((s) => `<label class="chip chip--check"><input type="checkbox" name="services" value="${esc(s.title)}" /><span>${esc(s.title)}</span></label>`).join("")
  const budgets = f.budgets.map((b) => `<label class="chip chip--check"><input type="radio" name="budget" value="${esc(b)}" /><span>${esc(b)}</span></label>`).join("")
  const socials = site.contact.socials.map((s) => `<li><a class="u-link"${linkAttrs(s.href)}>${esc(s.label)} ${ico("external", "pxi u-link__ext")}</a></li>`).join("")
  const faq = c.faq
    .map(
      (q, i) =>
        `<li class="faq__item"><button class="faq__q" type="button" aria-expanded="false" aria-controls="faq-${i}"><span>${esc(q.q)}</span>${ico("plus", "pxi faq__ico")}</button><div class="faq__a" id="faq-${i}" hidden><p>${esc(q.a)}</p></div></li>`,
    )
    .join("")
  const ct = site.contact
  return `${pageHero(c.heading, c.intro)}
    <section class="contact">
      <form class="cform" data-contact action="/api/contact" method="post" novalidate>
        <div class="field"><input id="cf-name" name="name" type="text" required maxlength="100" autocomplete="name" placeholder=" " /><label for="cf-name">${esc(f.name)}</label><span class="field__err" aria-live="polite"></span></div>
        <div class="field"><input id="cf-email" name="email" type="email" required maxlength="160" autocomplete="email" inputmode="email" placeholder=" " /><label for="cf-email">${esc(f.email)}</label><span class="field__err" aria-live="polite"></span></div>
        <div class="field"><input id="cf-company" name="company" type="text" maxlength="120" autocomplete="organization" placeholder=" " /><label for="cf-company">${esc(f.company)}</label><span class="field__err" aria-live="polite"></span></div>
        <fieldset class="chips"><legend>${esc(f.servicesLabel)}</legend>${svcs}</fieldset>
        <fieldset class="chips"><legend>${esc(f.budgetLabel)}</legend>${budgets}</fieldset>
        <div class="field field--area"><textarea id="cf-msg" name="message" maxlength="4000" rows="5" placeholder=" "></textarea><label for="cf-msg">${esc(f.message)}</label><span class="field__err" aria-live="polite"></span></div>
        <div class="hp" aria-hidden="true"><label>Leave this empty <input name="website" type="text" tabindex="-1" autocomplete="off" /></label></div>
        <input type="hidden" name="t" value="" />
        <div class="cform__foot">
          <button class="btn btn--lime" type="submit" data-label="${esc(f.submit)}" data-sending="${esc(f.sending)}"><span class="btn__t">${esc(f.submit)}</span>${ico("arrow", "pxi btn__ico")}</button>
          <p class="cform__note">${esc(f.consent).replace(/privacy policy/i, '<a class="u-link" href="/privacy">privacy policy</a>')}</p>
        </div>
        <div class="cform__status" role="status" aria-live="polite" data-ok="${esc(f.success)}" data-err="${esc(f.error)}" data-mail="${esc(ct.email)}"></div>
      </form>
      <aside class="contact__aside">
        ${label(c.detailsLabel)}
        <button class="copy copy--big" type="button" data-copy="${esc(ct.email)}"><span class="copy__t">${esc(ct.email)}</span>${ico("copy", "pxi copy__ico")}<span class="copy__done" aria-live="polite"></span></button>
        ${ct.phone ? `<p><a class="u-link" href="tel:${esc(ct.phone.replace(/[^\d+]/g, ""))}">${esc(ct.phone)}</a></p>` : ""}
        <p class="contact__where">${esc(ct.city)} · <span class="clock" data-clock="${esc(ct.timezone)}"><span class="clock__t">--:--</span> <span class="clock__z"></span></span></p>
        <p class="contact__hours">${esc(ct.hours)}</p>
        <ul class="contact__socials">${socials}</ul>
      </aside>
    </section>
    <section class="faq">${label(c.faqLabel)}<ul class="faq__list">${faq}</ul></section>`
}

function legalPage(which: "privacy" | "terms") {
  const L = site[which]
  const secs = L.sections.map((s, i) => `<section class="legal__s" data-reveal><h2><span>(${two(i + 1)})</span> ${esc(s.title)}</h2><p>${esc(s.text)}</p></section>`).join("")
  return `${pageHero(L.heading, `Last updated ${L.updated}`)}<div class="legal">${secs}</div>`
}

/** the digits 4, 0, 4 on the pixel grid */
const DIGITS: Record<string, string[]> = {
  "4": ["X...X", "X...X", "X...X", "XXXXX", "....X", "....X", "....X"],
  "0": [".XXX.", "X...X", "X..XX", "X.X.X", "XX..X", "X...X", ".XXX."],
}
function notFoundPage() {
  const n = site.notFound
  const big = ["4", "0", "4"].map((d, i) => `<span class="nf__d" style="--i:${i}">${pixelSvg(DIGITS[d], "nf__svg")}</span>`).join("")
  const links = n.links.map((l, i) => `<a class="pill${i === 0 ? " pill--lime" : ""}"${linkAttrs(l.href)}><span class="pill__label">${esc(l.label)}</span></a>`).join("")
  return `<section class="nf">
      <div class="nf__big" aria-hidden="true">${big}</div>
      <h1 class="nf__h display" data-reveal="words">${words(n.heading)}</h1>
      <p class="nf__p" data-reveal>${esc(n.text)}</p>
      <nav class="nf__links" aria-label="Where to next">${links}</nav>
    </section>`
}

function pageBody(page: PageKey) {
  switch (page) {
    case "work":
      return workPage()
    case "studio":
      return studioPage()
    case "contact":
      return contactPage()
    case "privacy":
    case "terms":
      return legalPage(page)
    case "notFound":
      return notFoundPage()
    default:
      return ""
  }
}

// ---------- the plugin's entry ----------
const SLOTS: Record<string, (page: PageKey) => string> = {
  head,
  header,
  menu: () => menu(),
  curtain: () => curtain(),
  footer: () => footer(),
  page: pageBody,
  heroNav: () => heroNav(),
  heroServices: () => heroServices(),
  scrollHint: () => esc(site.hero.scrollHint),
  worksBlurb: () => esc(site.works.blurb),
  worksWords: () => esc(site.works.heading.join(" ")),
  barIn: () => barIn(),
  cardsText: () => cardsText(),
  deck: () => deckCards(),
  deckN: () => String(site.films.cards.length),
  homeSections: () => homeSections(),
  menuIco: () => ico("menu", "pxi menu-btn__ico"),
}

/** Fills every <!--@slot--> in a page's HTML. */
export function renderPage(html: string): string {
  const page = (html.match(/<html[^>]*data-page="(\w+)"/)?.[1] ?? "home") as PageKey
  return html.replace(/<!--@(\w+)-->/g, (m, name: string) => (SLOTS[name] ? SLOTS[name](page) : m))
}

/** Routes for the dev / preview servers, the build's inputs and the sitemap. */
export const ROUTES = ["work", "studio", "contact", "privacy", "terms"] as const
export const sitemapPaths = () => ["/", ...ROUTES.map((r) => `/${r}`)]
export const siteUrl = () => site.brand.url.replace(/\/$/, "")
