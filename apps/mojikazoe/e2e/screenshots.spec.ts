import { test, type Page } from '@playwright/test';
import { openTab, type } from './helpers.ts';

// スマホ幅（mobile プロジェクト）とデスクトップの両方を docs/ に保存する（desktop プロジェクトでは実行しないので、ここで viewport を変える）
const SAMPLE =
  '　私が大学で力を入れたのは、地域の子ども食堂でのボランティアです。まず最初に取り組んだのは、参加する子どもの数を増やすことでした。毎朝早く起きれる日は、近くの小学校の前の掲示板の前でチラシを配りました。\n　その結果、半年で参加者は約２倍程度に増えました。この経験から、小さな工夫を続けることの大切さを学んだ。貴社でも、お客様の声を聞きながら改善を重ねていきたいです。';

async function prep(page: Page, scheme: 'light' | 'dark' = 'light') {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
  await page.goto('./es-moji-count/');
  await type(page, SAMPLE);
  await page.waitForTimeout(150);
}

const sizes = [
  { name: 'mobile', width: 390, height: 844, scale: 2 },
  { name: 'desktop', width: 1280, height: 860, scale: 1 },
];

for (const s of sizes) {
  test(`スクリーンショット（${s.name}）`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale, locale: 'ja-JP' });
    const page = await ctx.newPage();
    await prep(page);
    await page.screenshot({ path: `docs/${s.name}-target.png`, fullPage: s.name === 'desktop' ? false : false });
    await openTab(page, 'チェック');
    if (s.name === 'mobile') await page.locator('.panel-col').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/${s.name}-check.png` });
    await openTab(page, '原稿用紙');
    if (s.name === 'mobile') await page.locator('.panel-col').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/${s.name}-genkou.png` });
    await prep(page, 'dark');
    await openTab(page, '分析');
    await page.screenshot({ path: `docs/${s.name}-dark-analyze.png` });
    await ctx.close();
  });
}
