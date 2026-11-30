// F-A2: sign in, sign up, sign out. Supabase is never contacted: the browser's calls to
// Supabase's auth endpoints are answered by `page.route` fakes.
//
// TWO APP SERVERS: sign-in only works in a build that has the VITE_SUPABASE_* settings, and
// the normal e2e server (playwright.config.js) is started without them, which is exactly how
// a guest-only copy of the app behaves. So this file tests that guest-only state against the
// normal server, and starts a second Vite server with dummy settings for the signed-in cases.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const SUPABASE_URL = 'http://localhost:54321'; // a fake project: every request is intercepted
const CONFIGURED_APP_URL = 'http://localhost:5181';
const TEST_EMAIL = 'dana@example.com';

// Supabase's browser calls are cross-origin (the app is on :5181, "Supabase" on :54321), so the
// fake answers need CORS headers, and the preflight (OPTIONS) request needs an answer too.
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version',
};

/** Encodes an object the way the parts of a JWT are encoded. */
function encodePart(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** A token shaped like Supabase's (header.payload.signature). The app never checks the signature. */
function fakeAccessToken(email) {
  const payload = {
    sub: 'user-1',
    email,
    role: 'authenticated',
    aud: 'authenticated',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  return `${encodePart({ alg: 'HS256', typ: 'JWT' })}.${encodePart(payload)}.fake-signature`;
}

/** The user object Supabase returns inside a session or a sign-up response. */
function fakeUser(email, identities = [{ id: 'identity-1', provider: 'email' }]) {
  return {
    id: 'user-1',
    aud: 'authenticated',
    role: 'authenticated',
    email,
    app_metadata: { provider: 'email' },
    user_metadata: {},
    identities,
    created_at: '2026-11-30T00:00:00Z',
  };
}

/** What Supabase answers to a successful sign-in. */
function fakeSession(email) {
  return {
    access_token: fakeAccessToken(email),
    token_type: 'bearer',
    expires_in: 3600,
    refresh_token: 'fake-refresh-token',
    user: fakeUser(email),
  };
}

/**
 * Answers Supabase's auth endpoints. `handlers` says what each endpoint returns:
 * `{ token, signup, logout }`, each a function `(requestBody) => { status, body }`.
 *
 * @param {import('@playwright/test').Page} page
 * @param {{ token?: Function, signup?: Function, logout?: Function }} handlers
 */
async function fakeSupabaseAuth(page, handlers) {
  await page.route(`${SUPABASE_URL}/auth/v1/**`, async function answerAuthCall(route) {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    const endpoint = new URL(request.url()).pathname.replace('/auth/v1/', '');
    const handler = handlers[endpoint];
    if (!handler) {
      await route.fulfill({ status: 404, headers: CORS_HEADERS, json: { error: `unexpected call to ${endpoint}` } });
      return;
    }
    const { status = 200, body = null } = handler(request.postDataJSON?.() ?? null);
    await route.fulfill({
      status,
      headers: CORS_HEADERS,
      ...(body === null ? {} : { json: body }),
    });
  });
}

/** Fills in the form on the Sign in page and presses the main button. */
async function submitForm(page, buttonName, email = TEST_EMAIL, password = 'correct-horse') {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: buttonName, exact: true }).click();
}

test.describe('without Supabase settings (a guest-only copy of the app)', function () {
  test('the Sign in page says sign-in is not set up and shows no form', async function ({ page }) {
    await page.goto('/sign-in');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByText(/sign-in is not set up/i)).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveCount(0);
    // The nav still offers the link, and the rest of the app is untouched.
    await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
  });
});

