# 推し活いきもの診断

「あなたの推し方、いきものに例えると？」— 12 問・約 1 分・全 12 タイプの診断サイト。英語版は **Fandom Critter Quiz**（`/en/`）。
推し活の行動 4 成分（通う・叫ぶ・掘る・積む）の配合から、メイン × サブ成分で 12 種のいきものを判定します。

- 仕様: 第 1 弾 [PLAN.md](./PLAN.md)、第 2 弾 [PLAN-phase2.md](./PLAN-phase2.md)
- 公開手順: [DEPLOY.md](./DEPLOY.md)（Cloudflare Pages。**まだデプロイしていません**）
- 新しい診断の足し方: [docs/NEW_QUIZ.md](./docs/NEW_QUIZ.md)
- 技術: Vite + TypeScript（strict）+ Preact + Vitest（jsdom）+ Playwright（E2E・axe）。静的配信のみ
- 環境変数を何も設定しない既定のビルドでは、外部ホストへの通信は 0 件（フォント・絵はすべて同梱。E2E で監視）
- このディレクトリは単独のプロジェクトです。リポジトリ直下の防災サイトとは無関係で、`apps/shindan/` の外には何も置いていません

## コマンド

```bash
cd apps/shindan
npm ci
npm run dev          # 開発サーバー http://localhost:5173/
npm run verify       # まとめて: typecheck → test → build → check:dist → e2e

npm run typecheck    # tsc --noEmit
npm test             # 単体テスト（Vitest）
npm run build        # dist/ に出力（型チェック込み）。静的ページ・sitemap・robots・404 も書き出す
npm run check:dist   # ビルド成果物の検査（CHECK_SITE_URL=1 で example.com の残りも検査）
npm run e2e          # E2E（Playwright。mobile 360×740 と desktop 1280×800）
npm run e2e:update   # スクリーンショットの基準を撮り直す（--update-snapshots=all）
npm run serve:dist   # dist/ を静的ファイルだけで配信（Cloudflare Pages と同じく 404.html を 404 で返す）
npm run lighthouse   # Lighthouse（モバイル）。build のあとに実行
npm run gen:og       # OGP 画像 public/og/**/*.png を再生成
npm run gen:font     # フォントを使う文字だけに切り出し直す（文言を足したら実行）
```

### Playwright のブラウザ

- この開発環境では `playwright install` をしません。`/opt/pw-browsers/chromium`（または環境変数 `PW_CHROMIUM_PATH`）の Chromium を使います（`playwright.config.ts`）
- 手元や CI では `npx playwright install --with-deps chromium` を一度実行してください（`ci/shindan-ci.yml` はそうしています）
- `@playwright/test` は入っている Chromium（1.63 系）に合わせて 1.63.0 に固定しています

## 環境変数

`.env.example` に全部あります。すべて公開されて困らない値で、未設定でもビルドできます。詳しくは DEPLOY.md の表。

