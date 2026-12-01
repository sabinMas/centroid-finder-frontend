import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5180',
    reuseExistingServer: true,
  },
  use: {
    baseURL: 'http://localhost:5180',
  },
  projects: [
    { name: 'Desktop Chrome' },
    {
      name: 'Mobile Chrome',
      use: {
        viewport: { width: 360, height: 740 },
        hasTouch: true,
        isMobile: true,
      },
      // nav.spec.js and auth.spec.js test desktop-only UI (tabs, inline links — hidden on mobile).
      // theme.spec.js checks the desktop Help-and-account nav which is also hidden on mobile.
      testIgnore: ['**/auth.spec.js', '**/nav.spec.js', '**/theme.spec.js'],
    },
  ],
});
