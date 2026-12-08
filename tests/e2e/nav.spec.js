// F-N1: the navigation bar. Each tab and link must open its route, the current
// tab must be highlighted, and the original tool must keep working under "Videos".
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/videos', function respondWithVideoList(route) {
    route.fulfill({ json: ['salamander1.mp4'] });
  });
});

test('/videos highlights the Videos tab, and no tab is highlighted on the landing page', async ({ page }) => {
  await page.goto('/videos');
  await expect(page.getByRole('tab', { name: 'Videos' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Metadata' })).toHaveAttribute('aria-selected', 'false');
  await page.goto('/');
  await expect(page.getByRole('tab', { selected: true })).toHaveCount(0);
});

test('the nav says Videos, not Track color, and the name links to the landing page', async ({ page }) => {
  await page.goto('/jobs');
  await expect(page.getByRole('tab', { name: 'Track color' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Centroid Finder home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the Metadata tab opens /metadata and is highlighted', async ({ page }) => {
  await page.goto('/videos');
  await page.getByRole('tab', { name: 'Metadata' }).click();
  await expect(page).toHaveURL(/\/metadata$/);
  await expect(page.getByRole('heading', { name: 'Metadata' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Metadata' })).toHaveAttribute('aria-selected', 'true');
});

test('the Jobs tab opens /jobs and is highlighted', async ({ page }) => {
  await page.goto('/videos');
  await page.getByRole('tab', { name: 'Jobs' }).click();
  await expect(page).toHaveURL(/\/jobs$/);
  await expect(page.getByRole('heading', { name: 'Jobs' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Jobs' })).toHaveAttribute('aria-selected', 'true');
});

test('Help and Settings open their pages and no tool tab is highlighted', async ({ page }) => {
  await page.goto('/videos');
  const links = [
    ['Help', /\/help$/],
    ['Settings', /\/settings$/],
  ];
  for (const [name, url] of links) {
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await expect(page.getByRole('tab', { selected: true })).toHaveCount(0);
  }
});

test('Videos stays highlighted on a preview page and brings you back to /videos', async ({ page }) => {
  await page.route('**/thumbnail/**', function respondWithNothing(route) {
    route.fulfill({ status: 404, json: { error: 'No thumbnail' } });
  });
  await page.goto('/preview/salamander1.mp4');
  await expect(page.getByRole('tab', { name: 'Videos' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Jobs' }).click();
  await page.getByRole('tab', { name: 'Videos' }).click();
  await expect(page).toHaveURL(/\/videos$/);
});

test('the Metadata route accepts an optional filename', async ({ page }) => {
  await page.goto('/metadata/salamander1.mp4');
  await expect(page.getByRole('heading', { name: 'Metadata' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Metadata' })).toHaveAttribute('aria-selected', 'true');
});
