// F-ST1: the Settings page saves to localStorage and the saved values survive a reload; the
// Help page shows the guide. No backend is involved, so nothing is mocked except the video
// list the nav's first page asks for.
import { test, expect } from '@playwright/test';

// Must match STORAGE_KEY in src/lib/settings.js.
const STORAGE_KEY = 'centroidFinder.settings';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/videos', function respondWithVideoList(route) {
    route.fulfill({ json: ['salamander1.mp4'] });
  });
});

test('shows the defaults when nothing has been saved', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByLabel('Default target color (hex)')).toHaveValue('4F080B');
  await expect(page.getByLabel('Default threshold')).toHaveValue('60');
  await expect(page.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true');
});

test('a changed setting is saved and is still there after a reload', async ({ page }) => {
  await page.goto('/settings');

  await page.getByLabel('Default target color (hex)').fill('ff0000');
  await page.getByLabel('Default threshold').fill('120');
  await page.getByRole('button', { name: 'Dark' }).click();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Default target color (hex)')).toHaveValue('FF0000');
  await expect(page.getByLabel('Default threshold')).toHaveValue('120');
  await expect(page.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
});

test('an invalid value shows a message and Save is disabled until it is fixed', async ({ page }) => {
  await page.goto('/settings');
  const save = page.getByRole('button', { name: 'Save settings' });

  await page.getByLabel('Default target color (hex)').fill('12G');
  await expect(page.getByText(/exactly six hex digits/i)).toBeVisible();
  await expect(save).toBeDisabled();

  await page.getByLabel('Default target color (hex)').fill('123ABC');
  await expect(save).toBeEnabled();

  await page.getByLabel('Default threshold').fill('442');
  await expect(page.getByText(/whole number from 0 to 441/i)).toBeVisible();
  await expect(save).toBeDisabled();

  await page.getByLabel('Default threshold').fill('441');
  await expect(save).toBeEnabled();
});

test('Reset to defaults puts the defaults back and forgets the saved values', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Default threshold').fill('200');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();

  await page.getByRole('button', { name: 'Reset to defaults' }).click();
  await expect(page.getByLabel('Default threshold')).toHaveValue('60');
  await expect(page.getByText(/reset to the defaults/i)).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Default threshold')).toHaveValue('60');
  expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)).toBeNull();
});

test('the slider and the number field stay in step, and unsaved changes are flagged', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByText('Unsaved changes')).toHaveCount(0);

  await page.getByLabel('Default threshold').fill('300');
  await expect(page.getByRole('slider', { name: 'Threshold slider' })).toHaveValue('300');
  await expect(page.getByText('Unsaved changes')).toBeVisible();

  await page.getByRole('slider', { name: 'Threshold slider' }).press('Home');
  await expect(page.getByLabel('Default threshold')).toHaveValue('0');

  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Unsaved changes')).toHaveCount(0);
});

test('Clear recent jobs empties the list that the Videos tab shows', async ({ page }) => {
  // Init scripts run again on every navigation, so seed only on the first page load of the test.
  await page.addInitScript(function seedRecentJob() {
    if (window.sessionStorage.getItem('seeded')) return;
    window.sessionStorage.setItem('seeded', '1');
    window.localStorage.setItem('centroidFinder.recentJobs', JSON.stringify([
      { jobId: 'job-1', filename: 'salamander1.mp4', targetColorHex: 'FF0000', threshold: 60, startedAt: '2026-12-01T10:00:00.000Z' },
    ]));
  });
  await page.goto('/settings');
  await expect(page.getByText('1 recent job saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear recent jobs' }).click();
  await expect(page.getByText('Recent jobs cleared.')).toBeVisible();
  await expect(page.getByText('No recent jobs saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Clear recent jobs' })).toBeDisabled();

  await page.goto('/videos');
  await expect(page.getByText('Recent Jobs')).toHaveCount(0);
});

test('corrupt saved settings fall back to the defaults instead of breaking the page', async ({ page }) => {
  await page.addInitScript(function seedBadSettings(key) {
    window.localStorage.setItem(key, '{this is not json');
  }, STORAGE_KEY);

  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.getByLabel('Default target color (hex)')).toHaveValue('4F080B');
  await expect(page.getByLabel('Default threshold')).toHaveValue('60');
});

test('one bad saved field is replaced by its default while the good ones are kept', async ({ page }) => {
  await page.addInitScript(function seedPartlyBadSettings(key) {
    window.localStorage.setItem(
      key,
      JSON.stringify({ defaultColorHex: 'not-a-color', defaultThreshold: 200, themeMode: 'light' }),
    );
  }, STORAGE_KEY);

  await page.goto('/settings');
  await expect(page.getByLabel('Default target color (hex)')).toHaveValue('4F080B');
  await expect(page.getByLabel('Default threshold')).toHaveValue('200');
  await expect(page.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true');
});

test('the Help page shows the guide', async ({ page }) => {
  await page.goto('/help');
  await expect(page.getByRole('heading', { name: 'Help', exact: true })).toBeVisible();
  for (const heading of [
    'What this tool does',
    'Picking the color',
    'The threshold',
    'Processing and the results file',
    'Accounts and privacy',
    'If something goes wrong',
  ]) {
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  }
  // It points to the Settings page, and the link works.
  await page.getByRole('link', { name: 'settings page' }).click();
  await expect(page).toHaveURL(/\/settings$/);
});
