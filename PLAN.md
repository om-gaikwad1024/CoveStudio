# Cove Studio — full site plan

The home page (hero → turn → Works reel → card deck) is done and stays the spine. This plan
finishes the site around it: more home sections, real pages, one content file, contact that
works, loading that is honest, security, mobile-first UX. Direction stays the brand board:
black `#0a0a0b`, lime `#e7ff00`, white, the spectrum only as accents (trail fringe, hover chips),
Helvetica Now Display, pixel glyphs and pixel icons, numbers in parentheses, hairlines.

## Principles (what keeps it from looking like every other agency template)

- Type does the heavy lifting: huge, tight display type; tiny uppercase labels with the pixel
  square; index lists instead of icon-card grids. No glassmorphism, no gradient buttons, no emoji,
  no stock "feature cards", no centred-everything hero blocks.
- One camera for depth everywhere: things arrive rising out of the depth below and leave
  receding into the depth above (the hero turn's camera).
- Media sits above the ink trail and never inverts; everything else is under it and does.
- Motion is scrubbed by the scroll where it is spatial, and short + eased where it is feedback.
- Every interactive thing works with a mouse, a trackpad, a finger and a keyboard.

## Architecture

| Piece | Where |
| --- | --- |
| All copy, links, projects (YouTube), services, contact details, SEO | `content/site.ts` (the single content file) |
| Build-time HTML rendering (header, footer, sections, pages) from the content file | `src/site/render.ts` + the `site-pages` plugin in `vite.config.ts` |
| Pages (Vite multi-page) | `/` `index.html`, `/work` `work/index.html`, `/studio` `studio/index.html`, `/contact` `contact/index.html`, `/privacy`, `/terms`, `404.html` |
| Shared client shell (Lenis, trail, menu, page transitions, reveals, players) | `src/shell/*` |
| Contact endpoint (Vercel function, Resend) | `api/contact.js` |
| Security headers, clean URLs, caching | `vercel.json` |

Pages are rendered to static HTML at build time (good for SEO and first paint); the client
scripts only add behaviour. Editing `content/site.ts` restarts the dev server and rebuilds
every page.

## Checklist

### 0. Foundations
- [x] `content/site.ts`: brand, nav, home sections, projects (YouTube links), services, process,
      clients, stats, testimonials, studio page, contact details, FAQ, legal, SEO per page, 404
- [x] Renderer + Vite plugin: slots in HTML filled from the content file; dev routing for clean
      URLs and 404; MPA build inputs
- [x] Stills from the reel as site imagery (`public/img/stills`, two sizes each)

### 1. Shared shell
- [x] Header for inner pages (logo, Work / Studio / Contact, "Let's talk" pill) + mobile menu
      (full-screen, lime, staggered giant links, socials, Esc / focus trap)
- [x] Footer (giant CTA, magnetic button, copy-email, socials, local time, availability dot,
      legal links, back to top)
- [x] Page transitions: the turn's curtain covers on leave, lifts on arrival; bfcache safe;
      respects modifier-clicks, new tabs, hashes, external links
- [x] Ink trail on every page (mouse / trackpad only), media above it
- [x] Scroll reveals from depth, image parallax, split-word reveals; Lenis everywhere
- [x] Video / YouTube player modal (privacy-enhanced embeds, loads only on click, Esc, focus)

### 2. Home, after the cards
- [x] "All Projects" becomes a button to `/work`; cards play their project
- [x] Manifesto: big statement, words light up as you scroll, inline image pills
- [x] Services index: numbered rows, hover image follows the cursor, tap-to-expand on touch
- [x] Numbers + clients: counters and a scroll-reactive marquee
- [x] Process: sticky title, steps with a scrubbed progress line
- [x] Testimonial
- [x] Footer CTA

### 3. Pages
- [x] Work: all projects from YouTube links, filters, grid / list toggle, skeleton thumbnails,
      player modal; projects without a link yet fall back to their local film
- [x] Studio: statement, about + image collage with depth, services in full, process,
      principles, clients
- [x] Contact: form (validation, budget / service chips, honeypot, states), details,
      copy-email, local time, FAQ accordion
- [x] Privacy, Terms
- [x] 404: on-brand, useful links

### 4. Loading, performance, mobile
- [x] Home loader shows real percentage; holds until the 3D cat (model + decoder) is in
- [x] Skeletons for thumbnails and images; images lazy with width/height set (no layout shift)
- [x] Mobile pass: touch targets ≥ 44 px, menu, type scale, no horizontal scroll, safe areas
- [ ] 60 fps on Iris Xe for the new pages (not measured yet: the test browser was throttled); nothing heavy runs off screen

### 5. Security and polish
- [x] Headers: CSP, HSTS, frame-ancestors, nosniff, referrer, permissions policy
- [x] Contact API: validation, size limits, honeypot, timing check, rate limit, origin check,
      HTML-escaped mail; graceful mailto fallback
- [x] External links `noopener noreferrer`; no inline scripts
- [x] SEO: titles, descriptions, OG, canonical, robots.txt, sitemap.xml
- [x] Every link and button checked; keyboard focus visible (full motion kept everywhere, as
      decided for this site — no reduced-motion variant)

## Needs from you (the site works without them; these make it yours)

- YouTube links for each project → `projects` in `content/site.ts`
- Contact email / phone / socials / city → `contact` in `content/site.ts`
- To receive form submissions: a Resend account; set `RESEND_API_KEY`, `CONTACT_TO` (your inbox)
  and `CONTACT_FROM` (a verified sender) in Vercel. Until then the form falls back to opening an
  email to you.
