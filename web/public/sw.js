// Keeps the app itself on the phone so it opens with no connection.
// Data is never touched here: /api/* goes straight to the network, and web/src/snapshot.ts keeps its own saved copy.
const CACHE = 'salif-shell-v2'
const PAGE_TIMEOUT_MS = 3000

const assetsIn = (html) => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])

/** Saves the app page (/app/) and exactly the scripts and styles it uses, and drops older ones. The landing page is not kept. */
async function keepPage(response) {
  const html = await response.clone().text()
  const cache = await caches.open(CACHE)
  const assets = assetsIn(html)
  await Promise.all(assets.map(async (url) => {
    if (!(await cache.match(url))) await cache.add(url)
  }))
  await cache.put('/app/', response)
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname
    if (path.startsWith('/assets/') && !assets.includes(path)) await cache.delete(req)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const res = await fetch('/app/', { cache: 'no-store' })
    if (res.ok) await keepPage(res)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name)
    await self.clients.claim()
  })())
})

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then((v) => { clearTimeout(t); resolve(v) }, (e) => { clearTimeout(t); reject(e) })
  })
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (req.mode === 'navigate') {
    // Network first, so a new version shows at once; the saved page after 3 seconds or with no connection.
    event.respondWith((async () => {
      try {
        const res = await withTimeout(fetch(req), PAGE_TIMEOUT_MS)
        if (res.ok && url.pathname === '/app/' && (res.headers.get('content-type') || '').includes('text/html')) event.waitUntil(keepPage(res.clone()))
        return res
      } catch {
        // With no connection, any page opens the saved app: it works offline, the landing page doesn't.
        return (await caches.match('/app/')) || new Response('Salif is offline and has not been saved on this phone yet.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } })
      }
    })())
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    // File names change with every build, so a saved copy is always the right one.
    event.respondWith((async () => {
      const hit = await caches.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) {
        const copy = res.clone()
        event.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)))
      }
      return res
    })())
  }
})
