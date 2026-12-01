// OWNED BY onjamm-dev. See TASKS.md "onjamm's tasks" before editing.
// F-J1: jobs table. Supabase is never contacted; auth endpoints are answered by page.route.
// Two servers: the normal guest-only server (no VITE_SUPABASE_* set) and a second one with
// dummy env variables for signed-in tests. This mirrors the approach in auth.spec.js.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const SUPABASE_URL = 'http://localhost:54321';
const CONFIGURED_APP_URL = 'http://localhost:5182'; // different port from auth.spec.js (5181)
const TEST_EMAIL = 'alex@example.com';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version',
};

function encodePart(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function fakeAccessToken(email) {
  const payload = {
    sub: 'user-jobs-1',
    email,
    role: 'authenticated',
    aud: 'authenticated',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  return `${encodePart({ alg: 'HS256', typ: 'JWT' })}.${encodePart(payload)}.fake-signature`;
}

function fakeUser(email) {
  return {
    id: 'user-jobs-1',
    aud: 'authenticated',
    role: 'authenticated',
    email,
    app_metadata: { provider: 'email' },
    user_metadata: {},
    identities: [{ id: 'identity-1', provider: 'email' }],
    created_at: '2026-11-30T00:00:00Z',
  };
}

function fakeSession(email) {
  return {
    access_token: fakeAccessToken(email),
    token_type: 'bearer',
    expires_in: 3600,
    refresh_token: 'fake-refresh-token',
    user: fakeUser(email),
  };
}

async function fakeSupabaseAuth(page) {
  await page.route(`${SUPABASE_URL}/auth/v1/**`, async function answerAuthCall(route) {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    const endpoint = new URL(request.url()).pathname.replace('/auth/v1/', '');
    if (endpoint.startsWith('token')) {
      await route.fulfill({ status: 200, headers: CORS_HEADERS, json: fakeSession(TEST_EMAIL) });
    } else {
      await route.fulfill({ status: 404, headers: CORS_HEADERS, json: { error: `unexpected: ${endpoint}` } });
    }
  });
}

/** Signs in through the form so the session is saved in localStorage. */
async function signIn(page) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(TEST_EMAIL);
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  // On desktop the email appears in the Help-and-account nav bar.
  // On mobile that bar is hidden; open the drawer to confirm the session instead.
  const isMobile = (page.viewportSize()?.width ?? 1280) < 600;
  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Menu' }).getByText(TEST_EMAIL)).toBeVisible();
    await page.getByRole('button', { name: 'Close menu' }).click();
  } else {
    await expect(page.getByRole('navigation', { name: 'Help and account' }).getByText(TEST_EMAIL)).toBeVisible();
  }
}

// ── Guest view (normal server, no Supabase) ───────────────────────────────────

test.describe('guest (no Supabase settings)', function () {
  test('shows a sign-in prompt and no job rows when there are no recent jobs', async ({ page }) => {
    await page.goto('/jobs');
    await expect(page.getByRole('heading', { name: 'Jobs' })).toBeVisible();
    await expect(page.getByText(/sign in to see jobs/i)).toBeVisible();
    await expect(page.getByRole('alert').getByRole('link', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByText(/no recent jobs on this device/i)).toBeVisible();
  });

  test('shows local recent jobs when they exist in localStorage', async ({ page }) => {
    await page.addInitScript(function seedRecentJobs() {
      const job = {
        filename: 'local-video.mp4',
        jobId: 'local-job-1',
        targetColorHex: 'FF0000',
        threshold: 80,
        startedAt: new Date('2026-11-30T12:00:00Z').toISOString(),
      };
      localStorage.setItem('centroidFinder.recentJobs', JSON.stringify([job]));
    });

    await page.goto('/jobs');
    await expect(page.getByText('local-video.mp4')).toBeVisible();
    await expect(page.getByText(/recent jobs on this device/i)).toBeVisible();
  });
});

// ── Signed-in view (second Vite server with Supabase env vars) ────────────────

test.describe('signed in', function () {
  test.use({ baseURL: CONFIGURED_APP_URL });

  /** @type {import('node:child_process').ChildProcess} */
  let appServer;

  test.beforeAll(async function startConfiguredServer() {
    // When two Playwright projects run this spec in parallel (Desktop + Mobile), the second one
    // to reach beforeAll finds the server already up. Reuse it instead of fighting over the port.
    try {
      const probe = await fetch(CONFIGURED_APP_URL);
      if (probe.ok) { appServer = null; return; }
    } catch { /* not running yet — fall through to spawn */ }

    const viteBin = path.resolve('node_modules/vite/bin/vite.js');
    appServer = spawn(process.execPath, [viteBin, '--port', '5182', '--strictPort', '--bypass-lock'], {
      env: { ...process.env, VITE_SUPABASE_URL: SUPABASE_URL, VITE_SUPABASE_ANON_KEY: 'test-anon-key' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let serverOutput = '';
    let exitCode;
    appServer.stdout.on('data', function collect(c) { serverOutput += c; });
    appServer.stderr.on('data', function collect(c) { serverOutput += c; });
    appServer.on('exit', function remember(code) { exitCode = code ?? 'killed'; });

    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline && exitCode === undefined) {
      try {
        const response = await fetch(CONFIGURED_APP_URL);
        if (response.ok) return;
      } catch {
        // not up yet
      }
      await new Promise(function wait(resolve) { setTimeout(resolve, 250); });
    }
    throw new Error(
      `Second Vite server did not start (exit: ${exitCode ?? 'still running'}). Output:\n${serverOutput}`,
    );
  });

  test.afterAll(function stopConfiguredServer() {
    appServer?.kill();
  });

  test.beforeEach(async function mockCommonRoutes({ page }) {
    await page.route('**/api/videos', function respond(route) {
      route.fulfill({ json: ['salamander1.mp4'] });
    });
    await fakeSupabaseAuth(page);
  });

  test('shows a table of jobs when signed in', async ({ page }) => {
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

    await signIn(page);
    await page.goto('/jobs');

    await expect(page.getByRole('heading', { name: 'Jobs' })).toBeVisible();
    await expect(page.getByText('salamander1.mp4')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'done' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download CSV' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open' })).toBeVisible();
  });

  test('shows an empty message when there are no jobs', async ({ page }) => {
    await page.route('**/api/jobs', function respondEmpty(route) {
      route.fulfill({ json: [] });
    });

    await signIn(page);
    await page.goto('/jobs');

    await expect(page.getByText(/no jobs yet/i)).toBeVisible();
  });

  test('shows an error and retries', async ({ page }) => {
    await page.route('**/api/jobs', function alwaysFail(route) {
      route.fulfill({ status: 500, json: { error: 'server error' } });
    });

    await signIn(page);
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

    await signIn(page);
    await page.goto('/jobs');

    await expect(page.getByRole('cell', { name: 'processing' })).toBeVisible();
    // After POLL_INTERVAL_MS (5 s), the row should update to done.
    await expect(page.getByRole('cell', { name: 'done' })).toBeVisible({ timeout: 10000 });
  });
});
