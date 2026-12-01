// @ts-check
const { defineConfig } = require('@playwright/test');
// CI（遅いマシン）では待ち時間を長めにする
module.exports = defineConfig({ testDir: 'e2e', timeout: process.env.CI ? 180_000 : 60_000, expect: { timeout: process.env.CI ? 30_000 : 8_000 }, workers: 1, reporter: 'list' });
