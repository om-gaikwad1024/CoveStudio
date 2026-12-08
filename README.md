# Cove Studio

Marketing studio site. Vite + TypeScript, raw WebGL2, GSAP for DOM timing. No framework.
Pages: Home `/`, Work `/work`, Studio `/studio`, Contact `/contact`, Privacy `/privacy`,
Terms `/terms`, and a 404.

## Run

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # type-checks, then builds every page to dist/
npm run preview    # serves dist/ on :4173 with the live site's security headers
```

In dev, `?freeze=0.6` holds the loader at that second, and `window.__cove` exposes the stage,
Lenis and the turn.

## Editing the content (one file)

Every word, link, project and contact detail is in **`content/site.ts`**. Edit it and the whole site
follows: `npm run dev` restarts and reloads by itself, and the build renders every page from it.
Lines marked `REPLACE` are placeholders to swap for your real details (email, socials, city, domain,
numbers).

- **Videos (home cards + Work page):** managed live from the **admin panel** (below). The `films`
  lists in `content/site.ts` are only the starting point the site is built with, shown until the
  first save in the panel (and if the live list can't be reached).
- **Testimonials / team:** add real ones only; their sections appear as soon as there is one.
- **Images:** the stills in `public/img/stills/` were taken from the reel (two sizes each; the
  `-sm` twin is used on phones). Any image under `public/` can be referenced by its path.

How it works: each page's HTML holds markers like `<!--@footer-->`; the `site-pages` plugin
(`vite.config.ts`) fills them from `src/site/render.ts`, so the shipped pages are static HTML and the
scripts only add behaviour.

## The admin panel (videos, live, from your phone)

Open it with the hidden door on the contact page: name **admin**, email **hello@covestudio.com**,
project (or company) **Coveadmin**, then *Send message*. Or go straight to `/admin`. Either way it
asks for the password.

- **Home cards:** the five cards, in order. Each plays its YouTube video muted, with a sound button.
- **Work page:** add, edit, delete and reorder videos (up to 60). Shorts are tall tiles, videos wide
  ones; a tile plays its video in place.
- **Each video:** paste the YouTube link (the title fills in from YouTube), shape, title, client,
  year, category, and a thumbnail: YouTube's own, one of 10 stills, or a photo uploaded from the
  phone (made smaller on the phone first).
- Saves are live on the site within about 15 seconds. No redeploy.

How it works: the panel talks to `api/admin.js`; the list and uploads live in a Vercel Blob store
(`api/_store.js`); the site reads the list from `api/films.js`, which Vercel's edge caches for 15 s.
Every save is validated on the server (`api/_films.js`).

**Set-up, once, in Vercel:**
1. Storage → Create → **Blob** (public access) → connect it to this project. That sets
   `BLOB_STORE_ID` (newer stores, which sign in with Vercel's per-request OIDC token) or
   `BLOB_READ_WRITE_TOKEN` (older ones); either works.
2. Settings → Environment Variables → `ADMIN_PASSWORD`: a long password (a phrase of 4+ words).
3. Redeploy once.

Storage use is tiny: the list is a few kB; uploaded thumbnails are ~150–250 kB each. The videos
themselves stay on YouTube.

Locally (`npm run dev` / `npm run preview`) the same endpoints run on a folder store,
`.cove-store/` (git-ignored), with the password `cove-dev` unless `ADMIN_PASSWORD` is set.

## Deploy (Vercel)

Import the folder as a project (or run `vercel` in it). `vercel.json` sets the build, clean URLs
(`/work`, not `/work.html`), caching and the security headers. The 404 page is served automatically.

The contact form posts to `api/contact.js` (a Vercel function) which mails you through
[Resend](https://resend.com). Set these in Vercel → Settings → Environment Variables:

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | your Resend API key |
| `CONTACT_TO` | the inbox enquiries go to |
| `CONTACT_FROM` | a sender on a domain verified in Resend, e.g. `Cove Studio <site@yourdomain.com>` |
| `ALLOWED_ORIGINS` | optional: extra origins allowed to post, comma-separated |

Until they are set the endpoint answers 503 and the form offers the same message by email instead.

## Security

- Headers (`vercel.json`): a strict Content-Security-Policy (scripts from the site only, plus one
  inline script allowed by its hash; frames only from YouTube's privacy-enhanced domain; images from
  the site and YouTube thumbnails), HSTS, `frame-ancestors 'none'` / `X-Frame-Options: DENY`,
  `nosniff`, a strict referrer policy and a permissions policy that turns off camera, microphone,
  location and the rest. The build fails if the inline script and its hash ever drift apart.
- Contact endpoint: JSON only, 20 kB limit, strict validation and length limits, a hidden honeypot
  field and a minimum fill time against bots, a per-IP rate limit (5 per 10 minutes), an origin
  check, newline checks against header injection, HTML-escaped mail, the visitor's address only in
  Reply-To.
- Admin: the password is checked on the server only, in constant time, with a rate limit (8
  wrong tries per address per 15 minutes, 40 in all); the session is an HttpOnly, Secure,
  SameSite=Strict cookie scoped to `/api/admin` and signed with a key derived from the password
  (changing the password signs every device out); only the site's own pages may call it; every
  save is validated (YouTube links only, known thumbnails only, exactly five cards); uploads are
  checked by their bytes (JPEG/PNG/WebP, 1.5 MB). The contact form's hidden door is only a
  shortcut to the password screen, and the page is `noindex` and kept out of `robots.txt`.
- External links open with `noopener noreferrer`. The home cards load YouTube's player as they
  come into view (muted); Work page videos load only when pressed.
- No trackers. The only cookie is the admin session, and only on the admin endpoint.

## The shared shell (every page)

| File | Role |
| --- | --- |
| `src/shell/transition.ts` | page transitions with a lime curtain shaped like the turn's front: a hill rises to cover on leave, an arch lifts off on arrival. The curtain's styles live in each page's head (`CRITICAL_CSS` in `render.ts`) and the page itself stays hidden until its stylesheet is in, so a page is never seen unstyled; the arrival is marked before the first paint. Skips new tabs, modifier-clicks, files, other sites; bfcache safe; prefetches on hover |
| `src/shell/depth.ts` | every inner page arrives with the Works section's camera: each piece on the first screen rises out of a vanishing point below the screen and grows into place, lower (nearer) pieces from further away; under the curtain it starts as the lime begins to lift. The home hero's header and objects enter the same way |
| `src/shell/menu.ts` | full-screen lime menu: giant numbered links, Esc, focus trap, scroll held |
| `src/shell/modal.ts` | the film player: grows out of the pressed thumbnail; YouTube (privacy-enhanced) or the local film; Esc, focus trap |
| `src/shell/reveal.ts` | blocks and words arrive out of a little depth as they come into view; counters; image parallax |
| `src/shell/media.ts` | skeleton (a pixel field with a lime sheen) until each picture loads; YouTube thumbnail fallback |
| `src/shell/sections.ts` | services index (a picture follows the pointer, rows open on tap), manifesto words lighting up with the scroll, the scroll-reactive industries band, the process line, quotes |
| `src/shell/footer.ts` | the studio's live clock, copy-email, back to top, magnetic buttons |
| `src/pages/page.ts` | the inner pages' entry: Lenis, the ink trail (mouse / trackpad only), the Work filters and grid / list views, the contact form, the FAQ |
| `src/preload.ts` | the home loader's honest percentage: the cat's code, decoder and model (streamed) plus images and fonts; the page opens only once the cat is in |

The home page after the cards: the manifesto (lime), the services index (black), industries and
numbers (lime), the process (black), quotes when there are any, then the footer: a big call to
action with a magnetic button, pages, copy-the-email, socials, the studio's local time, legal links,
back to top, and the wordmark.

Mobile: touch moves the page through Lenis like a wheel (`syncTouch`), touch never draws the trail,
inner pages skip the WebGL trail entirely on touch devices, targets are at least 44 px, the header
collapses to a menu button, layouts stack, safe areas are respected.

## How the hero is built

One fixed WebGL canvas sits over the page (`pointer-events: none`) and draws the ink trail and the
opening loader; the DOM keeps the real, accessible text.

| File | Role |
| --- | --- |
| `src/gl/stage.ts` | the single loop: pointer → fluid, the ink pass, the loader, GPU tiering and a canvas-density ladder |
| `src/gl/mask.ts` | paints the hero's still white marks (nav pills, services list, logo, the scroll hint) into a texture so the ink can drag and colour them |
| `src/palette.ts` | the brand palette (from `Image/brand-board.webp`, see `PALETTE.md`), shared with the shaders |
| `src/gl/fluid.ts` | GPU stable-fluids: velocity + dye; no swirl, light surface tension so the trail behaves like mercury; stamps drawn additively inside their bounding box |
| `src/gl/passes.ts` | composite (white ink, dragged type, edge colour, solved for the page's `difference` blend), loader (white → black halftone flood) |
| `public/img/cd-play.webm` / `.mp4` / `cd-poster.webp` | the CD (from `Image/CD_VId.webm`): still frame at rest; hovering spins the disc up and plays it on a loop, leaving winds it down. WebM keeps alpha; Safari gets the MP4 flattened onto the page colour |
| `src/hero.ts` | wireframe globe, spring 3D tilt (wordmark, CD case, cone), and the GPU "live marks" (wordmark, globe) for things that move every frame |
| `src/turn.ts` | the hero → Works turn, scrubbed by the scroll: the curtain (the hero's dark ground), each piece's depth, rise, shrink and fade, and the front's shape for the trail |

The 3D cat stands in the middle of the hero (`.hero__cat` marks its place; it is drawn by the Works
section's cat), with "Scroll to experience" under it. In the hero it is dark matte black with soft white
highlights, and it turns to face the pointer wherever it is on the page (yaw and pitch on soft springs,
like the objects on buttermax.net). Every three seconds a heat wave ripples through it, from its back round
to its front (the surface swells, the crest glows white-hot, cooling to orange, pink and violet behind it).
Slammed (the pointer arriving faster than ~900 px/s, or a click), the spot it hit flashes white-hot and a
ring of heat spreads from it through the body (0.85 s), wrapping round the head to the far side. One wave
at a time: the idle wave cools away the moment the cat is hit (0.2 s) and starts its beat again from the
beginning once the cat has calmed (0.9 s after the ring); where the outgoing ring meets the last of the
cooling idle crest, that spot glows a moment hotter.

Entrance: after the loader, the wordmark and the cat burn in the way the cat burns away before the page
turn (1.4 s). The wordmark is revealed by a soft diagonal front (a CSS mask sweep) through a heat haze
(SVG filter `#heat-in`, feTurbulence + feDisplacementMap, its strength animated by `burnIn` in main.ts)
with a warm glow that cools as it lands; the cat runs its burn front in reverse as soon as the model is
ready. Nothing in the hero can be selected or dragged (`draggable="false"`, `user-select: none`, and
`dragstart` is cancelled page-wide).

