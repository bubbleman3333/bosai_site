# フリーランス取引書類キット 第2弾 実装計画

- 作成日: 2026-11-30（制度の確認日も同日）
- 出発点: コミット `caa0bfe`（第1弾 MVP。build・lint・単体テスト73件が通ることを計画担当も確認済み）
- 方針: 機能を増やす／テストを厚くする／公開の準備を整える。**デプロイそのものはしない。**
- 制約（第1弾と同じ）: 変更は `apps/freelance-docs/` の中だけ。実際の `.github/` には何も置かない。サーバー・ログイン・決済・外部API照会・AI文面生成は作らない。入力データは端末の外に送らない。

## 0. 全体の約束事

- 純粋なロジックは `src/lib/` に置き、必ず単体テストを付ける。React 部品にロジックを書かない。
- 制度の数値・期間・文言は `src/config/rules.ts` に置き、`RuleMeta`（出典・確認日・`verified`）を付ける。
- 新しい保存データは §2 の `store.ts` を通す。`localStorage` を部品から直接触らない。
- 各ステップの終わりに `npm run build && npm test && npm run lint` が通ること。E2E 導入後（ステップ 9 以降）は `npm run e2e` も。
- コミットはステップ単位。`node_modules` `dist` `screenshots` `test-results` `playwright-report` `coverage` `reports` はコミットしない。
- 迷ったら「断定しない・未確認は未確認と書く・印刷物に余計なものを出さない」を優先。

## 1. 機能追加（価値の高い順）

### P1. 明示書から請求書を作る
フリーランス本人が、合意した条件のまま請求書を起こせるようにする。二重入力をなくすのがこのアプリの差別化点。

- `src/lib/termsToInvoice.ts`: `termsToInvoice(terms, profile?) => InvoiceInput`
  - `issuerName` ← `freelancerName`、`buyerName` ← `clientName`
  - `transactionDate` ← `receivedDate`、なければ `deliveryDate`。`transactionDateEnd` ← `deliveryDateEnd`
  - `paymentDueDate` ← `paymentDueDate`
  - `items` ← 1行。`description` は `content` の1行目（60字で切る）、`quantity` `'1'`、`unitPrice` は `rewardAmount` からカンマを除いた数字（空なら空）、`rate` `'standard'`
  - `priceMode` ← `rewardTaxIncluded`（`included` / `excluded`）
  - `profile` があれば登録番号・住所・振込先を補う。なければ空
  - 経費（`expenses`）は自動では明細にしない
- 明示書画面に「この内容で請求書を作る」ボタン。押すと、請求書の下書きが空でなければ上書き確認を出し、請求書タブへ移る。移動後に「明示書から作成しました。金額・税率・登録番号を確認してください」と表示。経費欄に入力があれば「経費は明細に含めていません」も出す。

受け入れ条件: 明示書の基準データから作った請求書で、宛先・発行者・取引日・支払期限・明細1行・税抜/税込が一致する。上書き確認で「やめる」を選ぶと請求書の下書きは変わらない。

### P2. 自分の情報・取引先・品目の保存と再利用
- 新画面「台帳」（`#/book`）。3つの一覧を追加・編集・削除できる。
  - 自分の情報（1件）: 名称、登録番号、住所・連絡先、振込先、ロゴ画像、印影画像
  - 取引先: 名称、住所（任意）、メモ（任意）
  - 品目: 内容、単価、税率
- 明示書・請求書のフォームに「台帳から入れる」選択欄（取引先）と「自分の情報を入れる」ボタン。請求書の明細に「品目から追加」。
- フォーム側に「この宛先を台帳に保存」ボタン（同名があれば上書き確認）。
- 件数の上限は取引先200・品目200。超えたら追加できない旨を表示。

受け入れ条件: 台帳に保存した取引先と品目を、リロード後に請求書へ呼び出せる。削除した項目は選択欄から消える。台帳が空でも既存の画面は第1弾と同じに動く。

### P3. 請求書の見た目（テンプレート・ロゴ・印影）と源泉徴収
- テンプレート2種を切り替え: 「標準」（現行）と「シンプル」（罫線を減らし、合計を上に大きく出す）。`InvoiceInput.template: 'standard' | 'simple'`（既定 `standard`）。記載事項6項目はどちらでも必ず出る。
- ロゴ・印影は台帳の「自分の情報」に登録した画像を使う。請求書ごとに表示のオン・オフ。印影は発行者名の右に重ねる。
  - `src/lib/image.ts`: PNG・JPEG・WebP のみ、300KB 以下。SVG は受け付けない。data URL で保存。
  - 印影はあくまで見た目であり、法的効力を保証しない旨を台帳画面に注記。
