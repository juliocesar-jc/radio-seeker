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
