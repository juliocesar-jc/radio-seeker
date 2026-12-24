import { expect, test } from './fixtures';

test('no page breaks the content policy', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
  });
  for (const path of ['/', '/discover', '/search?q=jazz', '/library', '/evolution', '/old']) {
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
