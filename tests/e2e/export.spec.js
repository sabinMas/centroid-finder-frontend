// F-X1: the Export menu on a finished job. Each format must download a file named
// <video>-<jobId>.<ext> with the right contents. The backend is mocked: the job finishes
// immediately and /results/<uuid>.csv returns a small CSV that includes a not-found row.
import fs from 'node:fs';
import { test, expect } from '@playwright/test';

const JOB_ID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';
const RESULT_LINK = `/results/${JOB_ID}.csv`;
// What the Java processor writes: no header, "timestamp,x,y", and -1,-1 when nothing matched.
const CSV = '0.00,10,20\n0.50,-1,-1\n1.00,30,40\n';
// A real 1x1 PNG, so the thumbnail and the exported picture both decode in the browser.
const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/**
 * Mocks the backend for one finished job, opens the preview and waits for "Processing complete".
 *
 * @param {import('@playwright/test').Page} page
 * @param {{ csvResponse?: (route: import('@playwright/test').Route) => void, resultLink?: string, expectComplete?: boolean, frame?: Buffer }} [options]
 *   `expectComplete: false` skips the wait, for a result link the page is supposed to reject;
 *   `frame` is the image served as the video's first frame
 */
async function finishAJob(page, { csvResponse, resultLink = RESULT_LINK, expectComplete = true, frame = ONE_PIXEL_PNG } = {}) {
  await page.route('**/thumbnail/**', function respondWithFrame(route) {
    route.fulfill({ contentType: 'image/png', body: frame });
  });
  await page.route('**/process/salamander1.mp4*', function respondWithJobId(route) {
    route.fulfill({ json: { jobId: 'job-export' } });
  });
  await page.route('**/process/job-export/status', function respondDone(route) {
    route.fulfill({ json: { status: 'done', result: resultLink } });
  });
  await page.route(`**${RESULT_LINK}`, csvResponse ?? function respondWithCsv(route) {
    route.fulfill({ contentType: 'text/csv', body: CSV });
  });

  await page.goto('/preview/salamander1.mp4');
  await page.getByRole('button', { name: /process video/i }).click();
  if (expectComplete) await expect(page.getByText(/processing complete/i)).toBeVisible();
}

/** Opens the Export menu, clicks a format and returns the download it starts. */
async function exportAs(page, formatName) {
  await page.getByRole('button', { name: 'Export' }).click();
  const downloadStarted = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: formatName }).click();
  return downloadStarted;
}

test('the original Download CSV link is still there next to the Export menu', async ({ page }) => {
  await finishAJob(page);
  await expect(page.getByRole('link', { name: /download csv/i })).toHaveAttribute('href', RESULT_LINK);
  await expect(page.getByRole('button', { name: 'Export' })).toBeVisible();
});

test('CSV (original) downloads the results unchanged under the export name', async ({ page }) => {
  await finishAJob(page);
  const download = await exportAs(page, /^CSV/);
  expect(download.suggestedFilename()).toBe(`salamander1-${JOB_ID}.csv`);
  expect(fs.readFileSync(await download.path(), 'utf8')).toBe(CSV);
});

test('JSON downloads timestamp, x, y and found for every row', async ({ page }) => {
  await finishAJob(page);
  const download = await exportAs(page, /^JSON$/);
  expect(download.suggestedFilename()).toBe(`salamander1-${JOB_ID}.json`);
  expect(JSON.parse(fs.readFileSync(await download.path(), 'utf8'))).toEqual([
    { timestamp: 0, x: 10, y: 20, found: true },
    { timestamp: 0.5, x: -1, y: -1, found: false },
    { timestamp: 1, x: 30, y: 40, found: true },
  ]);
});

test('TSV downloads a header row and keeps the -1 row as it is', async ({ page }) => {
  await finishAJob(page);
  const download = await exportAs(page, /^TSV/);
  expect(download.suggestedFilename()).toBe(`salamander1-${JOB_ID}.tsv`);
  expect(fs.readFileSync(await download.path(), 'utf8')).toBe(
    'timestamp\tx\ty\n0.00\t10\t20\n0.50\t-1\t-1\n1.00\t30\t40\n',
  );
});

