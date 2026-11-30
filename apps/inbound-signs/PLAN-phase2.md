# 多言語掲示物メーカー 第2弾 実装計画

- 前提: 第1弾（[PLAN.md](./PLAN.md)）は実装済み。先頭コミット 4efe268 時点のコードを土台にする
- 作業ブランチ: `claude/mvp-inbound-signs`
- 変更してよいのは `apps/inbound-signs/` の中だけ。リポジトリ直下の `.github/` には何も置かない
- **デプロイはしない**。公開準備は「設定と手順書をそろえ、ローカルで本番相当のビルドを検証する」まで
- 第1弾の規則はそのまま有効: アレルゲンとピクトグラムの順序固定・末尾追加、URL 由来の文字列はテキストとしてのみ描画、「安全」「アレルゲンなし」と読める表現を使わない、色はトークンのみ

## 0. 全体の進め方

1. 先にテスト基盤を作る（A 章）。第1弾で手動確認した 26 項目を E2E に移し、以後の機能追加を守る
2. 機能を価値の高い順に足す（B 章、F1〜F8）
3. 公開準備をそろえる（C 章）
4. 最後に全コマンドを通して README を更新する

1 ステップ 1 コミット。各ステップの終わりに `npm run typecheck && npm test` を通す。E2E に関わるステップでは `npm run e2e` も通す。

時間が足りないときに削る順: F8（言語追加）→ F4 の面付け（一括印刷は残す）→ F6（通貨換算）。A 章と C 章、F1 は削らない。

## 1. 第1弾の未決事項: メニュー品数の上限

**決定: 上限を下げず、QR を自動で複数に分ける。**

- 1 つの QR に入れる URL は 1,200 文字以内（第1弾の「良好」の範囲）を目標にする
- それを超えるメニューは、既定で複数の QR に自動分割する（F1）。実測では 20 品で約 1,320 字なので、20 品を超えるあたりから 2 枚になる
- 「1 つの QR にまとめる」に切り替えられる。その場合は第1弾と同じく 2,000 文字まで（細かい QR の注意つき）
- 全体の品数上限は 40 → **80 品**（当初 120 品。実測で現実的な料理名 80 品が QR 6 枚に収まる上限のため、レビューで変更）、QR は最大 **6 枚**。それを超えたら入力を止めて案内する
- 30 品に下げる案を採らない理由: 居酒屋やカフェは料理とドリンクで 40 品を超えるのが普通で、上限を下げると使えない店が増える。分割すれば 1 枚ごとの QR が粗くなり、読み取りも安定する
- 閾値は `config.ts` に置く: `URL_OK_MAX = 1200`（分割の目標値を兼ねる）、`URL_WARN_MAX = 2000`、`MAX_ITEMS = 80`、`MAX_PARTS = 6`

## A. テスト強化

### A1. E2E 基盤（`npm run e2e`）

- `@playwright/test` を devDependency に追加。`playwright.config.ts` を置く
  - `testDir: 'e2e'`、`use.trace: 'off'`、`use.baseURL: 'http://localhost:4173'`
  - `webServer`: `npm run build && npm run preview -- --port 4173 --strictPort`、`reuseExistingServer: !process.env.CI`
  - ブラウザは Chromium のみ。`launchOptions.executablePath` は `process.env.PW_CHROMIUM_PATH`、なければ `/opt/pw-browsers/chromium` が存在するときそのパス、どちらもなければ未指定（Playwright 同梱を使う）。**`playwright install` は実行しない**
  - `locale: 'en-US'`、`timezoneId: 'Asia/Tokyo'` を固定
- scripts: `e2e`（`playwright test`）、`e2e:update`（`--update-snapshots`）、`e2e:visual`（`--grep @visual`）
- `.gitignore` に `test-results/` `playwright-report/` を追加
- 第1弾の 26 項目を次のファイルに移す

| ファイル | 内容 |
|---|---|
| `e2e/signs.spec.ts` | 全テンプレート × 全言語が A4／A5 × 縦／横の枠内に収まる（`scrollHeight <= clientHeight`、`scrollWidth <= clientWidth`）。変数入力が全言語に反映される。印刷メディアで作成画面の UI が非表示 |
| `e2e/menu.spec.ts` | 3 品入力 → QR 表示 → 閲覧ページで同じ内容。再読み込み後も残る。「すべて消す」 |
| `e2e/viewer.spec.ts` | 言語切り替えで文言と `<html lang>` が変わる。`&l=` 指定。壊れた URL のエラー表示。360px 幅で横スクロールなし |
| `e2e/print.spec.ts` | `page.pdf()` の掲示物が 1 ページ（PDF の `/Type /Page` の数を数える）。メニュー印刷に QR と免責が入る |
| `e2e/preregister.spec.ts` | 料金と「決済はありません」の表示。押しても外部リクエストが発生しない |
| `e2e/network.spec.ts` | 既定ビルドで自オリジン以外へのリクエストが 0 件（全画面を巡回） |

完了条件: `npm run e2e` が成功し、第1弾の 26 項目がすべて自動化されている。

### A2. 単体テストの網羅

- `@vitest/coverage-v8` を追加。script `test:coverage`
- カバレッジ対象は `src/lib/**` `src/data/**` `src/router.ts` `src/i18n/**/*.ts`。閾値は lines・functions 90%、branches 85%（`vite.config.ts` の `test.coverage.thresholds`）。コンポーネントは対象外（E2E で見る）
- 第1弾で薄い箇所を埋める: `storage.ts`（`localStorage` が例外を投げる場合、壊れた JSON、`validate` が `null`）、`paper.ts`、`i18n/index.ts`、`pickLang` の境界
- 第2弾で足すロジックのテストは各機能の節に書く

