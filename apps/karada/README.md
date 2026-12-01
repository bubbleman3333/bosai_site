# Karada（からだ）— BMI・カロリー・健康の計算

BMI と適正体重、基礎代謝と 1 日の必要カロリー、目標体重までの期間、運動・歩数の消費カロリー、体脂肪率と腹囲、妊娠週数と出産予定日、水分、睡眠の時刻を、無料・登録なしで計算できる Web ツール。体重の記録とグラフつき。
計算はすべて端末の中で行い、入力内容と記録を外部に送信しません（健康情報のため URL 共有もしません。結果の画像保存と CSV 書き出しはできます）。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/karada/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

![BMI の結果](docs/screenshot-bmi.png)

## 医療・健康情報としての方針

- すべての画面・ランディング・フッターに「目安であり診断ではない。治療中・妊娠中の方は医師に相談」を明記
- 各ツールの下に「計算式と出典」を表示（ランディングにも静的 HTML で掲載）。出典は `src/data/sources.ts`
- 断定的な健康効果や減量の約束はしない。無理な減量計画（目標 BMI 18.5 未満・週に体重の 1% 超・基礎代謝を下回る摂取）には警告
- 妊娠は日付の計算だけ（成長の目安は扱わない）
- 確認しきれない値は画面に「要確認」と表示（一覧は `NEEDS_CHECK`）

## 機能

| タブ | できること |
|---|---|
| BMI・適正体重 | BMI、日本肥満学会の区分（低体重〜肥満 4 度）と WHO の区分の併記・比較表、目盛り、標準体重（BMI 22）と差・肥満度、普通体重の範囲、年齢別の目標とする BMI（食事摂取基準）、いわゆる美容体重（医学的基準ではないと明記）、身長別早見表、結果の画像（PNG）保存。18 歳未満は子どもへ案内 |
| 子どもの体格 | 年齢（歳・月）で自動切り替え: 3 か月〜5 歳はカウプ指数、6〜17 歳はローレル指数＋学校保健の肥満度（性別・年齢別・身長別標準体重）、18 歳以上は成人 BMI へ。入力は保存しない |
| 基礎代謝・必要カロリー | 基礎代謝を 4 つの式（国立健康・栄養研究所／基礎代謝基準値 × 体重／ハリス・ベネディクト／ミフリン）で比較、推定エネルギー必要量（身体活動レベル I〜III・年齢別係数・妊娠授乳の付加量）、目標体重までの期間（1 日の差から日数／目標日から 1 日の差）と警告 |
| 運動・歩数 | 56 種類の METs 表から運動を選んで消費カロリー（総・正味・メッツ時）、時間のワンタップ選択、食べたもの（ごはん・おにぎりなど）と比較・必要な運動時間、歩数→距離・時間・kcal（歩幅は身長から自動／手入力）、距離→歩数 |
| 体脂肪率・腹囲 | Deurenberg の式（BMI・年齢）と海軍式（腹囲・首・腰）、体脂肪量・除脂肪量、メタボの腹囲基準（男性 85・女性 90 cm）、ウエスト身長比 |
| 妊娠週数・予定日 | 最終月経開始日（周期補正つき）または出産予定日から、今日の週数・日数・月数・初期/中期/後期、予定日（+280 日）とネーゲレ概算法、正期産、主な週数の日付一覧、指定日の週数、産休の日付の目安（単胎・多胎）。入力は保存しない |
| 水分 | 体重から 1 日の水分・飲み物の目安、汗をかく時間の追加、コップの杯数と時間帯の配分、今日飲んだ量の記録（日付が変わると 0） |
| 睡眠 | 起きる時刻から寝る時刻を逆算（90 分 × 6/5/4 周期＋寝つく時間）、寝る時刻から起きる時刻、睡眠時間の計算、年代別の目安（睡眠ガイド 2023） |
| 体重の記録 | 日付・体重・体脂肪率・腹囲・メモ、同日上書き、グラフ（移動平均・目標線・30 日/90 日/1 年/すべて）、最新・前回比・30 日前比・BMI・目標まで、一覧と削除、CSV 書き出し（BOM 付き）・読み込み、すべて消す |

共通: 基本情報（性別・年齢・身長・体重）を全タブで共有して端末に保存（設定でオフ・全消去）、大きな入力欄と ± ボタン（スマホ片手操作）、全角数字 OK、↑↓ キーで増減、スマホではタブを画面下に固定、1〜9 キーと矢印キーでタブ切り替え、ダークモード（端末に合わせる/ライト/ダーク）、広告枠（既定オフ）、「もっと便利に」（`src/retention/`。全アプリ共通）、Service Worker、CLS 対策（描画前は説明文を隠す）。

## コマンド

