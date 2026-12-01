# Hakaru（はかる）— 単位・サイズの換算

坪・畳・平米、インチ・フィート、ポンド・オンス、華氏・摂氏から、靴・服・指輪・帽子のサイズ、料理の大さじ・カップの重さ、不動産の坪単価まで、入力しながら即換算する Web ツール。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/hakaru/`
- このディレクトリだけで完結します（`.github/` や他の apps は変更していません）

![トップ](docs/screenshot-top.png)

## コマンド

```bash
cd apps/hakaru
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト
npm run build        # 型チェック + dist/（ランディング 16 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/hakaru/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す
```

デプロイ例（`dist/` をそのまま `/hakaru/` に置く）:

```bash
(cd apps/hakaru && npm ci && VITE_SITE_URL="$PAGES_ROOT/hakaru/" VITE_CONTACT_EMAIL="..." npm run build)
rm -rf dist/hakaru && cp -r apps/hakaru/dist dist/hakaru
```

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/hakaru/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所 | `/bosai_site/` |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 3 つそろったときだけ広告枠 | オフ（外部通信 0 件） |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否 | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## 誤差の出ない計算（`src/core/rational.ts`）

- 数はすべて BigInt の分数で持ち、定義値も分数のまま使う（1 in = 0.0254 m、1 lb = 0.45359237 kg、1 坪 = 400/121 m²、1 尺 = 10/33 m、1 升 = 64827/35937 L、°F = °C × 9/5 + 32 など）。丸めるのは表示のときだけ
- 往復換算は元の値に完全に戻る（全分類・全単位の組み合わせで単体テスト）
- 表示桁: 自動（割り切れれば厳密な値、割り切れなければ 10 桁と「≈」）・整数・小数第 n 位・有効数字 n 桁。「＝ 厳密」「≈ 丸め」の印、分数（400/121 など）も表示
- 入力: 全角数字・カンマ・電卓の式（`3*4`、`(5+3)/2`、`50%`）・帯分数（`7 1/8`、`7⅛`）

## 機能

- **単位換算**（10 分類・110 以上の単位）: 長さ（尺・間・里も）、面積（坪・畳 4 種＋不動産の帖・畝・反・町・エーカー）、体積（大さじ・カップ 3 種・合・升・ガロン）、重さ（匁・斤・貫・ストーン）、温度、速さ、データ量（SI と 2 進）、時間、圧力（psi・kPa・bar）、燃費（km/L・mpg・L/100km）
  - どちらの欄に入れても反対が出る双方向、⇄ 入れかえ、すべての単位の一覧（押すと結果の単位に）、単位の検索、フィート・インチ（身長）、電卓ボタン、定義の表示
- **料理**: 食材 32 種の小さじ・大さじ・カップ・合 ⇔ g ⇔ mL（目安。出典「女子栄養大学出版部『標準計量カップ・スプーンによる重量表』」を明記）、オーブン °C ⇔ °F（ガスマーク）、海外レシピの量
- **サイズ**（目安・メーカー差を明記）: 靴（メンズ・レディース・キッズ × 日本・US・UK・EU）、服（レディース号数・メンズ・パンツの W）、指輪（号・US・UK・EU・内周・内径）、帽子（頭囲・US・UK・S/M/L）。表にない値は近い行、範囲外は「範囲外」と表示して結果を出さない
- **不動産**: 坪単価 ⇔ 平米単価、畳数 ⇔ 平米（江戸間・中京間・京間・団地間・不動産の帖）、土地の広さの例え（駐車場・テニスコート・プール・東京ドームなど）
- **換算表**: 範囲と刻みで一覧（500 行まで）、印刷（表だけ）、CSV（BOM・数式の無害化）
- **履歴・お気に入り**: 換算は自動で履歴へ（100 件・しぼりこみ・CSV）、☆ のお気に入りは換算画面の上に並ぶ
- 共有 URL（条件を `#` 以降に入れる＝サーバーへ送られない）、入力の自動保存、ダークモード、キーボード操作（`/`・`Alt+1〜7`・`←→`・`S`・`F`・`D`・`?`）、スマホ対応
- リピーター化: 各アプリと同じ `src/retention/` と「ほかの無料ツール」（sanyo・hizuke・mojikazoe）、PWA（manifest・Service Worker）
- SEO: トップ＋用途別ランディング 16 ページを静的生成。各ページでその換算が最初から表示。説明・早見表（ビルド時に同じ計算で生成）・使い方・FAQ、構造化データ（WebApplication／BreadcrumbList・HowTo・FAQPage）、パンくず、canonical、OGP、sitemap.xml、robots.txt
  - `tsubo-heibei/` `jo-heibei/` `tsubo-tanka/` `inch-cm/` `feet-cm/` `mile-km/` `pound-kg/` `ounce-gram/` `kashi-sesshi/` `oosaji-gram/` `cup-ml/` `kutsu-size/` `fuku-size/` `ring-size/` `gb-mb/` `nenpi/`

## テスト

- 単体 54 件（`tests/`）: 定義値の厳密さ（各分類）、全単位の往復換算の一致、表示桁・指数表記・式の読み取り、料理（容量どうし・重さ⇔容量・米）、不動産、換算表（刻み 0・行数超過）、サイズ表（近い行・範囲外・表記ゆれ）、指輪・帽子の計算、共有 URL の往復と不正値、設定・お気に入り・履歴・CSV、履歴の文章、ランディングの検査
- E2E 69 件（mobile + desktop。`seo`・`a11y`・`cls`・`retention`・`other-tools`・`screenshots` は mobile のみ）: 双方向・入れかえ・一覧・式・電卓・検索・お気に入り・履歴・共有 URL（別コンテキストで開き外部通信 0 件）、料理・オーブン、靴・服・指輪・帽子（範囲外）、不動産、換算表（CSV・エラー）、設定・キーボード、横はみ出しなし、全タブ・ランディングで外部通信 0 件、全ランディング（JS なし）と初期表示、sitemap・robots、規約、CLS、axe（ライト/ダーク）
- スクリーンショット: `docs/`（スマホ幅）

## 未完了・公開前に確認すること

- 運営者名（`【運営者名】`）と連絡先（`VITE_CONTACT_EMAIL`）
- サイズ表・食材の重さは一般的な目安として作成。必要に応じて出典の最新版で値を見直す
- 公開用のワークフロー（`.github/`）への組み込みは別途（このブランチでは変更していません）
