# Tedori（テドリ）— フリマ手取り・利益計算 Chrome 拡張（MVP）

ツールバーから 1 クリックで開く、フリマ出品者向けの手取り・利益計算機です。
販売価格・仕入れ値・送料を入れると、メルカリ／楽天ラクマ／Yahoo!フリマの手数料を引いた **手取り・利益・利益率** がその場で出ます。
Web ページ上の金額を選択して右クリック →「Tedori で手取りを計算」で、その金額が入った状態で開きます。

- 権限は `storage` と `contextMenus` の 2 つだけ。ホスト権限・content script・外部通信はありません。
- 各フリマサービスのページを読んだり操作したりはしません。Tedori は各社とは関係のない非公式ツールです。
- 計画書: [PLAN.md](./PLAN.md)

| 計算（無料） | 比較（Pro） | 無料版のロック表示 |
|---|---|---|
| ![計算](docs/screenshots/popup-calc-mercari.png) | ![比較](docs/screenshots/popup-compare-pro.png) | ![ロック](docs/screenshots/popup-compare-locked.png) |

ほかのスクリーンショットは [docs/screenshots/](docs/screenshots/) にあります（赤字表示、逆算、履歴の上限、設定画面、事前登録、Web ページで選択した金額がポップアップに入るところ）。

## 使い方

1. ツールバーの Tedori アイコンを押す。
2. 出品先（メルカリ／ラクマ／Yahoo!フリマ）を選び、販売価格・仕入れ値・送料・経費を入れる。結果は入力のたびに更新されます。
3. 「履歴に保存」で記録できます。履歴の行を押すと入力欄に戻り、× で削除できます（無料版は直近 10 件まで）。
4. Web ページ上で `¥12,800` などを選択して右クリック →「Tedori で手取りを計算」。
5. 歯車アイコンから設定画面を開くと、料率・端数処理・送料プリセット・既定値を変えられます。

| 機能 | 無料 | Pro |
|---|---|---|
| 手取り・利益計算（1 サービスずつ）、右クリック、料率の編集 | ○ | ○ |
| 履歴 | 直近 10 件 | 無制限 |
| 自分の送料プリセット | 3 件 | 無制限 |
| 全サービス同時比較・目標利益から逆算・CSV 出力 | ロック | ○ |

決済はまだありません。「Pro にアップグレード」を押すと設定画面の事前登録欄が開き、メールアドレス（任意）を **この端末のブラウザ内にだけ** 保存します（どの機能から来たかも `source` として保存）。

## ビルドと読み込み

必要なもの: Node.js 22、npm。

```bash
cd apps/chrome-ext
npm install        # postinstall で `wxt prepare` が走る
npm run build      # → .output/chrome-mv3/
```

Chrome への読み込み（unpacked）:

1. `chrome://extensions` を開く。
2. 右上の「デベロッパー モード」をオンにする。
3. 「パッケージ化されていない拡張機能を読み込む」を押し、`apps/chrome-ext/.output/chrome-mv3` フォルダを選ぶ。
4. ツールバーのパズルアイコンから Tedori をピン留めする。

開発中は `npm run dev` で、変更を自動で反映する Chrome が立ち上がります。

## テスト

```bash
npm run typecheck  # tsc --noEmit
npm run test       # Vitest（単体テスト）
npm run e2e        # ビルド → Playwright（拡張を読み込んだ Chromium）
```

- **単体テスト**（`tests/unit/`、61 件）: 手数料の丸め・利益・比較・逆算（全サービス×全丸めで最小価格を検証）、金額抽出、履歴の上限、CSV のエスケープと数式対策、プラン判定、保存データの既定値マージ・破損データ、右クリック処理（ポップアップ／バッジのフォールバック）。
- **E2E**（`e2e/`、13 件）: `chromium.launchPersistentContext` に `--load-extension` でビルド済み拡張を読み込み、service worker の URL から拡張 ID を得て `popup.html` / `options.html` を操作します。受け入れ条件 3〜12 を検証し、全テストで「拡張ページにコンソールエラーがない」ことも自動確認します。スクリーンショットは `test-results/screenshots/` に出力されます。
- **実行方式**: このリポジトリのクラウド環境では `channel: 'chromium'` ＋ `headless: true`（新ヘッドレス）で拡張が読み込め、xvfb は不要でした。画面付きで見たいときは `HEADED=1 npm run e2e`（要ディスプレイ）。
- Playwright は導入済み Chromium に合わせて `@playwright/test` を `1.63.0` に固定しています。ブラウザが見つからない環境では `npx playwright install chromium` が必要です。
- アイコンは `assets/icon.svg` から `npm run icons` で `public/icon/*.png` を再生成できます。

