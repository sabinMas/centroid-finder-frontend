// OWNED BY onjamm-dev. See TASKS.md "onjamm's tasks" before editing.
// F-J1: jobs table. There is no sign-in: the backend ties jobs to an anonymous cookie, so the
// page always loads /api/jobs. The backend is mocked with page.route.
import { test, expect } from '@playwright/test';

test.beforeEach(async function mockCommonRoutes({ page }) {
  await page.route('**/api/videos', function respond(route) {
    route.fulfill({ json: ['salamander1.mp4'] });
  });
});

test('shows a table of jobs', async ({ page }) => {
  await page.route('**/api/jobs', function respondWithJobs(route) {
    route.fulfill({
      json: [
        {
          jobId: 'job-abc', filename: 'salamander1.mp4', targetColor: 'FF0000',
          threshold: 80, status: 'done',
          result: '/results/3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b.csv',
          error: null, createdAt: '2026-11-30T10:00:00Z', updatedAt: '2026-11-30T10:01:00Z',
        },
      ],
    });
  });

  await page.goto('/jobs');

  await expect(page.getByRole('heading', { name: 'Jobs' })).toBeVisible();
  await expect(page.getByText('salamander1.mp4')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'done' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download CSV' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open' })).toBeVisible();
});

test('says jobs are kept in this browser and never asks to sign in', async ({ page }) => {
  await page.route('**/api/jobs', function respondEmpty(route) {
    route.fulfill({ json: [] });
  });

  await page.goto('/jobs');

  await expect(page.getByText(/kept in this browser for 30 days/i)).toBeVisible();
  await expect(page.getByText(/sign in/i)).toHaveCount(0);
});

test('shows an empty message when there are no jobs', async ({ page }) => {
  await page.route('**/api/jobs', function respondEmpty(route) {
    route.fulfill({ json: [] });
  });

  await page.goto('/jobs');

  await expect(page.getByText(/no jobs yet/i)).toBeVisible();
});

test('shows an error and retries', async ({ page }) => {
  await page.route('**/api/jobs', function alwaysFail(route) {
    route.fulfill({ status: 500, json: { error: 'server error' } });
  });

  await page.goto('/jobs');
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();

  // Swap route to succeed on retry.
  await page.unroute('**/api/jobs');
  await page.route('**/api/jobs', function succeed(route) {
    route.fulfill({ json: [] });
  });

  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText(/no jobs yet/i)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
});

test('a processing row auto-refreshes to done', async ({ page }) => {
  // Strict Mode's double-effect fires getJobs() twice on mount (the first run is cancelled
  // before its result lands). Return processing for the first 2 calls so the visible
  // second effect sees processing; callCount >= 3 is the poll that completes the job.
  let callCount = 0;
  await page.route('**/api/jobs', function progressToDone(route) {
    callCount += 1;
    if (callCount <= 2) {
      route.fulfill({
        json: [{
          jobId: 'job-poll', filename: 'salamander1.mp4', targetColor: '4F080B',
          threshold: 60, status: 'processing',
          result: null, error: null,
          createdAt: '2026-11-30T10:00:00Z', updatedAt: '2026-11-30T10:00:00Z',
        }],
      });
    } else {
      route.fulfill({
        json: [{
          jobId: 'job-poll', filename: 'salamander1.mp4', targetColor: '4F080B',
          threshold: 60, status: 'done',
          result: '/results/3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b.csv',
          error: null,
          createdAt: '2026-11-30T10:00:00Z', updatedAt: '2026-11-30T10:00:30Z',
        }],
      });
    }
  });

  await page.goto('/jobs');

  await expect(page.getByRole('cell', { name: 'processing' })).toBeVisible();
  // After POLL_INTERVAL_MS (5 s), the row should update to done.
  await expect(page.getByRole('cell', { name: 'done' })).toBeVisible({ timeout: 10000 });
});
