/*
 * Loaded by the service worker. Until December 2026 the app read a catalog of another shape
 * (`core.json`) and had no way of knowing about new versions: kept in the browser, it asks for files
 * that no longer exist, and trying again brings the same page back. Its replacement does not wait.
 */
const manifestOf = async () => {
  const kept = await caches.match('/catalog/manifest.json');
  return kept ? kept.json() : null;
};

/** Files only that version could have kept. */
const leftovers = async () => {
  const cache = await caches.open('catalog');
  const files = await cache.keys();
  return { cache, files: files.filter(({ url }) => /\/(core|ids)\.json$/.test(url)) };
};

let stuck = false;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const { cache, files } = await leftovers();
      if (!files.length) return;
      const manifest = await manifestOf();
      // It read the new manifest and never got the file: that page is showing an error.
      stuck = !!manifest && !(await cache.match(`/catalog/${manifest.version}/core.json`));
      await self.skipWaiting();
    })().catch(() => {}),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const { cache, files } = await leftovers();
      await Promise.all(files.map((file) => cache.delete(file)));
      // Pages that still work are left alone: they may be playing.
      if (!stuck) return;
      await self.clients.claim();
      const pages = await self.clients.matchAll({ type: 'window' });
      // Not awaited: each page asks this worker for its files, and it only answers once active.
      for (const page of pages) void page.navigate(page.url).catch(() => {});
    })().catch(() => {}),
  );
});