完了条件: `npm run test:coverage` が閾値を満たして成功。

### A3. QR を実際にデコードするテスト

- devDependency に `jsqr` と `pngjs` を追加
- **単体（`src/__tests__/qr.test.ts`）**: `QRCode.create(url, {errorCorrectionLevel})` のモジュール行列を、1 モジュール 4px・余白 4 モジュールの RGBA 配列に描き、`jsQR` で読む。次を確認する
  - 3 品のメニューの URL が完全一致で読める → `parseHash` → `decodeMenu` で元のメニューに戻る
  - URL が 1,200 字ちょうど（レベル M）と 2,000 字ちょうど（レベル L）のときも読める
  - 分割した各パート（F1）がそれぞれ読めて、全パートをつなぐと元の品目列に戻る
  - Wi-Fi QR（F2）の文字列が完全一致で読める
- **E2E（`e2e/qr.spec.ts`）**: 画面の QR 要素を `locator.screenshot()` で PNG にし、`pngjs` + `jsQR` で読む。読めた URL を開いて閲覧ページの内容を照合する。印刷メディア（`page.emulateMedia({media:'print'})`）でも同じことをメニュー印刷面の QR で行う

完了条件: 上のテストがすべて合格。読めないケースが出たら閾値か誤り訂正レベルを直し、理由を README に書く。

### A4. アクセシビリティ（axe）

- `@axe-core/playwright` を追加。`e2e/a11y.spec.ts`
- 対象: 掲示物タブ、メニュータブ（品目 1 件を開いた状態）、事前登録ダイアログ、閲覧ページ（en と zh-Hant）、壊れた URL の閲覧ページ、法務ページ 3 枚（C5）
- 合格基準: WCAG 2.1 A・AA のタグで違反 0 件。除外ルールを作る場合は理由をコメントに書き、README に列挙する
- あわせて手で直す: フォーム部品のラベル関連付け、ダイアログの `role="dialog"`・`aria-modal`・フォーカスの出入り・Esc で閉じる、言語切り替えの `aria-pressed`、キーボードだけでの全操作、`:focus-visible` の輪郭（色は `--color-accent`）

完了条件: `e2e/a11y.spec.ts` が合格。キーボードだけで掲示物の印刷とメニューの QR 作成まで行える（E2E に 1 本入れる）。

### A5. 印刷レイアウトの回帰スクリーンショット

- `e2e/visual.spec.ts`。全テストに `@visual` タグを付ける
- 方法: 印刷メディアをエミュレートし、ビューポートを用紙の 96dpi 相当（A4 縦 794×1123、A5 縦 559×794 など）にして、`.print-target` を `toHaveScreenshot()` で比較。`maxDiffPixelRatio: 0.02`、アニメーション無効
- 対象（計 12 枚程度）: 掲示物 5 種（禁止・注意・案内・できます・変数つき）の A4 縦、うち 2 種は A5 横も。組み合わせ掲示物（F3）1 枚。Wi-Fi QR 入り 1 枚。面付け 2 面（F4）1 枚。メニュー印刷 A4（単一 QR と分割 QR の 2 枚）
- 基準画像は `e2e/__screenshots__/` にコミットする
- **割り切り**: 基準画像はフォントに依存するので、この開発環境（と同じフォント構成の CI）でだけ有効。CI 雛形（C7）では既定で `@visual` を除外する。README に更新手順（`npm run e2e:update -- --grep @visual`）を書く
- フォントに依存しない確認（枠内に収まる、1 ページに収まる）は A1 の側に置き、常に走らせる

完了条件: `npm run e2e:visual` が 2 回続けて成功する（ぶれがない）。

## B. 機能追加（価値の高い順）

### 共通: データ構造の拡張

**保存形式**。`localStorage` のキーを 1 つにまとめる: `inbound-signs:state:v2`。

```ts
interface AppState {
  schema: 2;
  profile: ShopProfile;       // F2
  menu: MenuV2;               // F1, F6
  signDocs: SignDoc[];        // F3, F4（最大 30）
  draft: SignDoc;             // 編集中の掲示物
}
```

- `lib/state.ts` に `normalizeState(input: unknown): AppState`（どんな入力でも例外を投げず、壊れていれば空の状態を返す）と `migrateV1(menuRaw, signRaw): AppState` を置く
- 起動時: v2 があればそれを読む。なければ v1 の 2 キー（`inbound-signs:menu:v1` `inbound-signs:sign:v1`）を移行する。v1 のキーは消さない
- テスト（`state.test.ts`）: v1 のメニュー（店名・品目）が `profile.name` と `menu.items` に移る。v1 が壊れていても空状態で起動する。未知のフィールドは捨てる。`signDocs` が 31 件以上なら 30 件に切る

**ワイヤ形式 v2**（`lib/codec.ts`）。v1 の復元は残す（印刷済みの QR を壊さない）。エンコードは常に v2。

```ts
type WireV2 = [
  2,
  string,                       // 店名
  string,                       // 店名（英語）
  0 | [number, number],         // 分割: [何枚目(1始まり), 全何枚]。単独は 0
  0 | [string, Array<[string, number]>],  // 通貨: [レート基準日 'YYYY-MM-DD', [[通貨コード, 1単位あたりの円], ...]]。なしは 0
  Array<[string, string]>,      // カテゴリ: [日本語名, 英語名]。このパートで使うものだけ
  Array<[string, string, string, number, number, number, number]>,
                                // 品目: v1 の 6 要素 + カテゴリの添字（なしは -1）
];
```

