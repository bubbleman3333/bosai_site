# Mojikazoe（もじかぞえ）— 文字数カウント＆文章チェック

貼り付けるだけで文字数・原稿用紙の枚数・SNS の残り文字数がわかり、ら抜き言葉や重複表現などもチェックできる Web ツール。
サーバー不要・ログイン不要。**入力した文章は外部に送信しません**（計算はすべてブラウザ内、下書きは localStorage）。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/mojikazoe/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

## コマンド

```bash
cd apps/mojikazoe
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト（カウント・換算・プリセット・チェック規則・整形・ファイル・保存）
npm run build        # 型チェック + dist/ に出力（ランディング 9 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/mojikazoe/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す（Playwright + 日本語フォント）
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/mojikazoe/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/mojikazoe/` |
| `VITE_BASE` | 配信パス（Vite の base。ランディングページが別階層にあるので絶対パス） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | フッターの「お問い合わせ」・Pro のお知らせ希望の mailto、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のまま（`src/site.ts`、`terms/`、`privacy/`）。

```bash
cd apps/mojikazoe && npm ci && VITE_CONTACT_EMAIL=… npm run build
```

## 機能

1. **リアルタイムのカウント**: 文字数（空白・改行を含む／改行を除く／空白・改行を除く）、全角換算・半角換算、バイト数（UTF-8・Shift_JIS 換算）、行数・段落数・空行、単語数、文の数、原稿用紙（400 字詰め・禁則つき）、読む時間（500 字/分）・話す時間（300 字/分）、**選択範囲の文字数**。絵文字・合成文字は見た目どおり 1 字（Intl.Segmenter）
2. **目標文字数**: 「〜字以内（9 割以上が目安）」「〜から〜字」「〜字程度（±10%）」、数え方の切り替え、よく使う目標のワンタップ設定。プログレスバー（下限の目印つき）と色・文で不足／範囲内／オーバー
3. **SNS・媒体の上限**: X（公式と同じ重み付け: 日本語 2・英数 1・URL 23・絵文字 2）、Threads、Bluesky、Instagram（キャプション・プロフィール、ハッシュタグ数）、TikTok、YouTube（タイトル・説明）、SEO タイトル、メタディスクリプション、Google 広告（半角単位）、ES 200〜800 字。全媒体の一覧表示も
4. **文章チェック**（13 項目、個別にオン・オフ）: 長すぎる文（上限 40〜120 字）、同じ文末の 3 連続、「の」の連続、重複表現・二重敬語、ら抜き言葉、文体（です・ます／だ・である）の混在、全角/半角英数字の混在、半角カナ、句読点の混在、読点の多い文、連続した空白、行末の空白、括弧の閉じ忘れ。本文の上にハイライト、指摘を押すと該当箇所を選択
5. **整形**（全体または選択範囲、元に戻す／やり直す）: 全角⇔半角、英数字だけ半角、半角カナ→全角、改行の削除・統一・空行削除、空白の削除・行頭行末・連続空白、段落の 1 字下げ、ひらがな⇔カタカナ、句読点（、。⇔，．）
6. **分析**: 文字種の内訳と漢字率のアドバイス、文の長さ（平均・最長）、よく使う語ランキング（押すと本文をハイライト）
7. **原稿用紙**: 400 字／200 字詰め、段落の 1 字下げ、半角英数字 2 字で 1 マス、行頭禁則（ぶら下げ）・行末禁則、マス目のプレビュー（5 枚まで）
8. **下書き**: 自動保存（入力後 0.3 秒・タブを閉じる直前）、複数の下書きの切り替え・名前付け・削除、ファイル読み込み（.txt/.md など UTF-8・Shift_JIS・UTF-16 自動判定、.docx は ZIP を自前で展開）・ドラッグ＆ドロップ、.txt ダウンロード、コピー、クリア（元に戻せる）
9. **表示**: ダークモード（自動／ライト／ダーク）、文字サイズ 4 段階、ショートカット（Ctrl/⌘+S、Alt+C/D/O/N/Z/T、Alt+1〜6、?）
10. **収益化の差し込み口**: 広告枠 `AdSlot`（既定オフ）、Pro（準備中・案内のみ）: 無料版は下書き 5 つまで → 6 つ目で案内。検証用に `localStorage['mojikazoe:pro']='1'` で Pro 扱い
11. **SEO**: トップ + 用途別ランディング 9 ページ（`x-moji-count/`・`genkou-youshi/`・`es-moji-count/`・`report-moji-count/`・`instagram-moji-count/`・`youtube-moji-count/`・`meta-description/`・`bunsho-check/`・`byte-count/`）を静的生成。各ページに固有の title・description・h1・説明・使い方・FAQ（`FAQPage`）・パンくず（`BreadcrumbList`）、トップは `WebApplication`。canonical・OGP 画像・sitemap.xml・robots.txt。ランディングページは用途に合わせたタブ・媒体・目標で開く

## 構成

```
src/lib/count.ts      文字数・バイト数・行・単語・文の分割・時間
src/lib/genkou.ts     原稿用紙のレイアウト（禁則・字下げ）
src/lib/presets.ts    媒体の上限と数え方（X の重み付けなど）
src/lib/target.ts     目標文字数の判定
src/lib/check.ts      文章チェックの規則とハイライト用の分割
src/lib/transform.ts  整形
src/lib/stats.ts      文字種・漢字率・語のランキング
src/lib/file.ts       ファイル読み込み（文字コード判定・docx）
src/lib/storage.ts    下書き・設定の保存
src/site.ts           ページの文言（説明・FAQ）と head/フッター/sitemap の生成
src/pages.ts          ランディングページごとの初期タブ・媒体・目標
vite.config.ts        HTML への差し込み、ランディングページ・sitemap・robots の書き出し
e2e/                  E2E・axe・SEO・スクリーンショット
docs/                 スクリーンショット（mobile / desktop）
```

## テスト

- 単体 137 件（`tests/`）
- E2E 56 件（mobile + desktop、`seo`・`a11y`・`screenshots` は mobile のみ）: 入力→各数値、選択範囲、目標（不足・範囲内・オーバー・範囲指定・不正値）、媒体切替（X の URL・Instagram のハッシュタグ・ES の 9 割）、チェック（一覧・ハイライト・クリックで選択・直すと消える・項目のオン/オフ・上限変更）、整形と元に戻す/やり直す・選択範囲、クリアの取り消し、分析、原稿用紙、下書きの保存と復元・切り替え・削除・上限、ファイル（Shift_JIS・docx・未対応形式）とダウンロード、コピー、テーマ・文字サイズの保存、ショートカット、タブのキーボード操作、全 10 ページの SEO（JS 無効で FAQ・構造化データ）、sitemap・robots、規約、フッター、外部通信 0 件、axe（ライト/ダーク）
- この環境のヘッドレス Chromium は日本語のダウンロード名を `download` にするため、E2E のダウンロードは英数字のタイトルで確認しています（日本語名の生成は単体テスト）
