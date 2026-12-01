# Tojiru（とじる）— PDF の結合・分割・ページ編集

PDF をドロップすると全ページがサムネイルで並び、結合・分割・ページの削除／回転／複製／並べ替え・抽出、画像⇔PDF の変換、ページ番号・透かし・メタデータの編集・軽量化までできる Web ツール。
サーバー不要・ログイン不要。**ファイルは外部に送信しません**（処理はすべてブラウザ内。PDF の組み立ては Web Worker、描画は pdf.js の Worker）。

- 技術: Vite + TypeScript（strict）+ Preact、pdf-lib（組み立て）、pdf.js（描画）、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/tojiru/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

![デスクトップ](docs/desktop-merge.png)

## コマンド

```bash
cd apps/tojiru
npm ci
npm run dev           # 開発サーバー
npm test              # 単体テスト（ページ範囲の解析・並べ替えと履歴・分割の計画・用紙サイズと配置・回転ページの座標・ページ番号・ZIP・設定・種類の判定）
npm run build         # 型チェック + dist/ に出力（ランディング 11 ページ・sitemap.xml・robots.txt・pdf.js の補助ファイル・ライセンス文も）
npm run preview       # dist/ を /bosai_site/tojiru/ の下で配信して確認
npm run e2e           # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify        # typecheck → test → build → e2e
npm run gen:assets    # OGP 画像・アイコン（public/*.png）を作り直す（Playwright + 日本語フォント）
npm run gen:fixtures  # E2E 用のテスト PDF・画像（e2e/fixtures/）を作り直す（Python + pypdf + Pillow）
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/tojiru/` に置いてください（`.mjs`・`.wasm`・`.bcmap` も配信されること）。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/tojiru/` |
| `VITE_BASE` | 配信パス（Vite の base。ランディングページが別階層にあるので絶対パス） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | フッターの「お問い合わせ」の mailto、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のまま（`src/site.ts`、`terms/`、`privacy/`）。

```bash
cd apps/tojiru && npm ci && VITE_CONTACT_EMAIL=… npm run build
```

## 機能

1. **読み込み**: PDF・画像（JPEG / PNG / WebP / GIF / BMP）を複数まとめてドラッグ＆ドロップ（ページのどこでも）・ファイル選択。先頭のバイトで種類を判定し、それ以外は読み込まない。全ページのサムネイル（pdf.js・Worker で描画、見えているものから順に）。80MB を超えるファイル・1,500 ページを超えると注意を表示
2. **結合**: ファイルの順番をドラッグ／↑↓／「名前順」で、ページの順番をサムネイルのドラッグ（複数選んでまとめて移動も）で並べ替え。ファイルごとに「使うページ」を「1-3,5」「5-1」（逆順）「8-」で指定（全角数字・読点・波ダッシュも可）。PDF と画像を混ぜて 1 つに
3. **分割**: ◯ページごと・1 ページずつ・範囲ごと（「1-3,4-6,7-」）・しおり（目次）ごと（見出しをファイル名に）・一覧のハサミで区切る。結果の一覧を先に表示し、ZIP（UTF-8 のファイル名）で保存
4. **ページ編集**: 削除・回転（1 ページ／選んだページ／全ページ）・複製・空白ページの挿入（前のページと同じ大きさ）・抽出・元に戻す／やり直す（100 回まで）
5. **画像→PDF**: 用紙（A4・A3・A5・B4・B5（JIS）・レター・リーガル・はがき・L 判・画像と同じ大きさ）、向き（自動・縦・横）、余白、1 枚に 1/2/4/6/9 枚、間隔。JPEG・PNG はそのまま埋めこむ（劣化なし）。EXIF の向きは画素に反映
6. **PDF→画像**: PNG / JPEG（画質）、72〜300dpi、全ページ／選んだページ、ZIP。回転を反映。大きすぎるページは 4,000 万画素までに抑える
7. **ページ番号**: 位置 6 か所・書式 6 種（`1`・`1 / 10`・`- 1 -`・`(1)`・`p. 1`・`Page 1`）・開始番号・大きさ・端からの距離・表紙を除く（表紙を数える／数えない）。回転したページにも見た目の向きで入る。サムネイルに位置の目安
8. **透かし**: 日本語も可（「社外秘」「コピー禁止」などのボタン）、大きさ・角度・色・濃さ・タイル。ページに収まるよう自動で縮小。回転したページにも見た目どおり
9. **情報・軽量化**: タイトル・作成者・件名・キーワードの編集（最初の PDF から引き継ぎ）、「情報をすべて削除」（Info 辞書を作らない）。軽量化（弱・中・強）は PDF 内の画像（JPEG・8bit の RGB/グレーの Flate）を JPEG で再圧縮・縮小。CMYK・マスク・Decode 付きなど色が変わるおそれのある画像は触らない。前後のサイズと削減率を表示し、**圧縮し直せる画像が無い／小さくならないときは「効果がありませんでした」と表示して保存しない**（「それでも保存する」も可）
10. **パスワード付き PDF**: 「パスワードを入れて開く」まで。表示と PDF→画像 だけ使え、結合・分割などの保存には含めない（保護の解除・回避はしない）。編集の制限だけがかかった PDF は表示のみ。パスワードは保存・送信しない
11. **快適さ**: 進み具合（バー・％）、ダークモード（自動／ライト／ダーク）、スマホ対応（ページのつまみでドラッグ）、キーボード操作（O・Ctrl+S・矢印・Space・Shift+クリック・Ctrl+A・Esc・Alt+←→・R/L・D・B・Delete・E・Ctrl+Z/Ctrl+Shift+Z・?、タブは矢印キー）、設定の保存（localStorage、初期化ボタン。ランディングページが用途に合わせて変えた設定は保存しない）、Worker が使えないときはメインスレッド（`?engine=main` で強制）
12. **収益化の差し込み口**: 広告枠 `AdSlot`（既定オフ。環境変数で有効化。ファイルの中身には触れない）
13. **SEO**: トップ + 用途別ランディング 11 ページ（`ketsugou/`・`bunkatsu/`・`page-sakujo/`・`kaiten/`・`narabekae/`・`chuushutsu/`・`gazou-pdf/`・`pdf-gazou/`・`page-bangou/`・`sukashi/`・`keiryouka/`）を静的生成。各ページに固有の title・description・h1・説明・使い方・FAQ（`FAQPage`）・パンくず（`BreadcrumbList`）、トップは `WebApplication`。canonical・OGP 画像・sitemap.xml・robots.txt。ランディングは用途に合わせたタブ・設定で開く

## 同梱ライブラリとライセンス

すべて npm から同梱し、同じサイトから配信します（外部 CDN は使いません）。ビルド時にライセンス文を `dist/licenses/` にコピーし、利用規約（第 7 条）からリンクしています。

| ライブラリ | 用途 | ライセンス |
|---|---|---|
| [pdf-lib](https://github.com/Hopding/pdf-lib) 1.17 | PDF の組み立て（コピー・回転・空白・画像の埋めこみ・番号・透かし・メタデータ・再圧縮） | MIT |
| ├ pako / @pdf-lib/standard-fonts / @pdf-lib/upng / tslib | pdf-lib の依存 | MIT・Zlib / MIT / MIT / 0BSD |
| [pdfjs-dist](https://github.com/mozilla/pdf.js)（PDF.js）6.5 | サムネイル・PDF→画像・しおりの読み取り・パスワード付き PDF の表示。`cmaps`・`standard_fonts`・`wasm`・`iccs` を `dist/pdfjs/` に同梱（日本語フォントを埋めこんでいない PDF の表示に必要） | Apache-2.0 |
| [Preact](https://preactjs.com/) | 画面 | MIT |

### 日本語フォントの扱い

- **透かし**は、端末のフォントで文字を PNG に描いて PDF に重ねます。日本語フォントのファイルを同梱・埋めこみしないので、フォントのライセンスの問題がなく、PDF もほとんど重くなりません（そのかわり透かしは文字として検索・選択できません）。
- **ページ番号**は PDF 標準フォント（Helvetica、埋めこみ不要）で入れるため、**英数字の書式だけ**です（UI と FAQ に明記）。日本語フォント（Noto Sans JP など）は数 MB あり、サブセット化しても同梱が必要になるため見送りました。

## 構成

```
src/lib/range.ts      ページ範囲（「1-3,5」）の解析と整形
src/lib/order.ts      並べ替え（ドラッグ・前後・ファイル単位）、元に戻す／やり直す
src/lib/split.ts      分割の計画（5 つの分け方）
src/lib/paper.ts      用紙サイズ・画像の配置（余白・向き・1 枚に複数）
src/lib/place.ts      回転したページの座標変換・ページ番号の位置と書式・透かしの中央配置
src/lib/zip.ts        ZIP（STORE）と CRC32
src/lib/sniff.ts      種類の判定・JPEG の EXIF の向き
src/lib/filename.ts   ファイル名・連番・サイズ表示
src/lib/settings.ts   設定と保存（形を確かめてから使う）
src/engine/build.ts   PDF の組み立て（pdf-lib）・軽量化
src/engine/worker.ts  Web Worker
src/engine/client.ts  Worker／メインスレッドの切り替え
src/engine/pdfjs.ts   pdf.js（サムネイル・描画・しおり・パスワード）
src/components/       ページ一覧（ドラッグで並べ替え）・設定パネル・UI 部品・広告枠
src/media.ts          画像の読み込み（向きの補正）・透かしの描画・ダウンロード
src/site.ts           ページの文言（説明・FAQ）と head/フッター/sitemap の生成
src/pages.ts          ランディングページごとの初期状態
vite.config.ts        HTML への差し込み、ランディング・sitemap・robots・pdf.js の補助ファイル・ライセンス文の書き出し
e2e/                  E2E・axe・SEO・スクリーンショット（e2e/fixtures/ にテスト PDF・画像）
docs/                 スクリーンショット（mobile / desktop）
```

## テスト

- 単体（`tests/`、56 件）: ページ範囲（全角・逆順・重複・エラー）、並べ替え（ドラッグの差しこみ位置・複数・前後・ファイル単位）、履歴、分割の計画（5 種）、用紙サイズ・配置（自動の向き・1 枚に 4 つ・画像と同じ大きさ）、回転ページの座標（四隅の検算・CropBox のずれ）、ページ番号の位置・書式・表紙、透かしの中央配置、ZIP・CRC32、種類の判定・EXIF の向き、設定の検証、ランディングの初期設定（保存しない）
- E2E（`e2e/`、mobile + desktop。`seo`・`a11y`・`screenshots` は mobile のみ。計 58 件）: 実際の PDF で、結合（ページ数・向き・順番・タイトル引き継ぎ）、ファイル順の入れ替え・ページ範囲・ファイル名、ページとファイル行のドラッグ並べ替え、削除と元に戻す／やり直す、回転（1 ページ・全ページ・元から /Rotate のあるページ → 出力の /Rotate を検証）、複製・空白ページ・抽出、分割 5 種（ZIP の中身・名前・ページ数・文字）、画像→PDF（A4 縦横・EXIF の向き・1 枚に 2 つ・画像と同じ大きさ・B5 横）、PDF→画像（PNG の ZIP・選んだページの JPEG・回転の反映・画素数）、ページ番号（出力の文字を pdf.js で読み、回転したページでも見た目の下中央・右上にあることを確認、表紙を除く）、日本語の透かし、メタデータの編集と削除、軽量化（スキャン PDF が 3 割以上小さくなる／文字だけの PDF は「効果なし」で保存しない）、パスワード付き PDF（違うパスワード・表示のみ・保存しない・画像化）、PDF でないファイル・壊れた PDF、ドロップ、キーボード操作、設定の保存・初期化・テーマ、メインスレッド代替、全 12 ページの SEO（JS 無効で FAQ・構造化データ・パンくず）、ランディングの初期設定、sitemap・robots・pdf.js の補助ファイル・ライセンス、規約・フッター、**外部通信 0 件・POST 0 件**、axe（ライト/ダーク、各タブ・ダイアログ・ランディング・規約）
- この環境のヘッドレス Chromium は、日本語を含むダウンロード名を「download」にしてしまう（ASCII の名前はそのまま）ため、E2E ではアプリが `<a download>` に付けた名前を記録して確かめています（ASCII の名前はブラウザの保存名とも一致を確認）
- タッチ操作（つまみでのドラッグ）は E2E では確かめていません（マウスのドラッグとキーボードでの移動は確認済み）
