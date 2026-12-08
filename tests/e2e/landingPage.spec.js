// The landing page at "/" and the solid top bar. The landing page makes no request, so no
// backend mock is needed for it; the Videos link just has to reach /videos.
import { test, expect } from '@playwright/test';

test('the landing page explains the app and its buttons open the Video Chooser', async ({ page }) => {
  await page.route('**/api/videos', function respondWithVideoList(route) {
    route.fulfill({ json: ['salamander1.mp4'] });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Follow anything');
  await expect(page.getByRole('heading', { name: 'How it works', level: 2 })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Tracking modes' }).getByRole('listitem').first()).toContainText('Color');

  await page.getByRole('link', { name: 'Choose a video' }).first().click();
  await expect(page).toHaveURL(/\/videos$/);
  await expect(page.getByText('salamander1.mp4')).toBeVisible();
});

test('the top bar is solid and sticky: scrolled content never shows through it', async ({ page }) => {
  await page.goto('/');
  const bar = page.locator('header.MuiAppBar-root');
  const style = await bar.evaluate(function readBarStyle(el) {
    const s = getComputedStyle(el);
    return { position: s.position, background: s.backgroundColor, filter: s.backdropFilter };
  });
  expect(style.position).toBe('sticky');
  // "rgb(r, g, b)" has no alpha part; a translucent bar would read "rgba(..., 0.8)".
  expect(style.background).toMatch(/^rgb\(/);
  expect(style.filter).toBe('none');

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(bar).toBeInViewport();
  const top = await bar.evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBe(0);
});
