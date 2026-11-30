# 公開手順（DEPLOY.md）

この文書は、多言語掲示物メーカーを Cloudflare Pages で公開するための手順です。**まだデプロイはしていません。** ここに書いた設定は、公開する人が行います。

静的ファイルだけで動くアプリなので、Netlify や GitHub Pages など他の静的ホスティングでも公開できます。その場合、`_headers` が使えるかはホスティングによって違います。

## 1. Cloudflare Pages の設定値

| 項目 | 値 |
|---|---|
| フレームワーク | なし（None） |
| ルートディレクトリ | `apps/inbound-signs`（独立リポジトリに移したら空欄） |
| ビルドコマンド | `npm ci && npm run build` |
| ビルド出力ディレクトリ | `dist` |
| Node.js のバージョン | 22（`.node-version` で指定済み） |

`npm run build` は `vite build` のあとに `scripts/gen-static.mjs` を実行します。`dist/` に次のファイルが出力されます。

- `robots.txt`
- `_headers`
- `sitemap.xml`（`VITE_SITE_URL` があるときだけ）
- `manifest.webmanifest`
- `sw.js`

### 環境変数

| 変数 | 用途 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 本番 URL（`https://example.com/` の形）。canonical・OGP・sitemap・**QR のベース URL** に使う | QR のベースは表示中のページの URL。canonical と OGP の絶対 URL は出さない |
| `VITE_ALLOW_INDEXING` | `true` のときだけ検索エンジンに載せる | `noindex`、`robots.txt` は全拒否 |
| `VITE_PREREGISTER_URL` | 事前登録フォーム（外部。`https://` のみ） | 「受付フォームは準備中」と表示 |
| `VITE_ANALYTICS_SRC` | 計測スクリプトの URL（`https://` のみ） | 計測なし（外部通信なし） |
| `VITE_ANALYTICS_ATTRS` | 計測スクリプトに付ける属性（JSON。`data-*` などだけ通す） | なし |

`.env.example` に同じ一覧があります。環境変数を変えたら、再ビルド（再デプロイ）が必要です。値はビルド時に埋め込まれます。

## 2. プレビュー環境

- プレビュー環境（ブランチごとのデプロイ）では、**`VITE_ALLOW_INDEXING` を設定しない**でください。プレビューの URL が検索に載るのを防ぎます。
- プレビュー環境でも `VITE_SITE_URL` は本番の値にしておくのがおすすめです。そうすれば、プレビューで作った QR も本番 URL を指します。

## 3. 独自ドメインと `VITE_SITE_URL`

- QR コードには、閲覧ページの URL がそのまま入ります。**ドメイン（または `VITE_SITE_URL`）を変えると、印刷済みの QR はすべて読めなくなります。** 公開前にドメインを決めてから QR を配ってください。
- ドメインを移す必要がある場合は、旧ドメインを残し、旧ドメインから新ドメインへハッシュ（`#m=...`）を保ったまま転送してください。ハッシュはサーバーに届かないため、サーバー側のリダイレクトだけでは転送できません。旧ドメインに「`location.replace(新URL + location.hash)`」だけを行うページを置く必要があります。

## 4. 手動アップロード（Git 連携を使わない場合）

```bash
cd apps/inbound-signs
npm ci
VITE_SITE_URL=https://signs.example.com/ npm run build
npm run check:release        # 公開前チェック（下の 5）
npx wrangler pages deploy dist --project-name <プロジェクト名>
```

（この計画ではデプロイしないので、上のコマンドは実行していません。）

## 5. 公開前チェックリスト

`npm run check:release` で自動確認できる項目には「自動」と付けています。今の状態（法務ページが未記入）では、**このコマンドは失敗するのが正しい**です。

