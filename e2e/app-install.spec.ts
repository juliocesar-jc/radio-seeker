import { expect, test } from './fixtures';

const settings = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: 'Preferências' }).click();

test('a menu asked for before it arrived still opens', async ({ page }) => {
  await page.route('**/settings-menu-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.fallback();
  });
  await page.goto('/discover');
  await settings(page);
  await expect(page.getByRole('heading', { name: 'Preferências' })).toBeVisible();
});

test('offers to install only where the browser can', async ({ page }) => {
  await page.goto('/discover');
  await settings(page);
  const offer = page.getByRole('button', { name: 'Instalar o app' });
  await expect(page.getByRole('link', { name: 'Relatar um problema' })).toBeVisible();
  await expect(offer).toHaveCount(0);
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => ({ outcome: 'accepted' }),
    });
    window.dispatchEvent(event);
  });
  await offer.click();
  await expect(offer).toHaveCount(0);
});

test('a shortcut of the installed app opens in the same window', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'launchQueue', {
      value: {
        setConsumer: (use: unknown) => Object.assign(window, { launch: use }),
      },
    });
  });
  await page.goto('/discover');
  await expect(page.getByRole('heading', { name: 'Que horas você quer ouvir?' })).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { launch: (l: { targetURL: string }) => void; same: boolean };
    w.same = true;
    w.launch({ targetURL: `${location.origin}/discover` });
    w.launch({ targetURL: 'https://evil.example/library' });
    w.launch({ targetURL: `${location.origin}/library` });
  });
  await expect(page).toHaveURL('/library');
  expect(await page.evaluate(() => 'same' in window)).toBe(true);
});

test('a problem is reported with its errors and without what was searched', async ({ page }) => {
  await page.goto('/search?q=segredo');
  await page.evaluate(() => {
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('knob fell off') }));
  });
  await page.waitForFunction(() => localStorage.getItem('seeker:errors'));
  await settings(page);
  const href = await page.getByRole('link', { name: 'Relatar um problema' }).getAttribute('href');
  const body = new URL(href ?? '').searchParams.get('body') ?? '';
  expect(body).toContain('knob fell off');
  expect(body).not.toContain('segredo');
});

for (const [language, title] of [
  ['Français', 'Quelle heure voulez-vous écouter ?'],
  ['Deutsch', 'Welche Uhrzeit möchtest du hören?'],
  ['Italiano', 'Che ora vuoi ascoltare?'],
] as const) {
  test(`speaks ${language}`, async ({ page }) => {
    await page.goto('/discover');
    await settings(page);
    await page.getByRole('button', { name: language, exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  });
}
