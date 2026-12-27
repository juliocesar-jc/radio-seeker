// Plain Playwright: intercepting requests would bypass the service worker under test.
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });
test.slow();

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/** What the site was in the hands of someone who came before the catalog changed shape. */
const OLD_PAGE = `<!doctype html><title>Old</title><script type="module">
  const { version } = await (await fetch('/catalog/manifest.json')).json();
  const core = await fetch('/catalog/' + version + '/core.json');
  document.body.textContent = core.ok ? 'old and well' : 'old and broken';
  await navigator.serviceWorker.register('/sw.js');
</script><body>`;
const OLD_WORKER = `
  addEventListener('install', (e) => e.waitUntil((async () => {
    await (await caches.open('old-pages')).add('/');
    await (await caches.open('catalog')).add('/catalog/before/core.json');
    await (await caches.open('catalog-manifest')).add('/catalog/manifest.json');
  })()));
  addEventListener('activate', (e) => e.waitUntil(clients.claim()));
  addEventListener('fetch', (e) => {
    const { pathname } = new URL(e.request.url);
    if (e.request.mode === 'navigate') e.respondWith(caches.match('/'));
    else if (pathname.endsWith('manifest.json')) e.respondWith((async () => {
      const fresh = await fetch(e.request);
      await (await caches.open('catalog-manifest')).put(e.request, fresh.clone());
      return fresh;
    })());
    else if (pathname.startsWith('/catalog/')) e.respondWith((async () =>
      (await caches.match(e.request)) ?? fetch(e.request))());
  });`;

/** The build, behind a server that can go from one version to the next. */
class Site {
  release: 'old' | 'current' | 'next' = 'current';
  /** The files of the catalog are gone, as they are for a version from before. */
  lost = false;
  private server: Server = createServer((request, response) => {
    const path = normalize(new URL(request.url ?? '/', 'http://x').pathname);
    const send = (type: string, body: string | Buffer, status = 200) =>
      response.writeHead(status, { 'content-type': type, 'cache-control': 'no-cache' }).end(body);
    if (this.release === 'old') {
      if (path === '/') return send('text/html', OLD_PAGE);
      if (path === '/sw.js') return send('text/javascript', OLD_WORKER);
      if (path === '/catalog/manifest.json')
        return send('application/json', '{"version":"before"}');
      return path === '/catalog/before/core.json'
        ? send('application/json', '{}')
        : send('text/plain', 'NOT_FOUND', 404);
    }
    if (this.lost && /^\/(catalog|daily)\//.test(path)) return send('text/plain', 'NOT_FOUND', 404);
    const read = (file: string) => readFileSync(join('dist', file));
    try {
      if (path === '/sw.js') {
        const mark = this.release === 'next' ? '\n// next' : '';
        return send('text/javascript', read(path) + mark);
      }
      send(TYPES[extname(path)] ?? 'application/octet-stream', read(path));
    } catch {
      if (extname(path)) send('text/plain', 'NOT_FOUND', 404);
      else send('text/html', read('index.html'));
    }
  });
  async open() {
    await new Promise<void>((done) => this.server.listen(0, '127.0.0.1', done));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }
  close() {
    this.server.closeAllConnections();
    this.server.close();
  }
}

/** It keeps the whole app before it takes over: on a busy machine, that takes a while. */
const inCharge = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state ?? null), {
      timeout: 30_000,
    })
    .toBe('activated');
const look = (page: Page) =>
  page.evaluate(async () => {
    await (await navigator.serviceWorker.getRegistration())?.update();
  });

let site: Site;
let url: string;
test.beforeEach(async () => {
  site = new Site();
  url = await site.open();
});
test.afterEach(() => site.close());

test('says that a new version is out, and opens it with the button', async ({ page }) => {
  await page.goto(`${url}/privacy`);
  await inCharge(page);
  const card = page.getByRole('status', { name: 'Há uma versão nova do Radio Seeker.' });
  await expect(card).toHaveCount(0);

  site.release = 'next';
  await look(page);
  await expect(card).toBeVisible();
  // It waits for an answer: the usual messages are gone after nine seconds.
  await page.waitForTimeout(9500);
  await expect(card).toBeVisible();

  await page.evaluate(() => Object.assign(window, { before: true }));
  await card.getByRole('button', { name: 'Atualizar' }).click();
  await expect.poll(() => page.evaluate(() => 'before' in window).catch(() => true)).toBe(false);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(card).toHaveCount(0);
});

test('keeps the offer in the settings after "later"', async ({ page }) => {
  await page.goto(`${url}/privacy`);
  await inCharge(page);
  site.release = 'next';
  await look(page);
  const card = page.getByRole('status', { name: 'Há uma versão nova do Radio Seeker.' });
  await card.getByRole('button', { name: 'Depois' }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: /^Preferências: Há uma versão nova/ }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Atualizar' })).toBeVisible();
});

test('a page that lost its catalog moves on to the new version by itself', async ({ page }) => {
  await page.goto(`${url}/privacy`);
  await inCharge(page);
  site.release = 'next';
  site.lost = true;
  await page.evaluate(async () => {
    for (const name of await caches.keys())
      if (name.startsWith('catalog')) await caches.delete(name);
  });
  await page.goto(`${url}/discover`);
  await expect(page.getByText('Não foi possível carregar o catálogo de rádios.')).toBeVisible();
  site.lost = false;
  await expect(page.getByText('Não foi possível carregar o catálogo de rádios.')).toHaveCount(0);
});

test('the version from before the catalog changed is replaced on its own', async ({ page }) => {
  site.release = 'old';
  await page.goto(url);
  await expect(page.getByText('old and well')).toBeVisible();
  await inCharge(page);
  site.release = 'current';
  await page.reload();
  // Kept in the browser, the old page still opens. It fails, and then gives way.
  await expect(page).toHaveTitle(/Radio Seeker/, { timeout: 20_000 });
  await inCharge(page);
  const old = await page.evaluate(async () =>
    (await (await caches.open('catalog')).keys()).filter((r) => r.url.endsWith('core.json')),
  );
  expect(old).toHaveLength(0);
});

test('an old page that still works is left alone', async ({ page }) => {
  site.release = 'old';
  await page.goto(url);
  await expect(page.getByText('old and well')).toBeVisible();
  await inCharge(page);
  site.release = 'current';
  await look(page);
  // The new worker keeps the whole app first, and that is as slow as the machine is busy.
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const found = await navigator.serviceWorker.getRegistration();
          return !found?.installing && !found?.waiting && found?.active?.state === 'activated';
        }),
      { timeout: 30_000 },
    )
    .toBe(true);
  await expect(page.getByText('old and well')).toBeVisible();
  await page.reload();
  await expect(page).toHaveTitle(/Radio Seeker/);
});
