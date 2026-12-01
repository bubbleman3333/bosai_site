# Hyou（ひょう）— CSV・表データの変換と整形

CSV・Excel・JSON をドロップして、列の並べ替え・重複削除・住所や氏名の分割・全角半角の整形・結合（VLOOKUP）・差分・集計をし、Excel で文字化けしない CSV（UTF-8 BOM 付き）・Shift_JIS・Excel・JSON・Markdown・HTML・SQL に書き出す無料ツール。
公開先（予定）: `https://bubbleman3333.github.io/bosai_site/hyou/`

Vite + TypeScript + Preact。処理はすべてブラウザの中で行い、読み込んだファイルを外部に送らない（外部への通信 0 件を E2E で確認。広告は既定でオフ）。
文章の変換は `apps/kawaru/`、PDF は `apps/tojiru/` が担当し、Hyou は「表データ」に特化。

![トップ](docs/screenshot-top.png)

## 機能

- **読み込み**: CSV・TSV（文字コード自動判別: UTF-8・BOM 付き・Shift_JIS・EUC-JP・UTF-16、区切り（, タブ ; |）と引用符の自動判定、セル内改行・`""`、閉じ忘れの引用符は警告して行で区切り直す）、Excel（.xlsx・複数シートはシートごとに・日付書式は 2026/12/01・ふりがな rPh は読まない・15 桁丸め）、JSON（オブジェクトの配列・配列の配列・`{"data":[...]}`・JSON Lines・入れ子は `a.b` の列）、貼り付け（Excel のコピー＝TSV・Markdown の表・JSON・Web の表の HTML）、文字コードや区切りを変えて読み直し、複数ファイルを一度に
- **表の編集**: 仮想スクロールのプレビュー（5 万行でも描くのは見えている行だけ・列幅固定）、見出しクリックで列を選ぶ、セルのダブルクリック編集、列の並べ替え・削除・残す・名前変更・空の列の削除・連番・行列の入れ替え・見出しの上げ下げ、並べ替え（数は数の順・「1,200」「¥500」も数・空欄は最後・安定・2 キー）、絞り込み（13 条件・正規表現・どれかの列）、重複行の削除（列指定・表記ゆれ無視・最後を残す・件数の事前表示）、空行の削除、空欄を上のセルで埋める、分割（住所: 〒・都道府県・市区町村（政令市の区・郡・四日市市など）・以降／氏名: 空白・よくある名字／区切り文字／正規表現。推定した行に「要確認」の列）、列の結合、`{列名}` で列を追加、整形（前後の空白・全角半角・半角カナ・ハイフン・かな・大文字小文字・セル内改行。変わるセルの例を表示）、検索と置換（正規表現・$1・セル全体・列指定・件数の事前表示。ReDoS になる入れ子の繰り返しは止める）、元に戻す／やり直す（60 段）
- **書き出し**: CSV（Excel 用 UTF-8 BOM 付き／Shift_JIS（表せない文字を事前に警告）／UTF-8）、TSV、Excel（.xlsx・見出し太字と固定・列幅・先頭 0 や 16 桁以上は文字のまま）、JSON（形・型）、Markdown（`|` エスケープ・数の列は右寄せ・全角幅でそろえる）、HTML（thead/tbody・エスケープ）、SQL INSERT（標準・PostgreSQL・MySQL・SQLite・SQL Server、まとめ行数・NULL・CREATE TABLE）。改行コード・全セル引用符・CSV インジェクション対策（`=` `+` `-` `@` に `'`）。プレビュー・コピー・保存
- **複数の表**: 縦に結合（列名で合わせる・元のファイル名の列）、キーで横に結合（VLOOKUP。左・内部・外部、キーの表記ゆれ無視、重複キーは最初＝VLOOKUP と同じ、一致数を表示）、差分（キーあり: 追加・削除・変更「旧 → 新」と変わった列／キーなし: 行の中身で比較。色分け表示）
- **便利機能**: 集計（列ごとの件数・空欄・種類・合計・平均・最小・最大・多い値）、ピボット（行×列、合計・平均・件数・最小・最大・種類の数、合計行。新しい表として開く・Excel に貼れる形でコピー）、手順の記録とレシピ（保存・別のファイルに適用・共有用 JSON のコピーと取り込み）、ダークモード、キーボード操作（Ctrl+O・Ctrl+V・Ctrl+Z/Y・Ctrl+S・Alt+1〜9・タブの矢印キー・?）、スマホは閲覧中心、オフライン（Service Worker）、「もっと便利に」（全アプリ共通の retention）

## 用途別ランディング（16 ページ。ビルド時に静的生成）

