// Plain Playwright: intercepting requests would bypass the service worker under test.
import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('opens and searches without a connection after a single visit', async ({ page, context }) => {
  await page.goto('/discover');
  // `waitForFunction` would take the promise itself for a yes.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const kept = await (await caches.open('catalog')).keys();
        return ['head.json', 'rest.json'].every((f) => kept.some((r) => r.url.endsWith(f)));
      }),
    )
    .toBe(true);
  // On a busy machine the worker can take a while to be in charge.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  // The browser takes a moment to write the registration down.
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await page.goto('/search?q=jazz');
  await expect(page.getByText(/^[\d.]+ rádios$/).first()).toHaveText(/[1-9]/);
});
