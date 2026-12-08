// POST /api/contact — the contact form's endpoint (a Vercel serverless function).
//
// Sends the enquiry to your inbox through Resend (https://resend.com). Set in
// Vercel → Project → Settings → Environment Variables:
//   RESEND_API_KEY   your Resend API key
//   CONTACT_TO       where enquiries go (your inbox)
//   CONTACT_FROM     a sender on a domain you verified in Resend, e.g. "Cove Studio <site@yourdomain.com>"
//   ALLOWED_ORIGINS  optional, comma-separated, e.g. "https://covestudio.com,https://www.covestudio.com"
// Without them the endpoint answers 503 and the form offers to send the same
// message by email instead, so nothing is ever lost.
//
// Defences: JSON only and small bodies; strict field validation and length
// limits; a hidden honeypot field and a minimum fill time against bots; a
// per-IP rate limit (per function instance); an origin check; everything
// HTML-escaped in the email; the visitor's address goes in Reply-To only.

const LIMITS = { name: 100, email: 160, company: 120, budget: 40, message: 4000, service: 60, services: 8 }
const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 5
const hits = new Map()

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])
const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max)

function send(res, status, body) {
  res.statusCode = status
  res.setHeader("content-type", "application/json; charset=utf-8")
  res.setHeader("cache-control", "no-store")
  res.end(JSON.stringify(body))
}

function limited(ip) {
  const now = Date.now()
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  list.push(now)
  hits.set(ip, list)
  if (hits.size > 5000) hits.clear()
  return list.length > MAX_PER_WINDOW
}

async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body
  if (typeof req.body === "string") return JSON.parse(req.body)
  let raw = ""
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 20000) throw new Error("too large")
  }
  return JSON.parse(raw || "{}")
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("allow", "POST")
    return send(res, 405, { ok: false, error: "method" })
  }
  if (!String(req.headers["content-type"] || "").includes("application/json")) return send(res, 415, { ok: false, error: "type" })
  if (Number(req.headers["content-length"] || 0) > 20000) return send(res, 413, { ok: false, error: "size" })

  // only this site may post here
  const origin = String(req.headers.origin || "")
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "")
  const allowed = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean)
  let sameHost = false
  try {
    sameHost = !!origin && !!host && new URL(origin).host === host
  } catch {
    sameHost = false
  }
  if (origin && !sameHost && !allowed.includes(origin)) return send(res, 403, { ok: false, error: "origin" })

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?"
  if (limited(ip)) return send(res, 429, { ok: false, error: "rate" })

  let b
  try {
    b = await readJson(req)
  } catch {
    return send(res, 400, { ok: false, error: "json" })
  }

  // bots: the honeypot is filled, or the form was sent faster than a person can type
  if (b.website) return send(res, 200, { ok: true })
  const t = Number(b.t || 0)
  if (!t || Date.now() - t < 3000) return send(res, 200, { ok: true })

  const name = clean(b.name, LIMITS.name)
  const email = clean(b.email, LIMITS.email)
  const company = clean(b.company, LIMITS.company)
  const budget = clean(b.budget, LIMITS.budget)
  const message = clean(b.message, LIMITS.message)
  const services = (Array.isArray(b.services) ? b.services : []).slice(0, LIMITS.services).map((s) => clean(s, LIMITS.service)).filter(Boolean)
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || /[\r\n]/.test(email))
    return send(res, 422, { ok: false, error: "invalid" })

  const key = process.env.RESEND_API_KEY
  const to = process.env.CONTACT_TO
  const from = process.env.CONTACT_FROM
  if (!key || !to || !from) return send(res, 503, { ok: false, error: "unconfigured" })

  const rows = [
    ["Name", name],
    ["Email", email],
    ["Company", company || "—"],
    ["Services", services.join(", ") || "—"],
    ["Budget", budget || "—"],
  ]
  const htmlBody = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#0a0a0b">
    <h2 style="margin:0 0 16px">New enquiry from ${esc(name)}</h2>
    <table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="color:#666">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table>
    ${message ? `<p style="white-space:pre-wrap;margin-top:16px">${esc(message)}</p>` : ""}</div>`
  const textBody = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${message}`

  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [to], reply_to: email, subject: `Enquiry — ${name}${company ? `, ${company}` : ""}`, html: htmlBody, text: textBody }),
    })
    if (!r.ok) return send(res, 502, { ok: false, error: "mail" })
  } catch {
    return send(res, 502, { ok: false, error: "mail" })
  }
  return send(res, 200, { ok: true })
}