- 源泉徴収（任意。既定オフ）: `InvoiceInput.withholding: 'none' | 'on'`
  - `src/lib/withholding.ts`: `calcWithholding(base)`。100万円以下は `base × 10.21%`、超える部分は `(base − 100万) × 20.42% ＋ 102,100`。1円未満切り捨て。整数演算で計算する。
  - 対象額は税抜合計（請求書で消費税額を区分しているため）。請求書に「源泉徴収税額」と「差引ご請求額」を出す。
  - 注記: 「報酬が源泉徴収の対象かどうかは判定しません」「2027年（令和9年）以後に支払われる分の税率は未確認です」。
  - 出典（確認済み）: 国税庁 No.2795 https://www.nta.go.jp/taxes/shiraberu/taxanswer/gensen/2795.htm 、No.2792 https://www.nta.go.jp/taxes/shiraberu/taxanswer/gensen/2792.htm 、No.6929 https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6929.htm

受け入れ条件: 2つのテンプレートとも A4 1枚に収まり（明細10行）、6項目が表示される。画像なしでもレイアウトが崩れない。300KB超・SVG は理由つきで拒否。源泉徴収オンで差引額が正しい。

### P4. 経過措置の年間集計と年1億円上限
- 経過措置画面に「年間でまとめて計算」タブを追加（既存の1件計算は残す）。
- 入力: 課税期間の開始日・終了日、同じ相手からの仕入れを複数行（取引日・税込金額・税率）。
- `src/lib/transitionalYear.ts`: `calcTransitionalYear({ periodStart, periodEnd, rows })`
  - 上限: `periodStart` が 2026-10-01 以後なら 1億円、2024-10-01〜2026-09-30 なら 10億円、それより前は上限なし。値は `rules.ts` に置く。
  - 行を日付順に並べ、税込金額を累計。上限を超えた部分は対象外。各行の対象部分に、その行の取引日の割合（80/70/50/30%）を掛ける。
  - 期間外の日付の行は計算に含めず警告。
  - 返り値: 行ごとの（対象額・対象外額・割合・控除できる額）と合計。
- 注記: 「上限は『同じ相手』『1つの課税期間』ごと」「超えた部分をどの取引に割り当てるかの公式な計算例は確認できていません。ここでは日付順に累計した目安です」。
- 出典（確認済み）: 国税庁 インボイスQ&A 問113 注。

受け入れ条件: §3 のテスト T-Y* が通る。上限を超えた行が画面で分かる。CSV で出力できる（P6）。

### P5. 2割特例・3割特例の判定
- 新画面「2割・3割特例」（`#/relief`）。
- 入力: 個人／法人、課税期間の開始日・終了日、インボイス登録の有無、基準期間の課税売上高、特定期間の課税売上高が1,000万円を超えるか、除外事由に当てはまるか（チェックリスト）、売上税額（任意）。
- `src/lib/relief.ts`: `judgeRelief(input) => { result: 'two' | 'three' | 'none', reasons: string[], notes: string[], payable?: number }`
  1. 登録なし → `none`
  2. 基準期間の課税売上高が 1,000万円超、特定期間で制限、除外事由あり → `none`
  3. 課税期間に 2023-10-01〜2026-09-30 の日が1日でも含まれる → `two`（納付税額＝売上税額×20%）。課税期間が 2023-10-01 をまたぐ場合は「課税事業者選択届出書で2023年9月30日以前から課税事業者だった場合は使えません」を `notes` に入れる
  4. 3 に当たらず、個人で、課税期間が 2027年または2028年の中にある → `three`（×30%）
  5. それ以外 → `none`（理由: 法人は3割特例の対象外／期間終了 など）
  - `payable` は売上税額が入力されたときだけ。1円未満切り捨て。
- 除外事由のチェックリスト（1つでも当てはまれば `none`）: 課税期間を短縮している／調整対象固定資産・高額特定資産・金地金等の仕入れで課税事業者になっている／相続・合併・分割の特例／資本金1,000万円以上の新設法人・特定新規設立法人／恒久的施設のない国外事業者。
- 注記: 「どちらも申告時に選べる特例で、事前の届出は不要」「簡易課税・一般課税との有利不利は判定しません」「2028年4月以降は計算対象から除かれる取引があります（内容は未確認）」。
- 出典（確認済み）: 国税庁 インボイスQ&A 問114、問114-2、問115、問115-2、問116（`https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/114.pdf` ほか）、2割特例特設ページ https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/invoice_2tokurei.htm 、令和8年度改正特集 https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/invoice-review/index.htm
  - 個人事業者は令和8年分（2026年）まで2割特例、令和9年分・10年分が3割特例。法人は3割特例の対象外。

