# 推し活いきもの診断 — 公開手順書（DEPLOY.md）

この手順書だけで、第三者が Cloudflare Pages に公開できるように書いています。
**まだデプロイ・外部サービスへの登録は一度もしていません。** 以下はすべて公開する人が行う作業です。

---

## 1. 前提

- Node.js 22（`apps/shindan/.node-version`）
- 静的サイトです。サーバー・データベース・秘密の鍵は不要です
- ビルド成果物は `apps/shindan/dist/`
- 環境変数を何も設定しない既定のビルドでは、外部ホストへの通信は 1 件も発生しません（E2E で確認しています）

## 2. Cloudflare Pages の設定（Git 連携）

1. Cloudflare ダッシュボード → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** で、このリポジトリを選ぶ
2. ビルド設定:

   | 項目 | 値 |
   |---|---|
   | Framework preset | None |
   | **Root directory** | `apps/shindan` |
   | Build command | `npm ci && npm run build` |
   | Build output directory | `dist` |
   | Production branch | 公開に使うブランチ（例 `main`） |

3. Node のバージョンは `apps/shindan/.node-version`（22）が自動で使われます。使われない場合は環境変数 `NODE_VERSION=22` を足してください
4. **環境変数**（Settings → Environment variables）を次章の表のとおり入れます。**Production と Preview で `VITE_SITE_URL` を分けてください**（Preview は `https://<branch>.<project>.pages.dev` など）
5. **Save and Deploy**
6. 独自ドメイン: Pages のプロジェクト → **Custom domains** → **Set up a custom domain**。DNS が Cloudflare にあれば自動で設定されます。独自ドメインにしたら `VITE_SITE_URL` をそのドメインに変えて再デプロイします

手動でデプロイしたい場合（Git 連携なし）:

```bash
cd apps/shindan && npm ci && npm run build && npx wrangler pages deploy dist
```

GitHub Actions からデプロイしたい場合は `ci/shindan-deploy.yml.example` を `.github/workflows/` にコピーして使います（Secrets に `CLOUDFLARE_API_TOKEN`・`CLOUDFLARE_ACCOUNT_ID` を入れる。値はこのリポジトリには書いていません）。CI（テスト）は `ci/shindan-ci.yml` を同じくコピーします。

### 2.1 Cloudflare Pages での動き

- `dist/404.html` があるので、存在しないパスは **404 ステータス**でアプリの「ページが見つかりません」画面になります（SPA フォールバックはしません）
- トップ・タイプ 12・図鑑・相性 78・規約などは実ファイルがあるので直接開けます。末尾スラッシュなし（`/t/go-say`）は Cloudflare が `/t/go-say/` へリダイレクトします
- `public/_headers` で、`/assets/*` は 1 年キャッシュ（ファイル名にハッシュ入り）、`/og/*` は 1 日、全体に `X-Content-Type-Options: nosniff`・`Referrer-Policy` を付けています
- **CSP（Content-Security-Policy）は入れていません。** AdSense や GA4 は読みこむ先が多く、CSP と衝突しやすいためです。入れる場合は、有効にした計測・広告サービスの公式ドキュメントにある許可先を確認し、プレビュー環境で広告・計測が動くことを確かめてから本番に入れてください

## 3. 環境変数

すべて「公開されて困らない値」です。秘密の値はありません（`.env.example` にも同じ一覧があります）。

| 変数 | 用途 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾スラッシュなし）。OGP・canonical・sitemap・シェア URL | `https://example.com`＋ビルド時に警告 |
| `VITE_BASE` | サブパス配信のときのベースパス（例 `/shindan/`） | `/` |
| `VITE_OPERATOR_NAME` | 運営者名（規約・ポリシー・運営者情報） | `【運営者名】`＋注意書き |
| `VITE_CONTACT_URL` | お問い合わせ先（フォームの URL か `mailto:`） | `【お問い合わせ先】`＋注意書き |
| `VITE_GA_ID` | GA4 の測定 ID（`G-…`） | 計測タグを読みこまない |
| `VITE_PLAUSIBLE_DOMAIN` | Plausible に登録したドメイン | 読みこまない |
| `VITE_ADSENSE_CLIENT` | AdSense のパブリッシャー ID（`ca-pub-…`） | 広告枠はプレースホルダ。`ads.txt` を出力しない |
| `VITE_ADSENSE_SLOT_TOP` / `VITE_ADSENSE_SLOT_RESULT` | 広告ユニット ID（トップ下・結果下） | 同上 |
| `VITE_AMAZON_TAG` | Amazon アソシエイトのトラッキング ID（`xxx-22`） | おすすめグッズ枠はプレースホルダ |
| `VITE_RAKUTEN_AFF_ID` | 楽天アフィリエイト ID | 同上 |

- 有効にしたサービスは、プライバシーポリシーの「外部送信について」の表に自動で行が出ます
- 本番ビルドの確認: `CHECK_SITE_URL=1 npm run check:dist` で、`dist/` に `example.com` が残っていないことを確かめられます
- 本番 URL でビルドしたのに運営者名・お問い合わせ先が未設定だと、ビルド時に警告が出ます

