import { test, expect } from '@playwright/test';

test('uploads a video and shows it in the refreshed list with an Open action', async ({ page }) => {
  // Initial state: empty list so the refresh is easy to observe.
  await page.route('**/api/videos', function initialRoute(route) {
    if (route.request().method() === 'POST') {
      route.fulfill({ status: 201, json: { filename: 'uploaded.mp4' } });
    } else {
      route.fulfill({ json: [] });
    }
  });

  await page.goto('/videos');
  await expect(page.getByText(/no videos found/i)).toBeVisible();

  // Switch the GET mock to return the uploaded file before triggering the upload,
  // so the refresh that follows sees it.
  await page.unroute('**/api/videos');
  await page.route('**/api/videos', function afterUploadRoute(route) {
    if (route.request().method() === 'POST') {
      route.fulfill({ status: 201, json: { filename: 'uploaded.mp4' } });
    } else {
      route.fulfill({ json: ['uploaded.mp4'] });
    }
  });

  await page.locator('#upload-file-input').setInputFiles({
    name: 'uploaded.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('fake video content'),
  });

  await expect(page.getByText(/uploaded and ready/i)).toBeVisible();
  // The list item text is exactly 'uploaded.mp4'; the alert text is longer, so exact: true disambiguates.
  await expect(page.getByText('uploaded.mp4', { exact: true })).toBeVisible();
  // Scope to the success alert so the mobile "Open menu" hamburger button is not matched.
  await expect(page.getByRole('alert').getByRole('button', { name: /open/i })).toBeVisible();
});

test('shows the server error message when the upload is rejected with 400', async ({ page }) => {
  await page.route('**/api/videos', function handleRoutes(route) {
    if (route.request().method() === 'POST') {
      route.fulfill({ status: 400, json: { error: 'File type not allowed' } });
    } else {
      route.fulfill({ json: [] });
    }
  });

  await page.goto('/videos');

  await page.locator('#upload-file-input').setInputFiles({
    name: 'test.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('fake'),
  });

  await expect(page.getByText('File type not allowed')).toBeVisible();
  await expect(page.getByText(/uploaded and ready/i)).not.toBeVisible();
});

test('shows the server error message when the file is too large (413)', async ({ page }) => {
  await page.route('**/api/videos', function handleRoutes(route) {
    if (route.request().method() === 'POST') {
      route.fulfill({ status: 413, json: { error: 'File too large' } });
    } else {
      route.fulfill({ json: [] });
    }
  });

  await page.goto('/videos');

  await page.locator('#upload-file-input').setInputFiles({
    name: 'big.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('fake'),
  });

  await expect(page.getByText('File too large')).toBeVisible();
  await expect(page.getByText(/uploaded and ready/i)).not.toBeVisible();
});

test('shows an error when the server is unreachable', async ({ page }) => {
  await page.route('**/api/videos', function handleRoutes(route) {
    if (route.request().method() === 'POST') {
      route.abort();
    } else {
      route.fulfill({ json: [] });
    }
  });

  await page.goto('/videos');

  await page.locator('#upload-file-input').setInputFiles({
    name: 'test.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('fake'),
  });

  // Any error alert is fine, since the exact message depends on the browser's network error
  // text. Leave out the "No videos found" notice (also an alert) that shows once the empty
  // list has loaded, or the locator matches two elements and Playwright's strict mode fails.
  await expect(page.getByRole('alert').filter({ hasNotText: /no videos found/i })).toBeVisible();
  await expect(page.getByText(/uploaded and ready/i)).not.toBeVisible();
});

test('the Upload and Record buttons can be reached with the keyboard', async ({ page }) => {
  await page.route('**/api/videos', function handleRoutes(route) {
    route.fulfill({ json: [] });
  });

  await page.goto('/videos');

  const uploadButton = page.getByRole('button', { name: 'Upload video' });
  const recordButton = page.getByRole('button', { name: 'Record' });
  await uploadButton.focus();
  await expect(uploadButton).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(recordButton).toBeFocused();
});

test('rejects a format the server does not accept before uploading', async ({ page }) => {
  let uploadRequests = 0;
  await page.route('**/api/videos', function handleRoutes(route) {
    if (route.request().method() === 'POST') uploadRequests += 1;
    route.fulfill({ json: [] });
  });

  await page.goto('/videos');

  await page.locator('#upload-file-input').setInputFiles({
    name: 'clip.3gp',
    mimeType: 'video/3gpp',
    buffer: Buffer.from('fake'),
  });

  await expect(page.getByText(/not a supported video format/i)).toBeVisible();
  expect(uploadRequests).toBe(0);
});