受け入れ条件: §3 のテスト T-L* が通る。結果には必ず理由と出典・確認日が出る。

### P6. CSV 出力とバックアップ
- `src/lib/csv.ts`: `toCsv(rows: string[][])`。区切りはカンマ、改行は CRLF、`"` は `""` に、カンマ・改行・`"` を含むセルは `"` で囲む。先頭が `=` `+` `-` `@` のセルは `'` を前に付ける（表計算ソフトでの数式実行を防ぐ）。ダウンロード時に UTF-8 の BOM を付ける。
- 出力できるもの: 請求書の明細（税率・金額・税額つき）、経過措置の年間集計、発行履歴（P7）。
- バックアップ: 台帳・下書き・履歴をまとめた JSON の書き出しと読み込み（台帳画面）。読み込みは zod で検証し、形式が違えば何も変えずにエラーを出す。読み込み前に上書き確認。

受け入れ条件: 出力した CSV を読み直すと元の値に戻る（テストで確認）。バックアップを書き出し→全消去→読み込みで元に戻る。

### P7. 発行・送付の記録（端末内）
- 新画面「履歴」（`#/history`）。
- 明示書・請求書の画面に「発行を記録する」ボタン。記録する内容: 種類、相手の名称、書類の日付、金額（請求書のみ）、送付方法（メール／チャット／書面／その他）、送付日、メモ、入力内容の写し。
- 履歴からできること: 一覧、内容を下書きに複製、削除、CSV 出力。
- 上限100件。超えたら古いものから消える旨を事前に表示。
- 注記: 「記録はこの端末のブラウザの中だけにあります。送付の証拠にはなりません。明示した事実は、送ったメール等を保存してください」。

受け入れ条件: 記録した書類がリロード後も一覧に出る。「複製」で同じ内容の下書きができる。

### P8. 制度情報の更新（コードは小さい）
- `rules.ts` と画面の注記に追加: 飲食料品の消費税率引下げ（2027-04-01〜2029-03-31、1%）は **法案未成立** のため未対応。国税庁の特設サイトの記載（令和8年9月15日閣議決定の大綱に基づく説明）にとどまる。出典 https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/zeiritsuhikisage.htm
- 原文の再確認結果（2026-11-30）を `rules.ts` の `unread` と README に反映:
  - 公正取引委員会（www.jftc.go.jp）: サイト側が接続を拒否。未読のまま。
  - e-Gov 法令検索、財務省、適格請求書発行事業者公表サイト: 作業環境のネットワーク設定で接続不可。未読のまま。
  - したがって「改正法の法律番号・公布日」「個人事業者の登録番号の検査用数字」「取適法の明示事項」は引き続き未確認。
- 事前登録の予定機能を見直す（台帳を無料で作るため）。`PLANNED_PRICING.proFeatures` を「複数端末での同期とバックアップ」「制度改正時のメール通知」「書類テンプレートの追加」に変える。

### 作らないもの
飲食料品1%への対応、取適法の明示書、公表サイトの照会、サービスワーカーによるオフライン化（古い版が残る事故を避ける）、ページごとの事前レンダリング。

## 2. データモデルの追加

`src/lib/store.ts`（新規。既存の `storage.ts` の下書き機能はそのまま使う）

```ts
type Profile = { name: string; registrationNumber: string; address: string; bankInfo: string; logo?: string; seal?: string }
type Party = { id: string; name: string; address: string; memo: string }
type ItemPreset = { id: string; description: string; unitPrice: string; rate: 'standard' | 'reduced' }
type HistoryEntry = {
  id: string; kind: 'terms' | 'invoice'; counterpart: string; docDate: string; total?: number
  sentVia: 'email' | 'chat' | 'paper' | 'other'; sentAt: string; memo: string
  snapshot: TermsInput | InvoiceInput; createdAt: string
}
```

- キーは `freelance-docs:v1:profile` `…:parties` `…:items` `…:history`。
- 読み込み時に zod で検証。壊れていたら空として扱い、元の文字列は `…:broken:<キー>` に退避する（黙って消さない）。
- 保存に失敗（容量超過など）したら `false` を返し、画面に「保存できませんでした。画像を小さくするか、履歴を減らしてください」と出す。
- `id` は `crypto.randomUUID()`。使えない環境では日時＋乱数。
- `InvoiceInput` に `template` `withholding` `showLogo` `showSeal` を追加。既存の下書きに無い項目は既定値で補う（`loadDraft` の既定値マージで足りる。テストで確認）。

