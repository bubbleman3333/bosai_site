# Rireki（りれき）— 履歴書・職務経歴書の作成（すべてブラウザ内）

履歴書と職務経歴書を、入力しながら実寸のプレビューで確かめて、そのまま印刷・PDF にできる無料ツール。
公開先（予定）: `https://bubbleman3333.github.io/bosai_site/rireki/`

Vite + TypeScript + Preact。**入力した個人情報（氏名・住所・写真など）は外部に一切送らない**（E2E で外部通信 0 件を確認）。保存は端末のブラウザ（localStorage）だけ、共有 URL は作らない、共用パソコン向けの「この端末から消去」ボタンと案内つき。広告は既定でオフで、印刷・PDF には絶対に出ない。

![履歴書の入力とプレビュー](docs/screenshot-top.png)

| 印刷される紙面（A4 実寸・1 枚目） | 2 枚目 | スマホ |
| --- | --- | --- |
| ![](docs/screenshot-print-1.png) | ![](docs/screenshot-print-2.png) | ![](docs/screenshot-mobile-preview.png) |

## 機能

1. **履歴書**: 厚生労働省の履歴書様式例（性別欄は任意・通勤時間や扶養家族の欄なし。既定）と、JIS 規格の様式例をもとにした従来型（性別・通勤時間・扶養家族数・配偶者・配偶者の扶養義務あり）を切り替え。用紙は A4（210×297mm）・B5（JIS B5 182×257mm。A4 のレイアウトを 182/210 倍）。2 枚組。写真は画像を選んで縦 4 : 横 3 に切り抜き（ドラッグ・スライダー・矢印キー・＋−、canvas で JPEG 450×600 にするので EXIF の位置情報は残らない）。学歴・職歴の行（年は「2020」「R2」「平成31」「令和元」どれでも入力でき西暦で保持、Enter で行の追加、Alt+↑↓ で移動）、「学歴」「職歴」の見出し・職歴なしの「なし」・最後の「以上」は自動。免許・資格、志望動機、本人希望欄
2. **学歴の自動計算（早見表）**: 生年月日から小学校入学〜大学院修了の年月を和暦・西暦で。早生まれ（1/1〜4/1 生まれ）を判定、浪人・中学/高校/大学の留年・留学・休学、専門（1〜4 年）・短大・6 年制・修士・博士に対応。選んだ行を学歴欄に「置き換え」または「足す」
3. **職務経歴書**: 逆編年体・編年体・キャリア式（分野ごとにまとめて通算の期間を表示）。職務要約・会社ごとの職務経歴（事業内容・従業員数・資本金・雇用形態・部署・業務内容・実績）・活かせるスキル・資格（空欄なら履歴書の免許・資格）・自己 PR。欄ごとの書き方のヒント。履歴書の職歴の「入社」の行から会社名と期間を下書き
4. **文例**: 志望動機 12・自己 PR 10・本人希望欄 7（職種・状況別でしぼれる。すべてオリジナル。【　】を自分の事実に置き換える形で、誇張を勧めない注意書きつき）。入れる先にすでに文があれば「置き換え／後ろに足す」を選ぶ
5. **よくある間違いのチェック**（`src/core/checks.ts`）: 「〃」「同上」、西暦と和暦の混在（表示の設定との食い違いも）、空欄（氏名・ふりがな・生年月日・住所・連絡先・記入日・学歴・写真・志望動機・本人希望・資格）、年月の抜け・古い順でない・6 歳より前、記入日が未来・30 日より前、「以上」が途中、(株)・㈱ の省略、半角カナ、文例の【　】の残り、欄からのあふれ（学歴・職歴 22 行・免許 6 行・1 行の長さ・志望動機と本人希望の行数）、メール・電話・郵便番号の形、本人希望欄の給与。押すとその欄へ移動（自動では書き換えない）
6. **出力**: 印刷（`@page` を mm で指定し、紙面も mm で組むので A4・B5 の実寸でずれない。紙面以外はすべて非表示）、PDF はブラウザの印刷の「PDF に保存」（手順の案内つき。PDF ライブラリやフォントを同梱しないので、フォントのライセンスの心配がなく、PDF も端末内で作られる）。下書きの複数保存（20 件・複製・名前・削除）、JSON バックアップの書き出し・読み込み（上書きせず追加）
7. **便利機能**: 入力しながらプレビュー（枠の幅に合わせて縮小）、ダークモード（編集画面だけ。紙面は白のまま）、キーボード操作（Ctrl/⌘+S 保存・Ctrl/⌘+P 印刷・Alt+1〜5 タブ・←→ タブ・? 一覧）、スマホは「入力／プレビュー」の切り替え、PWA（オフライン）、自動保存（入力の 400ms 後と、ページを離れるとき）、リピーター化の欄（`src/retention/`）
8. **収益化の差し込み口**: 広告枠（`VITE_ADS_ENABLED`、既定オフ。入力欄の下にだけ置き、印刷用の `#print-root` には入れない。印刷 CSS でも非表示）

## 用途別ランディング（14 ページ。ビルド時に静的生成）

