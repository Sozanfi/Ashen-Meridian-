const { defineConfig, devices } = require('@playwright/test');

const TARGET_URL = process.env.TARGET_URL || 'http://127.0.0.1:4173/index.html';
const isLocal = TARGET_URL.startsWith('http://127.0.0.1') || TARGET_URL.startsWith('http://localhost');

module.exports = defineConfig({
  testDir: './tests/smoke',
  timeout: 90_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/qa-results.json' }]
  ],
  outputDir: 'test-results',
  use: {
    baseURL: TARGET_URL,
    screenshot: 'only-on-failure',
    trace: 'off',
    video: 'off',
    actionTimeout: 12_000,
    navigationTimeout: 30_000
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } }
    },
    {
      name: 'android-portrait',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } }
    },
    {
      name: 'android-landscape',
      use: { ...devices['Pixel 7'], viewport: { width: 844, height: 390 } }
    }
  ],
  webServer: isLocal ? {
    command: 'npx http-server . -p 4173 -c-1 --silent',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  } : undefined
});
