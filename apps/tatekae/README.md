# Tatekae（たてかえ）— 割り勘・立替の精算 PWA

旅行・飲み会・同居の「誰がいくら立て替えたか」を記録し、**誰が誰にいくら払えば終わるか**を最少の送金回数で出す Web アプリ（MVP）。
ログイン不要・サーバー不要。データは端末の localStorage、共有は URL の `#import=…`（圧縮）で行います。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/tatekae/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

## コマンド

```bash
cd apps/tatekae
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト（精算アルゴリズム・共有・CSV など）
npm run build        # 型チェック + dist/ に出力（sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/tatekae/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す（Playwright + 日本語フォント）
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/tatekae/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/tatekae/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分（`/bosai_site/tatekae/`） |
| `VITE_CONTACT_EMAIL` | お問い合わせ・Pro 事前登録の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」と表示（ビルド時に警告） |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

**注意**: 連絡先メールアドレスはソースに直書きしていません。公開ビルドでは依頼どおりのアドレスを `VITE_CONTACT_EMAIL` に設定してください（件名「【お問い合わせ】Tatekae」は自動で付きます）。
運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/index.html`、`privacy/index.html`）。

例（GitHub Actions）:

```bash
cd apps/tatekae && npm ci && VITE_CONTACT_EMAIL=… npm run build
```

## 機能

- グループ作成（メンバー登録、精算通貨の選択）、サンプル（台湾旅行）
- 立替: 払った人・金額・通貨・メモ・日付・対象メンバー。**均等／金額指定／比率指定**
- 端数: 1 人あたりの単位（1・10・100 円）、端数を負担する人（立て替えた人／自動（最大剰余法）／指定メンバー）。立替ごとに上書き可
- 外貨: 通貨と換算レート（1 単位 = 何円）を手入力。最小単位の整数で計算し、合計が 1 円もずれない
- 精算: 収支を差し引き、**部分集合 DP で厳密に最少回数**の送金を出す（0 でない人が 16 人まで。超えたら貪欲法）。「精算済みにする」は送金記録として残り、取り消せる
- 共有: deflate-raw 圧縮 + base64url を `#import=` に入れた URL。取り込み時は型・上限を検査。同じグループなら上書き／コピーとして取り込み。LINE 共有リンク、共有文・URL のコピー、Web Share
- 収益化の差し込み口: 無料版はグループ 3 つまで（4 つ目で Pro 案内）。CSV 出力は Pro（準備中・mailto で事前登録）。検証用に `localStorage['tatekae:pro']='1'` で Pro 扱い。広告枠 `AdSlot`（既定オフ）
- 入力の手間を減らす: カテゴリのワンタップ入力（食事・交通・宿泊など 7 種。メモから自動推測も）、最近のメモ・金額の候補、電卓入力（「1200+800」「3000×2÷3」。eval は使わない自前の構文解析）と計算キー、立て替えた人は直前の人が既定
- 元に戻す: 立替の削除・精算済み・グループ削除のあと、トーストの「元に戻す」で戻せる
- 集計タブ: メンバーごとの収支（±の棒グラフ）、立替と負担、カテゴリ別の内訳、日ごとの支出。記録タブは日ごとの合計つきタイムライン
- 精算結果の画像保存（レシート風 PNG。対応端末では共有シートで LINE などへ）、送金ごとの「送金メモ」（PayPay などに貼る文）のコピー
- 定期支出: 立替の入力で「毎月くり返す」にすると、毎月その日以降に開いたとき自動で追加（最大 24 か月分。設定でやめられる）
- グループの複製（メンバー・通貨・設定・定期支出を引き継いで記録は空に）
- バックアップ（JSON）の保存と復元（共有と同じ検査を通す。同じグループは上書き、無料版の上限を守る）
- 画面の明るさ: 端末に合わせる／ライト／ダーク（規約ページにも反映、表示前に適用してちらつかない）
- 初回ガイド（3 ステップ・サンプルで試す）、空の状態の案内
- PWA: manifest、アイコン、Service Worker（ネットワーク優先・オフライン時はキャッシュ）
- SEO: トップに説明・使い方・特長・FAQ（JS なしで読める静的 HTML）、`WebApplication` と `FAQPage` の構造化データ、OGP 画像、canonical、sitemap.xml、robots.txt。利用規約・プライバシーポリシーも静的ページ

## 構成

```
src/lib/settle.ts   配分（allocate）・負担額・収支・最少送金（minTransfers）
src/lib/money.ts    通貨・金額の入力/表示/換算
src/lib/share.ts    共有 URL の圧縮・検査付き復元
src/lib/csv.ts      CSV（BOM・数式の無害化）
src/lib/recurring.ts 定期支出 / stats.ts 集計 / backup.ts バックアップ / categories.ts カテゴリ
src/site.ts         SEO 用データ（FAQ・使い方）と head/フッター/sitemap の生成
vite.config.ts      HTML への差し込みと sitemap/robots の出力
e2e/                E2E・axe・SEO・スクリーンショット
docs/               スマホ幅のスクリーンショット
```

## テスト

- 単体 80 件（`tests/`）: 端数・単位・負担者、比率、金額指定、外貨（円↔ドル・ウォン）、収支、最少送金（乱数 300 ケースを総当たりと照合）、共有の往復と不正データ、CSV、保存、電卓、定期支出、カテゴリ推測・集計、バックアップ、複製
- E2E 52 件（mobile + desktop）: グループ作成→立替→精算→精算済み/取り消し、編集・削除・入力エラー、端数、外貨、共有 URL から別コンテキストに取り込み・上書き、壊れた URL、3 グループ上限、CSV、フッター、SEO（JS 無効で FAQ・構造化データ）、外部通信 0 件、電卓・カテゴリ・候補、元に戻す、集計、送金メモ・画像保存、定期支出（時計を進めて確認）、複製、バックアップ復元、ダークモード、初回ガイド、axe（ライト/ダーク、全タブ・入力・ダイアログ・規約）
- Playwright のブラウザ: この環境では `/opt/pw-browsers/chromium` を使います。CI では `npx playwright install --with-deps chromium`