- `decodeMenu` の戻り値を `{ ok: true, menu: MenuV2, part: {index, count} | null }` に広げる。v1 は「カテゴリなし・通貨なし・分割なし」の MenuV2 に変換して返す
- テスト: v1 の固定ペイロード（第1弾のコードで作った文字列をテストに直書き）が今後も復元できる。v2 の往復。カテゴリ添字が範囲外なら「カテゴリなし」にする。分割情報が不正（0 枚目、全枚数より大きい、7 枚以上）なら単独扱い。通貨コードが許可リスト外・レートが 0 以下なら通貨なし扱い

### F1. カテゴリと QR の自動分割（未決事項の解消）

**カテゴリ**

- `MenuV2.categories: { ja: string; en: string }[]`（最大 12、各 20／30 文字）。`MenuItem.category: number`（添字、なしは -1）
- 作成画面: カテゴリの追加・名前変更・削除・並べ替え。品目はカテゴリごとにまとめて表示し、品目ごとにカテゴリを選べる。よく使う名前（料理／ドリンク／デザート／おつまみ／ランチ／セット）は英語名つきで候補から選べる
- 閲覧ページと印刷メニュー: カテゴリ見出しで区切る。閲覧ページは上部にカテゴリへのジャンプ（ページ内リンク）

**分割**（`lib/split.ts`）

```ts
splitMenu(menu: MenuV2, baseUrl: string, target = URL_OK_MAX): MenuV2Part[]
```

- 全体が `target` 以内なら 1 パート（分割情報なし）
- 超えるなら、品目の並び順を保ったまま前から詰める。次の品目を足すと `target` を超える時点で区切る。そのパートの後半（品目数の半分より後ろ）にカテゴリの境目があれば、そこで区切り直す
- 各パートは店名・通貨・そのパートで使うカテゴリだけを持つ
- 1 品だけで `target` を超える場合は、その品だけのパートにする（`URL_WARN_MAX` も超えるなら従来どおり「長すぎ」の案内）
- パート数が `MAX_PARTS` を超えたらエラーを返し、画面で「品数を減らしてください」と案内する

**画面**

- `QrPanel`: パートごとに QR、ラベル（「1/3 料理」のように枚数とそのパートの先頭カテゴリ名）、文字数、「開く」リンクを並べる
- 切り替え「1 つの QR にまとめる」。オンのときは第1弾と同じ挙動（2,000 字まで）
- 印刷メニュー: QR をラベルつきで並べる。品目表もパートごとに QR を添える
- 閲覧ページ: 分割されたメニューでは上部に「2 枚中 1 枚目。続きは別の QR コードを読み取ってください」を選択言語で表示（辞書に `viewer.partNote` を追加。`{index}` `{count}` のプレースホルダ）

**テスト**（`split.test.ts`、E2E）

- 5 品 → 1 パート、分割情報なし
- 現実的な 40 品 → 2 パート以上、全パートの URL が 1,200 字以内、つなぐと元の順序・内容に一致
- 80 品（上限）の現実的なメニュー → `MAX_PARTS` 以内に収まる。料理名が長くて枚数を超える場合はエラー（実測の結果、120 品は 6 枚を超えたため上限を 80 品に変更）
- カテゴリの境目が後半にあるとき、境目で区切られる
- 同じ入力なら結果が同じ（決定的）
- E2E: 45 品を入力 → QR が複数出る → 各 QR をデコードして開き、枚数表示と品目を確認

完了条件: 上のテストが合格し、README の「URL 長の実測」を分割後の数字に更新。

### F2. 店舗情報の一元管理と Wi-Fi の QR

- `ShopProfile`: `name` `nameEn` `open` `close` `lastOrder`（いずれも `HH:MM` か空）、`wifiSsid` `wifiPassword` `wifiSecurity`（`'WPA' | 'nopass'`）、`tableCharge`（数値か null）
- 作成画面に「店舗情報」タブ（`#/shop`）を足す。メニューの店名欄はここに移す
- 掲示物の変数に `profileKey` を持たせ、店舗情報があれば自動で入る（`open-hours` `last-order` `wifi` `table-charge` など）。掲示物側で上書きもできる
- 掲示物に店名を入れる選択肢（下部に小さく `name` / `nameEn`）
- **Wi-Fi の QR**: `wifi` テンプレートに「接続用 QR を入れる」。`lib/wifi.ts` の `wifiQrText(ssid, password, security)` が `WIFI:T:WPA;S:<ssid>;P:<password>;;` を作る。`\` `;` `,` `:` `"` は `\` でエスケープする。`nopass` のときは `T:nopass` で `P` を省く
- Wi-Fi のパスワードは掲示物に印刷する前提の情報だが、エクスポートファイル（F7）にも入ることを画面に書く

テスト（`wifi.test.ts`、`profile.test.ts`）: エスケープ対象 5 文字それぞれ、日本語の SSID、空の SSID は `null`、`nopass`。`normalizeProfile` の時刻形式（`25:00` や `9:5` は空にする）。E2E: 店舗情報を入れる → `open-hours` の掲示物に時刻が出る → Wi-Fi の QR をデコードして文字列を照合。

完了条件: 上のテストが合格。

### F3. 掲示物の組み合わせと自由記入

- `SignDoc`: `{ id, blocks: SignBlock[], langs, paper, orientation, showShopName }`
- `SignBlock` は 2 種類
  - `{ type: 'template', templateId, vars }`: 定型文
  - `{ type: 'custom', kind, text: Partial<Record<Lang, string>> }`: 自由記入。**翻訳しない**。日本語は必須、他言語は店舗が自分で入力した言語だけ表示する。入力欄に「自由記入は翻訳されません。入力した言語だけが掲示物に出ます」と明記する。各 80 文字まで
