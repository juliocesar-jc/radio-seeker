import { expect, test } from './fixtures';

test.beforeEach(({ isMobile }) => {
  test.skip(!isMobile, 'the bar of a phone');
});

test('corners inside the dock share their centre with the ones of the dock', async ({ page }) => {
  await page.goto('/discover');
  await page.locator('article').nth(1).getByRole('button').first().click();
  const art = page.locator('.dock-shell [data-now-art]');
  await expect(art).toBeVisible();
  // Until the bar has grown.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const bar = document.querySelector('.dock-shell .glass');
        const cover = document.querySelector('.dock-shell [data-now-art]');
        const play = document.querySelector('.dock-shell section button[aria-label="Pausar"]');
        if (!bar || !cover || !play) return null;
        const outer = bar.getBoundingClientRect();
        const inner = cover.getBoundingClientRect();
        const right = play.getBoundingClientRect();
        const radius = (e: Element) => Number.parseFloat(getComputedStyle(e).borderTopLeftRadius);
        return {
          left: Math.round(inner.left - outer.left),
          top: Math.round(inner.top - outer.top),
          right: Math.round(outer.right - right.right),
          difference: radius(bar) - radius(cover),
        };
      }),
    )
    .toEqual({ left: 10, top: 10, right: 10, difference: 10 });
});

test('every name of the navigation fits on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto('/discover');
  const names = page.locator('.dock-shell nav a > span:last-child');
  await expect(names).toHaveCount(4);
  for (const name of await names.all())
    expect(await name.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});
