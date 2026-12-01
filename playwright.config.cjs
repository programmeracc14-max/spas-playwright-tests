const path = require('node:path');
const { defineConfig } = require('playwright/test');
const runDir = process.env.SPAS_RUN_DIR || path.join(__dirname, 'artifacts', new Date().toISOString().replace(/[:.]/g, '-'));

module.exports = defineConfig({
  testDir: './tests',
  timeout: 35000,
  expect: { timeout: 7000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  outputDir: path.join(runDir, 'results'),
  reporter: [
    ['list'],
    ['html', { outputFolder: path.join(runDir, 'report'), open: 'never' }],
    ['./reporters/readable.cjs', { runDir }],
  ],
  use: {
    baseURL: process.env.SPAS_BASE_URL || 'http://127.0.0.1:3000',
    browserName: 'chromium',
    channel: process.env.SPAS_BROWSER || 'msedge',
    viewport: { width: 1920, height: 1080 },
    locale: 'ru-RU',
    timezoneId: 'Asia/Omsk',
    serviceWorkers: 'allow', // Текущий стенд отвечает через MSW; блокировать его нельзя.
    actionTimeout: 10000,
    navigationTimeout: 30000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'stand', testMatch: '**/stand/*.spec.js' },
    { name: 'scenarios', testMatch: '**/scenarios/*.spec.js' },
  ],
});