ルートの追加: `book` `relief` `history` `legal/terms` `legal/privacy` `legal/tokushoho`。タブが増えるので、ヘッダーは「書類（明示書・請求書）／計算（登録番号・経過措置・特例）／台帳／履歴／説明」の並びにし、幅360pxで横スクロールが出ないこと。

## 3. テスト強化

### 3-1. 単体テスト（Vitest）

**withholding.test.ts**
| ID | 入力 | 期待値 |
|---|---|---|
| T-W1 | 100,000 | 10,210 |
| T-W2 | 110,000 | 11,231 |
| T-W3 | 1,000,000 | 102,100 |
| T-W4 | 1,500,000 | 204,200 |
| T-W5 | 0 | 0 |
| T-W6 | 1,000,001 | 102,100（102,100.2042 を切り捨て） |
| T-W7 | 負数・NaN | 例外 |

**termsToInvoice.test.ts**
| ID | 入力 | 期待値 |
|---|---|---|
| T-C1 | 第1弾の基準データ `valid` | `issuerName` 山田デザイン、`buyerName` 株式会社サンプル、`transactionDate` 2026-11-20、`paymentDueDate` 2026-12-25、`items[0]` = { ロゴデザイン一式, '1', '100000', standard }、`priceMode` excluded |
| T-C2 | `receivedDate` 2026-11-22 を追加 | `transactionDate` 2026-11-22 |
| T-C3 | 期間 2026-11-01〜2026-11-30 | `transactionDate` 2026-11-01、`transactionDateEnd` 2026-11-30 |
| T-C4 | 報酬額が空で算定方法のみ | `unitPrice` `''`。`checkInvoice` で単価の error が出る |
| T-C5 | 内容が複数行・1行目が80字 | `description` は1行目の先頭60字 |
| T-C6 | `rewardTaxIncluded: 'included'` | `priceMode` included |
| T-C7 | `profile` あり | 登録番号・住所・振込先が入る |
| T-C8 | T-C1 の結果を `checkInvoice` | error は `registrationNumber` のみ |

**transitionalYear.test.ts**
| ID | 入力 | 期待値 |
|---|---|---|
| T-Y1 | 期間 2027-01-01〜2027-12-31。行: 2027-02-01 60,000,000 標準、2027-06-01 60,000,000 標準 | 上限 1億。行1: 対象 60,000,000、控除 3,818,181。行2: 対象 40,000,000、対象外 20,000,000、控除 2,545,454。合計控除 6,363,635 |
| T-Y2 | 期間 2026-01-01〜2026-12-31。行: 2026-02-01 60,000,000、2026-11-01 60,000,000 | 上限 10億。対象外 0。控除 4,363,636（80%）と 3,818,181（70%）。合計 8,181,817 |
| T-Y3 | 期間 2024-01-01〜2024-12-31、1行 2,000,000,000 | 上限なし。対象外 0 |
| T-Y4 | T-Y1 の行を逆順で渡す | 結果は T-Y1 と同じ（日付順に並べ直す） |
| T-Y5 | 期間 2027 年に 2026-12-31 の行 | その行は計算に含めず警告1件 |
| T-Y6 | 期間 2027-01-01〜、1行ちょうど 100,000,000 | 対象外 0 |
| T-Y7 | 期間 2027-01-01〜、1行 100,000,001 | 対象外 1 |
| T-Y8 | 行なし | 合計 0、例外なし |
| T-Y9 | 上限の境界: `periodStart` 2026-09-30 → 10億、2026-10-01 → 1億、2024-09-30 → なし、2024-10-01 → 10億 | 左記 |

**relief.test.ts**（特記以外: 登録あり、基準期間 8,000,000、制限・除外なし）
| ID | 入力 | 期待値 |
|---|---|---|
| T-L1 | 個人、2026-01-01〜2026-12-31、売上税額 500,000 | `two`、納付 100,000 |
| T-L2 | 個人、2027-01-01〜2027-12-31、売上税額 500,000 | `three`、納付 150,000 |
| T-L3 | 個人、2028 年 | `three` |
| T-L4 | 個人、2029 年 | `none` |
| T-L5 | 法人、2026-04-01〜2027-03-31 | `two` |
| T-L6 | 法人、2026-10-01〜2027-09-30 | `none`、理由に「法人」 |
| T-L7 | 法人、2027-01-01〜2027-12-31 | `none` |
| T-L8 | 基準期間 10,000,000 | `two`（1,000万円以下） |
| T-L9 | 基準期間 10,000,001 | `none` |
| T-L10 | 登録なし | `none` |
| T-L11 | 特定期間で制限 | `none` |
| T-L12 | 除外事由あり | `none` |
| T-L13 | 個人、2023-01-01〜2023-12-31 | `two`、`notes` に「2023年9月30日以前」 |
| T-L14 | 個人、2022 年 | `none` |
| T-L15 | 売上税額 333,333、`two` | 納付 66,666 |
| T-L16 | 開始日が終了日より後、日付形式が不正 | 例外 |

