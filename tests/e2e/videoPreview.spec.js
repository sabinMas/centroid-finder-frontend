// OWNED BY onjamm-dev. See TASKS.md "onjamm's tasks" before editing.
import { test, expect } from '@playwright/test';

const ONE_PIXEL_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test.beforeEach(async ({ page }) => {
  await page.route('**/thumbnail/**', function respondWithPlaceholderImage(route) {
    route.fulfill({ contentType: 'image/png', body: Buffer.from(ONE_PIXEL_PNG_BASE64, 'base64') });
  });
});

// Helper: reads [R,G,B,A] of the top-left pixel of the binarized canvas.
async function readBinaryCanvasPixel(page) {
  return page.evaluate(function getPixel() {
    const canvas = document.querySelector('[data-testid="thumbnail-canvas"]');
    return Array.from(canvas.getContext('2d').getImageData(0, 0, 1, 1).data);
  });
}

test('updating the threshold slider redraws the binarized canvas', async ({ page }) => {
  await page.goto('/preview/salamander1.mp4');

  // Wait for the original canvas to have image data before reading pixels.
  await expect(page.getByTestId('original-canvas')).toHaveAttribute('data-loaded', 'true');

  // Thumbnail is a 1×1 black pixel. Default color #4F080B at threshold 60:
  // color-distance(black, #4F080B) ≈ 80, which is > 60, so pixel does not match
  // and the binarized canvas is black.
  const before = await readBinaryCanvasPixel(page);
  expect(before[0]).toBe(0);  // R=0 → black

  // Raise threshold to 90 (> 80) so the pixel now matches → canvas turns white.
  const slider = page.getByRole('slider');
  await slider.focus();
  for (let i = 0; i < 31; i++) {
    await slider.press('ArrowRight');
  }

  // Wait for the canvas pixel to actually change — this fails if nothing redraws.
  await page.waitForFunction(function pixelIsWhite() {
    const c = document.querySelector('[data-testid="thumbnail-canvas"]');
    return c.getContext('2d').getImageData(0, 0, 1, 1).data[0] === 255;
  }, null, { timeout: 5000 });

  const after = await readBinaryCanvasPixel(page);
  expect(after[0]).toBe(255);  // R=255 → white
});

test('changing the target color redraws the binarized canvas', async ({ page }) => {
  await page.goto('/preview/salamander1.mp4');

  await expect(page.getByTestId('original-canvas')).toHaveAttribute('data-loaded', 'true');

  // Initial state: black pixel does not match #4F080B at threshold 60 → black canvas.
  const before = await readBinaryCanvasPixel(page);
  expect(before[0]).toBe(0);

  // Type #000000 (black) in the hex field — now the pixel matches exactly → white canvas.
  const hexField = page.getByLabel(/hex color value/i);
  await hexField.fill('000000');
  await hexField.press('Tab');

  await page.waitForFunction(function pixelIsWhite() {
    const c = document.querySelector('[data-testid="thumbnail-canvas"]');
    return c.getContext('2d').getImageData(0, 0, 1, 1).data[0] === 255;
  }, null, { timeout: 5000 });

  const after = await readBinaryCanvasPixel(page);
  expect(after[0]).toBe(255);
});

test('shows an error when the thumbnail fails to load', async ({ page }) => {
  await page.route('**/thumbnail/**', function respondWithServerError(route) {
    route.fulfill({ status: 500, json: { error: 'Error generating thumbnail' } });
  });

  await page.goto('/preview/salamander1.mp4');

  await expect(page.getByText(/couldn't load this video's first frame/i)).toBeVisible();
});

test('clicking back to videos returns to the chooser page', async ({ page }) => {
  await page.goto('/preview/salamander1.mp4');

  await page.getByRole('button', { name: /back to videos/i }).click();

  await expect(page).toHaveURL(/\/videos$/);
  await expect(page.getByRole('heading', { name: /choose a video/i })).toBeVisible();
});

test('clicking process shows a job status once the backend responds', async ({ page }) => {
  await page.route('**/process/salamander1.mp4*', function respondWithJobId(route) {
    route.fulfill({ json: { jobId: 'test-job-1' } });
  });
  await page.route('**/process/test-job-1/status', function respondWithDoneStatus(route) {
    route.fulfill({ json: { status: 'done', result: '/results/3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b.csv' } });
  });

  await page.goto('/preview/salamander1.mp4');
  await page.getByRole('button', { name: /process video/i }).click();

  await expect(page.getByText(/processing complete/i)).toBeVisible();
  await expect(page.getByRole('link', { name: /download csv/i })).toBeVisible();
});

// F-E2: sturdier polling tests

test('a single failed poll recovers and shows the job result', async ({ page }) => {
  await page.route('**/process/salamander1.mp4*', function respondWithJobId(route) {
    route.fulfill({ json: { jobId: 'job-recover' } });
  });

  let statusCallCount = 0;
  await page.route('**/process/job-recover/status', function recoverOnSecond(route) {
    statusCallCount += 1;
    if (statusCallCount === 1) {
      route.abort();
    } else {
      route.fulfill({ json: { status: 'done', result: '/results/3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b.csv' } });
    }
  });

  await page.goto('/preview/salamander1.mp4');
  await page.getByRole('button', { name: /process video/i }).click();

  await expect(page.getByText(/processing complete/i)).toBeVisible({ timeout: 10000 });
});

test('repeated poll failures show a Try again action', async ({ page }) => {
  await page.route('**/process/salamander1.mp4*', function respondWithJobId(route) {
    route.fulfill({ json: { jobId: 'job-fail' } });
  });

  await page.route('**/process/job-fail/status', function alwaysFail(route) {
    route.abort();
  });

  await page.goto('/preview/salamander1.mp4');
  await page.getByRole('button', { name: /process video/i }).click();

  await expect(page.getByRole('button', { name: /try again/i })).toBeVisible({ timeout: 15000 });
});

