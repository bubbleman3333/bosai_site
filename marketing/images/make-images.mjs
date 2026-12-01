// 紹介画像（1200x630 の OGP 風 / 1280x800 のストア用）を、各アプリの docs/ にある実画面から合成する。
// 実行: node marketing/images/make-images.mjs   （リポジトリ直下から。Playwright と日本語フォント IPAGothic が必要）
// 出力: marketing/images/<id>-ogp-1200x630.png, <id>-store-1280x800[-n].png
// 参考: apps/chrome-ext/store/make-assets.mjs
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const A = (p) => path.join(root, 'apps', p);
const b64 = (p) => {
  if (!existsSync(p)) throw new Error('missing: ' + p);
  return 'data:image/png;base64,' + readFileSync(p).toString('base64');
};
const BASE = 'bubbleman3333.github.io/bosai_site';

// shot: [ファイル, 表示幅, 表示高さ, 種類('pc'|'phone'|'win'|'plain')]
const ITEMS = [
  {
    id: 'tools', name: 'Dougubako', kana: 'どうぐばこ', color: '#2F6FDB', bg: ['#EEF4FF', '#D6E4FF'],
    url: `${BASE}/tools/`, icon: null,
    ogp: { title: '無料ツールの<em>入口</em>', body: '文字数・日付・お金・画像・PDF・QR・書類…<br>ブラウザだけで使えるツールをまとめました', shots: [['dougubako/docs/desktop-top.png', 600, 403, 'pc']] },
    store: [{ title: 'ブラウザで使える<br>無料ツールを<em>ひとまとめ</em>', body: 'ログイン不要・入力内容は外部に送らない<br>ツールを、カテゴリと検索で探せます。', shots: [['dougubako/docs/desktop-search.png', 640, 430, 'pc']] }],
  },
  {
    id: 'freelance-docs', name: 'フリーランス取引書類キット', kana: '', color: '#1F7A4D', bg: ['#EFFAF3', '#CFEEDC'],
    url: `${BASE}/freelance-docs/`, icon: 'freelance-docs/public/icon-192.png',
    ogp: { title: '請求書・見積書を<br><em>ブラウザだけ</em>で', body: 'インボイス対応・源泉徴収の自動計算・PDF 保存。<br>入力内容は端末の外に送りません', shots: [['freelance-docs/docs/desktop-editor.png', 600, 403, 'pc']] },
    store: [{ title: '見積から領収まで<br><em>ひとつの道具</em>で', body: '書類 7 種をブラウザで作って PDF に。<br>インボイス・源泉徴収にも対応。', shots: [['freelance-docs/docs/desktop-editor.png', 470, 316, 'pc'], ['freelance-docs/docs/mobile-editor.png', 160, 346, 'phone']] }],
    note: '税務・法律上の助言ではありません',
  },
  {
    id: 'sanyo', name: 'Sanyo', kana: 'さんよう', color: '#C2410C', bg: ['#FFF6EE', '#FFE2C9'],
    url: `${BASE}/sanyo/`, icon: 'sanyo/public/icon-192.png',
    ogp: { title: 'お金の計算を<br><em>ひとつに</em>', body: '消費税・インボイス・手取り・ローン・積立・<br>割引・時給換算・割り勘', shots: [['sanyo/docs/desktop-tedori.png', 600, 422, 'pc']] },
    store: [{ title: '税込・手取り・ローン<br><em>まとめて計算</em>', body: '計算はすべてブラウザの中。<br>入力した金額は外部に送信しません。', shots: [['sanyo/docs/desktop-shohizei.png', 470, 331, 'pc'], ['sanyo/docs/mobile-loan.png', 160, 346, 'phone']] }],
  },
  {
    id: 'hizuke', name: 'Hizuke', kana: 'ひづけ', color: '#7C3AED', bg: ['#F6F1FF', '#E4D8FF'],
    url: `${BASE}/hizuke/`, icon: 'hizuke/public/icon-192.png',
    ogp: { title: '日付の計算、<br><em>全部ここで</em>', body: '日数・何日後・営業日・締め切り・<br>年齢・学年・和暦⇔西暦・祝日', shots: [['hizuke/docs/desktop-nissu.png', 600, 403, 'pc']] },
    store: [{ title: '土日祝を除いた<br><em>営業日</em>もすぐ', body: '日数計算・期限・年齢・和暦を<br>ひとつの画面で。ログイン不要。', shots: [['hizuke/docs/desktop-kigen.png', 470, 316, 'pc'], ['hizuke/docs/mobile-nenrei.png', 160, 346, 'phone']] }],
  },
  {
    id: 'mojikazoe', name: 'Mojikazoe', kana: 'もじかぞえ', color: '#0E7490', bg: ['#EEFAFD', '#CDEFF7'],
    url: `${BASE}/mojikazoe/`, icon: 'mojikazoe/public/icon-192.png',
    ogp: { title: '文字数カウント＆<br><em>文章チェック</em>', body: '原稿用紙の枚数・X の残り文字数・<br>ら抜き言葉や重複表現のチェック', shots: [['mojikazoe/docs/desktop-check.png', 600, 403, 'pc']] },
    store: [{ title: '貼るだけで<br><em>文字数</em>がわかる', body: 'ES・レポート・SNS の上限に合わせて<br>残り文字数を表示。文章は外部に送りません。', shots: [['mojikazoe/docs/desktop-target.png', 470, 316, 'pc'], ['mojikazoe/docs/mobile-genkou.png', 160, 346, 'phone']] }],
  },
  {
    id: 'chijimi', name: 'Chijimi', kana: 'ちぢみ', color: '#DB2777', bg: ['#FFF0F6', '#FFD6E7'],
    url: `${BASE}/chijimi/`, icon: 'chijimi/public/icon-192.png',
    ogp: { title: '画像の圧縮・変換を<br><em>ブラウザだけ</em>で', body: 'リサイズ・JPG/PNG/WebP・HEIC 読み込み・<br>EXIF 削除。画像は外部に送信しません', shots: [['chijimi/docs/desktop-compress.png', 600, 403, 'pc']] },
    store: [{ title: '写真を<br><em>ドロップするだけ</em>', body: '圧縮・切り抜き・形式変換・位置情報の削除。<br>まとめて ZIP で保存。', shots: [['chijimi/docs/desktop-mercari-crop.png', 470, 316, 'pc'], ['chijimi/docs/mobile-compress.png', 160, 346, 'phone']] }],
  },
  {
    id: 'qrin', name: 'Qrin', kana: 'きゅーりん', color: '#15803D', bg: ['#F0FBF2', '#D3F2DA'],
    url: `${BASE}/qrin/`, icon: 'qrin/public/icon-192.png',
    ogp: { title: 'QR コードを<br><em>作る・読む</em>', body: 'URL・Wi-Fi・名刺・LINE・地図。<br>ロゴ入り・一括作成・印刷用 PDF も', shots: [['qrin/docs/desktop-create.png', 600, 422, 'pc']] },
    store: [{ title: 'ロゴ入り QR も<br><em>一括作成</em>も', body: 'PNG・SVG・PDF で保存。画像やカメラからの<br>読み取りも。データは外部に送りません。', shots: [['qrin/docs/desktop-batch.png', 470, 331, 'pc'], ['qrin/docs/mobile-read.png', 160, 346, 'phone']] }],
  },
  {
    id: 'tojiru', name: 'Tojiru', kana: 'とじる', color: '#B91C1C', bg: ['#FFF2F2', '#FFD9D9'],
    url: `${BASE}/tojiru/`, icon: 'tojiru/public/icon-192.png',
    ogp: { title: 'PDF の結合・分割を<br><em>ブラウザだけ</em>で', body: 'ページの削除・回転・並べ替え・抽出・<br>画像⇔PDF。ファイルは外部に送りません', shots: [['tojiru/docs/desktop-merge.png', 600, 403, 'pc']] },
    store: [{ title: 'ページを<br><em>並べて、とじる</em>', body: 'サムネイルを見ながら結合・分割。<br>ページ番号・透かし・軽量化も。', shots: [['tojiru/docs/desktop-split.png', 470, 316, 'pc'], ['tojiru/docs/mobile-merge.png', 160, 346, 'phone']] }],
  },
  {
    id: 'tatekae', name: 'Tatekae', kana: 'たてかえ', color: '#0369A1', bg: ['#EFF7FD', '#D2E9F9'],
    url: `${BASE}/tatekae/`, icon: 'tatekae/public/icon-192.png',
    ogp: { title: '立替の精算を<br><em>最少の送金</em>で', body: '旅行・飲み会・同居の「誰が誰にいくら」。<br>ログイン不要・URL で共有', shots: [['tatekae/docs/screenshot-settle.png', 230, 498, 'phone'], ['tatekae/docs/screenshot-top.png', 230, 498, 'phone']] },
    store: [{ title: '誰が誰にいくら？<br><em>一発で精算</em>', body: '均等・金額指定・比率指定に対応。<br>結果は URL や画像で LINE に共有。', shots: [['tatekae/docs/screenshot-records.png', 250, 541, 'phone'], ['tatekae/docs/screenshot-settle.png', 250, 541, 'phone']] }],
  },
  {
    id: 'inbound-signs', name: '多言語掲示物メーカー', kana: '', color: '#B45309', bg: ['#FFF8EB', '#FDE7C0'],
    url: `${BASE}/inbound-signs/`, icon: 'inbound-signs/public/icon-192.png',
    ogp: { title: '貼り紙とメニューを<br><em>7 言語</em>で', body: '「土足厳禁」「現金のみ」などの貼り紙と<br>アレルゲン表示付きメニュー', shots: [['inbound-signs/public/og.png', 560, 294, 'plain']] },
    store: [{ title: '飲食店・宿・小売店の<br><em>多言語対応</em>に', body: '日本語・英語・簡体字・繁体字・韓国語・<br>タイ語・ベトナム語。翻訳 API なしの定型文。', shots: [['inbound-signs/public/og.png', 600, 315, 'plain']] }],
  },
  {
    id: 'shindan', name: '推し活いきもの診断', kana: '', color: '#9333EA', bg: ['#FAF2FF', '#EBD5FF'],
    url: `${BASE}/shindan/`, icon: null,
    ogp: { title: 'あなたの推し方、<br><em>いきもの</em>に例えると？', body: '12 問・約 1 分・全 12 タイプ。<br>相性診断も', shots: [['shindan/public/og/default.png', 560, 294, 'plain']] },
    store: [{ title: '推し方を<br><em>12 タイプ</em>で診断', body: '通う・叫ぶ・掘る・積む の配合から<br>あなたのいきものタイプを判定。', shots: [['shindan/public/og/go-dig.png', 600, 315, 'plain']] }],
  },
  {
    id: 'hikidashi', name: 'Hikidashi', kana: 'ひきだし', color: '#4F46E5', bg: ['#F1F2FF', '#DCDDFF'],
    url: 'github.com/bubbleman3333/bosai_site/releases', icon: 'hikidashi/build/icon.png', desktop: true,
    ogp: { title: 'コピー履歴と定型文を<br><em>Ctrl+Shift+V</em> で', body: '過去にコピーした文字・画像や<br>変数入りの定型文をそのまま貼り付け', shots: [['hikidashi/docs/screenshot-history.png', 336, 420, 'win']] },
    store: [
      { title: 'さっきコピーしたもの、<br><em>すぐ出てくる</em>', body: 'どのアプリからでもショートカットで呼び出し、<br>選んで Enter で前のアプリに貼り付け。', shots: [['hikidashi/docs/screenshot-history.png', 448, 560, 'win']] },
      { title: '{日付} {連番} 入りの<br><em>定型文</em>', body: 'メールの挨拶や報告のひな形を<br>変数入りで登録。毎回の手入力を減らします。', shots: [['hikidashi/docs/screenshot-templates-list.png', 448, 560, 'win']] },
      { title: '全角半角・大文字小文字を<br><em>変換して貼る</em>', body: 'データはパソコンの中だけに保存。<br>Windows・Mac・Linux 対応。', shots: [['hikidashi/docs/screenshot-transform.png', 448, 560, 'win']] },
    ],
  },
  {
    id: 'shotdana', name: 'Shotdana', kana: 'スクショ棚', color: '#0F766E', bg: ['#EEFBF9', '#CCF1EB'],
    url: 'github.com/bubbleman3333/bosai_site/releases', icon: 'shotdana/build/icon.png', desktop: true,
    ogp: { title: 'スクショだらけの<br>デスクトップを<em>自動整理</em>', body: '画像の文字を読んで名前とタグを付け、<br>年/月のフォルダへ。いつでも元に戻せる', shots: [['shotdana/docs/screenshot-shelf.png', 600, 375, 'pc']] },
    store: [
      { title: 'スクショに<br><em>わかる名前</em>を', body: '画像の中の文字を読み取って<br>2026-12-01_1405_請求書の件.png のように。', shots: [['shotdana/docs/screenshot-shelf.png', 640, 400, 'pc']] },
      { title: '文字で<br><em>スクショを検索</em>', body: '画像の中の言葉やタグで探せます。<br>OCR はパソコンの中で実行。', shots: [['shotdana/docs/screenshot-search.png', 640, 400, 'pc']] },
      { title: 'どの操作も<br><em>元に戻せる</em>', body: '移動・名前の変更は履歴に残り、<br>ワンクリックで元どおり。', shots: [['shotdana/docs/screenshot-history.png', 640, 400, 'pc']] },
    ],
  },
  {
    id: 'komado', name: 'Komado', kana: 'こまど', color: '#C2410C', bg: ['#FFF5EE', '#FFDFC8'],
    url: 'github.com/bubbleman3333/bosai_site/releases', icon: 'komado/build/icon.png', desktop: true,
    ogp: { title: '画面の隅の<em>小窓</em>で<br>集中タイマー', body: 'ポモドーロしながら<br>何にどれだけ時間を使ったかを自動で記録', shots: [['komado/docs/screenshot-timer.png', 560, 400, 'win']] },
    store: [
      { title: 'いつも手前に<br><em>小さな丸い窓</em>', body: 'クリックで開始・一時停止。<br>大きさと透明度は自由に。', shots: [['komado/docs/screenshot-timer.png', 616, 440, 'win']] },
      { title: '作業時間を<br><em>自動で集計</em>', body: 'プロジェクト・タスクごとの時間を<br>グラフで振り返り。', shots: [['komado/docs/screenshot-stats.png', 616, 440, 'win']] },
      { title: '休憩も<br><em>しっかり</em>', body: '雨・カフェ・ホワイトノイズを内蔵。<br>データはパソコンの中だけに保存。', shots: [['komado/docs/screenshot-break.png', 616, 440, 'win']] },
    ],
  },
  {
    id: 'tedori', name: 'Tedori', kana: 'てどり', color: '#0B7C7C', bg: ['#F3FBFA', '#CDEFED'],
    url: 'Chrome 拡張機能', icon: 'chrome-ext/public/icon/128.png',
    ogp: { title: 'フリマの手取りを<br><em>1 クリック</em>で', body: '手数料と送料を引いた手取り・利益・利益率。<br>Chrome のツールバーから', shots: [['chrome-ext/docs/screenshots/popup-calc-mercari.png', 300, 474, 'plain']] },
    store: [],
    note: '各フリマサービスとは関係のない非公式ツールです',
  },
];

