// What the preview page shows for each tracking mode, run with the `modes` flag on (the "Mode previews"
// project in playwright.config.js serves the app with VITE_FEATURES=modes,webgpu). The backend is mocked.
//
// Two things that went wrong on the live Space: Motion still showed the color picker's binarized view, and
// Click to Track let you press Process Video before drawing a box, which the server rejects with a 400.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const FRAME_PNG = readFileSync(new URL('../fixtures/ball/frame-1.png', import.meta.url));

const MODES = [
  { id: 'color', name: 'Color', description: 'Tracks a color.', speed: 'fast', experimental: false, license: null, params: [] },
  { id: 'motion', name: 'Motion', description: 'Tracks movement.', speed: 'medium', experimental: true, license: 'Apache-2.0', params: [] },
  { id: 'click', name: 'Click to Track', description: 'Tracks a boxed object.', speed: 'medium', experimental: true, license: 'Apache-2.0', params: [] },
];

// Tall enough that the whole first frame is on screen: mouse drags outside the viewport never reach the page.
test.use({ viewport: { width: 1280, height: 1600 } });

test.beforeEach(async ({ page }) => {
  await page.route('**/thumbnail/**', function respondWithFrame(route) {
    route.fulfill({ contentType: 'image/png', body: FRAME_PNG });
  });
  await page.route('**/api/modes', function respondWithModes(route) {
    route.fulfill({ json: MODES });
  });
});

test('Motion mode shows the plain first frame, not the color picker view', async ({ page }) => {
  await page.goto('/preview/clip.mp4');
  await expect(page.getByText('Original (click to pick color)')).toBeVisible();

  await page.getByRole('button', { name: 'Motion' }).click();

  await expect(page.getByText('Original (click to pick color)')).toHaveCount(0);
  await expect(page.getByText('Binarized')).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'First frame of the video' })).toBeVisible();
});

test('Click to Track cannot start until a box is drawn', async ({ page }) => {
  await page.goto('/preview/clip.mp4');
  await page.getByRole('button', { name: 'Click to Track' }).click();

  const processButton = page.getByRole('button', { name: /process video/i });
  await expect(processButton).toBeDisabled();

  const frame = page.locator('canvas').first();
  // The box is only reported once the frame's pixels are loaded; an empty canvas is 300 wide, the fixture 160.
  await expect.poll(function canvasWidth() {
    return frame.evaluate(function readWidth(canvas) { return canvas.width; });
  }).toBe(160);
  const area = await frame.boundingBox();
  await page.mouse.move(area.x + area.width * 0.2, area.y + area.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width * 0.6, area.y + area.height * 0.6, { steps: 5 });
  await page.mouse.up();

  await expect(processButton).toBeEnabled();
});

// The summary JSON the processor writes has `video` as an object (frame size and length), not a file name.
// The results player used to ask for /videos/[object Object], which the server answers with the app's HTML
// page, so the player stayed blank.
test('the results player loads the processed video by its file name', async ({ page }) => {
  const jobId = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';
  const summary = {
    version: 1, mode: 'motion', params: {},
    video: { width: 160, height: 120, duration: 3.39 },
    sampling: { fps: 10, frames_sampled: 34 },
    tracks: [{ id: 1, label: 'motion', first_seen: 0.5, last_seen: 3.3, frames: 29, avg_confidence: 1 }],
    counts: { motion: 1 }, backend: 'cpu', annotated_video: null,
  };
  const tracksCsv = 'timestamp,frame,track_id,label,confidence,x,y,box_x,box_y,box_w,box_h\n0.50,30,1,motion,1.00,80,60,40,30,80,60\n';

  await page.route('**/process/clip.mp4*', function startJob(route) {
    route.fulfill({ status: 202, json: { jobId } });
  });
  await page.route(`**/process/${jobId}/status`, function jobIsDone(route) {
    route.fulfill({ json: { status: 'done', result: { tracks: `/results/${jobId}.tracks.csv`, summary: `/results/${jobId}.summary.json` } } });
  });
  await page.route(`**/results/${jobId}.summary.json`, function sendSummary(route) {
    route.fulfill({ json: summary });
  });
  await page.route(`**/results/${jobId}.tracks.csv`, function sendTracks(route) {
    route.fulfill({ contentType: 'text/csv', body: tracksCsv });
  });

  await page.goto('/preview/clip.mp4');
  await page.getByRole('button', { name: 'Motion' }).click();
  await page.getByRole('button', { name: /process video/i }).click();

  await expect(page.locator('video')).toHaveAttribute('src', '/videos/clip.mp4');
});
