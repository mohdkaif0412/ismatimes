/*
 * Needed so that the website can be installed. It keeps one thing only: the "no internet" page.
 * News always comes from the network, so an old or removed story can never appear.
 */
const KEEP = 'offline-1'
const PAGE = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(KEEP)
      .then((cache) => cache.add(new Request(PAGE, { cache: 'reload' })))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== KEEP) await caches.delete(name)
      // The page is asked for while this file is still waking up, so it costs no time.
      await self.registration.navigationPreload?.enable()
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.mode !== 'navigate' || request.method !== 'GET') return
  if (/^\/(admin|api|preview)(\/|$)/.test(new URL(request.url).pathname)) return
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) ?? (await fetch(request))
      } catch {
        return (await caches.match(PAGE)) ?? Response.error()
      }
    })(),
  )
})