**Hero → Works: the turn (`src/turn.ts`).** The hero is a fixed layer lying over the Works section's
first screen (the section starts at the top of the page, under it). The first 1.2 screens of scroll
(`TURN`, `--turn` in work.css) turn the hero away, every frame a function of the scroll position, so
it is exactly as fast as the hand and scrolling back plays it backwards:

- the pieces of the hero (`.depth` layers: header, wordmark, cat + hint, services, CD, cone) rise
  toward a vanishing point high above the screen and shrink, as if flying up and away; each has its
  own depth, so the CD (nearest) starts out moving about twice as fast as the scroll, the wordmark
  about as fast, the header about half: the scene separates in parallax;
- the hero's dark ground (`.hero__curtain`, an ellipse wider than the screen) slides up off it: a
  soft arched front, its middle hanging lowest, going from black through deep green to lime, after
  the reference video. Each piece fades as the front passes over it;
- the cat burns away over the first 55% of the turn and burns back in at the section's corner as
  the sketch (grey clay, hatching, lime outline) over the last 38%;
- the reel card rises from the bottom and flies into its frame over the last 75%; the heading,
  blurb and bottom row flicker in (on their own clock, never holding the page) once 60% is uncovered.

The Works section uses the same camera (`depthAt` / `depthTf` in `work.ts`, vanishing points `VP_IN`
1.9 screens below the top and `VP_OUT` 1.15 screens above). Its pieces arrive rising out of the depth
below, small and converging on a point under the screen, growing and climbing into place over the
turn's last 70% and landing exactly as it ends, so the heading's alignment at rest is untouched: the
heading (farthest), the blurb, the bottom row and the corner cat (nearest, from furthest away). Leaving,
they recede into the depth above like the hero: the heading shrinks as it rises off the top while the
reel grows, the blurb recedes as it fades. The heading's depth goes through `Title.offset` so its ink
and white (through the reel) copies stay locked together. The cards' words do the same with their
screen: they rise out of the depth as it comes up, and recede if it leaves.