```bash
cd apps/karada
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト（各計算式の既知値・境界値・年齢/性別の切り替え・妊娠週数の日付・CSV）
npm run build        # 型チェック + dist/ に出力（ランディング 14 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/karada/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/karada/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/karada/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | お問い合わせ・ご意見の mailto と、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（「ほかの無料ツール」のリンク先） | `/bosai_site/` |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のままです（`src/site.ts`、`terms/`、`privacy/`）。

## 用途別ランディング（静的生成）

| path | name |
|---|---|
| `/` | トップ（BMI） |
| `bmi/` | BMI 計算 |
| `tekisei-taiju/` | 適正体重・美容体重の計算 |
| `kodomo-bmi/` | 子どもの BMI（カウプ指数・ローレル指数） |
| `kiso-taisha/` | 基礎代謝の計算 |
| `hitsuyou-calorie/` | 1 日の必要カロリーの計算 |
| `genryou-kikan/` | 目標体重までの期間の計算 |
| `shohi-calorie/` | 運動の消費カロリーの計算 |
| `hosu-calorie/` | 歩数のカロリー計算 |
| `taishibou/` | 体脂肪率の計算 |
| `ninshin-shusu/` | 妊娠週数の計算 |
| `shussan-yoteibi/` | 出産予定日の計算 |
| `suibun/` | 1 日の水分摂取量の計算 |
| `suimin/` | 睡眠時間の計算 |
| `taiju-kiroku/` | 体重の記録・グラフ |

各ページに title・description・canonical・OGP・パンくず・注意書き・説明・計算式と出典・「要確認」の一覧・使い方・FAQ（FAQPage / HowTo / BreadcrumbList の構造化データ）・目的別リンク・ほかの無料ツール。開くとそのページのタブとモードが選ばれた状態になります。

## 出典

日本肥満学会「肥満症診療ガイドライン 2022」／WHO の BMI 分類／厚生労働省「日本人の食事摂取基準（2020 年版）」／国立健康・栄養研究所の基礎代謝推定式（Ganpule ら 2007）／Harris & Benedict（1919）／Mifflin ら（1990）／国立健康・栄養研究所「改訂版 身体活動のメッツ表」（2012）・Compendium of Physical Activities（2011）／厚生労働省「健康づくりのための運動指針 2006」「身体活動・運動ガイド 2023」「睡眠ガイド 2023」「健康のため水を飲もう」推進運動／日本学校保健会「児童生徒等の健康診断マニュアル」／Hodgdon & Beckett（1984）／Deurenberg ら（1991）／メタボリックシンドローム診断基準（2005）／日本産科婦人科学会の用語／ネーゲレ概算法／労働基準法 第 65 条／日本食品標準成分表（八訂）

### 要確認の値

- 学校保健の標準体重の係数（a・b）
- カウプ指数・ローレル指数の判定の区切り
- 基礎代謝基準値・身体活動レベル・付加量の 2025 年版での変更の有無（計算は 2020 年版の値）
- 運動ごとの METs、食べ物の kcal の目安
- 体脂肪率の「多め」の目安（男性 25%・女性 30%）
- 水分 35 mL/kg と汗 500 mL/時
- 産前休業の開始日の数え方

## ファイル

- `src/lib/body.ts` BMI・区分・適正体重・子どもの指数・学校保健の肥満度
- `src/lib/energy.ts` 基礎代謝 4 式・基礎代謝基準値・身体活動レベル・推定エネルギー必要量・目標体重までの期間と警告
- `src/lib/activity.ts` METs の消費カロリー・歩数、`src/data/mets.ts` METs 表と食べ物の目安
- `src/lib/fat.ts` 体脂肪率の推定・腹囲、`src/lib/pregnancy.ts` 妊娠週数・予定日・産休、`src/lib/dates.ts` 日付
- `src/lib/daily.ts` 水分・睡眠、`src/lib/storage.ts` 端末への保存（`karada:v1:*`）と CSV、`src/lib/image.ts` 結果画像
- `src/data/sources.ts` 出典と要確認の一覧、`src/site.ts` SEO の文言とページ生成、`src/otherTools.ts` ほかの無料ツール（Hakaru・Hizuke・Sanyo）
- `src/components/*` 画面

## スクリーンショット

| 基礎代謝の比較 | 無理な計画の警告 | 歩数 | 妊娠週数 |
|---|---|---|---|
| ![](docs/screenshot-bmr.png) | ![](docs/screenshot-plan-warning.png) | ![](docs/screenshot-steps.png) | ![](docs/screenshot-pregnancy.png) |

| 睡眠 | 体重の記録 | パソコン | ダーク |
|---|---|---|---|
| ![](docs/screenshot-sleep.png) | ![](docs/screenshot-log.png) | ![](docs/screenshot-desktop.png) | ![](docs/screenshot-desktop-dark.png) |
