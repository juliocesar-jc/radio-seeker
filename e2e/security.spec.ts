import { expect, test } from './fixtures';

test('no page breaks the content policy', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
  });
  for (const path of [
    '/',
    '/discover',
    '/search?q=jazz',
    '/library',
    '/evolution',
    '/privacy',
    '/old',
  ]) {
    const response = await page.goto(path);
    expect(response?.headers()['content-security-policy']).toContain("object-src 'none'");
    await page.waitForTimeout(1500);
  }
  expect(violations).toEqual([]);
});

test('broken saved data never takes the app down', async ({ page }) => {
  await page.addInitScript(() => {
    const station = { id: 'x', name: 'Boa', stream: 'https://a.example/live' };
    const unsafe = { ...station, id: 'y', name: 'Má', homepage: 'javascript:alert(1)' };
    localStorage.setItem('seeker:settings', '{"state":{"theme":7,"locale":"xx"},"version":1}');
    localStorage.setItem('seeker:player', '{not json');
    localStorage.setItem(
      'seeker:library',
      JSON.stringify({
        state: { favorites: [null, 3, station, unsafe], recents: 'x' },
        version: 1,
      }),
    );
  });
  await page.goto('/library');
  await expect(page.getByRole('link', { name: 'Boa' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Má' })).toBeVisible();
  await expect(page.locator('a[href^="javascript"]')).toHaveCount(0);
});

test.describe('on a first visit', () => {
  test.use({ firstVisit: true });

  test('the privacy note is said once, and everything can be erased', async ({ page }) => {
    await page.goto('/discover');
    const note = page.getByRole('status').filter({ hasText: 'Sem cookies' });
    await expect(note).toBeVisible();
    await note.getByRole('button', { name: 'Saiba mais' }).click();
    await expect(page.getByRole('heading', { name: 'Privacidade' })).toBeVisible();
    const reports = page.getByRole('switch', { name: /Radio Browser/ });
    await reports.click();
    await page.reload();
    await expect(reports).not.toBeChecked();
    await page.waitForTimeout(2500);
    await expect(note).toBeHidden();

    await page.evaluate(() => localStorage.setItem('seeker:library', '{}'));
    await page.getByRole('button', { name: 'Apagar tudo' }).click();
    await page.getByRole('button', { name: 'Apagar mesmo' }).click();
    await page.waitForURL('/');
    expect(await page.evaluate(() => localStorage.getItem('seeker:library'))).not.toBe('{}');
  });
});
