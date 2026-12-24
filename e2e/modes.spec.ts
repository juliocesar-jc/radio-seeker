import { expect, test } from './fixtures';

test('the car screen starts, changes and stops the radio with big buttons', async ({ page }) => {
  await page.goto('/car');
  await expect(page.locator('[data-console]')).toHaveCount(0);
  const memories = page.locator('.car-memory');
  await expect(memories).toHaveCount(6);
  await page.getByRole('button', { name: 'Tocar', exact: true }).click();
  await expect(memories.first()).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Próxima rádio' }).click();
  await expect(memories.first()).toHaveAttribute('aria-pressed', 'false');
  for (const button of await page.locator('.car button').all()) {
    const box = await button.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(60);
  }
  await page.getByRole('button', { name: 'Sair do modo carro' }).click();
  await expect(page).toHaveURL('/');
});

test('the TV screen is walked with the arrows alone', async ({ page }) => {
  await page.goto('/tv');
  const at = (place: string) => page.locator(`[data-at="${place}"]`);
  await expect(at('0:0')).toBeFocused();
  await expect(at('2:0')).toBeAttached();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await expect(at('1:1')).toBeFocused();
  const name = await at('1:1').locator('.tv-tile-name').innerText();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  // Back up to where the first row was left.
  await page.keyboard.press('ArrowUp');
  await expect(at('0:0')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
});

test('a country heard for a while stamps the passport', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'seeker:passport',
      JSON.stringify({
        version: 1,
        state: {
          stamps: [{ country: 'IS', city: 'Reykjavík', station: 'X', at: 1.7e12 }],
          years: { 2026: { total: 7200, stations: { a: { name: 'Rás 2', seconds: 7200 } } } },
        },
      }),
    );
  });
  await page.goto('/library');
  await page.getByRole('link', { name: 'Passaporte' }).click();
  await expect(page.getByRole('img', { name: /^Islândia/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Seu 2026 no rádio' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Rás 2' })).toBeVisible();
});
