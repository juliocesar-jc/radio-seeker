import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** The wait until the app is left alone, shortened. */
const STILL_MS = 45_000;
const hurry = (page: Page) =>
  page.addInitScript((still) => {
    const later = window.setTimeout;
    window.setTimeout = ((run: TimerHandler, ms?: number, ...rest: unknown[]) =>
      later(run, ms === still ? 2500 : ms, ...rest)) as typeof window.setTimeout;
  }, STILL_MS);

const listen = async (page: Page) => {
  await page.goto('/discover');
  await page.locator('article').first().getByRole('button').first().click();
  await expect(page.getByRole('button', { name: 'Pausar' }).first()).toBeVisible();
};

test('left alone, the planet becomes a picture, and the touch that wakes it does nothing else', async ({
  page,
  hasTouch,
}) => {
  await hurry(page);
  await listen(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Globo' }).click();
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();
  const pause = page.locator('[data-console]').getByRole('button', { name: 'Pausar' });
  // While the page changes, the dock may still be on its way.
  await expect.poll(() => pause.boundingBox()).not.toBeNull();
  await expect(pause).toBeInViewport();
  const box = await pause.boundingBox();
  if (!box) throw new Error('no pause button');
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.move(...at);
  const picture = page.locator('[data-contemplation]');
  await expect(picture).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('.dock-shell')).toHaveCSS('opacity', '0');
  if (hasTouch) await page.touchscreen.tap(...at);
  else {
    await page.mouse.down();
    await page.mouse.up();
  }
  await expect(picture).toBeHidden();
  await expect(page.locator('.dock-shell')).toHaveCSS('opacity', '1');
  // It was only a touch to wake up: the station goes on.
  await expect(pause).toBeVisible();
});

test('without anything playing, the controls never leave', async ({ page }) => {
  await hurry(page);
  await page.goto('/');
  await expect(page.locator('[data-globe-ready], .maplibregl-canvas').first()).toBeVisible();
  await page.waitForTimeout(4000);
  await expect(page.locator('[data-contemplation]')).toHaveCount(0);
});

test('a phone feels the station lock in and the heart, and can be told not to', async ({ page }, {
  project,
}) => {
  test.skip(!project.use.hasTouch, 'only phones vibrate');
  await page.addInitScript(() => {
    const felt: unknown[] = [];
    Object.assign(window, { felt });
    navigator.vibrate = (pattern) => felt.push(pattern) > 0;
  });
  const felt = () => page.evaluate(() => (window as unknown as { felt: number[][] }).felt.length);
  await listen(page);
  await expect.poll(felt).toBeGreaterThan(0);
  const before = await felt();
  await page.locator('.dock-shell').getByRole('button', { name: 'Adicionar às favoritas' }).click();
  await expect.poll(felt).toBeGreaterThan(before);

  await page.getByRole('button', { name: 'Preferências' }).click();
  await page.getByRole('button', { name: 'Desligada' }).click();
  await page.keyboard.press('Escape');
  const quiet = await felt();
  await page.locator('.dock-shell').getByRole('button', { name: 'Remover das favoritas' }).click();
  await page.waitForTimeout(300);
  expect(await felt()).toBe(quiet);
});
