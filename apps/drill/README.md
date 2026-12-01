# Drill（どりる）— 計算ドリル・学習プリントの作成（印刷して使える）

小学生の計算ドリル・学習プリントを無料・登録なしで作って、A4／B5 に印刷（PDF 保存）できる Web ツール。
画面で解けば自動で丸つけ（タイマー・連続日数・苦手の分析・まちがえた問題の練習）。問題の作成と採点は端末の中だけで行い、入力内容を外部に送信しません。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/drill/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

## 機能

| 単元 | できること |
|---|---|
| たし算・ひき算 | けた数（1〜4）、くり上がり・くり下がりの「なし／あり／どちらも」、1 年生の「十いくつ − 1 けた」、筆算 |
| 九九 | 段を選ぶ、ばらばら／じゅんばん／ぎゃく |
| かけ算 | 2けた×1けた〜3けた×3けた、筆算（答えのページは部分積つき） |
| わり算 | 九九の範囲／けた指定、わり切れる／あまりあり／まぜて、筆算 |
| 小数 | たし算・ひき算（1/10・1/100 の位、小数点をそろえた筆算）、小数×÷整数、小数×÷小数（整数で計算して誤差なし） |
| 分数 | 同じ分母（帯分数も）、約分、通分、ちがう分母のたし算・ひき算、かけ算・わり算。答えはいつも約分済み |
| □を使った式・文章題 | □ + 5 = 12 など／オリジナルの短い文章題（しき・こたえの欄） |
| 時計 | アナログ時計の SVG（短い針も分に合わせて進む）、なん時〜1 分きざみ、○分後の時刻 |
| お金 | 硬貨・紙幣の独自の簡易図を数える、おつり |
| 数の大小・単位 | ＞＜＝（整数・大きな数・小数・分数）、長さ・かさ・重さ・時間の換算（Hakaru へのリンク） |
| マス目 | 入力した漢字・ひらがなをお手本＋薄いなぞり書きで、マスの大きさ・縦書き／横書き・十字の補助線 |

共通: レベル（学年の目安。文部科学省「小学校学習指導要領（平成29年告示）」算数を参考）、問題数（〜200）、乱数のシード（同じシードで同じプリントを再現。紙面に印刷）、
答えのページ、名前・日付・点数の欄、A4／B5（JIS）縦横、題名、お気に入りの設定、今日の問題（日付シード）、共有 URL（`#s=…`、サーバーに届かない）、
採点モード（Enter で次へ、全角・単位つき・帯分数の入力も受け付け、約分していない分数は ×）、記録（連続日数・ベスト・苦手の分類・まちがえた問題）、
ダークモード（画面のみ。紙面はいつも白）、キーボード操作（N 新しい問題・D 今日の問題・P 印刷・S 画面で解く・? 一覧）、広告枠（既定オフ・印刷には出さない）、
「もっと便利に」（`src/retention/`。全アプリ共通）、Service Worker。

## コマンド

```bash
cd apps/drill
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト（問題の条件を 300 シードで検証・シードの再現性・分数・時計の角度・採点・レイアウト ほか）
npm run build        # 型チェック + dist/ に出力（ランディング 18 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/drill/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/drill/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/drill/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（「ほかの無料ツール」・Hakaru へのリンク先） | `/bosai_site/` |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化（画面のみ。印刷には出ない） | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## 用途別ランディング（静的生成・18 ページ）

`/`（トップ）、`tashizan/`、`hikizan/`、`kuku/`、`kakezan/`、`warizan/`、`hissan/`、`bunsuu/`、`shousuu/`、`tokei/`、`okane/`、`kanji-masu/`、`bunshoudai/`、
`1nensei/`〜`6nensei/`。各ページに title・description・canonical・OGP・パンくず・説明・使い方・FAQ（FAQPage / HowTo / BreadcrumbList の構造化データ）・関連リンク・ほかの無料ツール。
開くとそのページの単元・レベル（学年のページは「○年生のおすすめ」）が選ばれた状態になります。

## 印刷の仕組み

紙面（`.sheet`）は mm で寸法を指定し、`@page { size: 210mm 297mm; margin: 0 }`（B5 は JIS B5 の 182×257mm）で 1 枚ずつ改ページします。
印刷時は `body > :not(#print-root)` を隠し、`#print-root` に描いた紙面だけを出します（広告・画面の部品・説明は出ません）。
レイアウト（1 ページの列数・行数・ページ分け）は `src/lib/layout.ts` で問題の種類ごとの大きさから決めます。

## ファイル

- `src/lib/rng.ts` シードつき乱数（sfc32・棄却法）、新しいシード（crypto）、日付のシード
- `src/gen/arith.ts` たし算・ひき算・九九・かけ算・わり算・□の式、`src/gen/decimal.ts` 小数、`src/gen/fraction.ts` 分数、`src/gen/misc.ts` 文章題・時計・お金・大小・単位
- `src/gen/topics.ts` 単元・レベル（学年の目安）・設定の項目、`src/gen/index.ts` 設定 → 問題（重複を避ける）
- `src/lib/frac.ts` 分数、`src/lib/clock.ts` 時計の角度、`src/lib/carry.ts` 繰り上がりの判定、`src/lib/hissan.ts` 筆算のマス、`src/lib/grade.ts` 採点、`src/lib/records.ts` 記録・連続日数・苦手、`src/lib/settings.ts` 設定・共有 URL
- `src/components/Sheet.tsx` 紙面、`Figures.tsx` 時計・お金の図、`Solve.tsx` 採点モード、`Controls.tsx` 設定、`Records.tsx`・`Favorites.tsx`
- `src/site.ts` SEO の文言とページ生成、`src/otherTools.ts` ほかの無料ツール（tatan・hakaru・kujibiki）

## スクリーンショット

`docs/` にあります（`e2e/screenshots.spec.ts` が作成）。

| 画面 | 紙面 |
|---|---|
| ![トップ](docs/screenshot-top.png) | ![筆算の答え](docs/print-hissan-answer.png) |
| ![採点モード](docs/screenshot-solve.png) | ![時計](docs/print-tokei.png) |
