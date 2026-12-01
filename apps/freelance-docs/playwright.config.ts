import { defineConfig } from '@playwright/test'

const executablePath = process.env.PW_CHROMIUM_PATH || undefined
/** 本番と同じサブパス（GitHub Pages）で配信して確かめる */
export const PREFIX = '/bosai_site/freelance-docs/'

export default defineConfig({
  testDir: 'e2e',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  use: {
    baseURL: `http://127.0.0.1:4173${PREFIX}`,
    trace: 'off',
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: `node scripts/serve-dist.mjs --port 4173 --prefix ${PREFIX}`,
    url: `http://127.0.0.1:4173${PREFIX}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, hasTouch: true }, testMatch: /(mobile|smoke)\.spec\.ts/ },
  ],
})
