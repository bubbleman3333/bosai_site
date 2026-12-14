import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// この実行環境では `playwright install` をしない。入っている Chromium を使う。
// 手元や CI では `npx playwright install --with-deps chromium` で入れたものを使う（executablePath 未指定）。
const executablePath =
  process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

const PORT = 4226;
/** 本番と同じサブパスで配信して確かめる */
export const BASE_PATH = '/bosai_site/nerau/';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}${BASE_PATH}`,
    trace: 'off',
    locale: 'ja-JP',
    contextOptions: { reducedMotion: 'reduce' },
    timezoneId: 'Asia/Tokyo',
    // GPU のない環境でも 3D（WebGL 2）が動くように、ソフトウェア描画を使う
    launchOptions: { ...(executablePath ? { executablePath } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] },
  },
  projects: [
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, testIgnore: /(screenshots|seo|a11y|other-tools|cls|retention)/ },
  ],
  webServer: {
    command: `npm run build && node scripts/serve-dist.mjs --port ${PORT} --prefix ${BASE_PATH}`,
    url: `http://localhost:${PORT}${BASE_PATH}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_SITE_URL: 'https://bubbleman3333.github.io/bosai_site/nerau/', VITE_CONTACT_EMAIL: 'contact@example.com' },
  },
});
