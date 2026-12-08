// The in-browser face preview, run for real in Chromium with the `modes` and `webgpu` flags on (the
// "Faces preview" project in playwright.config.js serves the app with VITE_FEATURES=modes,webgpu).
// The backend is mocked; the model and the ONNX Runtime WebAssembly file come from `npm run setup:ml`.
//
// Headless Chromium has no usable WebGPU, so this exercises the fallback to the CPU (WebAssembly), which
// is also what a visitor without WebGPU gets. The thumbnail is the first frame of the fixture video, a red
// square on black: no faces, so the page must say so.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const FRAME_PNG = readFileSync(new URL('../fixtures/ball/frame-1.png', import.meta.url));

const MODES = [
  { id: 'color', name: 'Color', description: 'Tracks a color.', speed: 'fast', experimental: false, license: null, params: [] },
  { id: 'faces', name: 'Faces', description: 'Finds faces.', speed: 'slow', experimental: true, license: 'MIT', params: [] },
];

test.beforeEach(async ({ page }) => {
  await page.route('**/thumbnail/**', function respondWithFrame(route) {
    route.fulfill({ contentType: 'image/png', body: FRAME_PNG });
  });
  await page.route('**/api/modes', function respondWithModes(route) {
    route.fulfill({ json: MODES });
  });
});

test('Faces mode finds no faces in the fixture frame, using the CPU fallback', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Faces' }).click();

  // The first run downloads the 29 MB WebAssembly file, so allow plenty of time.
  await expect(page.getByText('0 faces found')).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText(/WebAssembly|WebGPU/)).toBeVisible();
  await expect(page.getByText(/Could not find faces/)).toHaveCount(0);
});

test('a missing model shows a clear message with a retry', async ({ page }) => {
  await page.route('**/models/*.onnx', function respondNotFound(route) {
    route.fulfill({ status: 404, body: 'not found' });
  });
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Faces' }).click();

  await expect(page.getByText(/face model is missing/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});
