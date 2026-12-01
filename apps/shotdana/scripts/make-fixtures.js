// E2E 用の小さなテスト画像（文字入りのスクショ風 PNG）を作る。実行: node scripts/make-fixtures.js
const { chromium } = require('playwright');
const path = require('node:path');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const shots = {
  'invoice.png': ['#fff', '請求書の件', ['お世話になっております。12月分の請求書をお送りします。']],
  'error.png': ['#fff', 'Error: Cannot find module', ['at Object.<anonymous> (index.js:3:1)']],
  'chat.png': ['#EAF4EC', '山田さん', ['明日の打ち合わせ、10時からで大丈夫です', '午後3:15 既読']],
  'meeting.png': ['#F3F0FA', '定例ミーティング', ['12月3日 14:00〜15:00 第2会議室']],
  'code.png': ['#1E1E1E', 'function total(items) {', ['  return items.reduce((a, b) => a + b, 0);', '}']],
};
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 520, height: 150 }, deviceScaleFactor: 1 });
  for (const [file, [bg, title, lines]] of Object.entries(shots)) {
    const dark = bg === '#1E1E1E';
    await page.setContent(`<body style="margin:0;padding:20px 28px;background:${bg};color:${dark ? '#D4D4D4' : '#111'};font-family:${dark ? 'monospace' : "'WenQuanYi Zen Hei','Noto Sans CJK JP',sans-serif"}">
      <div style="font-size:28px;font-weight:bold">${esc(title)}</div>
      ${lines.map((l) => `<div style="font-size:18px;margin-top:10px;white-space:pre">${esc(l)}</div>`).join('')}</body>`);
    await page.screenshot({ path: path.join(__dirname, '..', 'e2e', 'fixtures', file) });
  }
  await browser.close();
})();
