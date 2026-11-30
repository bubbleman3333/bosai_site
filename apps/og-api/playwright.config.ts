import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 8791);
// プリインストールのブラウザを使う（再インストールしない）。必要なら PW_CHROMIUM_PATH で明示
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [['list']],
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    permissions: ['clipboard-read', 'clipboard-write'],
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { browserName: 'chromium', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: process.env.E2E_SERVER_CMD ?? 'npm start',
    url: `http://localhost:${PORT}/healthz`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { PORT: String(PORT), KV_DRIVER: 'memory', RELAX_LIMITS: '1', ...(process.env.E2E_SERVER_ENV ? JSON.parse(process.env.E2E_SERVER_ENV) : {}) },
  },
});
