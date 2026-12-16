import { defineConfig, devices } from '@playwright/test';

// Firefox/WebKit only run with E2E_ALL=1 (install: npx playwright install firefox webkit).
const all = !!process.env.E2E_ALL;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // CI renders WebGL in software (SwiftShader) on 2 vCPUs: one worker, a smaller canvas and
  // longer timeouts keep the render loop from starving input events.
  workers: process.env.CI ? 1 : undefined,
  timeout: process.env.CI ? 120_000 : 30_000,
  expect: { timeout: process.env.CI ? 20_000 : 5_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'en-US',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort --outDir dist/client',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1024, height: 640 },
        permissions: ['clipboard-read', 'clipboard-write'],
        launchOptions: { args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader'] },
      },
    },
    ...(all
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
        ]
      : []),
  ],
});