- 1 枚に最大 4 ブロック。ブロックの追加・削除・並べ替え。複数ブロックのときは区切り線で積み、言語数 × ブロック数に応じて文字サイズを下げる（第1弾の「見積もり → 実測ではみ出す行だけ縮める」を流用）
- よく使う組み合わせを 6 個プリセットにする: 店舗案内（営業時間＋ラストオーダー＋支払い方法）、入店時のお願い（土足厳禁＋スリッパ）、撮影（写真＋動画）、会計（現金のみ＋チップ不要）、温泉（体を洗う＋タオル＋入れ墨）、トイレ（紙を流す＋紙以外は流さない）
- 自由記入の文字列は掲示物にテキストとして描画するだけで、URL には入らない

テスト: `normalizeSignDoc`（未知のテンプレート ID を捨てる、5 ブロック目以降を切る、自由記入の長さ制限、日本語が空の自由記入ブロックを捨てる）。E2E: 4 ブロック × 5 言語が A4 縦の枠内に収まる。プリセット 6 個すべてが A4／A5 で収まる。

完了条件: 上のテストが合格。

### F4. 一括印刷と面付け

- 「保存した掲示物」一覧（`AppState.signDocs`、最大 30）。作成中の掲示物を保存・複製・削除・再編集できる
- 「まとめて印刷」: 選んだ掲示物を 1 回の印刷ジョブで出す。1 掲示物 1 ページ（`break-after: page`）。用紙サイズと向きが混ざる場合は印刷できないので、選択時に同じ用紙設定のものだけ選べるようにする
- 面付け（A4 用紙のみ）: 1 面／2 面（A5 相当 × 2）／4 面（A6 相当 × 4）。同じ掲示物を並べるか、選んだ掲示物を順に並べるかを選べる。切り取り線（細い点線）を入れる
- `lib/imposition.ts`: `layoutPages(docIds, perSheet): string[][]`（ページごとの掲示物 ID の配列）を純粋関数にする

テスト: `layoutPages`（5 枚を 2 面 → 3 ページ、最後のページは 1 枚。0 枚 → 0 ページ。4 面で同じ掲示物を並べる）。E2E: 3 枚を一括印刷 → PDF が 3 ページ。4 面付け → 1 ページで、各面が枠内に収まる。

完了条件: 上のテストが合格。

### F5. 食の多様性の表示、矛盾チェック、閲覧ページのアレルゲン強調

**ピクトグラムの追加**（末尾に追加。既存 8 種の順序は変えない）

| bit | ID | 日本語 |
|---|---|---|
| 8 | no-pork | 豚肉・豚由来の食材を使っていません |
| 9 | no-alcohol | アルコール（酒・みりんを含む）を使っていません |
| 10 | no-gokun | 五葷（ねぎ・にんにく・にら・らっきょう・あさつき）を使っていません |

- **「ハラール」「ハラル対応」「コーシャ」という語は出さない**。認証を連想させ、店舗が保証できないため。事実（使っていない食材）だけを書く。README と作成画面に理由を 1 行書く
- `no-pork` と `no-alcohol` の説明欄に「調理器具や揚げ油の共用までは表していません」と添える（閲覧ページの辞書にも `viewer.dietNote` として追加）

**矛盾チェック**（`lib/consistency.ts`）

`checkItem(item): Warning[]`。保存は止めず、作成画面の品目に注意として出す。QR パネルにも件数を出す。

| 条件 | 注意の内容 |
|---|---|
| `vegan` と、動物性のアレルゲン（えび・かに・卵・乳・あわび・いか・いくら・さけ・さば・牛肉・鶏肉・豚肉・ゼラチン）のいずれか | 「動物性食材不使用」と矛盾 |
| `vegetarian` と、肉・魚介のアレルゲン（えび・かに・あわび・いか・いくら・さけ・さば・牛肉・鶏肉・豚肉・ゼラチン）のいずれか | 「肉・魚不使用」と矛盾 |
| `vegan` または `vegetarian` と、ピクトグラム `pork` `beef` `seafood-stock` のいずれか | 同上 |
| `no-pork` と、アレルゲン `pork` またはピクトグラム `pork` | 「豚肉不使用」と矛盾 |
| `no-alcohol` と、ピクトグラム `alcohol` | 「アルコール不使用」と矛盾 |
| `vegan` があるのに `vegetarian` がない | 矛盾ではないので注意は出さない（仕様として明記） |

**閲覧ページのアレルゲン強調**

- 閲覧ページに「気になるアレルゲンを選ぶ」（29 品目のチップ。折りたたみ）。選択はその端末の `localStorage` に保存
- 選んだアレルゲンを含むと店舗が表示している品目に、警告色の枠と「含む: ○○」を出す。上部に「選んだアレルゲンが表示されている料理: 12 品中 3 品」
- **含まない品目に「安全」「OK」の印を付けない。品目を隠す絞り込みもしない。** 常に `viewer.filterNote`（「印のない料理にも微量に含まれる場合があります。注文の前にスタッフに確認してください」）を出す
- 辞書に `viewer.myAllergens` `viewer.contains` `viewer.filterSummary` `viewer.filterNote` `viewer.dietNote` を全言語で追加

テスト（`consistency.test.ts`、`dict.test.ts` の拡張、E2E）: 上の表の各行につき矛盾あり・なしを 1 件ずつ。ピクトグラム ID のスナップショットが「既存 8 件 + 3 件」になっている。第1弾の v1 ペイロードが変わらず復元できる。E2E: 閲覧ページで「卵」を選ぶ → 卵を含む品目だけに印が付き、他の品目に肯定的な印が付かない（「safe」「OK」「✓」等の文字が存在しないことを確認）。

