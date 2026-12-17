import { defineConfig } from '@playwright/test'
const capture = process.env.CAPTURE || 'latest'
if (!/^[a-z0-9_-]+$/i.test(capture)) throw new Error('Use a simple capture directory name')
export default defineConfig({
  testDir: 'tests',
  outputDir: '../.private/review/' + capture,
  timeout: 90000,
  retries: 0,
  fullyParallel: true,
  workers: 3,
  use: {
    launchOptions: { executablePath: process.env.TEST_CHROMIUM },
    timezoneId: 'Africa/Cairo',
    video: 'on',
    screenshot: 'only-on-failure',
    actionTimeout: 10000,
    viewport: { width: 1366, height: 900 },
  },
})
