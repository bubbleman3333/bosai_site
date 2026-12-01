// E2E 用の小さなテスト画像（文字入りのスクショ風 PNG）を作る。実行: node scripts/make-fixtures.js
const { chromium } = require('playwright');
const path = require('node:path');
const shots = {
  'invoice.png': ['請求書の件', 'お世話になっております。12月分の請求書をお送りします。'],
  'error.png': ['Error: Cannot find module', 'at Object.<anonymous> (index.js:3:1)'],
};
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 520, height: 150 }, deviceScaleFactor: 1 });
  for (const [file, [title, body]] of Object.entries(shots)) {
    await page.setContent(`<body style="margin:0;padding:22px 28px;background:#fff;color:#111;font-family:'WenQuanYi Zen Hei','Noto Sans CJK JP',sans-serif">
      <div style="font-size:30px;font-weight:bold">${title.replace(/</g, '&lt;')}</div>
      <div style="font-size:18px;margin-top:16px">${body.replace(/</g, '&lt;')}</div></body>`);
    await page.screenshot({ path: path.join(__dirname, '..', 'e2e', 'fixtures', file) });
  }
  await browser.close();
})();
