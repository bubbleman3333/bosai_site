// ストア掲載用画像（1280x800 スクリーンショット、440x280 小プロモタイル）を
// docs/screenshots/ の実画面から合成する。実行: node store/make-assets.mjs
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(here, '..', 'docs', 'screenshots');
const icon = path.join(here, '..', 'public', 'icon', '128.png');
const b64 = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64');

const css = `
*{box-sizing:border-box;margin:0}
body{font-family:"IPAPGothic","Noto Sans JP",sans-serif;background:linear-gradient(135deg,#F3FBFA 0%,#CDEFED 100%);color:#12383A}
.wrap{width:1280px;height:800px;display:flex;align-items:center;gap:64px;padding:0 96px}
.copy{flex:1}
.copy h1{font-size:52px;line-height:1.3;font-weight:700;letter-spacing:.02em}
.copy h1 em{font-style:normal;color:#0B7C7C}
.copy p{margin-top:24px;font-size:26px;line-height:1.6;color:#5B7A7C}
.brand{display:flex;align-items:center;gap:14px;margin-bottom:28px;font-size:28px;font-weight:700;color:#0B7C7C}
.brand img{width:56px;height:56px}
.shot{flex:none;display:flex;gap:24px}
.shot img{border-radius:12px;box-shadow:0 12px 40px rgba(15,163,163,.25);background:#fff}
.note{position:absolute;bottom:22px;right:32px;font-size:16px;color:#5B7A7C}
`;

const slides = [
  { file: 'screenshot-1.png', title: '売れたら、<em>いくら残る？</em><br>1クリックで手取り計算', body: '販売価格・仕入れ値・送料を入れるだけ。<br>手数料を引いた手取り・利益・利益率が<br>入力のたびに出ます。', imgs: [['popup-calc-mercari.png', 380, 600]] },
  { file: 'screenshot-2.png', title: '<em>赤字</em>は<br>ひと目でわかる', body: '利益がマイナスになる値付けは、<br>色と文字で知らせます。<br>値下げ前のチェックに。', imgs: [['popup-loss.png', 380, 600]] },
  { file: 'screenshot-3.png', title: 'ページ上の金額を<br><em>右クリック</em>で計算', body: '商品ページの「¥12,800」を選んで右クリック。<br>その金額が入った状態で開きます。', imgs: [['popup-from-selection.png', 380, 600]] },
  { file: 'screenshot-4.png', title: 'メルカリ・ラクマ・<br>Yahoo!フリマに<em>対応</em>', body: '出品先を切り替えるだけ。<br>料率・端数処理・送料プリセットは<br>設定画面で自由に変えられます。', imgs: [['options.png', 520, 680, 'top']] },
  { file: 'screenshot-5.png', title: '履歴を保存して<br><em>あとで見返す</em>', body: '計算結果を保存・復元・削除。<br>データはこのブラウザの中だけに保存され、<br>外部には送信しません。', imgs: [['popup-history-limit.png', 380, 680, 'top']] },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
for (const s of slides) {
  const imgs = s.imgs.map(([f, w, h, pos]) =>
    `<div style="width:${w}px;height:${h}px;overflow:hidden;border-radius:12px;box-shadow:0 12px 40px rgba(15,163,163,.25)"><img src="${b64(path.join(shots, f))}" style="width:${w}px;display:block;${pos === 'top' ? '' : ''}"></div>`).join('');
  await page.setContent(`<style>${css}</style><div class="wrap"><div class="copy"><div class="brand"><img src="${b64(icon)}">Tedori</div><h1>${s.title}</h1><p>${s.body}</p></div><div class="shot">${imgs}</div></div><div class="note">各フリマサービスとは関係のない非公式ツールです</div>`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(here, 'assets', s.file) });
}
await page.setViewportSize({ width: 440, height: 280 });
await page.setContent(`<style>${css}
.tile{width:440px;height:280px;display:flex;flex-direction:column;justify-content:center;padding:0 36px;background:linear-gradient(135deg,#0FA3A3,#0B7C7C);color:#fff}
.tile .t{display:flex;align-items:center;gap:12px;font-size:30px;font-weight:700}
.tile img{width:52px;height:52px;background:#fff;border-radius:12px;padding:4px}
.tile p{margin-top:18px;font-size:22px;line-height:1.5}
</style><div class="tile"><div class="t"><img src="${b64(icon)}">Tedori</div><p>フリマの手取り・利益を<br>1クリックで計算</p></div>`);
await page.screenshot({ path: path.join(here, 'assets', 'promo-small-440x280.png') });
await browser.close();
console.log('done');