**csv.test.ts**
| ID | 入力 | 期待値 |
|---|---|---|
| T-V1 | `[['a','b'],['1','2']]` | `a,b\r\n1,2\r\n` |
| T-V2 | セル `a,b` / `a"b` / 改行入り | `"a,b"` / `"a""b"` / `"` で囲む |
| T-V3 | セル `=1+1` `+1` `-1` `@x` | 先頭に `'` |
| T-V4 | 日本語・絵文字 | そのまま |
| T-V5 | 請求書（T-I1 のデータ）を CSV に | ヘッダー行＋明細2行＋税率ごとの合計行。金額が一致 |

**store.test.ts**（`localStorage` を偽物に差し替える）
| ID | 内容 | 期待値 |
|---|---|---|
| T-S1 | 取引先を保存→読み込み | 一致 |
| T-S2 | 壊れた JSON | 空を返し、`…:broken:…` に退避 |
| T-S3 | 型が違うデータ（配列のはずが文字列） | 空を返す |
| T-S4 | 履歴が100件のとき追加 | 100件のまま、最古が消える |
| T-S5 | `setItem` が例外を投げる | `false` を返す |
| T-S6 | バックアップ書き出し→読み込み | 一致 |
| T-S7 | 不正なバックアップ | 何も変えずエラー |
| T-S8 | 第1弾の請求書下書き（`template` なし）を読む | 既定値が補われる |

**image.test.ts**: PNG 200KB → 可、PNG 301KB → 不可（理由に「300KB」）、SVG → 不可、`text/plain` → 不可。

**既存テストの補強**
- `invoice`: 源泉徴収オンの差引額（税抜 100,000・標準 → 合計 110,000、源泉 10,210、差引 99,790）。テンプレートを変えても `calcInvoiceTotals` の結果が同じ。
- `rules`: すべての `RuleMeta` に `sources` が1件以上あり、`checkedOn` が日付形式、URL が `https://` で始まる。

**カバレッジ**: `@vitest/coverage-v8` を入れ、`npm run test:coverage`。`src/lib/**` の行・分岐とも 90% 以上を閾値にする（`vite.config.ts` の `test.coverage.thresholds`）。

### 3-2. E2E（Playwright、`npm run e2e`）

- `@playwright/test` は **1.63.0 に固定**（この作業環境に入っている Chromium と合わせるため）。`@axe-core/playwright` を追加。ブラウザの追加インストールはしない。
- `playwright.config.ts`:
  - `testDir: 'e2e'`、`webServer: { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://127.0.0.1:4173' }`
  - `use: { trace: 'off', locale: 'ja-JP', timezoneId: 'Asia/Tokyo' }`
  - `launchOptions.executablePath` は環境変数 `PW_CHROMIUM_PATH` があるときだけ指定（この環境でバージョンが合わなければ `/opt/pw-browsers/chromium` を渡す）
  - プロジェクトは `desktop`（1280×800）と `mobile`（390×844）の2つ
- `npm run e2e` は `npm run build && playwright test`。

| ファイル | 内容 |
|---|---|
| `e2e/smoke.spec.ts` | 全ルートが開き、見出しがあり、コンソールエラーがない。全ルートでフッターの免責文と出典が見える。不明なハッシュは明示書に戻る |
| `e2e/terms.spec.ts` | 空の状態で必須漏れ7件。基準データを入力すると0件。支払期日を61日目にすると警告。再委託特例・未定・検査の分岐。リロードで下書きが残る。「下書きを消す」で空に戻る |
| `e2e/invoice.spec.ts` | 明細2行（標準・軽減）で合計 4,380。登録番号の4状態。行の追加・削除。税込切替。テンプレート切替後も6項目が表示。源泉徴収の差引額 |
| `e2e/flow.spec.ts` | 明示書→「請求書を作る」→内容が引き継がれる。上書き確認で「やめる」 |
| `e2e/book.spec.ts` | 取引先・品目の保存→請求書で呼び出し→削除。バックアップの書き出し・読み込み。画像の拒否 |
| `e2e/calc.spec.ts` | 登録番号チェック、経過措置（1件・年間集計・上限超過の表示）、2割・3割特例（T-L1・T-L2・T-L6） |
| `e2e/history.spec.ts` | 記録→一覧→複製→削除。CSV のダウンロード内容 |
| `e2e/prereg.spec.ts` | 事前登録ボタンで決済なしの説明が出る。外部への通信が発生しない（`page.on('request')` で同一オリジン以外が0件） |
| `e2e/a11y.spec.ts` | 全ルートで axe（WCAG 2.1 A・AA）の違反 0。入力済みの状態と、エラー表示中の状態でも実行。除外する規則があれば理由をコメントに書く |
| `e2e/print.spec.ts` | 下記 |
| `e2e/mobile.spec.ts` | `mobile` で全ルートの `document.documentElement.scrollWidth <= clientWidth`（ページ全体の横スクロールなし） |

