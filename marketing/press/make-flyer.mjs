// ツールの入口を紹介する 1 枚もの（A4 縦）を HTML と PDF で書き出す。
// 実行: node marketing/press/make-flyer.mjs  （リポジトリ直下から。Playwright と日本語フォント IPAGothic が必要）
// 出力: marketing/press/flyer.html（画像は相対パス）と marketing/press/flyer.pdf
// QR コード（qr-tools.svg）は https://bubbleman3333.github.io/bosai_site/tools/ を指す。作り直すときは qrcode-generator で。
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }

const here = path.dirname(fileURLToPath(import.meta.url));
const icon = (p) => `../../apps/${p}`;

const WEB = [
  ['freelance-docs/public/icon-192.png', 'フリーランス取引書類キット', '見積書・請求書（インボイス）・領収書を作って PDF に。源泉徴収も自動計算'],
  ['sanyo/public/icon-192.png', 'Sanyo（さんよう）', '税込⇔税抜、給与の手取り、ローン、積立、割引、割り勘'],
  ['hizuke/public/icon-192.png', 'Hizuke（ひづけ）', '日数、営業日（土日祝を除く）、締め切り、年齢、和暦⇔西暦'],
  ['mojikazoe/public/icon-192.png', 'Mojikazoe（もじかぞえ）', '文字数・原稿用紙の枚数、ら抜き言葉などの文章チェック'],
  ['chijimi/public/icon-192.png', 'Chijimi（ちぢみ）', '画像を 200KB 以下に、HEIC→JPG、位置情報の削除'],
  ['tojiru/public/icon-192.png', 'Tojiru（とじる）', 'PDF の結合・分割・回転・並べ替え・軽量化'],
  ['qrin/public/icon-192.png', 'Qrin（きゅーりん）', 'URL・Wi-Fi・名刺の QR コードを作る・読む'],
  ['tatekae/public/icon-192.png', 'Tatekae（たてかえ）', '旅行・飲み会の立替を、送金回数が最少になるよう精算'],
  ['inbound-signs/public/icon-192.png', '多言語掲示物メーカー', '貼り紙とアレルゲン表示のメニューを 7 言語で'],
];
const DESK = [
  ['hikidashi/build/icon.png', 'Hikidashi', 'Ctrl+Shift+V でコピー履歴と定型文'],
  ['shotdana/build/icon.png', 'Shotdana', 'スクショに名前とタグを付けて自動整理'],
  ['komado/build/icon.png', 'Komado', '画面の隅の小窓で集中タイマー'],
];

const row = ([ic, name, desc]) => `<li><img src="${icon(ic)}" alt=""><div><b>${name}</b><span>${desc}</span></div></li>`;

const html = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>どうぐばこ — 無料ツールの入口</title>
<style>
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"IPAPGothic","IPAGothic","Noto Sans JP",sans-serif;color:#1E293B;background:#fff}
.page{width:210mm;height:297mm;padding:14mm 14mm 12mm;display:flex;flex-direction:column}
header{border-bottom:3px solid #2F6FDB;padding-bottom:6mm}
.kicker{font-size:11pt;color:#2F6FDB;font-weight:700;letter-spacing:.05em}
h1{font-size:28pt;line-height:1.25;margin-top:2mm}
h1 em{font-style:normal;color:#2F6FDB}
.lead{font-size:11.5pt;line-height:1.7;margin-top:3mm;color:#334155}
.points{display:flex;gap:3mm;margin-top:4mm}
.points span{flex:1;text-align:center;background:#EEF4FF;color:#1E40AF;border-radius:3mm;padding:2.2mm 0;font-size:11pt;font-weight:700}
h2{font-size:13pt;margin:6mm 0 3mm;color:#2F6FDB}
ul{list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:2.6mm 5mm}
li{display:flex;gap:3mm;align-items:center}
li img{width:11mm;height:11mm;border-radius:2.5mm;flex:none}
li b{display:block;font-size:10.5pt}
li span{display:block;font-size:8.8pt;color:#475569;line-height:1.45}
.desk ul{grid-template-columns:1fr 1fr 1fr}
.foot{margin-top:auto;display:flex;gap:6mm;align-items:center;border-top:1px solid #CBD5E1;padding-top:5mm}
.foot img{width:34mm;height:34mm}
.foot .url{font-size:13pt;font-weight:700;color:#2F6FDB;word-break:break-all}
.foot p{font-size:9.5pt;line-height:1.65;color:#334155;margin-top:2mm}
.note{font-size:7.8pt;color:#64748B;margin-top:3mm;line-height:1.5}
</style></head><body><div class="page">
<header>
  <div class="kicker">無料・登録不要のツール集</div>
  <h1>仕事と暮らしの「ちょっとした作業」を<br><em>ブラウザだけで</em>片づける道具箱</h1>
  <p class="lead">請求書づくり、税込・手取り・日付の計算、画像の圧縮、PDF の結合、QR コード、文字数のカウント。<br>入力した内容やファイルは外部のサーバーに送らず、あなたの端末の中だけで処理します。</p>
  <div class="points"><span>無料</span><span>登録不要</span><span>データを外に送らない</span><span>スマホでも使える</span></div>
</header>
<section><h2>ブラウザで使うツール</h2><ul>${WEB.map(row).join('')}</ul></section>
<section class="desk"><h2>パソコン用アプリ（Windows・Mac・Linux）</h2><ul>${DESK.map(row).join('')}</ul></section>
<section><h2>「やり方」の記事も 37 本</h2><p class="lead" style="margin-top:0">営業日の数え方、源泉徴収の計算、消費税の端数処理、ES の文字数の目安など。<br>bubbleman3333.github.io/bosai_site/guide/</p></section>
<div class="foot">
  <img src="qr-tools.svg" alt="入口の QR コード">
  <div>
    <div class="url">bubbleman3333.github.io/bosai_site/tools/</div>
    <p>入口のページで「pdf」「税込」「和暦」「qr」のように入れると、<br>目的のページに直接移動できます。ブックマークしておくと便利です。</p>
    <p class="note">計算結果は目安であり、税務・法律上の助言ではありません。デスクトップアプリは署名なしの試作版のため、初回起動時に OS の確認画面が表示されます。各社のサービス名は用途の説明のために記載しており、各社とは関係のない非公式ツールです。</p>
  </div>
</div>
</div></body></html>`;

writeFileSync(path.join(here, 'flyer.html'), html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(path.join(here, 'flyer.html')).href);
await page.waitForTimeout(300);
await page.pdf({ path: path.join(here, 'flyer.pdf'), format: 'A4', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
await page.setViewportSize({ width: 794, height: 1123 });
await page.screenshot({ path: path.join(here, 'flyer-preview.png') });
await browser.close();
console.log('flyer.html / flyer.pdf / flyer-preview.png');
