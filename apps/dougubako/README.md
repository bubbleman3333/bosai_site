# Dougubako（どうぐばこ）— 無料ツールの入口

`https://bubbleman3333.github.io/bosai_site/tools/` に置く、公開中のツールすべての入口（ハブ）です。
ツールの一覧（カテゴリ別）、キーワード検索（「pdf」「税込」「qr」などで各アプリの**用途別ページへ直接**飛べる）、
よく使われる組み合わせ、新着、デスクトップアプリのダウンロード案内（OS 別・署名なしの警告の開き方）、お気に入り（端末に保存）、ダークモードがあります。

- 技術: Vite + TypeScript（strict）+ Preact。ページの中身はビルド時に静的 HTML として書き出し、ブラウザ側は検索・お気に入り・テーマだけを足す（JavaScript なしでも一覧とリンクは読める）
- 外部通信なし（フォント・解析・広告なし。E2E で 0 件を確認）
- このディレクトリだけで完結します（`.github/` や他の apps は変更していません。テストで他のアプリのソースを**読む**だけ）

| トップ | 検索 | カテゴリ |
|---|---|---|
| ![トップ](docs/desktop-top.png) | ![検索](docs/desktop-search.png) | ![カテゴリ](docs/desktop-category.png) |

| お気に入り（ダーク） | デスクトップアプリ（ダーク） | スマホ |
|---|---|---|
| ![お気に入り](docs/desktop-dark-favs.png) | ![デスクトップ](docs/desktop-dark-desktop.png) | ![スマホ](docs/mobile-search.png) |

## ページ

| パス | 内容 | 構造化データ |
|---|---|---|
| `/tools/` | 検索・お気に入り・新着・カテゴリ別の一覧・組み合わせ・FAQ | WebSite（SearchAction `?q=`）・ItemList・FAQPage |
| `/tools/bunsho/` `keisan/` `gazou-pdf/` `okane/` `shigoto/` `kurashi/` | カテゴリ別。各ツールの全用途別ページへのリンク | BreadcrumbList・ItemList |
| `/tools/desktop/` | Hikidashi・Shotdana・Komado のダウンロード（OS 別）と警告の開き方、Tedori の Chrome 拡張（近日公開） | BreadcrumbList・ItemList・SoftwareApplication |
| `/tools/terms/` `privacy/` | 利用規約・プライバシーポリシー（運営者名は【運営者名】のまま） | — |

すべてのページに canonical・OGP（`og.png`）・description を入れ、`sitemap.xml` と `robots.txt` を書き出します。

## コマンド

```bash
cd apps/dougubako
npm ci
npm run dev          # 開発サーバー
npm run typecheck
npm test             # 単体テスト（Vitest）
npm run build        # dist/ に出力
npm run e2e          # E2E（Playwright。ビルドして /bosai_site/tools/ で配信して実行。axe・スクリーンショットも）
npm run verify       # まとめて
npm run gen:assets   # og.png・apple-touch-icon.png を作り直す
```

## ビルド時の環境変数

| 変数 | 例 | 説明 |
|---|---|---|
| `VITE_SITE_URL` | `https://bubbleman3333.github.io/bosai_site/tools/` | 公開 URL（canonical・OGP・sitemap）。base もここから決まる |
| `VITE_CONTACT_EMAIL` | （ワークフローの値） | お問い合わせ先。ソースには書かない。未設定なら「準備中」 |
| `VITE_APPS_ROOT` | `/bosai_site/` | 各アプリの置き場所。既定は公開 URL の 1 つ上 |
| `VITE_BASE` | `/bosai_site/tools/` | 任意。既定は公開 URL のパス |
| `VITE_NOINDEX` | `true` | 検索エンジンに載せないとき（既定は載せる） |

Pages に載せるときのワークフローの例（`.github/workflows/hourly.yml` は変更していません）:

```bash
(cd apps/dougubako && npm ci --no-audit --no-fund && \
  VITE_SITE_URL="$PAGES_ROOT/tools/" npm run build)
rm -rf dist/tools && cp -r apps/dougubako/dist dist/tools
```

デスクトップアプリの版はビルド時に `apps/<id>/package.json` の `version` から読みます（GitHub Releases のタグ `<id>-v<版>` と配布ファイル名を組み立てる）。
`package.json` の版を上げたら、同じ版のリリースを出すまでダウンロードリンクは 404 になるので、リリース後にハブをビルドし直してください。

## ツールを足す・変える

`src/data/tools.ts` に 1 件足すだけで、一覧・カテゴリ・検索・新着・sitemap・構造化データに反映されます。

- 公開前のものは `status: 'soon'`（「近日公開」と表示。リンクはハブ内の紹介へ）。公開したら `'live'` にして `landings` を足す
- `id` は公開 URL のディレクトリ名（`/bosai_site/<id>/`）。ソースのディレクトリ（`apps/<dir>/`）が違うときだけ `dir` を書く（例: Tedori の Web 版は `id: 'tedori'`・`dir: 'tedori-web'`。`hourly.yml` のループの外で `apps/tedori-web/dist` を `dist/tedori` にコピーしている）
- 同じ名前の Web 版と Chrome 拡張は別の `id` にする（拡張は `tedori-ext`）。カードの `id`・お気に入り・検索のキーが衝突しない
- 用途別ページ（`landings`）は各アプリの `site.ts` の `LANDINGS` と**過不足なく一致**させる。`tests/catalog.test.ts` が各アプリのソースを読みこんで確かめ、`hourly.yml` の配置対象に入っているかも見ます
- 組み合わせは `src/data/combos.ts`、カテゴリは `src/data/categories.ts`

## テスト

- 単体（100 件）: 一覧データと各アプリの LANDINGS・配置・electron-builder の配布ファイル名の一致、検索（pdf・税込・qr・カナ/全角の正規化）、head・構造化データ・sitemap・リンク先・id の重複、お気に入りの保存値、メールアドレスがソースにないこと
- E2E（49 件、スマホ幅とデスクトップ幅）: 検索 → 用途別ページへのリンク・Enter で移動・キーボード操作、カテゴリページ、お気に入り（追加・再読みこみ・別ページ・削除）、テーマ、デスクトップのダウンロードリンクと OS 推定、外部通信 0 件、JavaScript なし、SEO、axe（ライト/ダーク、WCAG 2.1 AA + best-practice）

## 各アプリからのリンク

公開中の Web ツール（Tojiru を除く 16 個）のフッター（と用途別ページの下部）に「ほかの無料ツール」として、Dougubako と関連ツール 2〜3 個へのリンクがあります。
一覧は各アプリの `otherTools.ts`（freelance-docs は `src/config/otherTools.ts`）で、リンク先はビルド時の `VITE_APPS_ROOT`（既定 `/bosai_site/`）から組み立てます。
`tests/catalog.test.ts` が、そのリンク先が公開中のツールで、名前がこのハブと同じかを確かめます（Tojiru 自身のリンクは Tojiru の作業で足す）。

## 残っていること

- Tedori の Chrome 拡張（`tedori-ext`）は公開されたら `status: 'live'` に（Web 版 `tedori` は公開済み）
- Tojiru のフッターへの「ほかの無料ツール」（Tojiru は別セッションの担当）
- 規約の運営者名（【運営者名】）
