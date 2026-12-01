# Tedori（てどり）Web 版 — フリマの手数料・送料・利益の計算

メルカリ・楽天ラクマ・Yahoo!フリマの販売手数料・送料・手取り・利益を計算する Web ツール（各社の非公式ツール）。
Chrome 拡張「Tedori — フリマ手取り計算」（`apps/chrome-ext/`、ストア審査前）の計算ロジックを複製し、拡張を入れていない人も検索から使えるようにしたもの。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/tedori/`
- このディレクトリだけで完結します（`.github/` や他の apps、拡張側は変更していません）

## コマンド

```bash
cd apps/tedori-web
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト
npm run build        # 型チェック + dist/（ランディング 9 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/tedori/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す
```

## 公開時の注意（/tedori/privacy.html）

同じフォルダ `/bosai_site/tedori/` には、Chrome 拡張のプライバシーポリシー `privacy.html`（`apps/chrome-ext/store/privacy-policy.html` を hourly.yml がコピー）が置かれています。
Web 版の `dist/` には `privacy.html` を作りません（ビルドで消し、E2E でも確認）。Web 版のポリシーは `/tedori/privacy/`、規約は `/tedori/terms/` です。
デプロイでは `dist/` を `dist/tedori/` に置いてから、拡張の `privacy.html` をコピーしてください。

```bash
(cd apps/tedori-web && npm ci && VITE_SITE_URL="$PAGES_ROOT/tedori/" npm run build)
rm -rf dist/tedori && cp -r apps/tedori-web/dist dist/tedori
cp apps/chrome-ext/store/privacy-policy.html dist/tedori/privacy.html
```

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/tedori/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所 | `/bosai_site/` |
| `VITE_CHROME_EXT_URL` | Chrome ウェブストアの URL。入れると拡張の案内がリンクになる | 「近日公開」 |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 3 つそろったときだけ広告枠 | オフ（外部通信 0 件） |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否 | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## 料率・送料（1 か所: `src/core/config.ts`）

- 料率（拡張と同じ）: メルカリ 10%、楽天ラクマ 10%（4.5〜10% から選べる）、Yahoo!フリマ 5%。1 円未満は切り捨て（設定で四捨五入・切り上げ）
- 最低価格: メルカリ・ラクマ 300 円、Yahoo!フリマ 100 円
- 送料: 3 サービス × 主な配送方法 25 件。**公式ページで再確認できていないため、すべて「要確認」の印**（基準日 2026-11）。利用者が「設定」で直すと印が外れ、端末に保存される。公開前に公式の金額で `DEFAULT_SHIPPING` を見直すこと
- 画面に基準日と「公式で確認を」の注意、フッター・説明・規約に「非公式」を明記

## 機能

- 計算: 販売手数料・送料・手取り・利益・利益率（値札カード）、送料込み／着払い、±100 などの増減、赤字・最低価格未満の警告、全角数字・カンマ対応
- 3 サービス比較: 同じ大きさの配送方法（ネコポス同士など）の料金で比較し、いちばん残るものに印・差額
- 逆算: 目標利益（円）または利益率（%）から最低の販売価格（端数まで考慮）、10 円・100 円単位のキリのいい価格、「この価格で計算」
- 送料比較: 配送方法を安い順に、大きさの目安・手取り・利益、「この送料で計算」
- 値下げ: 黒字（または最低利益）を守れる下限の価格を 3 サービス分、値下げ幅（100〜2,000 円・5〜30%）ごとの利益表、頼まれた価格の判定
- まとめて: 複数商品の表（追加・複製・削除）、合計と赤字の件数、表計算ソフトからの貼り付け（タブ／CSV、出品先名の列）、CSV 書き出し（BOM・数式の無害化）
- 履歴: 保存（メモつき・200 件）、しぼりこみ、計算に戻す、CSV、全削除
- 設定: 料率・端数・既定の出品先、送料の上書き（要確認を外す）・初期値に戻す、テーマ、データの全削除
- 共有 URL（条件を `#` 以降に入れる＝サーバーへ送られない）、Web Share、入力の自動保存、ダークモード、キーボード操作（`/`・`Alt+1〜7`・`←→`・`D`・`?`）、スマホの下部固定バー
- Chrome 拡張への導線（`VITE_CHROME_EXT_URL` が空のあいだは「近日公開」）
- リピーター化: 各アプリと同じ `src/retention/` と「ほかの無料ツール」（chijimi・sanyo・hakaru）
- SEO: トップ＋用途別ランディング 9 ページ（`mercari-tesuryo/` `rakuma-tesuryo/` `yahoo-flea-tesuryo/` `rieki-keisan/` `hikaku/` `gyakusan/` `soryo-hikaku/` `nesage/` `matome-keisan/`）を静的生成。各ページで該当タブ・出品先が最初に開く。説明・使い方・FAQ、構造化データ（WebApplication／BreadcrumbList・HowTo・FAQPage）、パンくず、canonical、OGP、sitemap.xml、robots.txt

## テスト

- 単体 52 件（`tests/`）: 手数料の端数（切り捨て・四捨五入・切り上げ）、逆算が全サービス × 全端数（ラクマの全料率も）で最小価格になること（1 円下・300 円下まで総当たりで確認）、利益率での逆算、値下げの下限と段階表、送料（要確認・上書き・同じ大きさの読みかえ）、共有 URL の往復と不正値、設定の検査、履歴・まとめて・貼り付け・CSV
- E2E 49 件（mobile + desktop。`seo`・`a11y`・`cls`・`retention`・`other-tools`・`screenshots` は mobile のみ）: 各機能、共有 URL を別コンテキストで開く（外部通信 0 件）、全ランディング（JS なし）とタブ・出品先の初期表示、sitemap・robots、`dist/privacy.html` が無いこと、規約、全ページ・全タブで外部通信 0 件、CLS、横にはみ出さない、キーボード、axe（ライト/ダーク・全タブ）
- スクリーンショット: `docs/`（スマホ幅）
