import { expect, test } from './fixtures';

const player = /^Abrir tela de reprodução:/;

test('nonsense in the address is ignored, never fatal', async ({ page }) => {
  for (const query of ['genre=zzz', 'sort=foo', 'hour=99', 'source=x&codec=y', 'country=%3Cb%3E']) {
    await page.goto(`/search?${query}`);
    await expect(page.locator('article').first()).toBeVisible();
  }
  await page.goto('/this/does/not/exist');
  await expect(page.getByText('Nada nesta frequência')).toBeVisible();
  await expect(page.getByRole('navigation')).toBeVisible();
});

test('back closes the player and stays on the page', async ({ page }) => {
  await page.goto('/discover');
  await page.goto('/search?q=jazz');
  await page.locator('article button').first().click();
  await page.getByRole('button', { name: player }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/q=jazz/);

  // Closing by hand must not leave a dead step behind in the history.
  await page.getByRole('button', { name: player }).click();
  await page.getByRole('button', { name: /Fechar tela/ }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.waitForTimeout(200);
  await page.goBack();
  await expect(page).toHaveURL(/discover/);
});

test('the player gives the focus back and keeps shortcuts to itself', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'keyboard only');
  await page.goto('/search?q=jazz');
  await page.locator('article button').first().click();
  const open = page.getByRole('button', { name: player });
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('/');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(open).toBeFocused();
});

test('leaving the player for the station page keeps the way back', async ({ page }) => {
  await page.goto('/search?q=jazz');
  await page.locator('article button').first().click();
  await page.getByRole('button', { name: player }).click();
  await page.getByRole('button', { name: 'Detalhes da rádio' }).click();
  await expect(page).toHaveURL(/station/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(/q=jazz/);
});

test('surprise moves on by itself when a station is silent', async ({ page }) => {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  await page.goto('/discover');
  await page.getByRole('button', { name: /aleatória/ }).click();
  await expect(page.getByText('Essa estava fora do ar. Tentando outra…').first()).toBeVisible({
    timeout: 15_000,
  });
});

test('previous and next survive a reload', async ({ page }) => {
  await page.goto('/search?q=jazz');
  const playFirst = page.locator('article button').first();
  await playFirst.click();
  await expect(page.getByRole('button', { name: player })).toBeVisible();
  await page.reload();
  await playFirst.click();
  await page.getByRole('button', { name: player }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Próxima' })).toBeEnabled();
});

test('going back to Discover returns to the same place', async ({ page }) => {
  await page.goto('/discover');
  await expect(page.locator('article').first()).toBeVisible();
  await page.waitForTimeout(800);
  await page.evaluate(() => scrollTo(0, 1500));
  await page.waitForTimeout(300);
  const link = page.locator('article a').filter({ visible: true });
  const onScreen = await link.evaluateAll((all) =>
    all.findIndex((a) => {
      const { top, left } = a.getBoundingClientRect();
      return top > 100 && top < innerHeight - 250 && left > 0 && left < innerWidth - 60;
    }),
  );
  const before = await page.evaluate(() => scrollY);
  if (onScreen >= 0) await link.nth(onScreen).click();
  else await page.getByRole('link', { name: 'Biblioteca' }).click();
  await expect(page).not.toHaveURL(/discover/);
  await page.goBack();
  await expect(page).toHaveURL(/discover/);
  await page.waitForTimeout(900);
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(40);
});

test('focus mode that cannot be loaded leaves everything else working', async ({ page }) => {
  await page.route(/\/assets\/room-/, (route) => route.abort());
  await page.goto('/search?q=jazz');
  await page.locator('article button').first().click();
  await page.keyboard.press('z');
  await expect(page.getByText('Verifique sua conexão e tente de novo.')).toBeVisible();
  await expect(page.locator('article').first()).toBeVisible();
});

test('works in a browser that forbids storage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Denied', 'SecurityError');
      },
    });
  });
  await page.goto('/search?q=jazz');
  await expect(page.locator('article').first()).toBeVisible();
  await page.goto('/discover');
  await expect(page.locator('article').first()).toBeVisible();
  await page.goto('/library');
  await expect(page.getByText('Comece com estas')).toBeVisible();
});

test('a backup written with bad intentions cannot take the library down', async ({ page }) => {
  const odd = { toString: null };
  const station = {
    id: 'x',
    name: 'Odd FM',
    stream: 'https://x.example/live',
    tags: odd,
    codec: odd,
    place: { name: odd, region: odd, country: odd, lat: 1, lon: 1, tz: 'UTC' },
  };
  await page.goto('/library');
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        kind: 'radio-seeker-backup',
        favorites: [station, { ...station, id: 'y', stream: 'javascript:alert(1)' }],
        presets: [odd, 'x'],
        songs: [{ title: odd }],
      }),
    ),
  });
  await expect(page.locator('article')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('article')).toContainText('Odd FM');
});

test('nothing keeps moving for those who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/discover');
  await expect(page.locator('article').first()).toBeVisible();
  await page.locator('article button').first().click();
  await page.waitForTimeout(800);
  const endless = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY)
        .length,
  );
  expect(endless).toBe(0);
});

test('the search engine gets a second chance when it cannot start', async ({ page }) => {
  let failed = 0;
  await page.route(/worker[^/]*\.js/, (route) => (failed++ ? route.fallback() : route.abort()));
  await page.goto('/discover');
  await expect(page.locator('article').first()).toBeVisible();
  expect(failed).toBeGreaterThan(1);
});

test('and says so when it never starts, instead of loading forever', async ({ page }) => {
  await page.route(/worker[^/]*\.js/, (route) => route.abort());
  await page.goto('/discover');
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
});

test('a page left open while the catalog is replaced moves on to the new one', async ({ page }) => {
  await page.goto('/search?q=jazz');
  await expect(
    page
      .getByRole('main')
      .getByRole('button', { name: /^Tocar/ })
      .first(),
  ).toBeVisible();
  const { version } = await (await page.request.get('/catalog/manifest.json')).json();
  // The old files are gone, and the same stations are now under another name.
  await page.route('**/catalog/**', async (route) => {
    const url = route.request().url();
    if (url.endsWith('manifest.json')) {
      const manifest = await (await route.fetch()).json();
      return route.fulfill({ json: { ...manifest, version: 'aaaaaaaaaaaa' } });
    }
    if (url.includes(version)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({
      response: await route.fetch({ url: url.replace('aaaaaaaaaaaa', version) }),
    });
  });
  await page.getByRole('combobox').first().fill('jovem pan');
  const found = page.locator('main article');
  await expect.poll(() => found.count(), { timeout: 15_000 }).toBeGreaterThan(5);
  // Search and details agree: these are rows of the new catalog.
  await expect(found.first()).toContainText(/jovem pan/i, { timeout: 15_000 });
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('the results come back by themselves after the details fail to load', async ({ page }) => {
  let down = true;
  await page.route('**/catalog/*/d/*', (route) =>
    down ? route.fulfill({ status: 503, body: '' }) : route.continue(),
  );
  await page.goto('/search?q=jazz');
  await page.waitForTimeout(1500);
  down = false;
  await expect(
    page
      .getByRole('main')
      .getByRole('button', { name: /^Tocar/ })
      .first(),
  ).toBeVisible();
});

test('a language that fails to arrive is asked for again', async ({ page }) => {
  let tries = 0;
  await page.route(/assets\/pt-.*\.js/, (route) =>
    tries++ === 0 ? route.abort() : route.continue(),
  );
  await page.goto('/library');
  await expect(page.getByRole('heading', { level: 1, name: 'Biblioteca' })).toBeVisible();
  expect(tries).toBe(2);
});
