# Keigo（けいご）— 敬語の言い換えとビジネスメールの文例

敬語の言い換え辞書（尊敬語・謙譲語・丁寧語、ビジネスでの言い換え、二重敬語・バイト敬語・ら抜きなど間違いやすい敬語、呼び方）、貼りつけた文の敬語チェック（規則ベース・ハイライトと言い換え候補・置き換え）、ビジネスメールの文例メーカー（11 の目的 × 社外／上司／同僚 × 3 段階の丁寧さ、差し込み欄、別の言い方）、クッション言葉・書き出し・結び・時候の挨拶（月別）をまとめた無料の Web ツールです。

- 公開先: `https://bubbleman3333.github.io/bosai_site/keigo/`
- Vite + TypeScript + Preact。入力内容は外部に送信しません（検索・チェック・組み立てはすべて端末の中。保存は localStorage）。
- 説明・例文・メール文例はすべてオリジナル。文化庁「敬語の指針」は分類の考え方の出典として名前を示しているだけで、本文は写していません。
- メール文例は全組み合わせ（1,128 通り）について、文章チェックの規則（二重敬語・誤用・バイト敬語・ら抜き・くだけた言い方など）に一つも当たらないことを単体テストで確かめています。
- 文章チェックは規則ベースで文脈を読まないため、誤検出・見落としがありうることを画面とページに明記しています。

![メール文例](docs/screenshot-mail.png)

## 使い方（開発）

```sh
npm ci
npm run dev          # 開発サーバー
npm run build        # dist/ に書き出し（用途別ランディング・sitemap.xml・robots.txt も生成）
npm test             # 単体テスト（vitest）
npm run e2e          # E2E（Playwright。ビルドして /bosai_site/keigo/ で配信して確認）
npm run verify       # 型チェック → 単体 → ビルド → E2E
npm run gen:assets   # OGP 画像とアイコンを public/ に生成
```

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/keigo/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（「ほかの無料ツール」のリンク先） | `/bosai_site/` |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## 用途別ランディング（静的生成）

| path | name | 開くタブ |
|---|---|---|
| `/` | トップ | 辞書 |
| `iikae/` | 敬語の言い換え一覧 | 辞書（言い換え） |
| `sonkei-kenjou/` | 尊敬語・謙譲語・丁寧語の一覧 | 辞書（動詞の敬語） |
| `nijuu-keigo/` | 二重敬語・間違いやすい敬語の一覧 | 辞書（間違い） |
| `keigo-check/` | 敬語チェック（二重敬語・ら抜きを見つける） | 文章チェック |
| `ryoukai-shoushi/` | 「了解しました」の敬語 | 辞書（検索語「了解」） |
| `shinshakaijin/` | 新社会人の敬語・言葉づかい | 辞書（呼び方） |
| `business-mail/` | ビジネスメールの例文・書き方 | メール（依頼） |
| `orei-mail/` | お礼メールの例文 | メール（お礼） |
| `owabi-mail/` | お詫びメール（謝罪メール）の例文 | メール（お詫び） |
| `irai-mail/` | 依頼メールの例文 | メール（依頼） |
| `saisoku-mail/` | 催促メールの例文 | メール（催促） |
| `kotowari-mail/` | 断りメールの例文 | メール（お断り） |
| `nittei-mail/` | 日程調整メールの例文 | メール（日程調整） |
| `cushion-kotoba/` | クッション言葉の一覧 | 言葉（クッション言葉） |
| `musubi/` | メールの締めの言葉（結び） | 言葉（結び） |
| `jikou-aisatsu/` | 時候の挨拶（月別） | 言葉（時候の挨拶） |

各ページに説明・一覧表・例文（静的 HTML）・ポイントと出典・使い方・FAQ（FAQPage の構造化データ）・パンくず（BreadcrumbList）・canonical・OGP があります。

## 構成

- `src/data/dict.ts` 辞書（148 項目） / `src/lib/check.ts` 文章チェックの規則（約 55） / `src/data/mail.ts`・`src/lib/mail.ts` メール文例の部品と組み立て / `src/data/kotoba.ts` クッション言葉・書き出し・結び・時候の挨拶 / `src/data/sources.ts` 出典と注意書き
- `src/retention/` 全アプリ共通の「もっと便利に」の欄と Service Worker の登録（`config.ts` だけがアプリごと）
- `src/otherTools.ts` 「ほかの無料ツール」（Dougubako と mojikazoe・nenga・kawaru）

## スクリーンショット

| | |
|---|---|
| ![トップ](docs/screenshot-top.png) | ![辞書](docs/screenshot-jisho.png) |
| ![チェック](docs/screenshot-check.png) | ![時候の挨拶](docs/screenshot-kotoba.png) |
| ![デスクトップ（ダーク）](docs/screenshot-desktop-dark.png) | |
