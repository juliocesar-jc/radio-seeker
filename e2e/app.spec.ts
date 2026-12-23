import { expect, test } from './fixtures';

const PAGES = ['/', '/discover', '/search?q=radio', '/library', '/evolution'];

for (const locale of ['pt-BR', 'en-US', 'es-ES']) {
  test.describe(locale, () => {
    test.use({ locale });
    test('fits the screen on every page', async ({ page }) => {
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.getByRole('navigation').first()).toBeVisible();
        await page.waitForTimeout(600);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
      }
    });
  });
}

test('remembers theme and language', async ({ page }) => {
  await page.goto('/discover');
  await page.getByRole('button', { name: 'Preferências' }).click();
  await page.getByRole('button', { name: 'Dia', exact: true }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/time/i);
});

test('draws the globe and tunes with the dial', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();
  const dial = page.getByRole('slider', { name: /Dial/ });
  const before = await dial.getAttribute('aria-valuetext');
  await dial.press('ArrowRight');
  await expect(dial).not.toHaveAttribute('aria-valuetext', before ?? '');
  await expect(page.getByRole('button', { name: /Abrir tela de reprodução:/ })).toBeVisible();
});

test('chooses stations by local hour', async ({ page }) => {
  await page.goto('/discover');
  const sun = page.getByRole('slider').first();
  const before = Number(await sun.getAttribute('aria-valuenow'));
  await sun.press('ArrowLeft');
  await expect(sun).toHaveAttribute('aria-valuenow', String((before + 23) % 24));
});

test('focuses the search field with the slash key', async ({ page }) => {
  await page.goto('/library');
  await expect(page.getByRole('navigation').first()).toBeVisible();
  await page.keyboard.press('/');
  await expect(page.locator('#search-input')).toBeFocused();
});