**印刷レイアウトの回帰**（`e2e/print.spec.ts`）
- `page.emulateMedia({ media: 'print' })`、ビューポート 794×1123。
- 明示書（基準データ）、請求書・標準、請求書・シンプル、請求書・明細10行＋ロゴ＋印影＋源泉徴収の4種を `toHaveScreenshot`（`maxDiffPixelRatio: 0.01`、日付は固定データ）。基準画像は `e2e/__screenshots__/` にコミット。
- `page.pdf({ format: 'A4' })` のページ数: 明示書は2以下、請求書は1。
- 印刷時に `.no-print`（ヘッダー・フォーム・フッター・事前登録）が見えないこと。
- 基準画像はこの環境のフォントに依存する。別の環境（CI）では差が出うるので、`DEPLOY.md` に「CI で差が出たら `npm run e2e:update` で撮り直す。日本語フォント（Noto Sans CJK など）を入れる」と書く。

### 3-3. Lighthouse
- `scripts/lighthouse.mjs` と `npm run lighthouse`。`dist` を `vite preview` で配信し、`lighthouse` を `CHROME_PATH`（既定 `/opt/pw-browsers/chromium`）・`--headless --no-sandbox` で実行。結果は `reports/lighthouse.html` と `.json`。
- 目標: Performance 90、Accessibility 95、Best Practices 90、SEO 90 以上（モバイル設定）。下回ったら終了コード 1。
- この環境で実行できなかった場合は、理由を `DEPLOY.md` の「未実施の確認」に書く（黙って飛ばさない）。

## 4. 公開準備

### 4-1. 設定の差し替え（環境変数）
`.env.example` をコミットし、`src/config/site.ts` に集約する。値はすべて公開してよいものだけ。

| 変数 | 用途 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 本番 URL（末尾スラッシュなし）。OGP・canonical・sitemap に使う | OGP の URL と canonical を出さない。sitemap を作らない |
| `VITE_PREREGISTER_URL` | 事前登録フォーム（既存） | 「受付準備中」 |
| `VITE_ANALYTICS_PROVIDER` / `VITE_ANALYTICS_ID` | 計測（`plausible` / `cloudflare` / `ga4`） | 計測タグを一切読み込まない |
| `VITE_OPERATOR_NAME` / `VITE_OPERATOR_ADDRESS` / `VITE_OPERATOR_PHONE` / `VITE_CONTACT_EMAIL` | 運営者表示 | 「【要記入】」と表示し、ページ上部に「雛形です」の帯 |
| `VITE_NOINDEX` | `true` で `noindex` と `robots.txt` の全面 Disallow | 既定は **`true`**（公開の意思決定までは検索に載せない） |

### 4-2. メタ情報と静的ファイル
- `index.html`: `title`、`description`、`theme-color`（`#0F1F3D`）、OGP（`og:title` `og:description` `og:type` `og:image` `og:url` `og:locale`）、`twitter:card`、`canonical`、`manifest`、`apple-touch-icon`。URL を含むものは `VITE_SITE_URL` があるときだけ出す（Vite プラグインの `transformIndexHtml` で差し込む）。
- `public/manifest.webmanifest`: 名称、`start_url: './'`、`display: 'standalone'`、色、アイコン 192・512。サービスワーカーは入れない。
- アイコンと OGP 画像: `scripts/gen-assets.mjs`（Playwright で SVG・HTML を描画して PNG に）で `public/icon-192.png` `icon-512.png` `apple-touch-icon.png` `ogp.png`（1200×630）を作り、生成物をコミットする。配色は §第1弾の紺・金・青緑。
- `scripts/gen-static.mjs`（`build` の後に実行）: `dist/robots.txt` と `dist/sitemap.xml` を作る。`VITE_NOINDEX` が `true` なら `Disallow: /`。ハッシュルーティングのため sitemap に載せるのはトップ1件のみ（制約として `DEPLOY.md` に書く）。
- `public/_headers`（Cloudflare Pages 用）: `X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy`、`Content-Security-Policy`（`default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'`）。計測を入れる場合に足すホストを `DEPLOY.md` に書く。`/assets/*` は長期キャッシュ、`/index.html` は `no-cache`。
- ビルドした `dist` を素のHTTPサーバーで配信しても CSP 違反が出ないことを E2E の smoke で確認する（インラインスクリプトを使わない）。

