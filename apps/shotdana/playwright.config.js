// @ts-check
const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({ testDir: 'e2e', timeout: process.env.CI ? 180_000 : 30_000, expect: { timeout: process.env.CI ? 30_000 : 5_000 }, workers: 1, reporter: 'list' });
