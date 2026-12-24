import { expect, test } from './fixtures';

// Test machines have no graphics card, so WebGL runs in software. It slows everything else down,
// hence only here.
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  },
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

test('coming back to the map finds the station on air', async ({ page }) => {
  await page.goto('/discover');
  // One from far away: the map would open somewhere else by itself.
  const card = page.locator('article').filter({ hasNotText: 'Brasil' }).first();
  await card.getByRole('button').first().click();
  const now = page.getByRole('button', { name: /Abrir tela de reprodução:/ });
  const name = ((await now.getAttribute('aria-label')) ?? '').split(': ').slice(1).join(': ');
  await page.getByRole('navigation').getByRole('link', { name: 'Globo' }).click();
  await expect(page.locator('.globe-beacon')).toBeVisible();
  await expect(page.getByRole('slider', { name: /Dial/ })).toHaveAttribute('aria-valuetext', name);
});

for (const [code, message] of [
  [1, /O navegador bloqueou sua localização/],
  [2, /Este é o palpite pelo seu fuso horário/],
] as const) {
  test(`says why it cannot go to the listener (${code})`, async ({ page }) => {
    await page.addInitScript((problem) => {
      navigator.geolocation.getCurrentPosition = (_, failed) =>
        failed?.({ code: problem } as GeolocationPositionError);
    }, code);
    await page.goto('/');
    await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Ir para onde estou' }).click();
    await expect(page.getByRole('status').getByText(message)).toBeVisible();
  });
}

test('goes to the listener when the device knows where that is', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 35.68, longitude: 139.69 });
  await page.goto('/');
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Ir para onde estou' }).click();
  // It is always a different hour in Tokyo.
  const tokyo = new Date().toLocaleTimeString('pt-BR', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
  });
  await expect(page.locator('.dial-plate')).toContainText(new RegExp(`${tokyo}:\\d\\d`));
});
