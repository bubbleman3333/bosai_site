# Iro（いろ）— カラーコード変換・配色・コントラスト・和色

カラーコードの変換（HEX・RGB・HSL・HSV・CMYK・OKLCH）、配色、50〜950 のグラデーション、WCAG のコントラストチェック、色覚シミュレーション、
色見本（和色・JIS 慣用色名・CSS 色名）、画像からの色の抽出、CSS 変数・Tailwind・SCSS・JSON・PNG への書き出しを、無料・登録なしで使える Web ツール。
計算と画像の処理は端末の中だけで行い、入力した色・画像を外部に送信しません。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/iro/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

## 機能

| タブ | できること |
|---|---|
| （共通）いまの色 | HEX・RGB・HSL・HSV・CMYK・OKLCH・数字 3 つ・和色名・CSS 色名で入力、カラーピッカー、スポイト（EyeDropper API 対応ブラウザのみ表示）、近い色名、お気に入り、最近の色、ランダム、共有 URL |
| 変換 | 6 形式の相互変換（どの欄からでも）、RGB・HSL スライダー、近い和色・CSS 色名（ΔE OK）、ティント・シェード、相対輝度・白黒とのコントラスト |
| 配色 | 補色・分裂補色・類似色・トライアド・テトラッド・スクエア・モノクロ、使用例の見本、すべての配色の見比べ |
| グラデーション | Tailwind 風 50〜950（OKLCH。基準色は最も近い段階にそのまま入る、白文字／黒文字 OK の目安）、2 色の補間（OKLab／sRGB）と linear-gradient |
| コントラスト | WCAG 2.x の比（小数第 2 位で切り捨て表示）、通常／大きな文字・AA／AAA・UI 部品の判定、色相を保って AA／AAA を満たす文字色・背景色の提案、白黒の提案 |
| 色覚 | Machado (2009) の行列で P・D・T 型と明暗のみ、見分けにくい組み合わせの警告、文字と背景、画像のシミュレーション |
| 色見本 | 和色 145 色・JIS 慣用色名（和名＋外来語名）・CSS 148 色、検索（読み・カタカナ・HEX）、系統で絞り込み、並べ替え、出典と「値に諸説あり」の注記 |
| 画像から | 主要色 3〜10 色（メディアンカット → OKLab の k-means）を割合つきで、画像を押して色を拾う、ドラッグ＆ドロップ・貼り付け |
| 出力 | パレット（16 色まで。並べ替え・削除・名前をつけて保存）、CSS 変数・Tailwind v3／v4・SCSS・JSON、ファイル保存、パレット画像（PNG） |

共通: 共有 URL（`#c=…&p=…&t=…`。サーバーに届かない）、ダークモード、キーボード操作（`/` 入力欄・`C` コピー・`R` ランダム・`F` お気に入り・`A` パレット・`1`〜`8` タブ・`?` 一覧）、
スマホ対応、広告枠（既定オフ）、「もっと便利に」（`src/retention/`。全アプリ共通）、Service Worker。

## コマンド

```bash
cd apps/iro
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト（色空間の往復誤差・コントラスト比の既知値・色覚の行列・和色データの形式 ほか）
npm run build        # 型チェック + dist/ に出力（ランディング 12・和色の個別 24 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/iro/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/iro/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/iro/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（「ほかの無料ツール」のリンク先） | `/bosai_site/` |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## ページ（静的生成）

- トップ `/`
- 用途別ランディング 12: `color-code/`（カラーコード変換）、`rgb-hex/`（RGB・HEX 変換）、`cmyk/`（CMYK 変換）、`haishoku/`（配色ツール）、`gradation/`（グラデーション・カラースケール）、
  `contrast/`（コントラストチェッカー）、`shikikaku/`（色覚シミュレーション）、`wairo/`（和色一覧。全 145 色の静的な表つき）、`shikimihon/`（色見本・色名一覧）、
  `web-iro/`（Web カラー名。148 色の表つき）、`gazou-iro-chushutsu/`（画像から色を抽出）、`palette-export/`（CSS 変数・Tailwind に書き出し）
- 和色の個別ページ 24: `wairo/<ローマ字>/`（藍色・紅色・朱色・茜色・桜色・山吹色・萌黄・若草色・浅葱色・群青色・瑠璃色・紺色・紫・藤色・鶯色・抹茶色・珊瑚色・鴇色・江戸紫・墨・生成り色・萌葱色・水色・臙脂色）。
  よく調べられる色だけに絞り、色ごとの由来と使い方の文章・値の表・合う配色・似た和色を載せています（薄いページは量産しない。ほかの色は一覧と色見本タブで）
- 各ページに title・description・canonical・OGP・パンくず・説明・使い方・FAQ（BreadcrumbList / HowTo / FAQPage の構造化データ）・用途別リンク・ほかの無料ツール

## 色名データの出典

- 和色・JIS 慣用色名: 色名と読みは JIS Z 8102:2001「物体色の色名」の慣用色名と一般的な伝統色名の資料。JIS はマンセル値で定めており、HEX は一般に流通している sRGB の近似値（資料により異なる）。値に幅がある色は `note` に注記（`src/data/wairo.ts`）
- Web 標準色名: CSS Color Module Level 4 の named colors（148 色、規格の値）（`src/data/named.ts`）

## ファイル

- `src/lib/color.ts` 色空間の変換と読み取り（HEX・RGB・HSL・HSV・CMYK・OKLab・OKLCH、gamut mapping）
- `src/lib/contrast.ts` WCAG のコントラスト比・判定・文字色の提案
- `src/lib/cvd.ts` 色覚シミュレーション（Machado 2009）
- `src/lib/harmony.ts` 配色・50〜950・グラデーション、`src/lib/extract.ts` 画像の主要色、`src/lib/exporters.ts` 書き出し
- `src/lib/names.ts` 色名の検索・近い色名・系統、`src/lib/state.ts` 状態・共有 URL・端末への保存
- `src/components/*` 各タブの画面、`src/site.ts` SEO の文言とページ生成、`src/otherTools.ts` ほかの無料ツール
