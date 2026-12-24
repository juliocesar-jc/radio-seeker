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
        const manifest = await fetch('/catalog/manifest.json').then((r) => r.json());
        await fetch(`/catalog/${manifest.version}/core.json`);
      } catch {
        // Offline support is a bonus; the next visit tries again.
      }
    },
    { once: true },
  );
}
