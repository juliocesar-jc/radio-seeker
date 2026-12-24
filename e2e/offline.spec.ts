// Plain Playwright: intercepting requests would bypass the service worker under test.
import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('opens and searches without a connection after a single visit', async ({ page, context }) => {
  await page.goto('/discover');
  await page.waitForFunction(async () => {
    const cache = await caches.open('catalog');
    return (await cache.keys()).some((r) => r.url.endsWith('core.json'));
  });
  // On a busy machine the worker can take a while to be in charge.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  // The browser takes a moment to write the registration down.
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await page.goto('/search?q=jazz');
  await expect(page.getByText(/^[\d.]+ rádios$/).first()).toHaveText(/[1-9]/);
});
