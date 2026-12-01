# Nenga（ねんが）— 年賀状の文例と年末年始の便利帳

年賀状の文例メーカー（相手・関係・近況・トーンから賀詞＋本文＋添え書きを提案し、マナーをチェック）、一言・添え書き、年賀状じまい・喪中はがき・寒中見舞い・喪中の方への便りの文例、宛名（敬称・連名・漢数字・はがきサイズの縦書きプレビューと印刷）、年末年始の便利情報（元日に届く投函の目安・干支・お年玉の目安・松の内と鏡開き）をまとめた無料の Web ツールです。

- 公開先: `https://bubbleman3333.github.io/bosai_site/nenga/`
- Vite + TypeScript + Preact。入力内容は外部に送信しません（文例・チェック・変換はすべて端末の中。保存は localStorage）。
- 文例はすべてオリジナル。句読点・「去年」・忌み言葉・賀詞の重なりを使わないことを単体テストで全組み合わせについて確かめています。

![文例メーカー](docs/screenshot-maker.png)

## 使い方（開発）

```sh
npm ci
npm run dev          # 開発サーバー
npm run build        # dist/ に書き出し（用途別ランディング・sitemap.xml・robots.txt も生成）
npm test             # 単体テスト（vitest）
npm run e2e          # E2E（Playwright。ビルドして /bosai_site/nenga/ で配信して確認）
npm run verify       # 型チェック → 単体 → ビルド → E2E
npm run gen:assets   # OGP 画像とアイコンを public/ に生成
```

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/nenga/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（「ほかの無料ツール」のリンク先） | `/bosai_site/` |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## 用途別ランディング（静的生成）

| path | name |
|---|---|
| `/` | トップ（文例メーカー） |
| `bunrei/` | 年賀状の文例 |
| `hitokoto/` | 年賀状の一言・添え書き |
| `business/` | ビジネスの年賀状の文例 |
| `joushi/` | 上司への年賀状の文例 |
| `tomodachi/` | 友人への年賀状の文例 |
| `shinseki/` | 親戚への年賀状の文例 |
| `sensei/` | 先生・恩師への年賀状の文例 |
| `nengajou-jimai/` | 年賀状じまいの文例 |
| `mochu/` | 喪中はがきの文例 |
| `kanchu-mimai/` | 寒中見舞いの文例 |
| `atena/` | 年賀状の宛名の書き方 |
| `itsumade/` | 年賀状はいつまでに出す |
| `otoshidama/` | お年玉の相場 |
| `eto/` | 2027 年の干支 |
| `matsunouchi/` | 松の内・鏡開きはいつ |

各ページに説明・文例（静的 HTML）・マナーの要点と出典・使い方・FAQ（FAQPage の構造化データ）・パンくず（BreadcrumbList）・canonical・OGP があります。ページの文言の年は `src/site.ts` の `SEASON_YEAR`（毎シーズン更新）。画面のツールは端末の日付から対象の年を決めます（7〜12 月は翌年）。

## 年ごとに更新するデータ

- `src/data/postal.ts`: 年賀はがきの販売期間・引受開始・元日に届く差し出しの目安・料金（日本郵便の発表）。未設定の年は画面に「要確認」と出ます。
  - 2027 年用: 販売 2026/11/2〜2027/1/15、引受開始 2026/12/20、元日配達の目安 2026/12/27、85 円（日本郵便 2026 年 8 月 31 日発表）
- `src/data/sources.ts` の `NEEDS_CHECK`: 「要確認」としている値（立春などの節気の日付、1 月 2 日の配達、2028 年用以降の日程、お年玉の金額、松の内・鏡開きの地域差）

## 構成

- `src/data/phrases.ts` 文例の部品（賀詞・本文・近況・添え書き・一言） / `src/data/special.ts` じまい・喪中・寒中の文例
- `src/lib/bunrei.ts` 文例の組み合わせとチェック / `kanji.ts` 漢数字・住所の縦書き変換 / `eto.ts` 干支 / `dates.ts` 日付・投函の目安 / `atena.ts` 宛名
- `src/retention/` 全アプリ共通の「もっと便利に」の欄と Service Worker の登録（`config.ts` だけがアプリごと）
- `src/otherTools.ts` 「ほかの無料ツール」（Dougubako と hizuke・mojikazoe・qrin）

## スクリーンショット

| | |
|---|---|
| ![トップ](docs/screenshot-top.png) | ![チェック](docs/screenshot-check.png) |
| ![宛名](docs/screenshot-atena.png) | ![喪中](docs/screenshot-mochu.png) |
| ![便利情報](docs/screenshot-info.png) | ![デスクトップ（ダーク）](docs/screenshot-desktop-dark.png) |
