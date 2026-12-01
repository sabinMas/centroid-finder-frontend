// OWNED BY onjamm-dev. See TASKS.md "onjamm's tasks" before editing.
import { test, expect } from '@playwright/test';

const FULL_META = {
  filename: 'salamander1.mp4',
  durationSeconds: 125,
  width: 1920,
  height: 1080,
  frameRate: 29.97,
  videoCodec: 'h264',
  bitRate: 4200000,
  sizeBytes: 52_000_000,
  createdAt: '2024-03-15T10:30:00Z',
  location: { latitude: 44.5, longitude: -123.3, altitude: 72.0 },
  tags: {},
};

const NULL_META = {
  filename: 'salamander1.mp4',
  durationSeconds: null,
  width: null,
  height: null,
  frameRate: null,
  videoCodec: null,
  bitRate: null,
  sizeBytes: 1024,
  createdAt: null,
  location: null,
  tags: {},
};

test('shows all metadata fields for a video with full data', async ({ page }) => {
  await page.route('**/videos/salamander1.mp4/metadata', function respond(route) {
    route.fulfill({ json: FULL_META });
  });

  await page.goto('/metadata/salamander1.mp4');

  await expect(page.getByText('2:05')).toBeVisible();
  await expect(page.getByText('1920 × 1080')).toBeVisible();
  await expect(page.getByText(/29\.97 fps/)).toBeVisible();
  await expect(page.getByText('h264')).toBeVisible();
  await expect(page.getByText(/4200 kbps/)).toBeVisible();
  await expect(page.getByText('52.0 MB')).toBeVisible();
  const expectedDate = await page.evaluate(() => new Date('2024-03-15T10:30:00Z').toLocaleString());
  await expect(page.getByText(expectedDate)).toBeVisible();
  await expect(page.getByText(/44\.500000.*-123\.300000/)).toBeVisible();
  await expect(page.getByRole('link', { name: /open in map/i })).toBeVisible();
});

test('shows Unknown for null fields', async ({ page }) => {
  await page.route('**/videos/salamander1.mp4/metadata', function respond(route) {
    route.fulfill({ json: NULL_META });
  });

  await page.goto('/metadata/salamander1.mp4');

  const unknownCells = page.getByText('Unknown');
  await expect(unknownCells.first()).toBeVisible();
  await expect(page.getByText('No location in this file')).toBeVisible();
  await expect(page.getByRole('link', { name: /open in map/i })).toHaveCount(0);
});

test('shows "No location in this file" when location is null', async ({ page }) => {
  await page.route('**/videos/salamander1.mp4/metadata', function respond(route) {
    route.fulfill({ json: { ...FULL_META, location: null } });
  });

  await page.goto('/metadata/salamander1.mp4');

  await expect(page.getByText('No location in this file')).toBeVisible();
  await expect(page.getByRole('link', { name: /open in map/i })).toHaveCount(0);
});

test('shows an error and Retry button on 404', async ({ page }) => {
  await page.route('**/videos/salamander1.mp4/metadata', function respond(route) {
    route.fulfill({ status: 404, json: { error: 'Video not found' } });
  });

  await page.goto('/metadata/salamander1.mp4');

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: /retry/i })).toBeVisible();
});

test('shows an error and Retry button on 500, then loads on retry', async ({ page }) => {
  // Always fail on initial load — a counter would let React Strict Mode's second
  // effect invocation consume the success slot before we see the error state.
  await page.route('**/videos/salamander1.mp4/metadata', function alwaysFail(route) {
    route.fulfill({ status: 500, json: { error: 'Internal server error' } });
  });

  await page.goto('/metadata/salamander1.mp4');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: /retry/i })).toBeVisible();

  // Swap to success before clicking Retry.
  await page.unroute('**/videos/salamander1.mp4/metadata');
  await page.route('**/videos/salamander1.mp4/metadata', function succeed(route) {
    route.fulfill({ json: FULL_META });
  });

  await page.getByRole('button', { name: /retry/i }).click();
  await expect(page.getByText('2:05')).toBeVisible();
});

test('the video list links to each video metadata page', async ({ page }) => {
  await page.route('**/api/videos', function respond(route) {
    route.fulfill({ json: ['salamander1.mp4', 'salamander2.mp4'] });
  });

  await page.goto('/metadata');

  await expect(page.getByText('salamander1.mp4')).toBeVisible();
  await expect(page.getByText('salamander2.mp4')).toBeVisible();
  await page.getByText('salamander1.mp4').click();
  await expect(page).toHaveURL(/\/metadata\/salamander1\.mp4/);
});