完了条件: 上のテストが合格。

### F6. 価格の通貨換算表示（固定レートの手入力）

- 店舗がレートを手で入力する。自動取得はしない（外部通信なしを保つ）
- `MenuV2.fx: { asOf: string; rates: { code: CurrencyCode; yenPerUnit: number }[] } | null`。通貨は最大 3 つ。許可リスト: USD, EUR, GBP, AUD, CNY, TWD, HKD, KRW, THB, SGD, VND
- 入力は「1 USD = [155] 円」の形。`yenPerUnit` は 0.0001 以上 100000 以下、有効数字 6 桁に丸める。基準日は入力した日を自動で入れ、変更できる
- 閲覧ページ: 円の価格の横に「≈ $6.45」のように参考額を出す。通貨の初期値は言語から決める（en→USD、zh-Hans→CNY、zh-Hant→TWD、ko→KRW、th→THB、vi→VND。設定されていなければ先頭の通貨）。通貨を切り替えられる
- 表示は `Intl.NumberFormat(lang, { style: 'currency', currency })`。小数桁は通貨の既定（KRW・VND は 0 桁）
- 換算額の近くに `viewer.fxNote`（「参考額です。{date} 時点の店舗設定レートによります。お支払いは日本円です」）を必ず出す
- 印刷メニューには換算額を出さない（レートが古くなるため）
- `lib/fx.ts`: `convert(yen, yenPerUnit): number`、`formatFx(yen, rate, lang): string`

テスト（`fx.test.ts`）: 1,000 円 ÷ 155 = 6.45（USD、小数 2 桁）。KRW は整数。レート 0・負・`NaN`・文字列は無効。4 つ目の通貨は捨てる。許可リスト外のコードは捨てる。同じ通貨の重複は 1 つにする。価格 `null` の品目は換算も出さない。E2E: レートを設定 → 閲覧ページに参考額と注記が出る → 通貨を切り替えると金額が変わる。

完了条件: 上のテストが合格。

### F7. データのエクスポート／インポート

- 「店舗情報」タブに「バックアップを保存」「バックアップから復元」
- ファイル: `inbound-signs-backup-YYYYMMDD.json`。中身は `{ app: 'inbound-signs', schema: 2, exportedAt, state: AppState }`
- 保存は `Blob` + `<a download>`。復元は `<input type="file" accept="application/json">`
- 復元時: 1MB を超えるファイルは拒否。`app` が違う・`schema` が未知なら拒否して理由を表示。`normalizeState` を必ず通す。上書き前に「現在のデータは置き換えられます」と確認する
- `lib/backup.ts`: `exportState(state, now): string`、`importState(text): { ok: true, state } | { ok: false, reason: 'too-large' | 'not-json' | 'wrong-app' | 'unknown-schema' }`
- 画面に「このファイルには Wi-Fi のパスワードが含まれます」と書く（設定されている場合）

テスト（`backup.test.ts`）: 往復で状態が一致。4 種類の失敗理由それぞれ。`state` の中に不正な値が混じっていても落ちずに正規化される。`__proto__` などのキーを含む JSON を読んでもオブジェクトのプロトタイプが汚れない。E2E: エクスポート → 「すべて消す」→ インポート → 元の内容に戻る。

完了条件: 上のテストが合格。

### F8. 言語の追加（タイ語・ベトナム語）

- `LANGS` の末尾に `th` `vi` を追加。`th.json` `vi.json` を他言語と同じキー集合で作る。`meta.reviewed: false`
- 掲示物の既定の表示言語は従来の 4 言語のまま。タイ語・ベトナム語は選んだときだけ出す（7 言語すべてを 1 枚に出すと読めなくなるため）。1 枚の掲示物に出せるのは日本語 + 最大 5 言語
- 閲覧ページの言語切り替えは 7 言語。`pickLang` に `th` `vi` を追加
- フォント: `font-family` にタイ語用（`"Noto Sans Thai", "Leelawadee UI", "Thonburi"`）を足す。Web フォントは読み込まない
- タイ語は単語の間に空白がないので、改行はブラウザの分割に任せる（`word-break: normal`、`overflow-wrap: anywhere` は最後の手段）
- **訳の品質は第1弾の 4 言語より不確かさが大きい。** 作成画面でタイ語・ベトナム語を選んだときに「この 2 言語は特に、掲示前にその言語が分かる人の確認を受けてください」と出す
- 実装環境にタイ語フォントがなく文字が表示できない場合（`fc-list :lang=th` が空）は、タイ語の見た目の確認ができないと README に明記し、E2E はテキスト内容と枠内判定だけにする

テスト: `dict.test.ts` が 7 言語で合格（キー一致、プレースホルダ一致、空文字なし）。`pickLang(['th-TH'])` → `th`、`['vi']` → `vi`。E2E: 閲覧ページで 7 言語を切り替えられる。

完了条件: 上のテストが合格。

### 作らないもの（今回も）

- **メニューの写真**: URL に入らず、サーバーなしでは閲覧ページに届けられない。有料プランの候補として README に残す
- 自由文の機械翻訳、注文・決済、アカウント、為替レートの自動取得、「ハラール」等の認証表示、品目を隠すアレルゲン絞り込み

## C. 公開準備（デプロイはしない）

### C1. 環境変数と設定

`.env.example` を置き、`src/config.ts` は `import.meta.env` から読む。未設定でも開発・テストが動くこと。

