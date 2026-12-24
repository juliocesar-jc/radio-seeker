import { expect, test } from './fixtures';

test('plays a station, opens the player and pauses', async ({ page }) => {
  await page.goto('/search?q=bossa');
  await page.locator('article button').first().click();
  const open = page.getByRole('button', { name: /Abrir tela de reprodução:/ });
  await open.click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Ao vivo')).toBeVisible();
  await sheet.getByRole('button', { name: 'Pausar' }).click();
  await expect(sheet.getByRole('button', { name: 'Tocar' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('keeps favorites after a reload', async ({ page }) => {
  await page.goto('/search?q=bossa');
  const first = page.locator('article').first();
  const name = await first.locator('a, h3').first().innerText();
  await first.getByRole('button', { name: /favorit/i }).click();
  await page.goto('/library');
  await expect(page.locator('article')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('article').first()).toContainText(name);
});

test('fits artwork, track and controls on a short screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 670 });
  await page.route('https://api.laut.fm/**', (route) =>
    route.fulfill({
      json: { type: 'song', title: 'A fairly long song title', artist: { name: 'Some Artist' } },
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
  await page.goto('/search?source=lautfm');
  await page.locator('article button').first().click();
  await page.getByRole('button', { name: /Abrir tela de reprodução:/ }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('A fairly long song title')).toBeVisible();
  // Waits for the opening animation to settle before measuring.
  await page.waitForTimeout(900);
  const box = async (locator: ReturnType<typeof sheet.locator>) => {
    const bounds = await locator.boundingBox();
    if (!bounds) throw new Error('Not on screen');
    return bounds;
  };
  const live = await box(sheet.getByText('Ao vivo'));
  const art = await box(sheet.locator('.aspect-square').first());
  const title = await box(sheet.locator('h2.wide'));
  const share = await box(sheet.getByRole('button', { name: 'Compartilhar' }));
  const dial = await box(sheet.getByRole('slider', { name: /Dial/ }));
  expect(art.y).toBeGreaterThanOrEqual(live.y + live.height);
  expect(title.y).toBeGreaterThanOrEqual(art.y + art.height);
  expect(dial.y).toBeGreaterThanOrEqual(share.y + share.height - 1);
});

test('skips by swiping the bar on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phones only');
  await page.goto('/search?q=jazz');
  await page.locator('article button').first().click();
  const bar = page.getByRole('button', { name: /Abrir tela de reprodução:/ });
  const before = (await bar.getAttribute('aria-label')) ?? '';
  const bounds = await bar.boundingBox();
  if (!bounds) throw new Error('Not on screen');
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x + 220, y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 60, y, { steps: 8 });
  await page.mouse.up();
  await expect(bar).not.toHaveAttribute('aria-label', before);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('comes back by itself when the network returns', async ({ page, context }) => {
  await page.goto('/search?q=jazz');
  let up = false;
  let asked = 0;
  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    (route) => {
      if (route.request().resourceType() !== 'media' || up) return route.fallback();
      asked++;
      return route.abort();
    },
  );
  await expect(page.locator('article button').first()).toBeVisible();
  await context.setOffline(true);
  await page.locator('article button').first().click();
  await expect.poll(() => asked).toBeGreaterThan(0);
  await expect(page.getByText(/sem internet|sem conexão/i).first()).toBeVisible();
  up = true;
  await context.setOffline(false);
  await expect(
    page.locator('[data-console]').getByRole('button', { name: 'Pausar' }),
  ).toBeVisible();
});