### 4-3. 計測タグの差し込み口
- `src/lib/analytics.ts`: `initAnalytics()` と `track(event, props?)`。プロバイダ未設定なら何もしない。設定時だけ外部スクリプトを動的に読み込む。
- 送るイベントは `prereg_click` `print_click` `terms_to_invoice` `csv_export` の4つだけ。**入力内容は絶対に送らない**（テストで `track` の引数に入力値が含まれないことを確認）。
- プライバシーポリシーの雛形に、計測の有無で切り替わる記述を入れる。

### 4-4. 法務ページの雛形
`#/legal/terms`（利用規約）、`#/legal/privacy`（プライバシーポリシー）、`#/legal/tokushoho`（特定商取引法に基づく表記）。フッターから全画面でリンク。

- すべて **雛形**。ページ上部に「公開前に専門家の確認が必要です」と表示し、未記入の項目は「【要記入】」。
- 利用規約: サービスの内容、助言ではないこと、無保証・免責、禁止事項、データは端末内に保存されること、規約の変更、準拠法。
- プライバシーポリシー: 入力内容はサーバーに送らないこと、`localStorage` に保存する項目の一覧、計測（有効時のみ）、事前登録フォーム（外部サービスを使う場合）、問い合わせ先。
- 特定商取引法に基づく表記: 販売事業者、所在地、電話番号、連絡先、販売価格、対価以外の費用、支払時期・方法、提供時期、申込みの撤回・解約、動作環境。現時点は「有料での販売は行っていません（事前登録のみ）」を明記。
  - 確認済み（消費者庁の通達 https://www.caa.go.jp/policies/policy/consumer_transaction/specified_commercial_transactions/assets/consumer_transaction_cms101_2401119_01.pdf ）: 個人事業者の氏名は戸籍上の氏名または登記された商号で、屋号・サイト名だけは不可。住所・電話番号は現に活動し確実に連絡が取れるもの。一定の条件でバーチャルオフィス等の住所でも可。
  - 未確認: 「請求があれば遅滞なく開示する」方式で氏名・住所・電話番号を省略できるか（制度の存在は通達で確認。対象項目の条文は未読）。雛形ではこの方式を既定にせず、注記にとどめる。
- 文面は `src/content/legal/*.tsx` に置き、運営者情報は `site.ts` から差し込む。

### 4-5. Cloudflare Pages 向けの設定と手順書
- `DEPLOY.md`（`apps/freelance-docs/` 直下）に書くこと:
  1. 前提（Node 22、Cloudflare アカウント）
  2. Pages プロジェクトの設定値: ルートディレクトリ `apps/freelance-docs`、ビルドコマンド `npm run build`、出力ディレクトリ `dist`、環境変数 `NODE_VERSION` と §4-1 の一覧
  3. 手元からの手動デプロイ（`npx wrangler pages deploy dist --project-name <名前>`）
  4. 独自ドメイン、`VITE_SITE_URL` の設定、`VITE_NOINDEX` を外す手順
  5. 公開前チェックリスト: 法務ページの【要記入】が0件／専門家の確認／事前登録フォームの URL／計測と CSP／`npm run e2e` と `npm run lighthouse`／制度の確認日の更新／OGP の表示確認
  6. GitHub Actions の入れ方（下記）と、必要なシークレット名（`CLOUDFLARE_API_TOKEN` `CLOUDFLARE_ACCOUNT_ID`）
  7. 制約: ハッシュルーティングのため検索エンジンにはトップしか載らない。改善策（パスルーティング＋事前レンダリング）は次の段階
  8. 未実施の確認（この環境でできなかったこと）
  - Cloudflare の画面名や `wrangler` の引数は変わりうるので、「公式ドキュメントで最新を確認」と明記する。この環境から公式ドキュメントを読めなかった場合は、その旨も書く。
- `wrangler.toml`（`name`、`pages_build_output_dir = "dist"`、`compatibility_date`）。
- `ci/freelance-docs.yml.example`: `apps/freelance-docs/**` の変更で起動。`npm ci` → lint → test（カバレッジ）→ build → Playwright のブラウザと日本語フォントを入れて e2e → 成果物の保存。デプロイのジョブは `main` への push かつシークレットがあるときだけ動くようにし、既定ではコメントアウト。**実際の `.github/workflows/` には置かない。**