const css = (it) => `
*{box-sizing:border-box;margin:0}
body{font-family:"IPAPGothic","IPAGothic","Noto Sans JP",sans-serif;background:linear-gradient(135deg,${it.bg[0]} 0%,${it.bg[1]} 100%);color:#1E293B;overflow:hidden}
.wrap{position:relative;display:flex;align-items:center;height:100%}
.copy{flex:1;min-width:420px}
.brand{display:flex;align-items:center;gap:14px;font-weight:700;color:${it.color}}
.brand img{border-radius:12px;background:#fff}
.brand .kana{font-weight:400;color:#64748B}
h1{line-height:1.32;font-weight:700;letter-spacing:.01em}
h1 em{font-style:normal;color:${it.color}}
p{line-height:1.6;color:#475569}
.url{position:absolute;font-weight:700;color:${it.color};letter-spacing:.01em}
.badges{display:flex;gap:10px;flex-wrap:wrap}
.badge{background:#fff;color:${it.color};border:2px solid ${it.color};border-radius:999px;padding:4px 14px;font-weight:700}
.note{position:absolute;color:#64748B}
.shots{flex:none;display:flex;gap:22px;align-items:flex-end}
.f{overflow:hidden;background:#fff;box-shadow:0 18px 48px rgba(15,23,42,.22)}
.f img{display:block;width:100%}
.pc{border-radius:10px;border:1px solid rgba(15,23,42,.12)}
.pc .bar,.win .bar{height:22px;background:#E2E8F0;display:flex;gap:6px;align-items:center;padding-left:10px}
.pc .bar i,.win .bar i{width:9px;height:9px;border-radius:50%;background:#CBD5E1;display:block}
.win{border-radius:12px;border:1px solid rgba(15,23,42,.12)}
.phone{border-radius:26px;border:8px solid #0F172A}
.plain{border-radius:14px}
`;