### 右クリックの確認範囲

OS ネイティブの右クリックメニューは Playwright から押せないため、次の組み合わせで確認しています。

- 単体テスト: 選択文字列 → 金額抽出 → `pendingPrice` 保存 → `openPopup`、失敗時はバッジ `¥`（`handleSelection`）。
- E2E: メニューが登録されていること、Web ページ上で実際に `¥12,800` を選択し、その文字列を background と同じ手順（`pendingPrice` → `chrome.action.openPopup()`）に通すと、本物のポップアップが開いて金額を受け取ること。headless Chromium でも `openPopup()` は成功しました。
- 実際の Chrome での右クリック操作は手動確認が必要です（下の「今後の課題」）。

## 構成

```
src/
  core/        DOM にも chrome.* にも依存しない純粋ロジック（calc, parsePrice, history, csv, plan, contextMenu …）
  storage/     chrome.storage の読み書き。既定値とのマージ、壊れた値の無視、schemaVersion と移行関数の置き場
  components/  値札カード、レシート行、ロック表示など（Preact）
  entrypoints/ background.ts / popup / options
  styles/      tokens.css（配色トークン）と base.css
tests/unit/    Vitest
e2e/           Playwright（fixtures.ts が拡張の読み込みを担当）
```

技術: WXT 0.21（MV3）＋ TypeScript strict ＋ Preact。UI ライブラリ・外部フォント・CDN は使っていません。

## 料率・送料の初期値について

- 手数料の初期値（基準日 2026-11）: メルカリ 10%、楽天ラクマ 10%（4.5〜10% から選択可）、Yahoo!フリマ 5%。いずれも切り捨て。
- 送料プリセット（ネコポス 210 円など）は、実装時にこの環境から各社公式ページへ接続できず再確認できませんでした。そのため計画書の値のまま入れ、設定画面に **「要確認」** の印を付けています。金額を編集すると印は消えます。
- すべて設定画面で変更でき、「初期値に戻す」で戻せます（プラン・履歴・事前登録は残ります）。

## 今後の課題

- **開発者向けトグル**: 設定画面の「開発者向け: Pro を試す」は `VITE_DEV_TOOLS=1` のビルド（`npm run e2e`）にだけ出ます。ストア用の `npm run build` / `npm run zip` には含まれません。
- **料率・送料の再確認**: 公開前に各社公式ページで確認し、`src/core/platforms.ts` の値と `unverified` の印を更新する。
- **実機での右クリック確認**: 通常の Chrome で「選択 → 右クリック → ポップアップが開く」と、ウィンドウ非フォーカス時のバッジ方式を手動確認する。
- **課金**: ExtensionPay など。判定は `src/core/plan.ts` に集約済みなので、そこを差し替える（その時点で権限とプライバシー記載を更新）。
- **事前登録の受け皿**: `src/core/config.ts` の `PRO_WAITLIST_URL` に Google フォーム等を設定すると、登録後に新しいタブで開く（送信前の同意文言の追加が必要）。
- **ストア公開の準備**: `store/` に一式あり（掲載文 `LISTING.md`、プライバシーポリシー、1280×800 画像、提出用 zip、手順 `USER-STEPS.md`）。画像は `node store/make-assets.mjs` で作り直せます。
- **機能候補**: 独自出品先（eBay・ヤフオクなど）の追加（MVP 範囲外）、各社専用の送料表、月次集計、振込手数料、端末間同期、サイドパネル、英語版。
- ダークモードは未対応（明るい配色を要件としたため `color-scheme: light` 固定）。

## 計画からの変更点

- 計画の「削ってよい順」で削った機能はありません（数字アニメ、スタンプ、逆算、`openPopup`、CSV、プリセット上限はすべて実装済み）。
- 送料は、計算モードで出品先を切り替えたときに、選択中のプリセットが新しい出品先にない場合は同じ金額のまま「手入力」に切り替えます（受け入れ条件 4 で同じ送料のまま比べるため）。
- ポップアップに「送料は購入者負担（着払い）」のチェックを追加しました（既定は設定画面の値）。