| path | name | 最初の画面 |
| --- | --- | --- |
| `rirekisho/` | 履歴書の書き方と作成 | `tab=resume` |
| `shokumu-keirekisho/` | 職務経歴書の書き方とテンプレート | `tab=cv` |
| `gakureki-hayamihyou/` | 学歴の早見表（入学・卒業年の自動計算） | `tab=hayami` |
| `shiboudouki/` | 志望動機の例文（職種・状況別） | `tab=examples&k=motivation` |
| `jiko-pr/` | 自己PRの例文（強み別） | `tab=examples&k=pr` |
| `honnin-kibou/` | 本人希望記入欄の書き方と例文 | `tab=examples&k=wish` |
| `arubaito/` | アルバイト・パートの履歴書 | `tab=resume&p=B5` |
| `tenshoku/` | 転職の履歴書と職務経歴書 | `tab=resume&s=tenshoku` |
| `shinsotsu/` | 新卒・就活の履歴書 | `tab=hayami&c=univ` |
| `pdf/` | 履歴書を PDF で作成・保存 | `tab=resume&sec=output` |
| `shashin/` | 履歴書の写真（サイズ・切り抜き・データ） | `tab=resume&sec=photo` |
| `menkyo-shikaku/` | 免許・資格欄の書き方 | `tab=resume&sec=licenses` |
| `kouseiroudoushou-yoshiki/` | 厚生労働省の履歴書様式例 | `tab=resume&f=mhlw` |
| `shokureki/` | 職歴の書き方（退職理由・現在に至る・以上） | `tab=resume&sec=history` |

各ページに説明・書き方・一覧表（生まれ年別の入学・卒業年 1960〜2010・西暦と和暦・様式の違い・写真・用紙・免許の正式名称・職務経歴書の形式）・文例の本文（JS なしで読める）・使い方・FAQ（FAQPage）・HowTo・パンくず（BreadcrumbList）・canonical・OGP。`sitemap.xml`・`robots.txt` も生成。トップは WebApplication。ランディングの初期設定（用紙・様式・最終学歴）は、まだ何も書いていない下書きにだけ当てる。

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
| `VITE_SITE_URL` | 公開 URL（既定 `https://bubbleman3333.github.io/bosai_site/rireki/`）。canonical・OGP・sitemap に使う |
| `VITE_BASE` | 配信のパス（既定は `VITE_SITE_URL` のパス） |
| `VITE_CONTACT_EMAIL` | お問い合わせ先。ソースには書かない。未設定なら「準備中／【連絡先】」 |
| `VITE_APPS_ROOT` | 「ほかの無料ツール」のリンク先の置き場所（既定 `/bosai_site/`） |
| `VITE_NOINDEX` | `true` で noindex・robots で Disallow |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 広告枠（既定オフ。3 つそろったときだけ表示。印刷・PDF には出ない） |

```bash
VITE_SITE_URL=https://bubbleman3333.github.io/bosai_site/rireki/ VITE_CONTACT_EMAIL=you@example.com npm run build
```

## 主なファイル

- `src/core/wareki.ts` 和暦⇔西暦（改元日・元年・年の入力の解釈）、`src/core/gakureki.ts` 学歴の年の計算、`src/core/checks.ts` チェック規則、`src/core/layout.ts` 紙面の割り付け（行数・欄の容量）、`src/core/store.ts` 保存・修復・移行（`rireki:draft` → `rireki:v1`）・バックアップ・消去、`src/core/photo.ts` 切り抜きの計算
- `src/components/sheets.tsx` 印刷する紙面、`src/styles/sheet.css` 紙面の mm 単位のスタイルと印刷用 CSS
- `src/data/examples.ts` 文例、`src/site.ts` ランディングと SEO

## テスト

- 単体（vitest、49 件）: 和暦（改元日・元年・入力の解釈・満年齢）、学歴の年の計算（早生まれ・4/1 生まれ・浪人・留年・留学・専門・短大・6 年制・修士・博士）、チェック規則（全種類）、紙面の割り付け、保存と移行（旧キー・壊れたデータ・id の重複・上限・容量オーバー）、バックアップの往復、消去の範囲、写真の切り抜きの計算、ページのデータ、リピーター化の部品
- E2E（Playwright、59 件。スマホ幅とデスクトップ）: 入力→プレビュー→再読み込み、様式・用紙の切り替え、早見表→学歴欄、文例の挿入、チェック→欄への移動、写真の切り抜き、下書き（新規・複製・切り替え・削除）と JSON の往復、消去ボタン（localStorage に残らない）、キーボード、職務経歴書の 3 形式、スマホのプレビュー縮小、ダークモード（紙面は白）、ランディングの初期画面、印刷（print メディアで紙面だけ・A4 210×297mm・写真枠 30×40mm・はみ出しなし）、PDF（A4 は 2 ページ 595×842pt、B5 は JIS B5 182×257mm で 2 ページ、職務経歴書は A4）、外部通信 0 件、各ランディングの SEO（JS なし）、CLS（0.05 未満）、axe（ライト・ダーク、全ダイアログ）、リピーター化、ほかの無料ツール、スクリーンショット（`docs/`）

## 公開（未対応）

`.github/workflows/` への追加はこのブランチでは行っていない（`apps/rireki/` の中だけで作業）。ほかのアプリと同じく `cd apps/rireki && npm ci && VITE_SITE_URL="$PAGES_ROOT/rireki/" npm run build` を追加し、dougubako の tools.ts に登録する。