function frames(shots) {
  return shots.map(([f, w, h, kind]) => {
    const bar = kind === 'pc' || kind === 'win' ? '<div class="bar"><i></i><i></i><i></i></div>' : '';
    const ih = bar ? h - 22 : h;
    return `<div class="f ${kind}" style="width:${w}px;height:${h}px">${bar}<div style="height:${ih}px;overflow:hidden"><img src="${b64(A(f))}"></div></div>`;
  }).join('');
}

function brand(it, size) {
  const ic = it.icon ? `<img src="${b64(A(it.icon))}" style="width:${size + 18}px;height:${size + 18}px">` : '';
  const kana = it.kana ? `<span class="kana" style="font-size:${size * 0.7}px">（${it.kana}）</span>` : '';
  const fs = it.name.length > 8 ? Math.round(size * 0.8) : size;
  return `<div class="brand" style="font-size:${fs}px">${ic}<span>${it.name}</span>${kana}</div>`;
}

function badges(it, fs) {
  const b = it.desktop ? ['無料で使える', 'Windows・Mac・Linux'] : it.id === 'tedori' ? ['Chrome 拡張'] : ['無料', 'ログイン不要', 'ブラウザだけ'];
  return `<div class="badges" style="margin-top:22px">${b.map((x) => `<span class="badge" style="font-size:${fs}px">${x}</span>`).join('')}</div>`;
}