## 4. 公開前チェックリスト

- [ ] `VITE_SITE_URL` を本番の URL にしてビルドし、`CHECK_SITE_URL=1 npm run check:dist` が通る
- [ ] `VITE_OPERATOR_NAME`・`VITE_CONTACT_URL` を設定し、規約・ポリシー・運営者情報に「このページは雛形です」が出ていない
- [ ] `src/data/legal.ts` の `LEGAL_DATE`（制定日）を公開日に書き換えた
- [ ] 規約・プライバシーポリシーの内容を運営者が読んで確認した。**これらは雛形で、法律の専門家の確認を受けたものではありません。** 必要に応じて専門家に相談してください
- [ ] **商標の確認**: 「推し活いきもの診断」について J-PlatPat（特許情報プラットフォーム）で同一・類似の商標が無いか調べた（計画担当の Web 検索では同名の診断は見つかっていないが、正式な商標調査はしていない）。「動物占い」は登録商標なので使っていない
- [ ] 英語版（`/en/`）の文章を英語話者に読んでもらった（名称は計画書で確定、本文は実装担当の訳）
- [ ] X と LINE でタイプページの URL を貼り、カード（画像・タイトル）が出る。X は Card Validator が無くなったので、実際に下書きへ貼って確認する
- [ ] スマホ実機で、診断 → 結果 → カード画像の保存 → 相性ページ、が動く
- [ ] Google Search Console にサイトを登録し、`sitemap.xml` を送信した

## 5. 広告（AdSense）審査前チェックリスト

- [ ] 独自ドメインで公開している（`*.pages.dev` のままでは審査に出せない場合がある）
- [ ] 運営者情報（`/about/`）・プライバシーポリシー（`/privacy/`）・お問い合わせ先がフッターからたどれる
- [ ] 仮の文字（`【運営者名】` など）が残っていない
- [ ] 十分な本文がある: タイプ紹介 12 ページ＋図鑑。相性ページは noindex（薄い内容と見なされないように）
- [ ] `VITE_ADSENSE_CLIENT` を入れてビルドし、`/ads.txt` が `google.com, pub-…, DIRECT, f08c47fec0942fa0` になっている
- [ ] 広告枠に「広告」ラベルがあり、本文と区別できる（質問中の画面には広告を出さない作り）
- [ ] プライバシーポリシーに第三者配信（Cookie）の説明がある（雛形に記載済み）

## 6. アフィリエイトの注意

- **Amazon アソシエイト**: 申しこみ後、`VITE_AMAZON_TAG` を設定すると、おすすめグッズ枠が Amazon の検索リンクになり、枠の下とプライバシーポリシーに「Amazon のアソシエイトとして、当サイトは適格販売により収入を得ています。」が出ます
- **楽天アフィリエイト**: `VITE_RAKUTEN_AFF_ID` を設定すると楽天の検索リンクも並びます
- **リンクの URL 形式は `src/lib/affiliate.ts` の 1 関数に閉じこめています。公開前に、各社の管理画面で「検索結果へのリンク」の正しい形式を確認し、必要なら直してください**（各社の規約で、検索リンクの扱いや ID の付け方が決まっています）
- 個別の商品ページにしたい場合は `src/data/affiliate.ts` の上書き表にカテゴリ名 → URL を書きます
- 枠には「PR」ラベル、リンクには `rel="sponsored nofollow noopener"` を付けています（ステルスマーケティング規制への配慮）

## 7. みんなの結果（`stats.json`）の更新手順

サーバーが無いので、計測ツールの数字を運営者が書き出して `public/stats.json` に置きます。**`updatedAt` があり、`total` が 100 以上のときだけ画面に出ます。** うその数字は入れないでください。

1. GA4 → **探索** → 自由形式
   - ディメンション: **イベント名**、カスタムディメンション **type**（事前に「管理 → カスタム定義」で、イベントパラメータ `type` をイベントスコープのカスタムディメンションとして登録しておく）
   - 指標: **イベント数**
   - フィルタ: イベント名 = `quiz_complete`
   - 期間: 集計したい期間
2. タイプ（`go-say` など 12 種）ごとのイベント数を書き出す（CSV）
3. `apps/shindan/public/stats.json` を次の形で更新する。`total` は 12 タイプの合計

   ```json
   { "updatedAt": "2026-12-31", "total": 1234, "counts": { "go-say": 120, "go-dig": 98, "…": 0 } }
   ```

4. コミットして再デプロイ（`stats.json` は `/og/*` と違いキャッシュ指定なし。反映はデプロイ直後）

Plausible の場合は **Goal Conversions** で `quiz_complete` のカスタムプロパティ `type` 別の件数を使います。

## 8. 公開後の確認

- `https://<ドメイン>/robots.txt` の `Sitemap:` 行が本番の URL になっている
- `https://<ドメイン>/sitemap.xml` に相性ページが入っていない
- 存在しない URL が 404 ステータスになる（ブラウザの開発者ツールで確認）
- GA4 のリアルタイムで `view_top`・`quiz_complete` が届く（設定した場合）