- [ ] （自動）`VITE_SITE_URL` が `https://` で始まる本番 URL になっている
- [ ] （自動）`dist/` に次がある：`robots.txt`、`manifest.webmanifest`、`og.png`、`sw.js`、`_headers`、`index.html`
- [ ] （自動）法務ページ 3 枚（`public/legal/*.html`）の【 】を記入し、専門家の確認を受けた
- [ ] （自動・警告）`VITE_PREREGISTER_URL` に事前登録フォームを設定した
- [ ] （自動・警告）訳文のネイティブ確認をした（確認した言語は辞書の `meta.reviewed` を `true` にする）。タイ語・ベトナム語は特に
- [ ] アレルゲン品目を、消費者庁の最新の一覧と照合した（出典 URL は作成画面のフッターと `src/config.ts`）。改正があれば `src/data/allergens.ts` の**末尾に**追加し、確認日を更新する
- [ ] 実機のスマホ（iPhone と Android）で、印刷した QR を読めた。分割 QR は全枚数を確認した
- [ ] Safari・Firefox で印刷プレビューを確認した（Chromium 以外は未確認）
- [ ] Lighthouse を本番 URL で実行した（`npm run lighthouse` はローカルの値）

## 6. 計測の設定例

計測は既定でオフです。入れる場合は次の点を守ってください。

- **閲覧ページ（`#m=`）では計測スクリプトを読み込みません**（アプリ側で止めています）。URL のハッシュにメニュー内容が入っているためです。
- 作成画面でも、**ハッシュを送る設定（ハッシュベースのルーティング計測、Plausible の `script.hash.js` など）は使わない**でください。
- 送るイベントは `preregister_open`（プランを開いた）と `preregister_form_click`（外部フォームへ進んだ）の 2 つだけで、属性は `plan` だけです。
- 計測を入れたら、プライバシーポリシー（`public/legal/privacy.html` の 3）を書き換えてください。

**Plausible**

```
VITE_ANALYTICS_SRC=https://plausible.io/js/script.js
VITE_ANALYTICS_ATTRS={"data-domain":"signs.example.com"}
```

カスタムイベント（`preregister_open` など）は、Plausible の管理画面で Goal として登録します。

**Cloudflare Web Analytics**

```
VITE_ANALYTICS_SRC=https://static.cloudflareinsights.com/beacon.min.js
VITE_ANALYTICS_ATTRS={"data-cf-beacon":"{\"token\":\"<トークン>\"}"}
```

Cloudflare Web Analytics はページビューだけを数えます（カスタムイベントは送られません）。

CSP（`_headers`）には、`VITE_ANALYTICS_SRC` のオリジンが `script-src` と `connect-src` に自動で入ります。Cloudflare Web Analytics の送信先（`cloudflareinsights.com`）はスクリプトと別のオリジンです。必要なら `scripts/lib/static.mjs` の `csp()` に追加してください。

## 7. 更新時の注意

- **Service Worker**：`autoUpdate` と `skipWaiting` にしています。新しい版をデプロイすると、次の読み込みで新しい Service Worker が有効になり、その次の読み込みから新しい画面になります。`index.html`・`sw.js`・`manifest.webmanifest` は `_headers` で `no-cache` です。古い画面が残る場合は、ページを 2 回読み込み直してください。
- **アレルゲン・ピクトグラムの順序は変えない**：QR のデータは品目の並び順をビット位置として使っています。品目の削除・並べ替えをすると、印刷済みの QR の表示が変わります。追加は末尾だけにしてください。
- **QR のデータ形式（ワイヤ形式）**：v1（第1弾）と v2 の復元を残しています。形式を変えるときは、古い形式の復元を消さないでください（テスト `codec.test.ts` に第1弾の実ペイロードを固定しています）。
- **法務ページ**：`public/legal/` は Service Worker の画面遷移の代替（`navigateFallback`）から外しています。

## 8. ロールバック

Cloudflare Pages の「デプロイ」一覧から以前のデプロイを選び、「ロールバック」を実行します。Service Worker があるので、利用者の画面が戻るのは次の読み込みの後です。

データは利用者の端末にしかないので、ロールバックでデータは消えません。ただし、新しい版で保存したデータの形式（`schema`）が古い版で読めない場合があります。今は `schema: 2` だけを使っています。
