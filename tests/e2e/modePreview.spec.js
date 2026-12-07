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
  { id: 'objects', name: 'Objects', description: 'Tracks everyday objects.', speed: 'slow', experimental: true, license: 'Apache-2.0', params: [] },
  { id: 'animals', name: 'Animals', description: 'Tracks animals.', speed: 'slow', experimental: true, license: 'Apache-2.0', params: [] },
  { id: 'cars', name: 'Cars', description: 'Detects vehicles.', speed: 'slow', experimental: true, license: 'Apache-2.0', params: [] },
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

test('the mode gallery renders without React warnings in the console', async ({ page }) => {
  const warnings = [];
  page.on('console', function collectReactWarnings(message) {
    if (message.type() === 'error' && /React does not recognize|Unknown prop/.test(message.text())) {
      warnings.push(message.text());
    }
  });

  await page.goto('/preview/clip.mp4');
  await expect(page.getByRole('button', { name: 'Motion' })).toBeVisible();

  expect(warnings).toEqual([]);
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

// ---- Objects mode: settings panel and what it sends ----

const OBJECTS_JOB_ID = '7a1d2c3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';

/** Mocks the job start and its status, and returns the URLs the page asked to start a job with. */
async function mockObjectsJob(page) {
  const started = [];
  await page.route('**/process/clip.mp4*', function startJob(route) {
    started.push(route.request().url());
    route.fulfill({ status: 202, json: { jobId: OBJECTS_JOB_ID } });
  });
  await page.route(`**/process/${OBJECTS_JOB_ID}/status`, function stillRunning(route) {
    route.fulfill({ json: { status: 'processing' } });
  });
  return started;
}

test('Objects mode shows the class filter and confidence slider and sends what was chosen', async ({ page }) => {
  const started = await mockObjectsJob(page);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Objects' }).click();
  const filter = page.getByLabel('Filter by class (optional)');
  await expect(filter).toBeVisible();
  await expect(page.getByText('Original (click to pick color)')).toHaveCount(0);

  await filter.fill('person');
  await page.getByRole('option', { name: 'person', exact: true }).click();
  await filter.fill('car');
  await page.getByRole('option', { name: 'car', exact: true }).click();

  const slider = page.getByRole('slider', { name: 'Confidence threshold' });
  await slider.focus();
  await slider.press('Home');
  for (let i = 0; i < 9; i++) await slider.press('ArrowRight');
  await expect(page.getByText('Confidence threshold:')).toContainText('0.10');

  await page.getByRole('button', { name: /process video/i }).click();
  await expect.poll(function startedCount() { return started.length; }).toBe(1);

  const params = new URL(started[0]).searchParams;
  expect(params.get('mode')).toBe('objects');
  expect(params.get('classes')).toBe('person,car');
  expect(params.get('confidence')).toBe('0.1');
  expect(params.has('targetColor') || params.has('threshold')).toBe(false);
});

test('Objects mode with no class chosen sends no classes and the default confidence', async ({ page }) => {
  const started = await mockObjectsJob(page);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Objects' }).click();
  await expect(page.getByLabel('Filter by class (optional)')).toBeVisible();
  await page.getByRole('button', { name: /process video/i }).click();
  await expect.poll(function startedCount() { return started.length; }).toBe(1);

  const params = new URL(started[0]).searchParams;
  expect(params.get('mode')).toBe('objects');
  expect(params.has('classes')).toBe(false);
  expect(params.get('confidence')).toBe('0.4');
});

// ---- Animals mode: a confidence slider and the fixed list of animals ----

test('Animals mode lists the ten animals, has no class filter, and sends only the chosen confidence', async ({ page }) => {
  const started = await mockObjectsJob(page);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Animals' }).click();
  await expect(page.getByText(/bird, cat, dog, horse, sheep, cow, elephant, bear, zebra, giraffe/)).toBeVisible();
  await expect(page.getByLabel('Filter by class (optional)')).toHaveCount(0);
  await expect(page.getByText('Original (click to pick color)')).toHaveCount(0);

  const slider = page.getByRole('slider', { name: 'Confidence threshold' });
  await slider.focus();
  await slider.press('Home');
  for (let i = 0; i < 9; i++) await slider.press('ArrowRight');
  await expect(page.getByText('Confidence threshold:')).toContainText('0.10');

  await page.getByRole('button', { name: /process video/i }).click();
  await expect.poll(function startedCount() { return started.length; }).toBe(1);

  const params = new URL(started[0]).searchParams;
  expect(params.get('mode')).toBe('animals');
  expect(params.get('confidence')).toBe('0.1');
  expect(params.has('classes') || params.has('targetColor') || params.has('threshold')).toBe(false);
});

test('Animals mode keeps its own confidence, separate from the Objects mode', async ({ page }) => {
  const started = await mockObjectsJob(page);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Objects' }).click();
  const objectsSlider = page.getByRole('slider', { name: 'Confidence threshold' });
  await objectsSlider.focus();
  await objectsSlider.press('Home');

  await page.getByRole('button', { name: 'Animals' }).click();
  await page.getByRole('button', { name: /process video/i }).click();
  await expect.poll(function startedCount() { return started.length; }).toBe(1);

  expect(new URL(started[0]).searchParams.get('confidence')).toBe('0.4');
});

// ---- the annotated video in the results ----

/** Mocks a finished mode job whose result carries `annotated` (a path or null). */
async function mockFinishedJob(page, annotated) {
  const summary = {
    version: 1, mode: 'motion', params: {}, video: { width: 160, height: 120, duration: 3.39 },
    sampling: { fps: 10, frames_sampled: 34 },
    tracks: [{ id: 1, label: 'motion', first_seen: 0.5, last_seen: 3.3, frames: 29, avg_confidence: 1 }],
    counts: { motion: 1 }, backend: 'cpu', annotated_video: annotated ? 'x.annotated.mp4' : null,
  };
  await page.route('**/process/clip.mp4*', function startJob(route) {
    route.fulfill({ status: 202, json: { jobId: OBJECTS_JOB_ID } });
  });
  await page.route(`**/process/${OBJECTS_JOB_ID}/status`, function jobIsDone(route) {
    route.fulfill({ json: { status: 'done', result: {
      tracks: `/results/${OBJECTS_JOB_ID}.tracks.csv`, summary: `/results/${OBJECTS_JOB_ID}.summary.json`, annotated,
    } } });
  });
  await page.route(`**/results/${OBJECTS_JOB_ID}.summary.json`, function sendSummary(route) { route.fulfill({ json: summary }); });
  await page.route(`**/results/${OBJECTS_JOB_ID}.tracks.csv`, function sendTracks(route) {
    route.fulfill({ contentType: 'text/csv', body: 'timestamp,frame,track_id,label,confidence,x,y,box_x,box_y,box_w,box_h\n0.50,30,1,motion,1.00,80,60,40,30,80,60\n' });
  });
}

test('a finished job with an annotated video shows it above the results player', async ({ page }) => {
  const annotated = `/results/${OBJECTS_JOB_ID}.annotated.mp4`;
  await mockFinishedJob(page, annotated);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Motion' }).click();
  await page.getByRole('button', { name: /process video/i }).click();

  await expect(page.getByText('Annotated video')).toBeVisible();
  await expect(page.locator(`video[src="${annotated}"]`)).toHaveCount(1);
  await expect(page.locator('video[src="/videos/clip.mp4"]')).toHaveCount(1);
});

test('a finished job without an annotated video shows no annotated section', async ({ page }) => {
  await mockFinishedJob(page, null);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Motion' }).click();
  await page.getByRole('button', { name: /process video/i }).click();

  await expect(page.locator('video[src="/videos/clip.mp4"]')).toHaveCount(1);
  await expect(page.getByText('Annotated video')).toHaveCount(0);
});

// ---- Cars mode: confidence slider, optional line draw, crossings in results ----

const CARS_JOB_ID = 'c1a2b3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

async function mockCarsJob(page) {
  const started = [];
  await page.route('**/process/clip.mp4*', function startJob(route) {
    started.push(route.request().url());
    route.fulfill({ status: 202, json: { jobId: CARS_JOB_ID } });
  });
  await page.route(`**/process/${CARS_JOB_ID}/status`, function stillRunning(route) {
    route.fulfill({ json: { status: 'processing' } });
  });
  return started;
}

test('Cars mode shows a confidence slider and no class filter', async ({ page }) => {
  await mockCarsJob(page);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Cars' }).click();
  await expect(page.getByRole('slider', { name: 'Confidence threshold' })).toBeVisible();
  await expect(page.getByLabel('Filter by class (optional)')).toHaveCount(0);
  await expect(page.getByText('Original (click to pick color)')).toHaveCount(0);
});

test('Cars mode without a line sends mode and confidence, no line param', async ({ page }) => {
  const started = await mockCarsJob(page);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Cars' }).click();
  await page.getByRole('button', { name: /process video/i }).click();
  await expect.poll(function startedCount() { return started.length; }).toBe(1);

  const params = new URL(started[0]).searchParams;
  expect(params.get('mode')).toBe('cars');
  expect(params.has('line')).toBe(false);
  expect(params.get('confidence')).toBe('0.4');
});

test('Cars mode with a drawn line sends the line param', async ({ page }) => {
  const started = await mockCarsJob(page);
  await page.goto('/preview/clip.mp4');

  await page.getByRole('button', { name: 'Cars' }).click();

  // Wait for the canvas to load the fixture image (width changes from default 300 to 160).
  const canvas = page.locator('canvas').first();
  await expect.poll(function canvasWidth() {
    return canvas.evaluate(function readWidth(el) { return el.width; });
  }).toBe(160);

  const area = await canvas.boundingBox();
  await page.mouse.move(area.x + area.width * 0.1, area.y + area.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width * 0.9, area.y + area.height * 0.5, { steps: 10 });
  await page.mouse.up();

  await page.getByRole('button', { name: /process video/i }).click();
  await expect.poll(function startedCount() { return started.length; }).toBe(1);

  const params = new URL(started[0]).searchParams;
  expect(params.get('mode')).toBe('cars');
  expect(params.has('line')).toBe(true);
  // Line should be four comma-separated integers.
  expect(params.get('line')).toMatch(/^\d+,\d+,\d+,\d+$/);
});

test('Cars mode results show line crossings when summary has them', async ({ page }) => {
  const crossings = {
    line: '10,60,150,60',
    left_to_right: 3,
    right_to_left: 1,
    by_label: { car: { left_to_right: 2, right_to_left: 1 }, truck: { left_to_right: 1, right_to_left: 0 } },
  };
  const summary = {
    version: 1, mode: 'cars', params: { confidence: 0.4, line: '10,60,150,60' },
    video: { width: 160, height: 120, duration: 3.39 },
    sampling: { fps: 10, frames_sampled: 34 },
    tracks: [{ id: 1, label: 'car', first_seen: 0.5, last_seen: 3.3, frames: 29, avg_confidence: 0.9 }],
    counts: { car: 1 }, crossings, backend: 'cpu', annotated_video: null,
  };
  await page.route('**/process/clip.mp4*', function startJob(route) {
    route.fulfill({ status: 202, json: { jobId: CARS_JOB_ID } });
  });
  await page.route(`**/process/${CARS_JOB_ID}/status`, function jobIsDone(route) {
    route.fulfill({ json: { status: 'done', result: {
      tracks: `/results/${CARS_JOB_ID}.tracks.csv`, summary: `/results/${CARS_JOB_ID}.summary.json`,
    } } });
  });
  await page.route(`**/results/${CARS_JOB_ID}.summary.json`, function sendSummary(route) { route.fulfill({ json: summary }); });
  await page.route(`**/results/${CARS_JOB_ID}.tracks.csv`, function sendTracks(route) {
    route.fulfill({ contentType: 'text/csv', body: 'timestamp,frame,track_id,label,confidence,x,y,box_x,box_y,box_w,box_h\n0.50,5,1,car,0.90,80,60,40,30,80,60\n' });
  });

  await page.goto('/preview/clip.mp4');
  await page.getByRole('button', { name: 'Cars' }).click();
  await page.getByRole('button', { name: /process video/i }).click();

  await expect(page.getByText('Line crossings')).toBeVisible();
  await expect(page.getByText(/left-to-right: 3/)).toBeVisible();
  await expect(page.getByText(/right-to-left: 1/)).toBeVisible();
});
