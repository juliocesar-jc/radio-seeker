import { openCatalog } from '@/catalog/client';

/**
 * On the very first visit the catalogue downloads before the service worker is in charge, so it
 * would be missing offline. Once the worker takes over, ask again: the browser still has the files,
 * and this time the worker keeps them.
 */
export function keepCatalogOffline() {
  const worker = navigator.serviceWorker;
  if (!worker || worker.controller) return;
  worker.addEventListener(
    'controllerchange',
    async () => {
      try {
        const { root } = await openCatalog();
        await Promise.all(
          [`${root}/../manifest.json`, `${root}/head.json`, `${root}/rest.json`].map((url) =>
            fetch(url),
          ),
        );
      } catch {
        // Offline support is a bonus; the next visit tries again.
      }
    },
    { once: true },
  );
}