Everything that moves in the turn is a compositor-only change (transform, opacity). Masking the hero's
layers with a moving CSS gradient was tried first and dropped frames on Iris Xe (three full-screen masks
re-rasterised every frame); the curtain is one gradient image that only slides. The cat's drawing buffer
never changes size (resizing mid-scroll stutters).

**Scrolling: resting places, one gesture one step (`work.ts`).** The page rests at the top (the hero),
where the turn ends (the Works section in place) and at each card. Between neighbouring resting places
the page follows the hand exactly, the same for a mouse wheel, a trackpad and a finger (touch is driven
by Lenis too, `syncTouch`). Two rules, applied in the page's scroll gate:

- leash: one gesture never carries the page past the next resting place in its direction; a hard
  flick lands on the next card, not three further on, and a trackpad's inertia tail just runs out
  against it (a fresh flick rising out of that tail counts as a new gesture);
- settle: when the hand lets go between two resting places of a snapping stretch (the turn, the cards),
  the page eases on to the next one in the direction it was moved (more than 6% of the way), or back if
  it barely moved. It is a change of target for the same smoothing (Lenis lerp), so nothing starts or
  stops abruptly, and any new input takes over at once.

The stretch where the reel grows to full screen is free: it rests wherever it is left (except a short
hold just past the turn's end, which settles back onto the section). There is no timed page turn and
nothing ever holds the page still.

**The trail (whole site).** It inverts whatever it crosses; the reel, the cards, the 3D cat, the CD and
the cone sit above it (z > 20) and stay untouched, everything else is under it. In the hero it is the
original trail: the ink covers the page and draws the hero's white marks (the mask: pills, services,
logo, wordmark, globe, scroll hint) inverted inside itself, dragged by the flow, with a drifting band of
palette colour where its edge cuts a letter. Past the hero the same ink is shown in `difference`, so it
inverts whatever lies there (lime → deep blue, black type → white). While the turn's front is on screen,
main.ts splits the screen along the front's middle line each frame: `#gl` on the hero's side, an
inverting copy (`#gl-dif`, the same pixels via one 2D `drawImage`) on the section's side, so the trail is
continuous across the boundary; the mask repaints every frame of the turn (type is drawn at the scale
it is shown at) and the front wipes uncovered letters out of it. (A single canvas in `difference` over
the hero was tried and rejected: it needs the mask to match the page pixel for pixel, and every small
mismatch shows as ghost outlines.) Ink is laid only where a mouse or trackpad pointer moves: a finger on a
phone or tablet is scrolling or tapping, so touch lays no ink.