function ogpHtml(it) {
  const o = it.ogp;
  return `<style>${css(it)}</style><div class="wrap" style="width:1200px;height:630px;padding:0 56px 0 64px;gap:40px">
  <div class="copy">${brand(it, 30)}<h1 style="font-size:52px;margin-top:26px">${o.title}</h1><p style="font-size:23px;margin-top:20px">${o.body}</p>${badges(it, 18)}</div>
  <div class="shots">${frames(o.shots)}</div>
  <div class="url" style="left:64px;bottom:30px;font-size:19px">${it.url}</div>
  ${it.note ? `<div class="note" style="right:40px;bottom:12px;font-size:14px">${it.note}</div>` : ''}</div>`;
}

function storeHtml(it, s) {
  return `<style>${css(it)}</style><div class="wrap" style="width:1280px;height:800px;padding:0 72px 0 88px;gap:48px">
  <div class="copy">${brand(it, 32)}<h1 style="font-size:50px;margin-top:30px">${s.title}</h1><p style="font-size:20px;margin-top:24px">${s.body}</p>${badges(it, 19)}</div>
  <div class="shots">${frames(s.shots)}</div>
  <div class="url" style="left:88px;bottom:36px;font-size:20px">${it.url}</div>
  ${it.note ? `<div class="note" style="right:40px;bottom:14px;font-size:15px">${it.note}</div>` : ''}</div>`;
}

