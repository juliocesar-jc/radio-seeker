import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const STILL_MS = 45_000;
/** The wait until the player is left alone, shortened. */
const hurry = (page: Page) =>
  page.addInitScript((still) => {
    const later = window.setTimeout;
    window.setTimeout = ((run: TimerHandler, ms?: number, ...rest: unknown[]) =>
      later(run, ms === still ? 2500 : ms, ...rest)) as typeof window.setTimeout;
  }, STILL_MS);

/** A network that says its song. The second one starts as soon as the first ends. */
async function listen(page: Page) {
  let asked = 0;
  await page.route('https://api.laut.fm/station/*/current_song', (route) => {
    asked++;
    const first = asked === 1;
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: {
        type: 'song',
        title: first ? 'Aquarela' : 'Tarde em Itapuã',
        artist: { name: 'Toquinho' },
        ends_at: new Date(Date.now() + (first ? 4000 : 200_000)).toISOString(),
      },
    });
  });
  await page.goto('/search?source=lautfm&q=jazz');
  await page.locator('article').first().getByRole('button').first().click();
  await expect(page.getByRole('button', { name: 'Pausar' }).first()).toBeVisible();
}
const openPlayer = async (page: Page) => {
  await page.locator('[data-now-art]').first().click();
  const player = page.getByRole('dialog').filter({ hasText: 'Ao vivo' });
  await expect(player).toBeVisible();
  return player;
};
const standby = (page: Page) => page.getByRole('dialog', { name: 'Stand-by' });

test('the next song shows up by itself, with where to hear it again', async ({ page }) => {
  await listen(page);
  const player = await openPlayer(page);
  await expect(player.getByText('Aquarela')).toBeVisible();
  // Nobody pauses anything.
  await expect(player.getByText('Tarde em Itapuã')).toBeVisible({ timeout: 20_000 });
  for (const [name, host] of [
    ['Spotify', 'open.spotify.com'],
    ['YouTube Music', 'music.youtube.com'],
  ]) {
    const service = player.getByRole('link', { name: new RegExp(`${name}$`) });
    await expect(service).toBeVisible();
    const href = decodeURIComponent((await service.getAttribute('href')) ?? '');
    expect(new URL(href).host).toBe(host);
    expect(href.replaceAll('+', ' ')).toContain('Tarde em Itapuã');
  }
});

test('stand-by shows the time and the station, and any touch leaves it', async ({ page }, {
  project,
}) => {
  await listen(page);
  if (project.use.isMobile) {
    await openPlayer(page);
    await page.getByRole('button', { name: 'Telas e movimento' }).click();
    await page.getByRole('menuitem', { name: 'Stand-by' }).click();
  } else await page.keyboard.press('b');
  const screen = standby(page);
  await expect(screen).toBeVisible();
  await expect(screen.getByText(/^\d\d:\d\d$/).first()).toBeAttached();
  await expect(screen.getByText('Toquinho')).toBeVisible();
  await expect(screen.getByRole('button')).toHaveCount(0);
  await page.mouse.click(200, 200);
  await expect(screen).toBeHidden();
  await expect(page.getByRole('button', { name: 'Pausar' }).first()).toBeVisible();
});

test('the player left alone goes to stand-by, unless told not to', async ({ page }) => {
  await hurry(page);
  await listen(page);
  const player = await openPlayer(page);
  await expect(standby(page)).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  await expect(standby(page)).toBeHidden();
  // Only the picture leaves: the player under it stays.
  await expect(player).toBeVisible();

  await page.getByRole('button', { name: 'Telas e movimento' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Stand-by automático' }).click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(4500);
  await expect(standby(page)).toHaveCount(0);
});

test('motion can be turned down from the player, and stays that way', async ({ page }) => {
  await listen(page);
  await openPlayer(page);
  const root = page.locator('html');
  await expect(root).not.toHaveAttribute('data-calm');
  await page.getByRole('button', { name: 'Telas e movimento' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Reduzir movimento' }).click();
  await expect(root).toHaveAttribute('data-calm');
  await page.reload();
  await expect(root).toHaveAttribute('data-calm');
});

test('any spot of the search puts the cursor in it', async ({ page }) => {
  await page.goto('/search');
  const field = page.getByRole('searchbox').or(page.getByRole('combobox')).first();
  await expect(field).toBeVisible();
  const box = await field.locator('..').boundingBox();
  if (!box) throw new Error('no search field');
  for (const [x, y] of [
    [6, box.height / 2],
    [26, 5],
    [box.width / 2, 3],
    [box.width / 2, box.height - 3],
  ] as const) {
    await field.evaluate((input) => (input as HTMLInputElement).blur());
    await page.mouse.click(box.x + x, box.y + y);
    await expect(field, `${x}, ${y}`).toBeFocused();
  }
});