Trail: a flat, plain-edged white liquid that evaporates the way buttermax.net's does — measured there
at slow, medium and fast pointer speeds. Ink is eaten away at a steady rate (with a little spatial
variation), so the outline creeps inward from the moment it is laid, thin parts pinch off into beads
and strands, thick cores shrink last; everything is gone ~1 s after the pointer stops. Slow movement
makes one fat blob riding the cursor, medium a tadpole (fat head, tapering tail), fast a long even band
that collapses into strands. Type under the liquid is dragged a little with the flow and slides back.
The colour band at the edge drifts through the palette at `uTime * 0.09` (`passes.ts`). The head keeps up
with the cursor: a frame's movement is stamped every ~7 px (up to 28 stamps, the ink spread so a stroke
carries the same amount), and a light lead is laid toward the browser's predicted pointer position
(`getPredictedEvents`), since the system cursor is drawn a frame or two ahead of the page.

Performance: integrated / mobile GPUs start at a 1x canvas, dedicated GPUs at 1.5x; the ladder watches
frame times against the display's own refresh and steps the canvas density. Measured on Intel Iris Xe
at 1600×760: 60 fps in the hero, through the hand-off, the reel's growth and the cards.

## How the Works section is built

Lime ground, ink type. Reference: macmillan.studio's opening (layout and motion studied, not copied).
Scrolling is Lenis (`src/main.ts`); there are no visible scrollbars. The section's arrival is part of the
hero's turn (see above); the `#works` anchor sits where the turn ends.

