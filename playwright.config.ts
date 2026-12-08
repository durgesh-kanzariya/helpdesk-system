import { defineConfig, devices } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

// Workers inherit this run ID so they share the same temporary credential file.
process.env.HELPDESK_TEST_RUN_ID ??= randomBytes(16).toString('hex');

// The host writes the one-run Admin credentials here and deletes them in global teardown.
process.env.HELPDESK_TEST_CREDENTIALS_FILE = join(
  tmpdir(),
  `helpdesk-playwright-${process.env.HELPDESK_TEST_RUN_ID}.json`
);

const testBaseUrl = 'http://127.0.0.1:5121';

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './automation/playwright/tests',
  globalTimeout: 5 * 60 * 1000,
  globalSetup: './automation/playwright/global-setup.mjs',
  /* Maximum time one test can run for. */
  timeout: 30 * 1000,
  expect: {
    timeout: 5000
  },
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI if needed, locally use default */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['list'],
    ['html', { outputFolder: 'automation/reports/playwright', open: 'never' }]
  ],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')` or `request.get('/api')`. */
    baseURL: testBaseUrl,

    /* Ignore HTTPS certificate errors (essential for localhost development certificates) */
    ignoreHTTPSErrors: true,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',

    /* Capture screenshot on failure */
    screenshot: 'only-on-failure',

    /* Record video on retry or failure */
    video: 'retain-on-failure',
  },

  /* Configure projects for major browsers & dedicated API project */
  projects: [
    {
      name: 'api',
      testMatch: /.*\/api\/.*\.spec\.ts/,
      use: {
        extraHTTPHeaders: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      }
    },
    {
      name: 'chromium',
      testMatch: /.*\/ui\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
      },
    }
  ],

  webServer: {
    command: 'npm --prefix helpdesk-frontend run dev -- --port 5173',
    url: 'http://localhost:5173',
    reuseExistingServer: false,
    timeout: 60 * 1000,
    env: {
      VITE_API_BASE_URL: testBaseUrl,
    },
  },

  /* Folder for test artifacts such as screenshots, videos, traces, etc. */
  outputDir: 'automation/reports/artifacts'
});
