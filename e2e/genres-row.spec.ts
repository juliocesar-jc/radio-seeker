import { expect, test } from './fixtures';

test('with a mouse, the genres have buttons that show there is more', async ({
  page,
  hasTouch,
}) => {
  await page.goto('/');
  const row = page.locator('.globe-tools').filter({ hasText: 'Notícias' });
  const next = row.getByRole('button', { name: 'Ver próximas' });
  const previous = row.getByRole('button', { name: 'Ver anteriores' });
  await expect(row.getByRole('button', { name: 'Notícias' })).toBeVisible();
  if (hasTouch) {
    // A finger already knows what to do.
    await expect(next).toBeHidden();
    return;
  }
  await expect(next).toBeEnabled();
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(previous).toBeEnabled();
  await row.getByRole('button', { name: 'Notícias' }).hover({ force: true, trial: true });
  await page.mouse.wheel(0, 5000);
  await expect(next).toBeDisabled();
});