| File | Role |
| --- | --- |
| `src/work/work.ts` | layout + the one frame loop: arrival, reel → full screen over two screens of scroll, cat docking, sticky-note cards, hover, cursor chip, reel/card → player |
| `src/work/title.ts` | "MARKETING / STUDIO": fixed-width letter boxes, per-letter flicker, two layers (ink under the reel, white `difference` seen through a reel-sized window) |
| `src/work/glyphs.ts` | the pixel A, S and O (from `SOA.svg`) |
| `src/work/videoGL.ts` | the reel: one WebGL quad, cover-fit to a moving rounded rect, two-size block pixel dissolve, brightness for the fade through black |
| `src/work/cat3d.ts` | the 3D cat (`public/models/cat.glb`, Draco), grey clay + screen-space hatching + lime outline; matte black facing the pointer with travelling heat waves in the hero, the sketch in the Works corner; it burns away / back in behind a heat front (`dissolve`); rests looking 30° left, turns 30° right on hover (`CAT_REST`, `CAT_HOVER` in `work.ts`) |
| `src/work/player.ts` | player controls only (close, sound, hairline timeline, chip; Esc / Space / M). The picture is the reel itself zooming to full screen, black, then the film from the top a second later |
| `public/video/` | from `Image/Work_BG_Vid.mp4`: `work-full` (the reel: loops its first 20 s on the page, plays in full with sound when opened), `work-poster` |

Fonts: Helvetica Now Display everywhere. It is a licensed Monotype font, so it is not in the repo: put
`HelveticaNowDisplay-Regular.woff2`, `-Medium.woff2` and `-Bold.woff2` in `public/fonts/`. Until then the
stack falls back to Helvetica Neue / Helvetica / Arial (the heading re-measures when the font lands).

Alignment: one font size for both words is solved so that word one's ink spans reel edge → right margin
and word two's prefix ("STUDI") spans left margin → reel edge; M, edge and I share one vertical line.
Swap the words in `WORDS` / `PIXEL_AT` at the top of `work.ts`.

Layers in the first screen: the words (`.work__stage`, z 17, under the trail and the hero) and the reel
(`.work__media`, z 21, over the trail) are two pinned layers sharing the screen, so the trail inverts the
heading and the blurb but never touches the reel. While the hero still covers part of the screen
(`html.is-turning`) the reel and the bottom row drop to z 17, under the hero (z 18) and its header
(z 19); the hero's objects (CD, cone) have their own layer over the trail (z 25). The card section's words (`.work__cards-text`) are likewise
under the trail, the cards over it. The trail is 20% narrower than first tuned (`radius` in `stage.ts`).

The deck: the cards are scrubbed (a card can be held half peeled) and the page rests on each card, one
gesture one card (see "Scrolling" above). Arriving from the reel lands on the first card; past the last
card, or above the first, the page scrolls on. The small card at the bottom right shows the main reel
(drawn from the reel itself, so no second video and nothing reloads as the cards change); clicking it
takes the page up to the reel and opens it.

Cards: each card appears at 45% size a little below the middle and grows to full size (about 78% of the
screen tall) centred on the screen; then it peels like a sticky note (pivot on its top edge, bottom up and
toward you, twist) out through a top corner, even cards to the left and odd to the right, while the next
card grows underneath.

Heading weight: Helvetica Now Display Medium plus a hairline `-webkit-text-stroke` (0.007em); the
alignment accounts for the stroke. Grain: light and dark animated specks over the whole page (`.grain`).

The hero's header rises away with the hero in the turn; the Works bottom row stays at the viewport bottom,
uncovered by the turn's front with the rest of the section.

Performance (Iris Xe, 1600×760, trail running): turn 57–58 fps / p95 17 ms, grow 59 fps / p95 16.9 ms,
cards 57 fps. Only the card
nearest the centre plays; two playing video layers at once halve the frame rate. Encode with `setsar=1`:
the source has 959:960 pixels.
 
