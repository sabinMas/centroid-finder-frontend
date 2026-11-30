// F-TH1: light, dark and "follow the system" modes, and the page identity (title, description,
// favicon). The colors are read from the real page, so these tests fail if the theme stops being
// applied. No backend is involved; the video list is the only call the pages make.
import { test, expect } from '@playwright/test';

// The page and surface colors of the design (see DESIGN_TOKENS in src/theme.js), as the browser
// reports them from getComputedStyle.
const LIGHT_PAGE = 'rgb(245, 245, 247)';
const DARK_PAGE = 'rgb(0, 0, 0)';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/videos', function respondWithVideoList(route) {
    route.fulfill({ json: ['salamander1.mp4'] });
  });
});

/** The background color of the page body, as the browser computes it. */
async function pageColor(page) {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

test('follows the system by default: light when the system is light', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/settings');
  await expect.poll(() => pageColor(page)).toBe(LIGHT_PAGE);
});

test('follows the system by default: dark when the system is dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/settings');
  await expect.poll(() => pageColor(page)).toBe(DARK_PAGE);
});

test('switches live when the system setting changes, without a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/settings');
  await expect.poll(() => pageColor(page)).toBe(LIGHT_PAGE);

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => pageColor(page)).toBe(DARK_PAGE);
});

test('choosing Dark on the Settings page changes the look at once, and Save keeps it after a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/settings');
  await expect.poll(() => pageColor(page)).toBe(LIGHT_PAGE);

  await page.getByRole('button', { name: 'Dark' }).click();
  await expect.poll(() => pageColor(page)).toBe(DARK_PAGE);

  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();

  await page.reload();
  await expect.poll(() => pageColor(page)).toBe(DARK_PAGE);
  await expect(page.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
});

test('an explicit Light choice wins over a dark system setting', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/settings');
  await expect.poll(() => pageColor(page)).toBe(DARK_PAGE);

  await page.getByRole('button', { name: 'Light' }).click();
  await expect.poll(() => pageColor(page)).toBe(LIGHT_PAGE);
});

test('Reset to defaults goes back to following the system', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Dark' }).click();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect.poll(() => pageColor(page)).toBe(DARK_PAGE);

  await page.getByRole('button', { name: 'Reset to defaults' }).click();
  await expect.poll(() => pageColor(page)).toBe(LIGHT_PAGE);
  await expect(page.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true');
});

test('every page works in dark mode (the nav and the content both change)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const path of ['/videos', '/help', '/settings', '/sign-in', '/metadata', '/jobs']) {
    await page.goto(path);
    await expect.poll(() => pageColor(page), { message: path }).toBe(DARK_PAGE);
    await expect(page.getByRole('navigation', { name: 'Help and account' })).toBeVisible();
  }
});

test('the page has its own title, description and favicon instead of the template defaults', async ({ page, request }) => {
  await page.goto('/videos');
  await expect(page).toHaveTitle('Centroid Finder');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /colored object/i);

  const iconHref = await page.locator('link[rel="icon"]').getAttribute('href');
  const icon = await request.get(iconHref);
  expect(icon.ok()).toBe(true);
  const svg = await icon.text();
  expect(svg).toContain('Centroid Finder');
  // The Vite template's own logo is a purple bolt; make sure it is gone.
  expect(svg).not.toContain('#863bff');
});
