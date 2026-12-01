# Hiroba（ひろば）— 日程調整と出欠のまとめ（サーバーなし）

幹事が候補日を選んで URL を送り、参加者が ○△× で回答して「回答コード」を返し、幹事が貼り付けて集計する Web アプリ。
ログイン不要・サーバー不要。イベントは共有 URL の `#e=…`、回答は回答コード `HB1.…`（回答 URL は `#a=…`）に圧縮して入れ、内容をサーバーへ送りません。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）。QR コードは `qrcode-generator`（npm から同梱、apps/qrin と同じ）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/hiroba/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

## コマンド

```bash
cd apps/hiroba
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト
npm run build        # 型チェック + dist/ に出力（ランディング 10 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/hiroba/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/hiroba/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/hiroba/` |
| `VITE_BASE` | 配信パス（Vite の base。ランディングが別階層にあるので絶対パス） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・Pro 事前登録・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（「ほかの無料ツール」のリンク先） | `/bosai_site/` |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## 回答の集め方（サーバーなし）

1. 幹事がイベントを作る → 共有 URL（`…/hiroba/#e=HB1.z…`）を LINE・QR コードで送る
2. 参加者は URL を開いて回答 → 回答コード（`HB1.r…`）と回答 URL ができる → 「LINE で幹事に送る」
3. 幹事は届いたメッセージを「取り込み」に貼る（何人分まとめても、文章が混ざっていてもコードだけ拾う）。回答 URL を幹事の端末で開いても取り込める
   - 同じ人（同じ回答者 ID、または敬称・全角半角・空白を無視して同じ名前）は新しい回答で上書き。古い回答・別イベントの回答は取り込まない
   - 幹事が候補日を編集しても、取り込み済みの回答と古い URL からの回答を日時で新しい候補に付け替える（回答に候補日の版 `cv` を入れている）

## 機能

- 日程調整: カレンダーで候補を複数選択（時間帯のプリセットと自由入力、同じ日に複数の時間帯）、連続した日の一括追加（曜日で絞り込み）、○△×（△ は切り替え可）とコメント
- 集計: ○の数／点数（○2・△1）のおすすめ順、同率 1 位・全員 ○ の印、参加者 × 候補の色分け表、テキストでコピー
- 決定: お知らせ文（LINE・コピー）、.ics（日本時間を UTC で）、決定日から出欠確認を作る
- 出欠: 参加・不参加・未定、同伴人数、食事の希望・アレルギー、会費の集金チェック（合計）と Tatekae への案内
- 幹事の便利機能: テンプレート 6 種（飲み会・忘年会/新年会・会議・オフ会・PTA・出欠確認）、締め切りとリマインド文（あと何日）、参加予定者との差分（未回答者の一覧）、複製、CSV（BOM・数式の無害化）、印刷用の一覧
- 共有: LINE で送る、URL・案内文のコピー、Web Share、QR コード（SVG 保存）、URL の長さ表示（候補日は「先頭からの日数」で短く、短くなるときだけ deflate）
- 快適さ: 端末内保存（幹事のイベント・回答の履歴・最後に使った名前）、ダークモード、初回ガイドとサンプル、PWA、スマホでは主ボタンを画面下に固定、キーボード操作（N・?・Alt+1〜5・タブの ←→・カレンダーの矢印/PageUp/PageDown）
- リピーター化: 既存アプリと同じ `src/retention/`（ホーム画面に追加・ヒント・次はこれ・更新情報・ご意見、Service Worker の登録）と「ほかの無料ツール」（`src/otherTools.ts`）
- 収益化の差し込み口: 広告枠 `AdSlot`（既定オフ）。無料版は幹事のイベント 10 件まで（11 件目で Pro の案内）。Pro は準備中・案内のみ（検証用に `localStorage['hiroba:pro']='1'`）
- SEO: トップと用途別ランディング 10 ページ（`nittei-chousei/` `nomikai/` `bounenkai/` `shukketsu/` `kouhobi/` `pta/` `kaigi/` `offkai/` `kanji-tool/` `tsukaikata/`）を静的生成。説明・使い方・FAQ、構造化データ（WebApplication／BreadcrumbList・HowTo・FAQPage）、パンくず、canonical、OGP、sitemap.xml、robots.txt。ランディングから作るとテンプレートが選ばれている

## 構成

```
src/lib/codec.ts     圧縮・base64url、イベントと回答の符号化と検査、コードの取り出し
src/lib/tally.ts     取り込み（上書き）・集計・おすすめ順・出欠・未回答の差分
src/lib/event.ts     作成・複製・編集（候補の付け替え）・出欠確認への切り替え
src/lib/text.ts      案内・回答・リマインド・お知らせ・集計の文面
src/lib/ics.ts / csv.ts / qr.ts / date.ts / storage.ts / templates.ts / demo.ts
src/components/      Home・EventForm・CandidatePicker・Participant・Organizer・Qr・ui・AdSlot
src/site.ts          SEO 用のページ定義と head/本文/フッター/sitemap の生成
src/retention/       リピーター化（各アプリと同じ）
e2e/                 E2E・axe・SEO・スクリーンショット
docs/                スマホ幅のスクリーンショット
```

## テスト

- 単体 51 件（`tests/`）: 圧縮と復元（往復・壊れた/切れたコード・型と上限の検査・URL の長さ）、回答コードの往復、コードの取り出し（LINE のメッセージ混在・重複）、集計とおすすめ順（○の数・点数・同率・全員 ○）、出欠の集計、重複の上書き（rid・同名・古い回答・別イベント・順不同）、候補編集後の付け替え、未回答者の差分（敬称・全角半角）、.ics・CSV・文面・日付・保存・QR・テンプレート、リピーター化の部品
- E2E 52 件（mobile + desktop。`seo`・`a11y`・`cls`・`retention`・`other-tools`・`screenshots` は mobile のみ）: 幹事が作成 → 別のブラウザコンテキストで参加者 3 人が回答 → まとめて取り込み → 回答し直しの上書き → 集計・未回答者・リマインド → 決定・.ics・CSV（外部通信 0 件）、回答 URL での取り込み、出欠確認と会費、カレンダー（キーボード・一括追加）、入力エラー、編集後の付け替え、複製・削除・出欠確認の作成・印刷、回答の履歴、壊れた URL、無料版の上限と Pro、ダークモード・初回ガイド・ショートカット、ランディングのテンプレート、横にはみ出さない、SEO（トップと全ランディング・JS なし）、sitemap・robots、規約、外部通信 0 件、CLS、リピーター化、ほかの無料ツール、axe（ライト/ダーク）
- Playwright のブラウザ: この環境では `/opt/pw-browsers/chromium` を使います。CI では `npx playwright install --with-deps chromium`
