# Kujibiki（くじびき）— 抽選・ルーレット・チーム分け・あみだくじ

ルーレット・名前の抽選・チーム分け・あみだくじ・順番決め・席替え・ビンゴ・サイコロ／コイン／数字の乱数を、無料・登録なしで使える Web ツール。
乱数はすべて `crypto.getRandomValues`（範囲は棄却法で偏りなし）。計算は端末の中だけで行い、入力内容を外部に送信しません。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/kujibiki/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

## 機能

| くじ | できること |
|---|---|
| ルーレット | 項目・重み（確率）・色、回転の演出と効果音（Web Audio で生成）、結果の履歴、当たった項目を除外して続ける、まとめて入力、名簿から作る |
| 抽選 | 名簿から N 人を重複なし、1 人ずつ／まとめて発表（ドラムロール）、補欠、景品ごとの抽選（下の賞から発表）、口数（重み）、前回までの当選者を除く |
| チーム分け | チーム数／1 チームの人数、男女などのグループ・経験者を均等に、一緒にしたくない組み合わせ、リーダーを各チーム 1 人 |
| あみだくじ | 横線の自動生成（必ず全単射）、横線を足す、名前を押すとたどる演出、全員の結果の一覧 |
| 順番決め | シャッフル（Fisher–Yates）、1 人ずつ発表 |
| 席替え | 行×列の座席表、使わない席、前の席の希望、教卓の向きの切り替え、印刷 |
| ビンゴ | 1〜75（30・50・90 も）の番号抽選、出た番号の一覧、1 つ戻す、カード作成と印刷 |
| サイコロ・数字 | 4〜100 面のサイコロ 20 個まで、コイン 100 枚まで、範囲つきの数字（重複なし・並べ替え） |

共通: 名簿（CSV・Excel の貼り付け、CSV ファイル（UTF-8／Shift_JIS）の読み込み、名前をつけて端末に保存）、共有 URL（`#k=1.…` に名簿と設定。サーバーに届かない）、
抽選の記録（日時・方式・入力の要約・入力の指紋 SHA-256・結果。テキスト／PNG で保存）、全画面（プロジェクター表示）、ダークモード、効果音のオン・オフ、
キーボード操作（Space 実行・F 全画面・M 音・1〜8 切り替え・? 一覧）、スマホ対応、広告枠（既定オフ）、「もっと便利に」（`src/retention/`。全アプリ共通）、Service Worker。

## コマンド

```bash
cd apps/kujibiki
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト（乱数の偏りのカイ二乗検定・重みつき抽選・チーム分けの制約・あみだくじの全単射 ほか）
npm run build        # 型チェック + dist/ に出力（ランディング 11 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/kujibiki/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/kujibiki/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/kujibiki/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（「ほかの無料ツール」のリンク先） | `/bosai_site/` |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## 用途別ランディング（静的生成）

`/`（トップ）、`roulette/`、`chusen/`、`team-wake/`、`amidakuji/`、`junban/`、`sekigae/`、`bingo-ni-tsukau/`、`saikoro/`、`keihin-chusen/`、`gakko/`、`haishin/`。
各ページに title・description・canonical・OGP・パンくず・説明・使い方・FAQ（FAQPage / HowTo / BreadcrumbList の構造化データ）・用途別リンク・ほかの無料ツール。開くとそのページのツールが選ばれた状態になります。

## ファイル

- `src/lib/rng.ts` 乱数（crypto・棄却法・Fisher–Yates・重みつき・重複なし）
- `src/lib/roster.ts` 名簿の読み取り（CSV／タブ区切り・見出し・重複名）
- `src/lib/teams.ts` チーム分け（スネーク順＋入れ替えの山登り）
- `src/lib/amida.ts` あみだくじ（生成・たどる・全単射の確認）
- `src/lib/misc.ts` 席替え・ビンゴ・サイコロ・コイン・数字・景品
- `src/lib/wheel.ts` ルーレットの角度（当たりは先に重みどおりに決め、その扇形に止める）
- `src/lib/state.ts` 状態・共有 URL、`src/lib/record.ts` 抽選の記録、`src/lib/sound.ts` 効果音、`src/lib/storage.ts` 端末への保存
- `src/components/*` 各くじの画面、`src/site.ts` SEO の文言とページ生成、`src/otherTools.ts` ほかの無料ツール