| 変数 | 未設定のとき |
|---|---|
| `VITE_SITE_URL` | `https://example.com`（ビルド時に警告） |
| `VITE_BASE` | `/` |
| `VITE_OPERATOR_NAME` / `VITE_CONTACT_URL` | 規約などに `【運営者名】` 等の仮の文字と「雛形です」の注意書き |
| `VITE_GA_ID` / `VITE_PLAUSIBLE_DOMAIN` | 計測タグを読みこまない（`dataLayer` に積むだけ） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT_TOP` / `VITE_ADSENSE_SLOT_RESULT` | 広告枠はプレースホルダ。`ads.txt` なし |
| `VITE_AMAZON_TAG` / `VITE_RAKUTEN_AFF_ID` | おすすめグッズ枠はプレースホルダ |

## 画面

| パス | 画面 | 静的 HTML | sitemap |
|---|---|---|---|
| `/` | トップ → 質問 12 問。`?with=<id>` でおさそい表示、`?seed=<数値>` で選択肢の並びを固定 | ○ | ○ |
| `/t/<id>/` | タイプ紹介（訪問者）。`?me=1` で本人結果 | ○ ×12 | ○ |
| `/types/` | いきもの図鑑（メイン成分で絞りこみ） | ○ | ○ |
| `/pair/<a>_<b>/` | 推し友相性（78 通り。逆順 URL は正規形に直す） | ○ ×78（noindex） | × |
| `/about/` `/terms/` `/privacy/` | 運営者情報・利用規約・プライバシーポリシー（雛形・日本語のみ） | ○ | ○ |
| `/en/…` | 英語版（法務ページ以外） | ○ | ○（hreflang） |
| `/q/<slug>/…` | 2 本目以降の診断（今は登録なし） | — | — |
| その他 | 404（`404.html`） | ○ | × |

### 第 2 弾で足した機能

- **F1 推し友相性診断**: 結果画面のおさそいリンク（X・LINE・コピー）とタイプのチップ。`/?with=<id>` で来た人には結果の最上部に「◯◯さんとの相性を見る →」。相性 7 種・おすすめの推し活 10 種（計画書の文言そのまま）。相性カード（1080×1350）のダウンロード
- **F2 図鑑・履歴**: `/types/`、ほかのいきもの・もう一度診断、トップの「前回の結果」、本人結果の「これまでの結果」（最大 5 件表示・20 件保存）と「前回とのちがい」、履歴を消す
- **F3 結果カード**: デザイン 3 種（ポップ・ミルキー・ステッカー）× サイズ 2 種（投稿用 1080×1350・ストーリーズ 1080×1920）。デザインの選択は保存
- **F4 あるあるチェック**: あるある 5 個（追加 24 文は計画書のまま）。チェック数 ×20% で「◯◯度」、シェア文にも入る。おすすめグッズ枠は `VITE_AMAZON_TAG`・`VITE_RAKUTEN_AFF_ID` で実リンク化
- **F5 みんなの結果**: `public/stats.json`（運営者が計測ツールから書き出す）。`updatedAt` があり 100 件以上のときだけ表示。初期値では出ない。更新手順は DEPLOY.md
- **F6 定義データ化**: 質問・タイプ・相性・画面文言を `QuizDefinition`（`src/quizzes/`）に集約。`validateQuiz()` で検査。テスト用の小さな診断（成分 3・6 問・6 タイプ、`tests/fixtures/miniQuiz.ts`）で採点・検証・ルート・静的ページ出力を確認
- **F7 英語版**: `/en/`。名称は計画書の表どおり、本文（質問・タイプ・相性・あるある）は実装担当の訳。言語切り替え、hreflang、英語の OGP 画像 14 枚
- **公開準備**: 規約・ポリシー・運営者情報（雛形）、robots・sitemap・404・`_headers`・JSON-LD（WebSite・Article）、GA4・Plausible・AdSense・`ads.txt` の差しこみ口、`ci/` の GitHub Actions 雛形、DEPLOY.md

### 保存するもの（端末内のみ）

`sessionStorage`: `shindan:last`（直前の結果）、`shindan:with`（おさそい元）。`localStorage`: `shindan:history`、`shindan:cardTheme`、`shindan:premium`。

### 計測イベント（`src/lib/analytics.ts`）

`view_top` `quiz_start` `quiz_answer` `quiz_complete` `view_type` `view_zukan` `share_click` `card_download {type, theme, size}` `card_theme_change` `aruaru_check {type, count}` `affiliate_click` `premium_interest` `retry` `history_clear` `pair_invite_click` `pair_invite_open` `view_pair` `pair_share_click` `pair_card_download` `view_legal`。
既定では `window.dataLayer` に積むだけ。環境変数があれば GA4・Plausible にも送ります（`src/lib/analytics-adapters.ts`）。

## テスト

| 種類 | 内容 | 件数 |
|---|---|---|
| 単体（Vitest） | 採点（**455 通り × 最後に選ばれた順の全並び**を別実装と突き合わせ、12 タイプ到達）、相性 78 通り、データ・計画書の確定文言との一字一句照合、シェア URL、OGP・sitemap・robots・JSON-LD、折り返し、ルート、履歴、統計、アフィリエイト URL、計測タグの差しこみ、`validateQuiz`、英語辞書のキー一致、フォントの文字抜け、CI 雛形の YAML、画面フロー | 107 |
| E2E（Playwright） | 完走、キーボードのみ、戻る・進む・再読みこみ、カード 3×2 の PNG 寸法、シェアリンク、タイプ 12 ページ・404、相性、図鑑・履歴、あるある、みんなの結果、法務ページ、静的配信（404 ステータス）、英語版。**全シナリオで外部リクエスト 0・コンソールエラー 0** を自動で確認 | 78（＋ desktop のスクショ 6 件はスキップ） |
| アクセシビリティ（axe） | トップ・質問 1・本人結果・タイプ・図鑑・相性・規約・ポリシー・運営者情報・英語版で `wcag2a`・`wcag2aa` 違反 0（除外ルールなし） | E2E にふくむ |
| スクリーンショット回帰 | mobile で トップ・質問 1（`?seed=1`）・本人結果・タイプ・図鑑・相性 の 6 枚（`e2e/__screenshots__/mobile/`、許容差 1%） | E2E にふくむ |
| 成果物検査（`check:dist`） | 必要なファイル（日本語・英語の全ページ、相性 78×2、法務 3、404・robots・sitemap・`_headers`）、OGP 画像の実在と 1200×630、og:url と canonical の一致、sitemap の全 URL の実在と相性・404 の除外、robots の Sitemap 行、初回表示の転送サイズ | — |

スクリーンショットの基準は Linux の Chromium（この開発環境）で作っています。別の OS では文字の描画差で落ちることがあるので、そのときは `npm run e2e:update` で撮り直してください（撮り直したら画像を目で確認）。

### Lighthouse（モバイル、`npm run lighthouse`）

| ページ | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|
| トップ | 98 | 100 | 100 | 100 |
| タイプページ | 100 | 100 | 100 | 100 |
| 本人結果 | 99 | 100 | 100 | 100 |

（この開発環境の Chromium・ローカル配信での値。目標 90 / 95 / 95 / 95 はすべて達成）

### 表示速度（フォントの軽量化）

Zen Maru Gothic を、サイトで使う文字だけに切り出して同梱しています（`scripts/gen-font.mjs`、文字一覧 `src/assets/fonts/charset.txt`）。法務ページだけに出てくる文字は別ファイルにし、`unicode-range` でそのページでだけ読まれるようにしています。

| | 変更前（@fontsource） | 変更後 |
|---|---|---|
| トップ表示のフォント転送 | 598KB（48 ファイル） | 241KB（2 ファイル） |
| CSS | 211KB | 25KB |
| 初回表示の合計（HTML+JS+CSS の gzip＋フォント） | 約 700KB 以上 | **294KB**（目標 300KB 以下） |

英語版のページでは、英語の定義（gzip 7.7KB）を追加で読みこみます。

## 今後の課題・人がやる作業

- **公開に必要な作業**（DEPLOY.md のチェックリスト）: ドメイン取得と `VITE_SITE_URL`、運営者名・お問い合わせ先・制定日の差し替え、規約・ポリシーの内容確認（法律の専門家の確認は受けていない）、J-PlatPat での商標確認、英語本文の英語話者チェック、AdSense・アフィリエイトの申しこみ（URL 形式の確認）、Search Console への sitemap 送信
- 「みんなの結果」は実数が 100 件を超えるまで表示されない。計測ツールから `stats.json` を更新する運用が必要
- 2 本目の診断の中身は未作成（仕組みと手順書のみ）
- 有料「推し活トリセツ完全版」は事前登録ボタンのみ（決済・本体は未作成）

## クレジット

- いきものイラスト: [Twemoji](https://github.com/jdecked/twemoji) © Twitter, Inc and other contributors — [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/)（`src/assets/animals/`）
- フォント: [Zen Maru Gothic](https://github.com/googlefonts/zen-marugothic)（SIL Open Font License 1.1、`src/assets/fonts/OFL.txt`）。使う文字だけに切り出したもの

娯楽目的のコンテンツです。性格や適性を判定するものではありません。