| path | name | 最初のタブ:設定 |
| --- | --- | --- |
| `csv-mojibake/` | CSV の文字化けを直す | `export:csv-bom` |
| `csv-excel/` | CSV を Excel に変換 | `export:xlsx` |
| `excel-csv/` | Excel を CSV に変換 | `export:csv-bom` |
| `csv-json/` | CSV と JSON の変換 | `export:json` |
| `markdown-table/` | Excel・CSV を Markdown の表に | `export:md` |
| `html-table/` | CSV を HTML の表に | `export:html` |
| `sql-insert/` | CSV から SQL の INSERT 文 | `export:sql` |
| `csv-ketsugou/` | CSV の結合（縦につなげる） | `multi:concat` |
| `vlookup/` | VLOOKUP（キーで横に結合） | `multi:join` |
| `csv-sabun/` | CSV の差分（比較） | `multi:diff` |
| `chouhuku-sakujo/` | CSV の重複行を削除 | `rows:dedupe` |
| `retsu-narabekae/` | CSV の列の並べ替え・削除 | `cols:reorder` |
| `juusho-bunkatsu/` | 住所の分割（都道府県・市区町村） | `split:address` |
| `shimei-bunkatsu/` | 氏名の分割（姓と名） | `split:name` |
| `meibo-seikei/` | 名簿の整形（全角半角・空白） | `clean:meibo` |
| `csv-shukei/` | CSV の集計（ピボット） | `stats:pivot` |

各ページに説明・使い方（HowTo）・FAQ（FAQPage 構造化データ）・パンくず（BreadcrumbList）・canonical・OGP・「例を入れる」用の例データ。`sitemap.xml`・`robots.txt` も生成。

## 開発

```bash
npm ci
npm run dev        # 開発サーバー
npm run verify     # 型チェック + 単体テスト + ビルド + E2E
npm run gen:assets # OGP 画像・アイコン（public/）を作り直す
```

### ビルドの環境変数

| 変数 | 説明 |
| --- | --- |
| `VITE_SITE_URL` | 公開 URL（既定 `https://bubbleman3333.github.io/bosai_site/hyou/`）。canonical・OGP・sitemap に使う |
| `VITE_BASE` | 配信のパス（既定は `VITE_SITE_URL` のパス） |
| `VITE_CONTACT_EMAIL` | お問い合わせ先。ソースには書かない。未設定なら「準備中／【連絡先】」 |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（既定 `/bosai_site/`） |
| `VITE_NOINDEX` | `true` で noindex・robots.txt で全拒否（検証用） |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 広告枠（既定オフ。3 つそろったときだけ読み込む） |

### テスト

- 単体（Vitest・66 件）: CSV の解析（引用符・セル内改行・CR/LF/CRLF・BOM・閉じ忘れ・区切りの自動判定）、文字コード（UTF-8/BOM/Shift_JIS/UTF-16 の判別、Shift_JIS 書き出しと表せない文字）、Excel の読み書き（openpyxl で作った `e2e/fixtures/meibo.xlsx`、ふりがな・日付書式・共有文字列・往復）、JSON・Markdown・HTML・SQL、書き出しの往復（CSV/BOM/Shift_JIS/TSV/xlsx）、住所の分割（17 例）・氏名の分割、各操作、結合・VLOOKUP・差分、集計・ピボット、retention
- E2E（Playwright・54 件、モバイル幅＋デスクトップ）: Shift_JIS の実ファイル → 列削除・重複削除・並べ替え・元に戻す → BOM 付き CSV と Shift_JIS で保存して中身を確認、Excel の読み込み（2 シート）と書き出したファイルの読み直し、貼り付け・セル編集、分割・整形・置換、VLOOKUP・縦結合・差分、ピボット、レシピの保存と別ファイルへの適用、各形式のプレビューとコピー、5 万行の仮想スクロール、キーボード操作とダークモード、外部への通信 0 件、各ランディング（JS なしの SEO・初期タブ）、sitemap・robots・規約、CLS（< 0.05）、axe（ライト・ダーク）、ほかの無料ツール、retention
- 書き出した .xlsx は openpyxl でも開けることを手元で確認済み（シート名の重なり・固定・数値・改行・記号）
- この実行環境のように `LANG` が空だと Chromium が日本語のファイル名を「download」にするため、`playwright.config.ts` でブラウザに `LANG=C.UTF-8` を渡している

## 使っているライブラリ（同梱。外部 CDN は使わない）

| ライブラリ | 用途 | ライセンス |
| --- | --- | --- |
| [preact](https://github.com/preactjs/preact) 11 | 画面 | MIT |
| [fflate](https://github.com/101arrowz/fflate) 0.8 | .xlsx（ZIP）の展開・圧縮 | MIT |

xlsx の XML（ブック・シート・共有文字列・書式）の読み書きは `src/lib/xlsx.ts` で自前実装（SheetJS の npm 版は更新が止まっているため使わない）。

## スクリーンショット

| 住所の分割 | 差分 | 集計 |
| --- | --- | --- |
| ![](docs/screenshot-split.png) | ![](docs/screenshot-diff.png) | ![](docs/screenshot-stats.png) |

| ダーク | スマホ |
| --- | --- |
| ![](docs/screenshot-dark.png) | ![](docs/screenshot-mobile.png) |

## 未対応・今後

- 古い Excel（.xls）、パスワード付き xlsx、数式・書式の書き出し
- 郵便番号から住所を引く（辞書を持たないため。外部に問い合わせない方針）
- 氏名の分割は名字の一覧（数百）にない場合は推定（「要確認」の列で確認）
- 50 MB を超えるファイルはメインスレッドでの処理が重くなる（Web Worker 化は今後）
- 公開（Pages のワークフロー・dougubako への登録）は別作業
