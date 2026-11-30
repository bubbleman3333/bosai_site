import { test as base, expect, chromium, type BrowserContext, type Page, type Worker } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const extensionPath = path.join(root, '.output/chrome-mv3');
export const shotsDir = path.join(root, 'test-results/screenshots');

export { expect };

interface Fixtures {
  context: BrowserContext;
  serviceWorker: Worker;
  extensionId: string;
  consoleErrors: string[];
  openPopup: () => Promise<Page>;
  openOptions: (hash?: string) => Promise<Page>;
}

export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: process.env.HEADED ? false : true,
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
      viewport: { width: 800, height: 900 },
    });
    await use(context);
    await context.close();
  },
  serviceWorker: async ({ context }, use) => {
    let [sw] = context.serviceWorkers();
    if (!sw) sw = await context.waitForEvent('serviceworker');
    await use(sw);
  },
  extensionId: async ({ serviceWorker }, use) => {
    await use(new URL(serviceWorker.url()).host);
  },
  // すべてのテストで、拡張のページにコンソールエラーが出ていないことを確認する
  consoleErrors: [
    async ({ context }, use) => {
      const errors: string[] = [];
      context.on('page', (p) => {
        p.on('console', (m) => {
          if (m.type() === 'error') errors.push(`${p.url()}: ${m.text()}`);
        });
        p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`));
      });
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
  openPopup: async ({ context, extensionId, consoleErrors }, use) => {
    void consoleErrors;
    await use(async () => {
      const page = await context.newPage();
      await page.setViewportSize({ width: 380, height: 600 });
      await page.goto(`chrome-extension://${extensionId}/popup.html`);
      await page.getByTestId('price-input').waitFor();
      return page;
    });
  },
  openOptions: async ({ context, extensionId, consoleErrors }, use) => {
    void consoleErrors;
    await use(async (hash = '') => {
      const page = await context.newPage();
      await page.goto(`chrome-extension://${extensionId}/options.html${hash}`);
      await page.getByTestId('dev-pro').waitFor();
      return page;
    });
  },
});


/** 受け入れ条件 3 の入力: メルカリ・3000・仕入れ 1000・送料 210（ネコポス） */
export async function fillBase(page: Page) {
  await page.getByTestId('price-input').fill('3000');
  await page.getByTestId('cost-input').fill('1000');
  await page.getByTestId('shipping-select').selectOption('nekopos');
}

export async function setPro(page: Page, on: boolean) {
  const box = page.getByTestId('dev-pro');
  if ((await box.isChecked()) !== on) await box.click();
  await expect(box).toBeChecked({ checked: on });
}