| 変数 | 用途 | 未設定時 |
|---|---|---|
| `VITE_SITE_URL` | 本番 URL（`https://example.com/` の形）。canonical・OGP・sitemap・QR のベース URL に使う | QR のベースは `location.origin + pathname`。canonical と OGP の絶対 URL は出さない |
| `VITE_ALLOW_INDEXING` | `true` のときだけ検索エンジンに載せる | `noindex`、`robots.txt` は全拒否 |
| `VITE_PREREGISTER_URL` | 事前登録フォーム | 「受付フォームは準備中」 |
| `VITE_ANALYTICS_SRC` | 計測スクリプトの URL（C6） | 計測なし |
| `VITE_ANALYTICS_ATTRS` | 計測スクリプトに付ける属性（JSON） | なし |

- `VITE_SITE_URL` が設定されているとき、**QR に入れる URL はこの値をベースにする**（プレビュー用ドメインで作った QR が本番で読めなくなるのを防ぐ）。`lib/siteUrl.ts` の `resolveBaseUrl(env, location)` を純粋関数にしてテストする（末尾スラッシュの補完、`http:` は本番値として拒否、不正な URL は未設定扱い）
- `.node-version` に `22` を置く

完了条件: `siteUrl.test.ts` 合格。`VITE_SITE_URL` を設定してビルドすると QR の URL がその値で始まる（E2E を 1 本、環境変数つきビルドで実行する project を分けるか、単体テストで担保する）。

### C2. メタタグ・OGP・アイコン

- `index.html`: `<title>`、`description`、`theme-color`（朱）、`og:title` `og:description` `og:type` `og:locale`、`twitter:card=summary_large_image`。`og:url` `og:image` `canonical` は `VITE_SITE_URL` があるときだけビルド時に差し込む
- タイトルから「（試作版）」を外すかどうかは `VITE_ALLOW_INDEXING` に連動させない。文言は `config.ts` の定数にする
- 画像: `public/icon.svg`（朱の地に白抜きの「掲」の字など、単純な図形で）、`public/og.png`（1200×630）、`public/icon-192.png` `public/icon-512.png` `public/apple-touch-icon.png`（180）、マスカブル用 `public/icon-maskable-512.png`
- PNG は `scripts/gen-assets.mjs`（Playwright で SVG を描いてスクリーンショット）で生成し、生成物をコミットする。script `gen:assets`
- 閲覧ページ（`#m=`）では `document.title` を店名にする

完了条件: ビルド後の `dist/index.html` に上記のタグがあり、画像ファイルが存在する（`e2e/meta.spec.ts`）。

### C3. PWA

- `vite-plugin-pwa`（`registerType: 'autoUpdate'`、`generateSW`）。Vite 6 で動かない場合は、手書きの最小 Service Worker（ハッシュ付きアセットはキャッシュ優先、`index.html` はネットワーク優先）に切り替えてよい。どちらにしたかを README に書く
- `manifest.webmanifest`: `name` `short_name` `lang: 'ja'` `start_url: './'` `display: 'standalone'` `background_color`（生成り）`theme_color`（朱）、アイコン 3 種
- 目的は 2 つ: 店舗が作成画面をホーム画面に置ける。閲覧ページを一度開いた客が、電波の弱い店内でも再表示できる
- 更新時に古い画面が残らないこと: 新しい Service Worker が有効になったら次の読み込みで新しい版になる。E2E で確認はしないが、手順を DEPLOY.md に書く
- 開発サーバーでは Service Worker を登録しない

完了条件: ビルド後に manifest と Service Worker が出力される。E2E: 一度読み込んだあと `context.setOffline(true)` にして再読み込みしても、作成画面と閲覧ページが表示される。

### C4. robots.txt・sitemap.xml・ヘッダー

`scripts/gen-static.mjs` をビルドの後段で実行する（script `build` を `vite build && node scripts/gen-static.mjs` にする）。`dist/` に次を書き出す。ロジックは `scripts/lib/static.mjs` の純粋関数にして Vitest でテストする。

