// What the home page waits for before it opens, with honest progress: the
// 3D cat's code, its decoder and its model (the heaviest part, read as it
// streams in). The loader shows the total as a percentage.

export interface Preloaded {
  /** the cat model's bytes, or null if it could not be fetched (the cat then loads itself) */
  catModel: ArrayBuffer | null
}

/**
 * Starts loading everything; `onProgress` gets 0..1 as it goes.
 * `extra` are other things the page waits for (images, fonts), counted too.
 */
export function preloadHome(extra: Promise<unknown>[], onProgress: (p: number) => void): Promise<Preloaded> {
  // weights of each part of the total
  const W = { extra: 0.15, code: 0.12, decoder: 0.08, model: 0.65 }
  const done = { extra: 0, code: 0, decoder: 0, model: 0 }
  let shown = 0
  const report = () => {
    const p = done.extra * W.extra + done.code * W.code + done.decoder * W.decoder + done.model * W.model
    // never goes backwards
    shown = Math.max(shown, Math.min(1, p))
    onProgress(shown)
  }

  let extraDone = 0
  const extras = extra.map((pr) =>
    pr.finally(() => {
      extraDone++
      done.extra = extraDone / Math.max(1, extra.length)
      report()
    }),
  )

  const code = import("./work/cat3d").then(
    () => {
      done.code = 1
      report()
    },
    () => {
      done.code = 1
      report()
    },
  )

  // warm the browser's cache with the decoder the model loader will ask for
  const decoder = Promise.all(["/draco/draco_wasm_wrapper.js", "/draco/draco_decoder.wasm"].map((u) => fetch(u).then((r) => r.arrayBuffer()).catch(() => null))).then(() => {
    done.decoder = 1
    report()
  })

  const model = fetchWithProgress("/models/cat.glb", 2_440_000, (f) => {
    done.model = f
    report()
  }).catch(() => null)

  return Promise.all([Promise.all(extras), code, decoder, model]).then(([, , , buf]) => {
    done.extra = done.code = done.decoder = done.model = 1
    report()
    return { catModel: buf }
  })
}

/** Fetches a file, reporting the fraction read as it streams. */
async function fetchWithProgress(url: string, expected: number, onFraction: (f: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  const len = Number(res.headers.get("content-length")) || 0
  // a compressed response reports its compressed length; the stream gives the
  // full bytes, so the larger of the two is the honest total
  const total = Math.max(len, expected)
  if (!res.body) {
    const b = await res.arrayBuffer()
    onFraction(1)
    return b
  }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    got += value.byteLength
    onFraction(Math.min(0.99, got / total))
  }
  const out = new Uint8Array(got)
  let o = 0
  for (const c of chunks) {
    out.set(c, o)
    o += c.byteLength
  }
  onFraction(1)
  return out.buffer
}
