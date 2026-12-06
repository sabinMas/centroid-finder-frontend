import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  webServer: [
    {
      command: 'npm run dev',
      url: 'http://localhost:5180',
      reuseExistingServer: true,
    },
    {
      // A second copy of the app with the unfinished-feature flags on, for facesPreview.spec.js and modePreview.spec.js only.
      command: 'npm run dev -- --port 5183 --bypass-lock',
      url: 'http://localhost:5183',
      reuseExistingServer: true,
      env: { VITE_FEATURES: 'modes,webgpu' },
    },
  ],
  use: {
    baseURL: 'http://localhost:5180',
  },
  projects: [
    { name: 'Desktop Chrome', testIgnore: ['**/facesPreview.spec.js', '**/modePreview.spec.js'] },
    {
      name: 'Faces preview (modes and webgpu flags on)',
      testMatch: ['**/facesPreview.spec.js', '**/modePreview.spec.js'],
      use: { baseURL: 'http://localhost:5183' },
    },
    {
      name: 'Mobile Chrome',
      use: {
        viewport: { width: 360, height: 740 },
        hasTouch: true,
        isMobile: true,
      },
      // nav.spec.js and auth.spec.js test desktop-only UI (tabs, inline links — hidden on mobile).
      // theme.spec.js checks the desktop Help-and-account nav which is also hidden on mobile.
      testIgnore: ['**/auth.spec.js', '**/nav.spec.js', '**/theme.spec.js', '**/facesPreview.spec.js', '**/modePreview.spec.js'],
    },
  ],
});
