# 公開の手順書（Cloudflare Pages）

> 現在は GitHub Pages（`.github/workflows/hourly.yml`）で公開しています。この手順書は Cloudflare Pages に移すときのためのものです。
> Cloudflare の画面名や `wrangler` の引数は変わることがあります。**必ず公式ドキュメントで最新を確認してください。**
> この手順書を書いた作業環境からは Cloudflare の公式ドキュメント（developers.cloudflare.com）に接続できず、本文を読めていません。

## 1. 前提

- Node.js 22 以降、npm
- Cloudflare アカウント（Pages を使う）
- このアプリは `apps/freelance-docs/` だけで完結しています（リポジトリの他のファイルには依存しません）

## 2. Pages プロジェクトの設定値

| 項目 | 値 |
|---|---|
| ルートディレクトリ | `apps/freelance-docs` |
| ビルドコマンド | `npm run build`（型チェック → Vite ビルド → 用途別ページ・robots.txt・sitemap.xml の書き出し） |
| 出力ディレクトリ | `dist` |
| 環境変数 | `NODE_VERSION=22` と、下の表の `VITE_*` |

### 環境変数（すべて公開してよい値だけ。`.env.example` に同じ一覧）

| 変数 | 用途 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 本番 URL（末尾スラッシュなし）。OGP の URL・画像、canonical、sitemap に使う | OGP の URL・画像と canonical を出さない。sitemap を作らない |
| `VITE_NOINDEX` | `true` で `<meta name="robots" content="noindex">` と robots.txt の全面 Disallow | **既定は `true`**（公開の意思決定までは検索に載せない） |
| `VITE_PREREGISTER_URL` | 有料プランの事前登録フォーム（外部サービス） | 「公開時に受付を開始します」と表示 |
| `VITE_ANALYTICS_PROVIDER` / `VITE_ANALYTICS_ID` | 計測（`plausible` / `cloudflare` / `ga4`） | 計測タグを一切読み込まない |
| `VITE_OPERATOR_NAME` / `VITE_OPERATOR_ADDRESS` / `VITE_OPERATOR_PHONE` / `VITE_CONTACT_EMAIL` | 法務ページの運営者表示 | 「【要記入】」と表示し、ページ上部に「雛形です」の帯 |

`VITE_*` はビルド時に埋め込まれます。値を変えたら再ビルド（再デプロイ）が必要です。

## 3. 手元からの手動デプロイ

```bash
cd apps/freelance-docs
npm ci
npm run build
npx wrangler pages deploy dist --project-name <プロジェクト名>
```

`wrangler.toml` に `name` と `pages_build_output_dir = "dist"` を書いてあります。初回は `npx wrangler login` が必要です。

## 4. 独自ドメインと検索エンジンへの公開

1. Pages の管理画面でカスタムドメインを追加する
2. `VITE_SITE_URL` に本番 URL（例 `https://docs.example.com`）を設定する
3. 公開してよいと決めたら `VITE_NOINDEX=false` にして再デプロイする
4. `https://<ドメイン>/robots.txt` が `Allow: /` になり、`/sitemap.xml` が出ていることを確認する

## 5. 公開前チェックリスト

- [ ] 法務ページ（利用規約・プライバシーポリシー・特定商取引法に基づく表記）の「【要記入】」が0件
- [ ] 法務ページを専門家（弁護士等）に確認してもらった（雛形のままでは公開しない）
- [ ] 事前登録フォームの URL（`VITE_PREREGISTER_URL`）と、そのフォームの個人情報の扱い
- [ ] 計測を入れる場合: プロバイダの設定と、下記の CSP 変更。プライバシーポリシーの記述が自動で切り替わることを確認
- [ ] `npm run e2e` がすべて通る
- [ ] `npm run lighthouse` の4指標が目標以上
- [ ] `src/config/rules.ts` の制度の確認日（`checkedOn`）を公開日に近い日付で見直した
- [ ] OGP の表示確認（SNS のカード検証ツールで `ogp.png` が出るか）

## 6. GitHub Actions の入れ方

`ci/freelance-docs.yml.example` を `.github/workflows/freelance-docs.yml` にコピーします（このリポジトリでは置いていません）。

- lint → test（カバレッジ）→ build → Playwright（日本語フォント `fonts-noto-cjk` を入れる）→ 成果物の保存
- デプロイのジョブはコメントアウトしてあります。使う場合はシークレット `CLOUDFLARE_API_TOKEN` `CLOUDFLARE_ACCOUNT_ID` と、リポジトリ変数 `VITE_*` を設定してください
- **印刷の基準画像**（`e2e/__screenshots__/`）はこの作業環境のフォントで撮っています。CI で差が出たら、CI と同じ環境で `npm run e2e:update` を実行して撮り直してください

## 7. セキュリティヘッダーと CSP

`public/_headers`（Cloudflare Pages の形式）で次を返します。

- `Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`
- `X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy`、`X-Frame-Options: DENY`
- `/assets/*` は1年キャッシュ（ファイル名にハッシュが入る）、`/index.html` と `/` は `no-cache`

インラインスクリプトは使っていません。zod の高速化（`new Function`）も無効にしてあり、E2E の smoke テストでこの CSP をかけた状態で違反が出ないことを確認しています。

計測を入れる場合に CSP へ足すホスト:

| プロバイダ | `script-src` | `connect-src` |
|---|---|---|
| plausible | `https://plausible.io` | `https://plausible.io` |
| cloudflare | `https://static.cloudflareinsights.com` | `https://cloudflareinsights.com` |
| ga4 | `https://www.googletagmanager.com` | `https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com` |

（各プロバイダの最新の必要ホストは公式ドキュメントで確認してください。）

## 8. 制約

- アプリ内の画面はハッシュ（`#/list` など）です。検索エンジン向けには、トップと用途別ページ9件（`/seikyusho/` など）を build 時に静的な HTML として書き出し、sitemap.xml に載せています。
- `VITE_SITE_URL` のパス部分（例 `/bosai_site/freelance-docs/`）をアセットの base にします。サブパスで配信する場合は必ず設定してください。
- サービスワーカーは入れていません（古い版が残る事故を避けるため）。オフラインでは使えません。
- データは利用者の端末の localStorage にだけあります。端末をまたいだ同期はありません。

## 9. 未実施の確認（この作業環境でできなかったこと）

| 確認 | 状況 |
|---|---|
| 実際のデプロイ・独自ドメイン・HTTPS | 方針によりデプロイしていない |
| `_headers` が Cloudflare 上で実際に効くか | 未確認（E2E では同じ CSP をテスト側で付けて確認） |
| Cloudflare 公式ドキュメントの最新手順 | 作業環境から接続できず未読 |
| `wrangler pages deploy` の実行 | 未実行（アカウントなし） |
| GitHub Actions の雛形の実行 | 未実行（`.github/` に置かない方針） |
| 計測タグを有効にした状態の E2E | 未実施（単体テストで、送る内容がイベント名だけであることは確認） |
| Safari・Firefox での表示と印刷 | 未確認（Chromium のみで確認） |
| OGP のカード表示 | 未確認（公開 URL がないため） |

Lighthouse は実行できました（モバイル設定・`VITE_NOINDEX=false` でビルドしたトップページ）。結果は README を参照してください。既定の `VITE_NOINDEX=true` のままだと、SEO は noindex のため 63 前後になります（意図どおり）。