## 5. 実装順序と完了条件

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | `store.ts` と `store.test.ts`、`image.ts` | T-S*、画像テストが通る |
| 2 | `withholding.ts` `termsToInvoice.ts` `csv.ts` とテスト | T-W* T-C* T-V* が通る |
| 3 | `transitionalYear.ts` `relief.ts` とテスト、`rules.ts` に上限・特例の値と出典 | T-Y* T-L* と rules の整合テストが通る |
| 4 | ルート追加とヘッダーの並び替え、台帳画面（P2） | P2 の受け入れ条件。幅360pxで横スクロールなし |
| 5 | 明示書→請求書（P1）、フォームから台帳の呼び出し | P1 の受け入れ条件 |
| 6 | 請求書のテンプレート・ロゴ・印影・源泉徴収（P3） | P3 の受け入れ条件。印刷で A4 1枚 |
| 7 | 経過措置の年間集計（P4）、特例の判定画面（P5） | P4・P5 の受け入れ条件 |
| 8 | CSV 出力・バックアップ（P6）、履歴（P7）、制度情報の更新（P8） | P6・P7 の受け入れ条件。README の制度表を更新 |
| 9 | Playwright 導入、`smoke` `terms` `invoice` `flow` | `npm run e2e` が通る |
| 10 | 残りの E2E（`book` `calc` `history` `prereg` `mobile`） | 同上 |
| 11 | `a11y.spec.ts` と違反の修正 | 全ルートで違反 0 |
| 12 | `print.spec.ts` と基準画像 | 2回続けて実行して差が出ない |
| 13 | カバレッジ設定 | `npm run test:coverage` が閾値を満たす |
| 14 | `site.ts`、`.env.example`、メタタグ、マニフェスト、アイコン・OGP 画像、`gen-static.mjs`、`_headers` | `VITE_SITE_URL` あり・なしの両方でビルドでき、`dist` に robots.txt が出る。あり のとき sitemap.xml と OGP の URL が出る |
| 15 | 計測の差し込み口、法務ページ3つ、フッターのリンク | 未設定で外部通信 0 件（`prereg.spec` で確認）。法務ページが axe を通る |
| 16 | `DEPLOY.md`、`wrangler.toml`、`ci/freelance-docs.yml.example`、`scripts/lighthouse.mjs` | Lighthouse の4指標が目標以上、または実行できなかった理由が `DEPLOY.md` にある |
| 17 | 最終確認と報告 | build・lint・test・test:coverage・e2e がすべて通る。`git status` で `apps/freelance-docs/` 以外に差分なし。完了報告に、各コマンドの結果の数字、計画どおりにしなかった点、未実施の確認を書く |

時間が足りない場合の優先順位: ステップ 1〜3 → 5 → 9 → 11 → 14〜16 → 残り。途中で止める場合も、そこまでの状態で build・test・e2e が通るようにしておく。

## 6. リスクと割り切り

| リスク | 対処 |
|---|---|
| 特例・上限の判定を「助言」と受け取られる | 結果は「目安」と表示。理由・出典・確認日を必ず添える。有利不利は判定しない |
| 2割・3割特例の除外事由が複雑 | 個別の事由は自己申告のチェックリストにとどめる。該当すれば一律「使えない可能性」 |
| 年1億円上限の割当方法が未確認 | 日付順の累計による目安と明記 |
| 源泉徴収の2027年以後の税率が未確認 | 注記を出す。`rules.ts` に `verified: false` の項目として持つ |
| 飲食料品1%（法案未成立） | 対応しない。注記のみ |
| `localStorage` の容量（画像・履歴） | 画像 300KB、履歴 100件、台帳 各200件の上限。保存失敗を画面に出す |
| 端末内データの消失 | バックアップの書き出しを台帳画面の目立つ位置に置く |
| CSV の数式インジェクション | 先頭記号のエスケープ（T-V3） |
| 画像による XSS | SVG を受け付けない。`<img src=data:…>` でのみ使う |
| 印刷の基準画像がフォントで揺れる | 許容差 1%。撮り直しコマンドと CI のフォント導入を手順書に書く |
| Playwright のバージョン違い | 1.63.0 に固定。合わなければ `PW_CHROMIUM_PATH` |
| ハッシュルーティングで SEO が弱い | 今回は割り切る。`DEPLOY.md` に制約と次の手を書く |
| 法務ページの文面 | 雛形であることを画面と手順書の両方に明記。既定は `noindex` |
| 一次情報の一部が読めない | 未読の一覧を `rules.ts`・README に残す |
