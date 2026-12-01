import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// この実行環境では `playwright install` をしない。入っている Chromium を使う。
// 手元や CI では `npx playwright install --with-deps chromium` で入れたものを使う（executablePath 未指定）。
const executablePath =
  process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

const PORT = 4191;
/** 本番と同じサブパスで配信して確かめる */
export const BASE_PATH = '/bosai_site/drill/';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}${BASE_PATH}`,
    trace: 'off',
    locale: 'ja-JP',
    // アニメーションを短くしてテストを速く（演出そのものは features の 1 件で確かめる）
    contextOptions: { reducedMotion: 'reduce' },
    timezoneId: 'Asia/Tokyo',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, testIgnore: /(screenshots|seo|a11y|other-tools|cls|retention|network)/ },
  ],
  webServer: {
    command: `npm run build && node scripts/serve-dist.mjs --port ${PORT} --prefix ${BASE_PATH}`,
    url: `http://localhost:${PORT}${BASE_PATH}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_SITE_URL: 'https://bubbleman3333.github.io/bosai_site/drill/', VITE_CONTACT_EMAIL: 'contact@example.com' },
  },
});
