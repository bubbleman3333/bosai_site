# Chijimi（ちぢみ）— 画像の圧縮・リサイズ・変換

写真をドロップするだけで、圧縮・リサイズ・切り抜き・形式変換（HEIC の読み込みも）・EXIF の削除・ZIP でまとめて保存ができる Web ツール。
サーバー不要・ログイン不要。**画像は外部に送信しません**（処理はすべてブラウザ内。Web Worker + OffscreenCanvas、使えない環境はメインスレッド）。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/chijimi/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

## コマンド

```bash
cd apps/chijimi
npm ci
npm run dev           # 開発サーバー
npm test              # 単体テスト（サイズ計算・目標サイズの探索・ファイル名ルール・プリセット・EXIF・dpi・ZIP）
npm run build         # 型チェック + dist/ に出力（ランディング 11 ページ・sitemap.xml・robots.txt・ライセンス文も）
npm run preview       # dist/ を /bosai_site/chijimi/ の下で配信して確認
npm run e2e           # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify        # typecheck → test → build → e2e
npm run gen:assets    # OGP 画像・アイコン（public/*.png）を作り直す（Playwright + 日本語フォント）
npm run gen:fixtures  # E2E 用のテスト画像（e2e/fixtures/）を作り直す（Python + Pillow + pillow-heif）
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/chijimi/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/chijimi/` |
| `VITE_BASE` | 配信パス（Vite の base。ランディングページが別階層にあるので絶対パス） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | フッターの「お問い合わせ」の mailto、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のまま（`src/site.ts`、`terms/`、`privacy/`）。

```bash
cd apps/chijimi && npm ci && VITE_CONTACT_EMAIL=… npm run build
```

## 機能

1. **読み込み**: 複数枚のドラッグ＆ドロップ（ページのどこでも）・貼り付け（Ctrl/⌘+V）・ファイル選択。JPEG / PNG / WebP / GIF（1 枚目）/ BMP / AVIF / **HEIC**。先頭のバイトで形式を判定し、画像でないファイルは読み込まない。EXIF の向き（Orientation）は画像に反映
2. **圧縮**: 画質スライダー（おすすめ 60/75/85/95）、**目標のファイルサイズ**（「200KB 以下」など。二分探索で収まる最高の画質を選び、足りなければ縮小。1KB＝1,000 バイトで計算）、**変換前後の比較**（スライダー・キーボード・「等倍」表示）、削減率。PNG を「元の形式のまま」で書き出すと大きくなる場合は元のファイルを使う（メタデータが無いと確認できたときだけ）
3. **リサイズ**: 長辺・幅・高さ・％・幅と高さ（枠に収める＝縦横比を固定／切り抜いてぴったり／引き伸ばす）・印刷（cm と dpi → px。JPEG の JFIF・PNG の pHYs に dpi を書き込む）。「元より大きくしない」
4. **切り抜き・回転**: 比率（1:1・4:3・3:4・16:9・9:16・3:2・2:3・4:5・1.91:1・自由）、**枠をドラッグ／矢印キーで移動・大きさを変更**、すべての画像に同じ位置を適用。90 度回転・左右／上下反転（選んだ画像だけ、またはすべて）
5. **形式変換**: JPEG / PNG / WebP / AVIF（ブラウザが書き出しに対応しているときだけ選べる。非対応なら案内）。透明→JPEG の背景色（白・黒・グレー・自由）
6. **用途別プリセット**（28 種）: SNS（Instagram 正方形・縦長・ストーリーズ、X 投稿・ヘッダー、アイコン、YouTube サムネイル、LINE）、フリマ・EC（メルカリ、ラクマ、Amazon、ネットショップ）、ブログ（アイキャッチ・OGP、note、本文 WebP、フル HD）、証明写真・印刷（縦 4×横 3cm、パスポート・マイナンバー、運転免許、Web 提出用 450×600、L 判、はがき、A4）、容量（100KB〜2MB 以下）
7. **EXIF（プライバシー）**: 既定で**すべて削除**（画像を描き直すので EXIF・XMP は残らない）。「位置情報だけ消す」「残す」（JPEG のとき。向きは 1 に、サムネイル（IFD1）は外す）。一覧に「位置情報あり」、選んだ画像の位置情報・カメラ・撮影日時を表示
8. **保存**: 1 枚ずつ、または**まとめて ZIP**（無圧縮・UTF-8 ファイル名・依存なしの自前実装）。**ファイル名の一括変更**（`{name}` `{n}` `{w}` `{h}` `{date}` `{fmt}`、連番の開始・桁数、空白→_、小文字、重複は -2）
9. **設定の保存**: 自動保存（localStorage）、名前を付けて 10 個まで、初期状態に戻す
10. **表示・操作**: ダークモード（自動／ライト／ダーク）、スマホ対応、キーボード操作（O・Ctrl+S・J/K・D・R/Shift+R・H・Delete・T・?、タブは矢印キー）
11. **収益化の差し込み口**: 広告枠 `AdSlot`（既定オフ。環境変数で有効化）
12. **SEO**: トップ + 用途別ランディング 11 ページ（`asshuku/`・`resize/`・`jpg-png/`・`webp/`・`heic-jpg/`・`200kb/`・`mercari/`・`shomei-shashin/`・`exif-sakujo/`・`sns-size/`・`blog-gazou/`）を静的生成。各ページに固有の title・description・h1・説明・使い方・FAQ（`FAQPage`）・パンくず（`BreadcrumbList`）、トップは `WebApplication`。canonical・OGP 画像・sitemap.xml・robots.txt。ランディングは用途に合わせたプリセット・タブ・形式で開く

