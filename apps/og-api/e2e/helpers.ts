import { expect, type Page } from '@playwright/test';

/** ページ内のコンソールエラーと例外を集める */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

export async function noHorizontalScroll(page: Page) {
  // body の overflow-x: hidden で隠れたはみ出しも検出するため、body.scrollWidth も見る
  const overflow = await page.evaluate(
    () => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** デモのプレビューが blob URL で更新されるのを待つ */
export async function waitPreview(page: Page, previous?: string) {
  await page.waitForFunction(
    (prev) => {
      const img = document.querySelector<HTMLImageElement>('#preview');
      return !!img && img.src.startsWith('blob:') && img.src !== prev && img.complete && img.naturalWidth > 0;
    },
    previous ?? null,
    { timeout: 15_000 },
  );
  return page.$eval('#preview', (i) => (i as HTMLImageElement).src);
}
