import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// ブラウザは Chromium のみ。`playwright install` は実行しない。
// PW_CHROMIUM_PATH → /opt/pw-browsers/chromium（あれば）→ Playwright 同梱、の順で使う。
const preinstalled = '/opt/pw-browsers/chromium';
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync(preinstalled) ? preinstalled : undefined);

const PORT = Number(process.env.E2E_PORT || 4173);

export default defineConfig({
  testDir: 'e2e',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  timeout: 60_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: 'disabled' } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    locale: 'en-US',
    timezoneId: 'Asia/Tokyo',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } }],
  webServer: {
    // _headers（CSP など）を解釈するサーバーで配信し、本番と同じヘッダーで E2E を通す
    command: `npm run build && node scripts/serve-dist.mjs --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // ご意見ボックス（mailto）を確かめるため、本番と同じく連絡先を渡してビルドする
    env: { VITE_CONTACT_EMAIL: 'contact@example.com' },
  },
});