- `robots.txt`: `VITE_ALLOW_INDEXING=true` かつ `VITE_SITE_URL` ありなら全許可 + `Sitemap:` 行。それ以外は `Disallow: /`
- `sitemap.xml`: トップと法務ページ 3 枚。`VITE_SITE_URL` があるときだけ出す
- `_headers`（Cloudflare Pages 用）
  - 全パス: `X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy: camera=(), microphone=(), geolocation=()`、`X-Frame-Options: DENY`
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self' <計測元>; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' <計測元>; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`。`style-src` の `'unsafe-inline'` は用紙サイズ切り替えの `<style id="page-size">` のために必要。計測元は `VITE_ANALYTICS_SRC` のオリジンで、未設定なら入れない
  - `/assets/*`: `Cache-Control: public, max-age=31536000, immutable`
  - `/index.html` と Service Worker: `Cache-Control: no-cache`
- `index.html` の `noindex` も `VITE_ALLOW_INDEXING` に連動させる

テスト（`static.test.ts`）: 4 通りの環境変数の組み合わせで `robots.txt` の内容。CSP に計測元が入る／入らない。E2E: プレビューで CSP 違反のコンソールエラーが出ない（`vite preview` は `_headers` を読まないので、E2E では `_headers` の CSP を `<meta http-equiv>` 相当として検証できない。代わりに `scripts/serve-dist.mjs`（`_headers` を解釈する 50 行程度の静的サーバー）を作り、E2E の `webServer` はこれを使う）。

完了条件: 上のテストが合格し、E2E 全体が CSP つきのサーバーで通る。

### C5. 利用規約・プライバシーポリシー・特定商取引法に基づく表記（雛形）

- `public/legal/terms.html` `public/legal/privacy.html` `public/legal/tokushoho.html`。素の HTML と共通の小さな CSS（同じ配色トークン）。フッターからリンクする
- 各ページの先頭に「雛形です。公開前に事業者情報を記入し、専門家の確認を受けてください」の帯を出す。**法的助言ではないと明記する**
- 記入が必要な箇所は `【事業者名】` のように `【 】` で囲む
- 利用規約に入れる項目: サービスの内容（掲示物とメニュー表示の作成補助）、訳文は定型文でネイティブ未確認であること、アレルゲン表示の最終確認は店舗の責任であること、表示内容の正確性を保証しないこと、免責と責任の範囲、禁止事項、変更・終了、準拠法と管轄
- プライバシーポリシーに入れる項目: 入力データは利用者の端末（localStorage）と URL のフラグメントにだけ保存され、運営者のサーバーに送られないこと、閲覧ページのアレルゲン選択も端末内だけであること、計測ツールを使う場合の内容（C6。使わない場合はその旨）、事前登録フォームは外部サービスであること、問い合わせ先
- 特商法表記: 販売事業者、運営責任者、所在地、連絡先、販売価格、支払時期と方法、提供時期、解約・返金。先頭に「有料プランの提供開始までに記入して公開する」と書く

完了条件: 3 ページが表示でき、フッターからたどれる。axe（A4）に合格。

### C6. 計測タグの差し込み口

- 既定は計測なし（第1弾の「外部通信なし」を保つ）
- `lib/analytics.ts`
  - `initAnalytics(env)`: `VITE_ANALYTICS_SRC` があるときだけ `<script defer src=...>` を追加し、`VITE_ANALYTICS_ATTRS` の属性を付ける
  - `track(name, props?)`: `window.plausible` があれば呼ぶ。なければ何もしない
- **閲覧ページ（`#m=`）では計測スクリプトを読み込まない。** フラグメントにメニュー内容が入っているため。作成画面でも、ハッシュを送る設定（ハッシュベースのルーティング計測）は使わないと DEPLOY.md に書く
- 送るイベントは 2 つだけ: `preregister_open`（`plan`）と `preregister_form_click`（`plan`）。入力内容は送らない
- DEPLOY.md に Cloudflare Web Analytics と Plausible の設定例を書く

テスト（`analytics.test.ts`、E2E）: 未設定なら script を足さない。閲覧ルートでは設定があっても足さない。`track` は `window.plausible` がなくても例外を投げない。E2E（既定ビルド）: 外部リクエスト 0 件のまま。

完了条件: 上のテストが合格。

### C7. GitHub Actions のワークフロー雛形

- `apps/inbound-signs/ci/inbound-signs.yml.template` に置く（**`.github/` には置かない**。拡張子を `.template` にして、誤って有効にならないようにする）
- 内容: `pull_request` と `push`（`paths: apps/inbound-signs/**`）、`defaults.run.working-directory: apps/inbound-signs`、Node 22、`npm ci` → `typecheck` → `test:coverage` → `build` → `npx playwright install --with-deps chromium` → 日本語・絵文字・タイ語フォントのインストール → `npm run e2e -- --grep-invert @visual`
- デプロイのジョブは入れない（Cloudflare Pages の Git 連携に任せる）
- 独立リポジトリに移した場合の書き換え箇所（`paths` と `working-directory`）をコメントで示す

完了条件: YAML として構文が正しい（`node -e` で `yaml` を読むか、簡単な構文チェックを行う）。

### C8. DEPLOY.md とリリース前チェック

`DEPLOY.md` に書くこと:

1. Cloudflare Pages の設定値: ルートディレクトリ `apps/inbound-signs`、ビルドコマンド `npm ci && npm run build`、出力 `dist`、環境変数（C1 の表）
2. プレビュー環境では `VITE_ALLOW_INDEXING` を設定しない
3. 独自ドメインと `VITE_SITE_URL` の関係。**ドメインを変えると印刷済みの QR が読めなくなる**こと
4. Git 連携を使わない場合の手動アップロード手順（`npx wrangler pages deploy dist`。この計画では実行しない）
5. 公開前チェックリスト: 訳文のネイティブ確認、アレルゲン品目の再確認（消費者庁の出典 URL）、法務ページの記入、事前登録フォームの URL、実機のスマホで印刷した QR を読む、Safari・Firefox での印刷確認
6. 計測の設定例（C6）
7. 更新時の注意（Service Worker、アレルゲン・ピクトグラムの順序固定）
8. ロールバック方法（Cloudflare Pages の以前のデプロイに戻す）

`npm run check:release`（`scripts/check-release.mjs`）: 次を調べ、満たさなければ非 0 で終了する。

- `VITE_SITE_URL` が `https://` で始まる
- `dist/` に `robots.txt` `manifest.webmanifest` `og.png` と Service Worker がある
- `public/legal/*.html` に `【` が残っていない
- `VITE_PREREGISTER_URL` が未設定なら警告（失敗にはしない）
- 辞書に `reviewed: false` の言語があれば警告（失敗にはしない）

今の状態では法務ページの記入がないので **`check:release` は失敗するのが正しい**。失敗内容が期待どおりであることを確認する。判定ロジックは純粋関数にしてテストする。

完了条件: `DEPLOY.md` があり、`check:release` が未記入の項目を正しく列挙して失敗する。

### C9. Lighthouse

- script `lighthouse`（`scripts/lighthouse.mjs`）: `scripts/serve-dist.mjs` を立て、`npx lighthouse` を Chromium（`/opt/pw-browsers/chromium`、`--headless --no-sandbox`）で作成画面と閲覧ページに対して実行し、スコアを表示する
- 目標: Performance 90 以上、Accessibility 95 以上、Best Practices 95 以上。SEO は `VITE_ALLOW_INDEXING=true` のビルドで 90 以上
- 目標に届かない項目は直すか、直せない理由を README に書く。CI のゲートにはしない
- `lighthouse` パッケージを取得できない場合は、未実施と README に明記する

完了条件: スコアを README に記録。

## 2. 実装順序と完了条件

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | A1 E2E 基盤と第1弾 26 項目の移植 | `npm run e2e` 成功 |
| 2 | A2 カバレッジ設定と不足テスト | `npm run test:coverage` が閾値内 |
| 3 | A3 QR デコードの単体テスト（第1弾の範囲） | `qr.test.ts` 合格。1,200 字・2,000 字で読める |
| 4 | 共通: `AppState`・移行・ワイヤ v2（v1 復元を維持） | `state.test.ts` `codec.test.ts` 合格。既存 E2E が通る |
| 5 | F1 カテゴリと自動分割 | `split.test.ts` と E2E 合格。README の実測値を更新 |
| 6 | F2 店舗情報と Wi-Fi の QR | `wifi.test.ts` `profile.test.ts` と E2E 合格 |
| 7 | F3 組み合わせ・自由記入・プリセット | 単体と E2E（4 ブロック × 5 言語が収まる）合格 |
| 8 | F4 保存・一括印刷・面付け | `imposition.test.ts` と PDF ページ数の E2E 合格 |
| 9 | F5 ピクトグラム追加・矛盾チェック・アレルゲン強調 | `consistency.test.ts` と E2E 合格。肯定的な印が出ない |
| 10 | F6 通貨換算 | `fx.test.ts` と E2E 合格 |
| 11 | F7 エクスポート／インポート | `backup.test.ts` と E2E 合格 |
| 12 | F8 タイ語・ベトナム語 | `dict.test.ts` が 7 言語で合格 |
| 13 | A4 axe と手直し | `a11y.spec.ts` 合格 |
| 14 | C1 環境変数、C2 メタタグ・アイコン | `siteUrl.test.ts` `meta.spec.ts` 合格 |
| 15 | C4 robots・sitemap・`_headers`・`serve-dist` | `static.test.ts` 合格。E2E が CSP つきで通る |
| 16 | C3 PWA | オフライン再読み込みの E2E 合格 |
| 17 | C5 法務ページ、C6 計測の差し込み口 | 3 ページ表示、`analytics.test.ts` 合格、外部通信 0 件 |
| 18 | A5 回帰スクリーンショット | `npm run e2e:visual` が 2 回連続で成功 |
| 19 | C7 CI 雛形、C8 DEPLOY.md と `check:release` | `check:release` が期待どおりに失敗する |
| 20 | C9 Lighthouse、README 更新、全体確認 | 下の最終受け入れ条件 |

## 3. 最終受け入れ条件

1. `npm ci && npm run typecheck && npm run test:coverage && npm run build && npm run e2e` がすべて成功する
2. `git diff --stat origin/main...HEAD` に `apps/inbound-signs/` の外のファイルが出ない。リポジトリ直下の `.github/` に変更がない
3. 第1弾の QR（v1 ペイロード）が今も閲覧ページで開ける
4. 45 品のメニューで QR が複数に分かれ、どの QR もデコードして閲覧ページを開ける
5. 既定ビルドで外部へのリクエストが 0 件
6. axe の違反が 0 件
7. 閲覧ページに「安全」「アレルゲンなし」と読める表示がなく、アレルゲン免責・換算額の注記・訳文未確認の注記が出る
8. 「ハラール」の語が UI・辞書・掲示物のどこにもない（`grep -ri 'halal\|ハラール\|ハラル' src public` が、理由を説明する 1 か所を除いて 0 件）
9. `DEPLOY.md`、`.env.example`、法務ページ 3 枚、CI 雛形（`ci/` の下）がある
10. README に、追加した機能、テストの件数と結果、Lighthouse のスコア、計画からの変更点、未完了の項目が書かれている
11. デプロイしていない

## 4. リスクと割り切り

| リスク | 対応 |
|---|---|
| 機能が増えて作成画面が複雑になる | タブを「掲示物／メニュー／店舗情報」の 3 つに保つ。細かい設定は折りたたむ |
| 分割 QR を客が 1 枚しか読まない | 閲覧ページ上部に「全 N 枚中 M 枚目」を出す。印刷メニューでは QR をカテゴリの近くに置く |
| 矛盾チェックや強調表示が「安全の保証」と受け取られる | 肯定的な印を出さない。注記を常に出す。E2E で文字列の不在を確認する |
| 換算額と実際の支払額の差 | 「参考額・基準日・支払いは日本円」を必ず表示。印刷物には出さない |
| タイ語・ベトナム語の訳の誤り | `reviewed: false`、選択時に追加の注意、既定ではオフ |
| Service Worker で古い版が残る | `autoUpdate`、`index.html` は `no-cache`。DEPLOY.md に手順 |
| 回帰スクリーンショットが環境差で落ちる | `@visual` を分離し、CI 雛形では既定で除外。枠内判定は別のテストで常に実行 |
| CSP で画面が壊れる | `_headers` を解釈するサーバーで E2E を回す |
| 計測でメニュー内容が漏れる | 閲覧ページでは読み込まない。ハッシュを送る設定を使わない。イベントは 2 つだけ |
| 法務ページの雛形をそのまま公開してしまう | 先頭に雛形の帯、`check:release` が `【` の残りで失敗 |
| 依存が増える | 追加は開発用（Playwright、axe、jsQR、pngjs、coverage、vite-plugin-pwa）だけ。実行時の依存は第1弾の 3 つのまま |
| 作業量が多い | 0 章の削る順に従う。削った項目は README の「未完了」に書く |