test.describe('with Supabase settings', function () {
  test.use({ baseURL: CONFIGURED_APP_URL });

  /** @type {import('node:child_process').ChildProcess} */
  let appServer;

  test.beforeAll(async function startConfiguredServer() {
    // Run Vite directly with node (no npx) so it works the same on Windows and Linux. The
    // command line port overrides the 5180 in vite.config.js, and --bypass-lock stops Vite 8
    // from refusing to start because the normal e2e server (5180) already runs for this project.
    const viteBin = path.resolve('node_modules/vite/bin/vite.js');
    appServer = spawn(process.execPath, [viteBin, '--port', '5181', '--strictPort', '--bypass-lock'], {
      env: { ...process.env, VITE_SUPABASE_URL: SUPABASE_URL, VITE_SUPABASE_ANON_KEY: 'test-anon-key' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    // Keep what the server prints, so a failed start explains itself in the error message.
    let serverOutput = '';
    let exitCode;
    appServer.stdout.on('data', function collect(chunk) { serverOutput += chunk; });
    appServer.stderr.on('data', function collect(chunk) { serverOutput += chunk; });
    appServer.on('exit', function remember(code) { exitCode = code ?? 'killed'; });

    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline && exitCode === undefined) {
      try {
        const response = await fetch(CONFIGURED_APP_URL);
        if (response.ok) return;
      } catch {
        // not listening yet
      }
      await new Promise(function wait(resolve) { setTimeout(resolve, 250); });
    }
    throw new Error(
      `The second Vite server did not start (exit: ${exitCode ?? 'still running'}). Its output:\n${serverOutput}`,
    );
  });

  test.afterAll(function stopConfiguredServer() {
    appServer?.kill();
  });

  test.beforeEach(async function mockBackend({ page }) {
    await page.route('**/api/videos', function respondWithVideoList(route) {
      route.fulfill({ json: ['salamander1.mp4'] });
    });
  });

  test('signing in shows the email and Sign out in the nav, and requests carry the token', async function ({ page }) {
    const session = fakeSession(TEST_EMAIL);
    await fakeSupabaseAuth(page, { token: () => ({ body: session }) });

    // Record the header the backend would receive on the video list request.
    const authorizationHeaders = [];
    await page.route('**/api/videos', function recordHeader(route) {
      authorizationHeaders.push(route.request().headers()['authorization'] ?? null);
      route.fulfill({ json: ['salamander1.mp4'] });
    });

    await page.goto('/sign-in');
    await submitForm(page, 'Sign in');

    const nav = page.getByRole('navigation', { name: 'Help and account' });
    await expect(nav.getByText(TEST_EMAIL)).toBeVisible();
    await expect(nav.getByRole('button', { name: 'Sign out' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();

    // Going back to the video list makes a request; it must carry the token (F-A1).
    await page.getByRole('tab', { name: 'Track color' }).click();
    await expect(page.getByText('salamander1.mp4')).toBeVisible();
    expect(authorizationHeaders.at(-1)).toBe(`Bearer ${session.access_token}`);
  });

  test('a wrong password shows the real error and keeps you signed out', async function ({ page }) {
    await fakeSupabaseAuth(page, {
      token: () => ({
        status: 400,
        body: { error: 'invalid_grant', error_description: 'Invalid login credentials' },
      }),
    });

    await page.goto('/sign-in');
    await submitForm(page, 'Sign in', TEST_EMAIL, 'wrong-password');

    await expect(page.getByRole('alert')).toHaveText(/invalid login credentials/i);
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
    await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
  });

  test('signing out returns to the guest state', async function ({ page }) {
    await fakeSupabaseAuth(page, {
      token: () => ({ body: fakeSession(TEST_EMAIL) }),
      logout: () => ({ status: 204 }),
    });

    await page.goto('/sign-in');
    await submitForm(page, 'Sign in');
    const nav = page.getByRole('navigation', { name: 'Help and account' });
    await nav.getByRole('button', { name: 'Sign out' }).click();

    await expect(nav.getByRole('link', { name: 'Sign in' })).toBeVisible();
    await expect(nav.getByText(TEST_EMAIL)).toHaveCount(0);
    await expect(page.getByLabel('Email')).toBeVisible();
  });

  test('the signed-in state survives a page reload', async function ({ page }) {
    await fakeSupabaseAuth(page, { token: () => ({ body: fakeSession(TEST_EMAIL) }) });

    await page.goto('/sign-in');
    await submitForm(page, 'Sign in');
    const nav = page.getByRole('navigation', { name: 'Help and account' });
    await expect(nav.getByText(TEST_EMAIL)).toBeVisible();

    await page.reload();
    await expect(nav.getByText(TEST_EMAIL)).toBeVisible();
  });

  test('creating an account that needs email confirmation tells you to check your email', async function ({ page }) {
    // With confirmation switched on, Supabase answers with a user and no tokens.
    await fakeSupabaseAuth(page, { signup: () => ({ body: fakeUser(TEST_EMAIL) }) });

    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'Create an account' }).click();
    await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
    await submitForm(page, 'Create account');

    await expect(page.getByText(/check your email/i)).toBeVisible();
    // Back on the sign-in form, still a guest.
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });

  test('creating an account with an email that is taken shows a clear error', async function ({ page }) {
    // Supabase hides "already registered" by returning a user with no identities.
    await fakeSupabaseAuth(page, { signup: () => ({ body: fakeUser(TEST_EMAIL, []) }) });

    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'Create an account' }).click();
    await submitForm(page, 'Create account');

    await expect(page.getByRole('alert')).toHaveText(/already exists/i);
  });
});