test('PNG downloads a real PNG picture of the path', async ({ page }) => {
  await finishAJob(page);
  const download = await exportAs(page, /^PNG/);
  expect(download.suggestedFilename()).toBe(`salamander1-${JOB_ID}.png`);
  const bytes = fs.readFileSync(await download.path());
  // Every PNG file starts with these eight bytes.
  expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
});

test('shows a clear error when the results file cannot be downloaded', async ({ page }) => {
  await finishAJob(page, {
    csvResponse: function respondWithServerError(route) {
      route.fulfill({ status: 500, json: { error: 'boom' } });
    },
  });
  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('menuitem', { name: /^JSON$/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: /server answered 500/i })).toBeVisible();
  // The menu is usable again afterwards.
  await expect(page.getByRole('button', { name: 'Export' })).toBeEnabled();
});

test('names the broken line when the results file is malformed', async ({ page }) => {
  await finishAJob(page, {
    csvResponse: function respondWithBadCsv(route) {
      route.fulfill({ contentType: 'text/csv', body: '0.00,10,20\n0.50,oops,5\n' });
    },
  });
  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('menuitem', { name: /^JSON$/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: /line 2/i })).toBeVisible();
});

test('there is no Export menu when the server sends an invalid result link', async ({ page }) => {
  await finishAJob(page, { resultLink: 'javascript:alert(1)', expectComplete: false });
  await expect(page.getByText(/invalid result link/i)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /download csv/i })).toHaveCount(0);
});

/**
 * Makes a plain white square PNG, using the browser's own canvas.
 *
 * @param {import('@playwright/test').Page} page
 * @param {number} size - width and height in pixels
 * @returns {Promise<Buffer>}
 */
async function makeWhiteSquarePng(page, size) {
  const base64 = await page.evaluate(function draw(side) {
    const canvas = document.createElement('canvas');
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, side, side);
    return canvas.toDataURL('image/png').split(',')[1];
  }, size);
  return Buffer.from(base64, 'base64');
}

/**
 * Reads the color of single pixels from a PNG, by decoding it in the browser.
 *
 * @param {import('@playwright/test').Page} page
 * @param {Buffer} png
 * @param {Array<[number, number]>} points - [x, y] pairs
 * @returns {Promise<Array<[number, number, number]>>} [r, g, b] for each point
 */
async function readPixels(page, png, points) {
  return page.evaluate(async function read({ base64, coordinates }) {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return coordinates.map(function pixelAt([x, y]) {
      const [r, g, b] = context.getImageData(x, y, 1, 1).data;
      return [r, g, b];
    });
  }, { base64: png.toString('base64'), coordinates: points });
}

test('the PNG draws the path: green start, blue end, a red line, and no line across a gap', async ({ page }) => {
  await page.goto('about:blank');
  const frame = await makeWhiteSquarePng(page, 100);
  // Two runs of found points with a not-found row between them. The two runs must NOT be joined.
  const csv = '0.00,20,20\n0.50,40,20\n1.00,-1,-1\n1.50,80,80\n2.00,80,60\n';
  await finishAJob(page, {
    frame,
    csvResponse: function respondWithPath(route) {
      route.fulfill({ contentType: 'text/csv', body: csv });
    },
  });

  const download = await exportAs(page, /^PNG/);
  const png = fs.readFileSync(await download.path());
  const [start, onFirstLine, end, acrossTheGap, background] = await readPixels(page, png, [
    [20, 20], // where the path starts: a green dot
    [30, 20], // halfway along the first run: the red line
    [80, 60], // where the path ends: a blue dot
    [60, 50], // halfway between the two runs: nothing, because the color was lost there
    [5, 95], // far from the path: still the white frame
  ]);

  expect(start[1]).toBeGreaterThan(150); // green channel high
  expect(start[0]).toBeLessThan(100); // red channel low
  expect(onFirstLine[0]).toBeGreaterThan(200); // red line
  expect(onFirstLine[1]).toBeLessThan(100);
  expect(end[2]).toBeGreaterThan(200); // blue channel high
  expect(end[0]).toBeLessThan(100);
  expect(acrossTheGap).toEqual([255, 255, 255]);
  expect(background).toEqual([255, 255, 255]);
});