## HEIC と ライセンス

HEIC の読み込みには [libheif-js](https://github.com/catdad-experiments/libheif-js)（libheif の Emscripten 版、**LGPL-3.0**）を npm から同梱しています（外部 CDN は使いません）。
WASM を埋め込んだ版（約 2MB）を別ファイルに分け、HEIC を読み込むときだけ同じサイトから動的に読み込みます。
ライセンス文はビルド時に `dist/licenses/libheif-js-LICENSE.txt` にコピーし、利用規約（第 7 条）からリンクしています。

## 構成

```
src/lib/size.ts       向き・切り抜き枠・出力サイズ・cm⇔px の計算
src/lib/target.ts     目標サイズの探索（二分探索＋縮小）
src/lib/rename.ts     ファイル名のルール・重複の回避
src/lib/presets.ts    用途別プリセット・切り抜きの比率
src/lib/meta.ts       JPEG/PNG/WebP のメタデータ（EXIF の読み取り・削除・書き戻し、dpi）
src/lib/zip.ts        ZIP（STORE）と CRC32
src/lib/format.ts     形式の判定・書き出す形式の決定
src/lib/settings.ts   設定と保存
src/engine/pipeline.ts デコード（HEIC 含む）・描画（切り抜き・縮小・回転・反転）・書き出し
src/engine/core.ts    デコード結果のキャッシュ（設定を変えるたびにデコードしない）
src/engine/worker.ts  Web Worker
src/engine/client.ts  Worker／メインスレッドの切り替え（?engine=main で強制）
src/site.ts           ページの文言（説明・FAQ）と head/フッター/sitemap の生成
src/pages.ts          ランディングページごとの初期設定
vite.config.ts        HTML への差し込み、ランディングページ・sitemap・robots・ライセンス文の書き出し
e2e/                  E2E・axe・SEO・スクリーンショット（e2e/fixtures/ にテスト画像）
docs/                 スクリーンショット（mobile / desktop）
```

## テスト

- 単体（`tests/`）: サイズ計算（全回転・反転での座標変換の検算）、目標サイズの探索、ファイル名ルール、プリセット、設定の検証、形式判定、EXIF（読み取り・位置情報だけ削除・向き・サムネイル）、dpi（JFIF・pHYs と CRC）、ZIP
- E2E（mobile + desktop、`seo`・`a11y`・`screenshots` は mobile のみ）: 実際の画像ファイルで、圧縮（画質・比較）、目標サイズ（200KB・縮小・未達）、リサイズ（各モード・拡大しない）、印刷サイズと dpi、切り抜き（比率・キーボード・ドラッグ・枠の大きさ）と回転・反転（出力の画素で確認）、EXIF の向き、透明 PNG→JPEG の背景色・WebP、PNG の元ファイル再利用、HEIC→JPEG、EXIF の削除・位置情報だけ削除・残す（保存したファイルを解析）、ZIP（中身・名前・EXIF なし）、画像でないファイル・貼り付け・ドロップ、設定の保存、メインスレッド代替、キーボード操作、テーマ、全 12 ページの SEO（JS 無効で FAQ・構造化データ・パンくず）、ランディングの初期設定、sitemap・robots・ライセンス、規約・フッター、**外部通信 0 件・POST 0 件**、axe（ライト/ダーク）
- この環境の Chromium は AVIF の書き出しに非対応のため、AVIF は「選べない＋案内が出る」ことを確認しています