test('the Process button is disabled while a job is running to prevent double submit', async ({ page }) => {
  await page.route('**/process/salamander1.mp4*', function respondWithJobId(route) {
    route.fulfill({ json: { jobId: 'job-once' } });
  });

  await page.route('**/process/job-once/status', function alwaysProcessing(route) {
    route.fulfill({ json: { status: 'processing' } });
  });

  await page.goto('/preview/salamander1.mp4');

  const processBtn = page.getByRole('button', { name: /process video/i });
  await processBtn.click();

  await expect(processBtn).toBeDisabled();
});

// F-C1: clicking the original frame samples the color and updates the hex field.
test('clicking the original frame updates the target color hex field', async ({ page }) => {
  await page.goto('/preview/salamander1.mp4');

  const originalCanvas = page.getByTestId('original-canvas');
  await expect(originalCanvas).toBeVisible();

  // The hex field starts at the default value.
  const hexField = page.getByLabel(/hex color value/i);
  await expect(hexField).toHaveValue('4F080B');

  // Wait for the thumbnail image to be drawn onto the canvas before clicking.
  await expect(originalCanvas).toHaveAttribute('data-loaded', 'true');

  // The thumbnail is a 1×1 black pixel — clicking anywhere samples #000000.
  await originalCanvas.click();

  await expect(hexField).not.toHaveValue('4F080B');
});

// F-S1: a result link that is not /results/<uuid>.csv must never become a download href.
test('shows an error instead of a download link when the result link is not a results path', async ({ page }) => {
  await page.route('**/process/salamander1.mp4*', function respondWithJobId(route) {
    route.fulfill({ json: { jobId: 'test-job-2' } });
  });
  await page.route('**/process/test-job-2/status', function respondWithBadLink(route) {
    route.fulfill({ json: { status: 'done', result: 'javascript:alert(1)' } });
  });

  await page.goto('/preview/salamander1.mp4');
  await page.getByRole('button', { name: /process video/i }).click();

  await expect(page.getByText(/invalid result link/i)).toBeVisible();
  await expect(page.getByRole('link', { name: /download csv/i })).toHaveCount(0);
});

// F-C1: the hex field must be editable by typing. A half-typed color is not valid yet, so the
// field has to keep what was typed instead of snapping back to the last valid color.
test('the hex field can be edited by typing, and an incomplete color is restored on blur', async ({ page }) => {
  await page.goto('/preview/salamander1.mp4');
  const hexField = page.getByLabel(/hex color value/i);
  await expect(hexField).toHaveValue('4F080B');

  await hexField.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await expect(hexField).toHaveValue('4F08');

  await page.keyboard.type('ff');
  await expect(hexField).toHaveValue('4F08FF');

  // Delete a character and leave the field: the last complete color comes back.
  await page.keyboard.press('Backspace');
  await expect(hexField).toHaveValue('4F08F');
  await hexField.blur();
  await expect(hexField).toHaveValue('4F08FF');
});

// F-B2: URL params restore the color and threshold the user had for a previous job.
test('valid ?color and ?threshold params pre-fill the controls', async ({ page }) => {
  await page.goto('/preview/salamander1.mp4?color=FF0000&threshold=120');

  const hexField = page.getByLabel(/hex color value/i);
  await expect(hexField).toHaveValue('FF0000');

  const slider = page.getByRole('slider');
  await expect(slider).toHaveAttribute('aria-valuenow', '120');
});

test('invalid URL params fall back to built-in defaults', async ({ page }) => {
  await page.goto('/preview/salamander1.mp4?color=ZZZZZZ&threshold=banana');

  const hexField = page.getByLabel(/hex color value/i);
  await expect(hexField).toHaveValue('4F080B');

  const slider = page.getByRole('slider');
  await expect(slider).toHaveAttribute('aria-valuenow', '60');
});

// F-B2: with no URL params, the starting color and threshold come from the saved settings
// (src/lib/settings.js), and only after that from the built-in defaults.
const SETTINGS_KEY = 'centroidFinder.settings';

test('with no URL params the controls start from the saved settings', async ({ page }) => {
  await page.addInitScript(function seedSettings(key) {
    window.localStorage.setItem(
      key,
      JSON.stringify({ defaultColorHex: '00FF00', defaultThreshold: 150, themeMode: 'system' }),
    );
  }, SETTINGS_KEY);

  await page.goto('/preview/salamander1.mp4');

  await expect(page.getByLabel(/hex color value/i)).toHaveValue('00FF00');
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '150');
});

test('a bad URL param falls back to the saved setting, and a good one still wins', async ({ page }) => {
  await page.addInitScript(function seedSettings(key) {
    window.localStorage.setItem(
      key,
      JSON.stringify({ defaultColorHex: '00FF00', defaultThreshold: 150, themeMode: 'system' }),
    );
  }, SETTINGS_KEY);

  // The color is bad (falls back to the saved 00FF00); the threshold is good (overrides the saved 150).
  await page.goto('/preview/salamander1.mp4?color=nope&threshold=90');

  await expect(page.getByLabel(/hex color value/i)).toHaveValue('00FF00');
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '90');
});

// Bugfix: parseInt('120abc') naively accepted 120. Number('120abc') is NaN, so it falls back.
test('a threshold param with trailing non-digits falls back to built-in defaults', async ({ page }) => {
  await page.goto('/preview/salamander1.mp4?threshold=120abc');

  const slider = page.getByRole('slider');
  await expect(slider).toHaveAttribute('aria-valuenow', '60');
});
