# Tatan（たたん）— 日本語・英語のタイピング練習

ローマ字入力・速度測定・ホームポジション・英語・記号・テンキーのタイピング練習を、無料・登録なしで使える Web ツール。
判定と計算は端末の中だけで行い、打った文字・貼り付けた文章・記録を外部に送信しません。お題の文はすべてこのアプリのためのオリジナル（ことわざは伝統的な言い回し）。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/tatan/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

![打つ画面](docs/screenshot-play.png)

## 機能

| 区分 | できること |
|---|---|
| ローマ字判定 | し = si/shi/ci、ち = ti/chi、つ = tu/tsu、ふ = hu/fu、じゃ = zya/ja/jya、ん = nn/n'/xn（次が子音なら n 1 つ）、っ = 子音の重ね打ち/xtu/ltu/xtsu/ltsu、拗音の分け打ち（shixya など）、小さい文字 x/l、外来語の音（ふぁ・てぃ・うぃ…）、全角記号（、。ー「」！？）。ミスした打鍵は進めない |
| ガイド | 漢字の文・よみ（打ったところを色分け）・ローマ字ガイド（短い打ち方／ヘボン式、**自分の打ち方を覚えて合わせる**）、次に押すキーと指の文字案内、画面キーボード（JIS/US・指ごとの色分け・Shift の強調・テンキー） |
| 測定 | 1・3・5 分 × 日本語／英語。最初の打鍵から計測。KPM・WPM（5 打鍵 = 1 語）・正確さ・スコア（KPM × 正確さ²） |
| 練習 | ホームポジション（fj → fjdk → … と段階的に）、中段・上の段・下の段・数字の段・左手だけ・右手だけ、苦手キー集中（記録から自動） |
| 文章 | ことわざ・日常の短文・ビジネスメール・敬語・就活・子ども向け・プログラミング記号・数字テンキー |
| 英語 | 英単語・英語の短い文（大文字小文字を区別） |
| 自分の文章 | 貼り付けて 1 行ずつ練習。漢字は「今日は晴れ｜きょうははれ」で、よみのない漢字の行は飛ばす |
| 成長の見える化 | 履歴（端末に最大 500 件）、KPM と正確さのグラフ、苦手キーのヒートマップ、10 段階の段位（たまご〜あまつばめ、初心者〜達人）、連続練習日数（最長も）、今日の目標（分）、22 種類のバッジ、自己ベストとの比較、JSON 書き出し・全消去 |
| 便利機能 | 効果音（Web Audio で生成）オン/オフ、文字の大きさ 4 段階、ダークモード、結果の画像（PNG）保存、X・LINE で共有・文面コピー・Web Share、日本語入力オンの警告、Esc でやめる・Space でスタート・Enter でもう一度、スマホでは「パソコンで使うと練習できます」と URL コピー/メール/LINE/ブックマーク案内 |

共通: 広告枠（既定オフ）、「もっと便利に」（`src/retention/`。全アプリ共通）、Service Worker、CLS 対策（描画前は説明文を隠す）。

## コマンド

```bash
cd apps/tatan
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト（ローマ字の全ての打ち方・全お題が打てること・WPM/KPM・段位・連続日数・バッジ・セッション）
npm run build        # 型チェック + dist/ に出力（ランディング 11 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/tatan/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/tatan/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/tatan/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（「ほかの無料ツール」のリンク先） | `/bosai_site/` |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## 用途別ランディング（静的生成）

`/`（トップ・測定）、`romaji/`（ローマ字入力の練習）、`sokutei/`（タイピング速度測定）、`home-position/`（ホームポジション・ブラインドタッチ）、`kodomo/`（子ども向け）、
`business/`（ビジネス文・敬語）、`eigo/`（英語）、`kigou/`（プログラミング記号）、`tenkey/`（数字・テンキー）、`shukatsu/`（就活）、`kotowaza/`（ことわざ）、`nigate-key/`（苦手キー）、`jibun-no-bunsho/`（自分の文章）。
各ページに title・description・canonical・OGP・パンくず・説明・使い方・FAQ（FAQPage / HowTo / BreadcrumbList の構造化データ）・目的別リンク・ほかの無料ツール。開くとそのページのタブとコースが選ばれた状態になります。

## ファイル

- `src/lib/romaji.ts` ローマ字の判定（打つ単位への分割・ん/っ の前後関係・ガイド・自分の打ち方の学習）
- `src/lib/session.ts` 1 回の練習（時間制・回数制・ミス・キーごとの集計）
- `src/lib/stats.ts` KPM・WPM・正確さ・スコア・段位・連続日数・今日の目標・バッジ・苦手キー
- `src/lib/courses.ts` コースとお題の生成、自分の文章の読み取り
- `src/lib/keyboard.ts` JIS/US 配列・テンキーと指の割り当て
- `src/lib/storage.ts` 端末への保存（`tatan:v1:*`）、`src/lib/share.ts` 共有文面・結果画像、`src/lib/sound.ts` 効果音
- `src/data/phrases.ts` お題（オリジナル）
- `src/components/*` 画面、`src/site.ts` SEO の文言とページ生成、`src/otherTools.ts` ほかの無料ツール（Mojikazoe・Hizuke・Kujibiki）

## スクリーンショット

| 結果 | 記録 | スマホ |
|---|---|---|
| ![](docs/screenshot-result.png) | ![](docs/screenshot-growth.png) | ![](docs/screenshot-mobile.png) |