// 全ツールの 1 枚（1200x630）
function allHtml() {
  const it = { color: '#2F6FDB', bg: ['#F8FAFC', '#E2E8F0'] };
  const cards = ITEMS.filter((x) => x.id !== 'tools').map((x) => `<div style="display:flex;align-items:center;gap:10px;background:#fff;border-radius:12px;padding:7px 12px;border-left:6px solid ${x.color};box-shadow:0 4px 14px rgba(15,23,42,.08)">
    ${x.icon ? `<img src="${b64(A(x.icon))}" style="width:36px;height:36px;border-radius:8px">` : `<div style="width:36px;height:36px;border-radius:8px;background:${x.color}"></div>`}
    <div style="min-width:0;flex:1"><div style="font-size:17px;font-weight:700;color:${x.color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${x.name}</div><div style="font-size:13px;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${x.ogp.title.replace(/<[^>]+>/g, '')}</div></div></div>`).join('');
  return `<style>${css(it)}</style><div style="width:1200px;height:630px;padding:44px 56px">
  <h1 style="font-size:44px">ブラウザとパソコンの<em>ちいさな道具箱</em></h1>
  <p style="font-size:21px;margin-top:10px">無料・ログイン不要。入力内容や画像は外部に送らない作りのツール集です</p>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:22px">${cards}</div>
  <div class="url" style="left:56px;bottom:26px;font-size:21px">${BASE}/tools/</div></div>`;
}

const only = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
const out = [];
for (const it of ITEMS) {
  if (only && it.id !== only) continue;
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(ogpHtml(it));
  await page.waitForTimeout(150);
  const f1 = `${it.id}-ogp-1200x630.png`;
  await page.screenshot({ path: path.join(here, f1) });
  out.push(f1);
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [i, s] of it.store.entries()) {
    await page.setContent(storeHtml(it, s));
    await page.waitForTimeout(150);
    const f = `${it.id}-store-1280x800${it.store.length > 1 ? '-' + (i + 1) : ''}.png`;
    await page.screenshot({ path: path.join(here, f) });
    out.push(f);
  }
}
if (!only) {
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(allHtml());
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(here, 'all-tools-1200x630.png') });
  out.push('all-tools-1200x630.png');
}
await browser.close();
console.log(out.join('\n'));
