import { defineConfig, type Plugin, type Connect, type UserConfig } from "vite"
import { resolve } from "node:path"
import { createHash } from "node:crypto"
import { createReadStream, existsSync, readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { ARRIVE_SCRIPT, ROUTES, renderPage, sitemapPaths, siteUrl } from "./src/site/render"

/**
 * Pages from content/site.ts (see src/site/render.ts), clean URLs and a 404
 * in the dev and preview servers (Vercel does the same in production, see
 * vercel.json), a sitemap and robots.txt in the build, a stand-in for the
 * contact endpoint while developing (the real one is api/contact.js), and
 * the real films and admin endpoints (api/films.js, api/admin.js) running on
 * a folder store (.cove-store/) in the dev and preview servers.
 */
function sitePages(): Plugin {
  const route: Connect.NextHandleFunction = (req, _res, next) => {
    const url = (req.url || "/").split("?")[0]
    const m = url.match(/^\/([a-z]+)\/?$/)
    if (m && ([...ROUTES, "admin"] as string[]).includes(m[1])) req.url = `/${m[1]}/index.html`
    else if (
      url !== "/" &&
      !/\.[a-z0-9]+$/i.test(url) &&
      !url.startsWith("/@") &&
      !url.startsWith("/api/") &&
      !url.startsWith("/node_modules/") &&
      !url.startsWith("/src/") &&
      (req.headers.accept || "").includes("text/html")
    )
      req.url = "/404.html"
    next()
  }
  const devApi: Connect.NextHandleFunction = (req, res, next) => {
    if (req.url !== "/api/contact" || req.method !== "POST") return next()
    let body = ""
    req.on("data", (c) => (body += c))
    req.on("end", () => {
      console.log("[dev] contact form:", body.slice(0, 500))
      res.setHeader("content-type", "application/json")
      res.end(JSON.stringify({ ok: true, dev: true }))
    })
  }
  // the films and admin endpoints, as on Vercel, over the folder store
  const api: Connect.NextHandleFunction = async (req, res, next) => {
    const url = (req.url || "").split("?")[0]
    if (url.startsWith("/__store/")) {
      const f = resolve(STORE, url.slice("/__store/".length))
      if (!f.startsWith(STORE) || !existsSync(f)) return next()
      res.setHeader("content-type", f.endsWith(".png") ? "image/png" : f.endsWith(".jpg") ? "image/jpeg" : "image/webp")
      return createReadStream(f).pipe(res)
    }
    const name = url === "/api/films" ? "films" : url === "/api/admin" ? "admin" : ""
    if (!name) return next()
    try {
      const mod = await import(pathToFileURL(resolve(__dirname, `api/${name}.js`)).href)
      await mod.default(req, res)
    } catch (err) {
      console.error(`[dev] /api/${name}:`, err)
      if (!res.headersSent) res.statusCode = 500
      res.end()
    }
  }
  return {
    name: "site-pages",
    transformIndexHtml: { order: "pre", handler: (html) => renderPage(html) },
    configureServer(server) {
      server.middlewares.use(devApi)
      server.middlewares.use(api)
      server.middlewares.use(route)
    },
    configurePreviewServer(server) {
      server.middlewares.use(api)
      server.middlewares.use(route)
    },
    generateBundle() {
      // the CSP in vercel.json allows the one inline script by its hash: they must match
      const hash = "sha256-" + createHash("sha256").update(ARRIVE_SCRIPT).digest("base64")
      if (!readFileSync(resolve(__dirname, "vercel.json"), "utf8").includes(hash))
        this.error(`vercel.json's Content-Security-Policy must allow the inline script: put '${hash}' in script-src`)
      const base = siteUrl()
      const urls = sitemapPaths()
        .map((p) => `  <url><loc>${base}${p === "/" ? "/" : p}</loc></url>`)
        .join("\n")
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      })
      this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n` })
    },
  }
}

/** the production security headers (vercel.json), so `npm run preview` behaves like the live site */
function prodHeaders(): Record<string, string> {
  try {
    const v = JSON.parse(readFileSync(resolve(__dirname, "vercel.json"), "utf8"))
    const all = (v.headers || []).find((h: { source: string }) => h.source === "/(.*)")
    return Object.fromEntries((all?.headers || []).filter((h: { key: string }) => h.key !== "Strict-Transport-Security").map((h: { key: string; value: string }) => [h.key, h.value.replace(" upgrade-insecure-requests", "")]))
  } catch {
    return {}
  }
}

/** the local store and a local-only password while developing (Vercel sets the real ones) */
const STORE = resolve(__dirname, ".cove-store")

export default defineConfig(({ command }) => {
  if (command === "serve" && !process.env.BLOB_READ_WRITE_TOKEN) {
    process.env.COVE_DEV_STORE ||= STORE
    process.env.ADMIN_PASSWORD ||= "cove-dev"
  }
  return config
})

const config = {
  appType: "mpa",
  plugins: [sitePages()],
  preview: { headers: prodHeaders() },
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    cssMinify: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
        ...Object.fromEntries(ROUTES.map((r) => [r, resolve(__dirname, `${r}/index.html`)])),
        "404": resolve(__dirname, "404.html"),
        admin: resolve(__dirname, "admin/index.html"),
      },
    },
  },
} satisfies UserConfig
