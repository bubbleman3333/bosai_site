# フリーランス取引書類キット MVP 実装計画

- 作成日: 2026-11-30（制度の確認日も同日）
- 仕様の出典: ブランチ `claude/admiring-pasteur-808wp2` の `reports/個人で稼げる新サービス案.md`「第2位」
- 前提: 実装担当の WIP コミット `df595e4`（雛形、`src/config/rules.ts`、`src/lib/*`）を活かす。UI とテストは未着手。
- 制約: 変更は `apps/freelance-docs/` の中だけ。リポジトリの既存ファイルには触れない。デプロイしない。

## 0. 最初に直すこと（WIP に対する修正指示）

制度を一次情報で確認した結果、WIP に次の修正が必要。優先度順。

| # | ファイル | 修正 | 理由 |
|---|---|---|---|
| F1 | `lib/freelanceTerms.ts` | 支払期日の判定を **初日算入** にする。`daysBetween(受領日, 支払期日) > 上限 − 1` で警告（60日ルールは差が 60 以上、30日ルールは差が 30 以上で警告） | 解釈ガイドライン「給付を受領した日から起算して60日以内（給付を受領した日を算入する。）」。現状の `d > 60` は1日甘い |
| F2 | `lib/freelanceTerms.ts` | `isResubcontract` の意味を「再委託の30日特例を使う」に変える（ラベルも）。オンのとき「再委託である旨（自動記載）・元委託者の名称・元委託支払期日」を必須にする | 規則上この3事項の明示は任意。明示した場合に限り法4条3項の30日特例が使える |
| F3 | `lib/freelanceTerms.ts` | 「給付の場所」未記入は `error` ではなく `warning` にする | ガイドライン: 委託内容に場所が示されている場合や特定不可能な場合は明示不要 |
| F4 | `lib/freelanceTerms.ts` | 現金以外の支払方法のヒント文を方法ごとに正確にする（§4 の表 8〜11号）。入力欄は自由記述1つのままでよい | 規則1条1項8〜11号 |
| F5 | `lib/freelanceTerms.ts` | 追加の `info`: 経費欄に入力があれば「費用を含めた総額が分かるように」、内税なら「内税である旨を明記」 | ガイドライン |
| F6 | `lib/transitional.ts` | 税額計算を整数演算にする（例: `amount * 10 / 110` → `Math.floor(amount * percent / (100 + percent))` の前に `roundYen` と同じ誤差吸収を通す）。国税分も同様 | 浮動小数誤差で 1 円ずれる恐れ（T-15, T-16 で担保） |
| F7 | `config/rules.ts` | §4 の表に従って `verified`・`sources`・`note` を更新。`UNREAD_NOTE` は本文を読めた項目から外す | 一次情報で確認できたため |
| F8 | `config/rules.ts` | `TRANSITIONAL_ANNUAL_CAP_NOTE` はそのまま（内容は確認済み）。帳簿記載の注意文を追加 | 問113 |
| F9 | `src/App.tsx` | Vite テンプレートのまま（存在しない `./assets/*`、`./App.css` を import しておりビルド不可）。全面置き換え | — |
| F10 | `package.json` | `screenshots` スクリプトは `scripts/screenshots.mjs` を作るか、作らないなら行を消す | 実体がない |
| F11 | `README.md` | テンプレート文を、起動方法・テスト方法・免責・制度値の更新手順に置き換える | — |

コード中の条文番号の注記も直す: 未定事項の根拠は「法3条1項ただし書＋規則1条1項12号」、補充明示の関連性は「規則1条5項」、共通事項は「規則1条4項」、書面交付請求は「規則3条」、再委託3事項は「規則1条2項・4条」（令和8年1月1日施行の改正で条番号が繰り上がっている）。

## 1. ディレクトリ構成

```
apps/freelance-docs/
  PLAN.md                     この計画
  README.md                   F11
  index.html                  lang="ja"、title、description
  package.json  vite.config.ts  tsconfig*.json  .oxlintrc.json   既存
  public/favicon.svg
  src/
    main.tsx
    App.tsx                   ヘッダー・タブ・フッター・ハッシュルーティング
    index.css                 配色トークン、レイアウト、印刷CSS
    config/
      rules.ts                制度の数値・出典・確認日（唯一の修正箇所）
    lib/                      純粋関数（React 非依存）
      text.ts  issues.ts  storage.ts
      registrationNumber.ts   + registrationNumber.test.ts
      transitional.ts         + transitional.test.ts
      invoice.ts              + invoice.test.ts
      freelanceTerms.ts       + freelanceTerms.test.ts
      text.test.ts
    hooks/
      useDraftForm.ts         react-hook-form + zodResolver + localStorage 下書き
      useHashRoute.ts
    components/
      Field.tsx               ラベル・入力・エラー表示の共通部品
      IssueList.tsx           error / warning / info の一覧（項目へジャンプ）
      SourceNote.tsx          RuleMeta を「出典・最終確認日・未確認表示」として描画
      PrintButton.tsx         window.print()
      PreRegister.tsx         価格つき事前登録ボタン
      Footer.tsx              免責と ALL_SOURCES を常時表示
    pages/
      TermsPage.tsx           取引条件明示書（フォーム＋プレビュー）
      TermsSheet.tsx          印刷用の明示書
      InvoicePage.tsx         適格請求書（フォーム＋プレビュー）
      InvoiceSheet.tsx        印刷用の請求書
      RegNumberPage.tsx       登録番号チェック
      TransitionalPage.tsx    経過措置の計算機
      AboutPage.tsx           使い方・料金（予定）・免責・出典の詳細
```

ルーターは入れない。`location.hash`（`#/terms` `#/invoice` `#/regnum` `#/transitional` `#/about`、既定は `#/terms`）で切り替える。依存は既存の `package.json` から増やさない。

## 2. データモデル

方針は WIP のとおり。

- フォームの値は **すべて文字列（と boolean・配列）** で持ち、空欄を許す。zod スキーマ（`termsSchema`、`invoiceSchema`）は「形式」だけを検証する（日付の形式、数字かどうか）。
- 「制度上の漏れ」は zod ではなく `checkTerms()` / `checkInvoice()` が `Issue[]`（`error` / `warning` / `info`、`field` つき）で返す。未完成でも下書き保存と印刷ができるようにするため。
- `error` があっても印刷は止めない。印刷ボタンの横に「未記入の必須項目が n 件あります」と出し、印刷物には出さない。
- 制度値は `config/rules.ts` だけに置き、`RuleMeta { sources, checkedOn, verified, note }` を必ず付ける。

型（既存。変更点のみ注記）:

| 型 | 定義場所 | 変更 |
|---|---|---|
| `TermsInput` | `freelanceTerms.ts` の `termsSchema` | フィールドは現状のまま。`isResubcontract` の意味を F2 のとおり変える |
| `InvoiceInput` / `InvoiceItem` | `invoice.ts` | 変更なし |
| `InvoiceTotals` / `RateSummary` | `invoice.ts` | 変更なし |
| `TransitionalInput` / `TransitionalResult` | `transitional.ts` | 変更なし（計算の内部だけ F6） |
| `RegistrationResult` | `registrationNumber.ts` | 変更なし。`checkdigit-ng` は警告扱いを維持 |
| `Issue` | `issues.ts` | 変更なし |
| 下書き | `storage.ts` | キーは `terms` / `invoice`。保存は入力から 500ms 後 |

## 3. 画面一覧と受け入れ条件

### 共通
- ヘッダー: サービス名「フリーランス取引書類キット」、タブ4つ＋「このツールについて」。
- フッター（全画面・常時）: 「このツールは参考情報を提供するもので、税務・法律上の助言ではありません。最終的な判断は税理士・弁護士や所管官庁に確認してください。」と `ALL_SOURCES` の出典リンク・最終確認日。`verified: false` の項目には「未確認」と表示。
- 印刷時はヘッダー・タブ・フォーム・フッター・事前登録を隠し、`.print-sheet` だけを A4 で出す（`@page { size: A4; margin: 15mm }`）。印刷物の末尾に小さく「本書は作成支援ツールで作成。内容の適法性を保証するものではありません」。
- 入力は端末の中だけで処理し、外部に送らない。その旨を「このツールについて」に書く。
- 幅 360px で横スクロールが出ない。フォームとプレビューは 900px 以上で2列、未満で縦積み。

### A. 取引条件明示書（`#/terms`）
受け入れ条件:
1. §4-1 の 1〜7 号の項目を入力でき、空欄のまま開いた直後に「未記入」が一覧に出る（T-T1）。
2. 「検査をする」をオンにすると検査完了期日が必須になる。
3. 支払方法が手形・電子記録債権・一括決済方式・資金移動のとき、方法ごとの必要事項を示した入力欄が出て必須になる。
4. 「未定」にした項目は漏れ扱いにせず、代わりに「定められない理由」「定める予定期日」が必須になる。
5. 「再委託の30日特例を使う」をオンにすると元委託者名・元委託支払期日が必須になり、支払期日の判定が30日ルールに切り替わる。
6. 支払期日が上限を超えると警告が出る（初日算入。T-T5〜T-T8）。
7. プレビューに明示書が出て、印刷でA4 1〜2枚に収まる。未定項目は「未定（理由: …、決定予定日: …）」と印字。
8. 下書きがリロード後も残る。「下書きを消す」で初期状態に戻る。
9. 画面に `FREELANCE_META` の出典と確認日が出る。明示は書面またはメール・チャット等（相手を特定して送れるもの）で行う必要がある旨、PDF を相手に送って初めて明示になる旨を注記する。

### B. 適格請求書（`#/invoice`）
受け入れ条件:
1. 6つの記載事項（§4-2）を入力でき、欠けていれば記載事項の番号つきで指摘する。
2. 登録番号欄は入力のたびに §C と同じ検査結果を出す。
3. 明細は行の追加・削除ができ、行ごとに標準10%・軽減8%を選べる。軽減の行には「※」が付き、「※は軽減税率対象」が印字される。
4. 税率ごとの合計・適用税率・消費税額が自動で出る。端数処理は税率ごとに1回で、切り捨て・四捨五入・切り上げを選べる（T-I1〜T-I8）。
5. 税抜入力・税込入力を切り替えられる。
6. 印刷でA4 1枚（明細10行まで）に収まる。
7. 登録番号を空にした場合は「適格請求書の要件を満たしません。免税事業者の請求書として使う場合は §D の経過措置の対象になり得ます」と案内（`error` 表示は残す）。

### C. 登録番号チェック（`#/regnum`）
受け入れ条件:
1. 全角・小文字・ハイフン・空白まじりの入力を正規化して判定する。
2. 結果は4種類: 未入力／形式が違う（理由つき）／形式とチェックデジットが正しい／チェックデジット不一致（警告）。
3. 不一致のとき「法人の番号なら入力ミス。個人事業者の番号に同じ方式が使われるかは国税庁の資料で確認できていない」と表示する。
4. 常に「実在・有効かは国税庁の適格請求書発行事業者公表サイトで確認」とリンクを出す（https://www.invoice-kohyo.nta.go.jp/）。照会はしない。

### D. 経過措置の計算機（`#/transitional`）
受け入れ条件:
1. 取引日・税込金額・税率を入れると、適用割合、仕入税額相当額、控除できる額、控除できない額、うち国税分が出る。
2. 4つの期間の境界日で割合が切り替わる（T-X1〜T-X9）。2023-09-30 以前は「制度開始前」、2031-10-01 以後は「控除不可」。
3. 期間表（80%→70%→50%→30%→0%）を常に表示し、該当行を強調する。
4. 注記を出す: (a) 判定に使う日は課税仕入れの時期（役務は完了日、商品は引渡日）で、請求日・支払日ではない。(b) 同じ相手からの仕入れが年1億円（税込）を超える部分は対象外。(c) 適用には区分記載請求書等と同様の記載がある請求書の保存と、帳簿への「80%控除対象」等の記載が必要。(d) 表示額は目安で、実際の端数処理は申告時の計算による。
5. `TRANSITIONAL_META` の出典・確認日が出る。

### E. 事前登録（全画面のフッター上と `#/about`）
受け入れ条件:
1. 「有料プラン 年額3,000円（税込・予定）を事前登録する」ボタンと、予定機能3点、「基本機能は無料」を表示。
2. 押すと、決済が発生しないこと・まだ受付準備中であることを示すパネルが開く。`VITE_PREREGISTER_URL` が設定されていれば外部の登録フォームへのリンクを出し、未設定ならリンクなしで「公開時に受付を開始します」とだけ出す。
3. 個人情報は集めない。クリック回数だけ `localStorage`（`freelance-docs:prereg-clicks`）に数える。
4. 決済の処理・SDK は入れない。

### 配色トークン（`index.css` の `:root`）
紺＋白を基調に、アクセントは金（装飾）と落ち着いた青緑（操作）。他アプリ（ピンク紫、ダーク＋ネオン、ティール＋オレンジ、朱色）と重ならないよう、背景は白系、彩度は低めに保つ。

| トークン | 値 | 用途 |
|---|---|---|
| `--navy-900` | `#0F1F3D` | ヘッダー背景、見出し |
| `--navy-700` | `#1E3A6E` | タブ選択中、info |
| `--navy-100` | `#E6ECF5` | 表の見出し行、選択行の背景 |
| `--bg` | `#F6F8FB` | ページ背景 |
| `--paper` | `#FFFFFF` | カード、印刷シート |
| `--ink` | `#1A2233` | 本文 |
| `--muted` | `#5B6577` | 補足、出典 |
| `--line` | `#D5DBE6` | 罫線 |
| `--gold-500` | `#B8902F` | 見出しの下線、事前登録の枠（文字色には使わない） |
| `--gold-100` | `#F6EED8` | 事前登録パネルの背景 |
| `--teal-600` | `#0F766E` | 主ボタン、リンク、OK 表示 |
| `--error` | `#B42318` | 必須漏れ |
| `--warning` | `#B54708` | 要確認 |

フォントはシステムの日本語フォント（`system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif`）。印刷時は白地に黒、罫線のみ。

## 4. 制度の根拠表（確認日: 2026-11-30）

「確認」欄: ○＝公式サイトの本文を取得して読んだ。△＝公式資料の一部のみ／間接的に確認。×＝未確認。
公正取引委員会サイト（www.jftc.go.jp）は接続を拒否されたため、同じ法令・規則・ガイドラインを厚生労働省掲載の PDF で確認した。e-Gov 法令検索、財務省、適格請求書発行事業者公表サイトは接続できず未読。

### 4-1. 取引条件の明示（フリーランス法3条、公正取引委員会規則1条）

出典:
- [法] https://www.mhlw.go.jp/content/001101537.pdf
- [規則] https://www.mhlw.go.jp/content/001259277.pdf （公取委規則第3号。令和7年公取委規則第11号による改正後、令和8年1月1日施行）
- [考え方] https://www.mhlw.go.jp/content/001572556.pdf （解釈ガイドライン）
- [Q&A] https://www.mhlw.go.jp/content/001358289.pdf （令和8年10月23日時点）
- 参考（未読・×）: https://www.jftc.go.jp/fllaw_limited/fllaw_qa.html 、https://laws.e-gov.go.jp/law/505AC0000000025

| 号 | 明示事項 | 必須の条件 | アプリの項目 | 確認 |
|---|---|---|---|---|
| 1 | 発注者とフリーランスの商号・氏名・名称、または識別できる番号・記号 | 常に | `clientName` `freelancerName` | ○ |
| 2 | 業務委託をした日（合意した日） | 常に | `commissionDate` | ○ |
| 3 | 給付（役務）の内容 | 常に（未定可） | `content` | ○ |
| 4 | 給付を受領する／役務の提供を受ける期日（期間でも可） | 常に（未定可） | `deliveryDate` `deliveryDateEnd` | ○ |
| 5 | 給付を受領する／役務の提供を受ける場所 | 原則。委託内容に示されている・特定不可能なら不要。メール納品はアドレスで足りる | `deliveryPlace`（未記入は警告） | ○ |
| 6 | 検査を完了する期日 | 検査をする場合 | `hasInspection` `inspectionDate` | ○ |
| 7 | 報酬の額と支払期日。金額が困難なら算定方法で可。支払期日は具体的な日 | 常に（未定可） | `rewardAmount` `rewardFormula` `paymentDueDate` | ○ |
| 8 | 手形の金額と満期 | 手形を交付する場合 | `paymentMethod=note` ＋ `paymentMethodDetail` | ○ |
| 9 | 金融機関の名称、貸付け・支払を受けられる額、発注者が金融機関に支払う期日 | 一括決済方式（債権譲渡担保・ファクタリング・併存的債務引受） | `factoring` ＋ 同上 | ○ |
| 10 | 電子記録債権の額と支払期日 | 電子記録債権 | `erecord` ＋ 同上 | ○ |
| 11 | 資金移動業者の名称と資金移動の額 | 資金移動業者の口座への支払 | `digital` ＋ 同上 | ○ |
| 12 | 未定事項を定められない理由と、定める予定期日 | 未定事項がある場合（正当な理由が必要。決まったら直ちに補充し、当初の明示との関連が分かるようにする） | `unfixed` `unfixedReason` `unfixedPlannedDate` | ○ |
| — | 再委託である旨、元委託者の名称等、元委託業務の対価の支払期日 | 30日特例を使う場合のみ（明示は任意） | `isResubcontract` `originalClientName` `originalPaymentDueDate` | ○ |
| — | 共通事項をあらかじめ示している場合は「あらかじめ示されたところによる旨」で足りる | — | MVP では扱わない（備考欄に自由記述） | ○ |

その他（[考え方]、○）: 知的財産権の譲渡・許諾を含めるなら範囲を明記。費用を発注者が負担するなら総額が分かるように。消費税額の明示が望ましく、内税ならその旨を明記。

支払期日（法4条、○）:
- 給付を受領した日から起算して60日以内で、できる限り短い期間内。**受領日を算入する**（[考え方]）。
- 再委託で3事項を明示した場合は、元委託支払期日から起算して30日以内（**元委託支払期日を算入**）。
- 月単位の締切制度の役務では「60日（2か月）以内」と読む記述がある。アプリの判定は日数だけで行い、超過は `error` ではなく `warning` にする。

明示方法（法3条、規則2条、○）: 書面の交付、または電子メール・SMS・SNS のメッセージ機能・チャットなど相手を特定して送る方法。口頭のみは不可。事前の承諾は不要。電磁的方法で明示した後にフリーランスから求められたら、原則として書面を遅滞なく交付する。

未確認（×）:
- 令和8年1月1日施行の規則改正で、明示事項の中身に実質的な変更があったか（現行の条文は確認済み。旧条文との差分は未確認）。
- 令和8年10月1日改正の解釈ガイドラインの変更点。
- 中小受託取引適正化法（取適法）4条の明示事項の条文。[Q&A] 問36 で「明示する方法に違いはない」こと、取適法側にだけある項目（発注者から原材料等を購入させる場合の事項など）があることまでは確認。**このアプリはフリーランス法の明示事項だけを扱い、取適法の明示には対応しない**と画面に書く。

### 4-2. 適格請求書の記載事項（消費税法57条の4第1項）

| # | 記載事項 | アプリの項目 | 出典 | 確認 |
|---|---|---|---|---|
| 1 | 適格請求書発行事業者の氏名または名称、登録番号 | `issuerName` `registrationNumber` | 問54 https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/54.pdf 、No.6625 https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6625.htm | ○ |
| 2 | 課税資産の譲渡等を行った年月日 | `transactionDate`（期間可） | 同上 | ○ |
| 3 | 資産または役務の内容（軽減税率対象ならその旨） | `items[].description`、「※」 | 同上 | ○ |
| 4 | 税率ごとに区分して合計した税抜価額または税込価額、適用税率 | 自動計算 | 同上 | ○ |
| 5 | 税率ごとに区分した消費税額等 | 自動計算 | 同上 | ○ |
| 6 | 書類の交付を受ける事業者の氏名または名称 | `buyerName` | 同上 | ○ |

- 端数処理（○）: 「一の適格請求書につき、税率ごとに1回」。方法は任意。品目ごとに端数処理して合計するのは不可。問57 https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/57.pdf
- 税率（○）: 標準10%（国税7.8%）、軽減8%（国税6.24%）。No.6625 に「令和9年4月1日から令和11年3月31日まで飲食料品の税率が引き下げられる」との注記あり。引下げ後の税率は未確認（×）。MVP は現行税率のみ。`TAX_RATES_META.note` にこの旨を書く。
- 条文そのもの（e-Gov）は未読（×）。

### 4-3. 登録番号と法人番号のチェックデジット

| 事項 | 内容 | 出典 | 確認 |
|---|---|---|---|
| 登録番号の構成 | 法人番号を持つ事業者は「T＋法人番号13桁」。それ以外（個人事業者等）は「T＋数字13桁」で、マイナンバーは使わず、法人番号とも重複しない。半角・全角は問わない。「T-1234567890123」の表記例あり | 問18 https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/18.pdf | ○ |
| チェックデジットの式 | `9 − ((Σ n=1..12 Pn×Qn) を 9 で割った余り)`。Pn は基礎番号12桁の最下位を1桁目としたときの n 桁目。Qn は n が奇数なら 1、偶数なら 2。検査用数字は13桁の先頭。値は 1〜9（0 にならない） | 法人番号の指定等に関する省令2条 https://www.houjin-bangou.nta.go.jp/documents/bangouhou_syorei.pdf | ○ |
| 国税庁の計算例 | 基礎番号 `700110005901` → 13×2＋11＝37、37÷9 の余り 1、9−1＝8 → `8700110005901` | https://www.houjin-bangou.nta.go.jp/documents/checkdigit.pdf | ○ |
| 実在番号での検算 | 国税庁 `7000012050002`、デジタル庁 `8000012010038`、内閣官房 `3000012010001`、内閣府 `2000012010019`（法人番号公表サイトで名称を確認、式と一致） | https://www.houjin-bangou.nta.go.jp/ | ○ |
| 個人事業者の番号のチェックデジット | 国税庁の資料に検査用数字の記載なし。法人番号の式が当てはまる根拠はない | 問18、No.6498 | ×（公表を確認できず） |

方針: 不一致は `error` にせず警告。WIP の `computeCheckDigit` は式どおりで修正不要。

### 4-4. 免税事業者等からの仕入れに係る経過措置（令和8年度改正後）

| 課税仕入れの時期 | 控除できる割合 | 確認 |
|---|---|---|
| 2023-10-01 〜 2026-09-30 | 80% | ○ |
| 2026-10-01 〜 2028-09-30 | 70% | ○ |
| 2028-10-01 〜 2030-09-30 | 50% | ○ |
| 2030-10-01 〜 2031-09-30 | 30% | ○ |
| 2031-10-01 以後 | 控除不可 | ○ |

出典:
- 問113（令和8年4月改訂） https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/113.pdf
- 問113-3 https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/113-3.pdf
- 令和8年度税制改正特集 https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/invoice-review/index.htm
- No.6498 https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6498.htm
- 消費税法改正のお知らせ（令和8年4月） https://www.nta.go.jp/publication/pamph/shohi/kaisei/pdf/r08kaisei.pdf

補足:
- 親レポートの「2026年10月から50%」は改正前の数字。**正しくは 70%**。WIP の `TRANSITIONAL_PERIODS` は改正後と一致しており修正不要。
- どの割合を使うかは課税仕入れの時期で決まる。役務は全部が完了した日、商品は引渡しの日（問113-3、○）。
- 上限（問113 注、○）: 一の免税事業者等からの仕入れが、令和6年10月1日〜令和8年9月30日に開始する課税期間は税込10億円、令和8年10月1日以後に開始する課税期間は税込1億円を超えると、超えた部分は対象外。
- 適用要件（問113、○）: 区分記載請求書等と同様の記載（作成者名、取引年月日、内容と軽減対象の旨、税率ごとの税込合計、宛名）のある請求書の保存。帳簿に「80%控除対象」「免」などの記載。70%期の記載例の文言は未確認（×）。
- 2割特例は令和8年9月30日までの日の属する課税期間で終了（○）。個人事業者向けに令和9年・10年の「3割特例」が新設（○、No.6498）。MVP では計算せず、「このツールについて」で出典つきで触れるだけにする。
- 改正法の法律番号・公布日は未確認（×、財務省サイト未読）。`rules.ts` のコメントにある「令和8年3月31日公布」は「国税庁資料では『令和8年4月に改正』」に書き換える。財務省の2つの URL は出典から外すか「未読」と注記する。

### 4-5. `rules.ts` の更新内容（F7）

| 定数 | `verified` | `sources` | `note` |
|---|---|---|---|
| `TAX_RATES_META` | `true` | No.6625 を追加 | 令和9年4月〜の飲食料品の税率引下げは未対応・未確認 |
| `TRANSITIONAL_META` | `true` | 問113、問113-3、特集ページ、No.6498 | 改正法の番号・公布日は未確認。財務省ページは未読 |
| `INVOICE_META` | `true` | 問54、問57、No.6625。e-Gov は「未読」と注記 | — |
| `REGISTRATION_META` | `true`（式）。個人番号は未確認と明記 | 省令 PDF、checkdigit.pdf、問18 | 個人事業者の番号への適用は未確認。実在確認は公表サイトで |
| `FREELANCE_META` | `true` | 厚労省掲載の [法][規則][考え方][Q&A]。公取委 URL は「接続できず未読」と注記して残す | 取適法の明示事項は対象外。令和8年10月のガイドライン改正点は未確認 |

`RuleMeta.sources` の各要素に `unread?: boolean` を足し、画面で「（未読）」と出せるようにする。

## 5. テストケース（Vitest、`src/lib/*.test.ts`）

### registrationNumber.test.ts
| ID | 入力 | 期待値 |
|---|---|---|
| T-R1 | `computeCheckDigit('700110005901')` | `8` |
| T-R2 | `computeCheckDigit('000012050002')` | `7` |
| T-R3 | `computeCheckDigit('000000000000')` | `9`（0 にならない） |
| T-R4 | `isValidCorporateNumber` に `8700110005901` `7000012050002` `8000012010038` `3000012010001` `2000012010019` | すべて `true` |
| T-R5 | `isValidCorporateNumber('7000012050003')` | `false` |
| T-R6 | `isValidCorporateNumber('1234567890123')` | `false`（計算上は 9） |
| T-R7 | `isValidCorporateNumber('700001205000')`（12桁）、`'70000120500O2'` | `false` |
| T-R8 | `computeCheckDigit('12345')` | 例外 |
| T-R9 | `checkRegistrationNumber('T7000012050002')` | `status: 'checkdigit-ok'`, `ok: true`, `normalized: 'T7000012050002'` |
| T-R10 | `'ｔ７０００−０１２０−５０００２'`、`'t 7000 0120 50002'`、`'T-7000012050002'` | いずれも T-R9 と同じ |
| T-R11 | `''`、`'   '` | `status: 'empty'` |
| T-R12 | `'7000012050002'` | `bad-format`、メッセージに「先頭は「T」」 |
| T-R13 | `'T700001205000'` | `bad-format`、メッセージに「12桁」 |
| T-R14 | `'T1234567890123'` | `checkdigit-ng`, `ok: false`、メッセージに「9」と「個人事業者」 |

### transitional.test.ts（税込 110,000 円・標準、特記以外）
| ID | 取引日 | 期待値（phase / percent / fullTax / deductible / nonDeductible） |
|---|---|---|
| T-X1 | 2023-09-30 | before-invoice / 100 / 10000 / 10000 / 0 |
| T-X2 | 2023-10-01 | transitional / 80 / 10000 / 8000 / 2000 |
| T-X3 | 2026-09-30 | 80 / 8000 |
| T-X4 | 2026-10-01 | 70 / 10000 / 7000 / 3000 |
| T-X5 | 2028-09-30 | 70 / 7000 |
| T-X6 | 2028-10-01 | 50 / 5000 |
| T-X7 | 2030-09-30 → 50、2030-10-01 → 30 / 3000 | |
| T-X8 | 2031-09-30 | 30 / 3000 |
| T-X9 | 2031-10-01 | after / 0 / 10000 / 0 / 10000 |
| T-X10 | 2026-11-30、108,000 円、軽減 | 70 / fullTax 8000 / deductible 5600 / deductibleNational 4368 |
| T-X11 | 2026-11-30、10,000 円、標準 | fullTax 909 / deductible 636 / nonDeductible 273 |
| T-X12 | 2026-11-30、33,333 円、標準 | fullTax 3030 / deductible 2121 |
| T-X13 | 2025-01-15、1 円 | fullTax 0 / deductible 0 |
| T-X14 | 2026-11-30、0 円 | すべて 0 |
| T-X15 | 2026-11-30、110,000 円、標準 | deductibleNational 5460（誤差で 5459 にならない） |
| T-X16 | 2024-04-01、1,100 円、標準 | fullTax 100 / deductible 80（誤差で 99 / 79 にならない） |
| T-X17 | 日付 `'2026-02-30'`、金額 `-1`、金額 `NaN` | いずれも例外 |
| T-X18 | `findTransitionalPeriod('2026-10-01')` | `{ from: '2026-10-01', to: '2028-09-30', percent: 70 }` |
| T-X19 | `TRANSITIONAL_PERIODS` の整合性 | 各期間の `to` の翌日が次の `from`。重複・すき間なし |

### invoice.test.ts
| ID | 入力 | 期待値 |
|---|---|---|
| T-I1 | 税抜・切り捨て。標準 1000×3、軽減 500×2 | byRate: 標準 subtotal 3000 / tax 300 / 税込 3300、軽減 1000 / 80 / 1080。grandTotal 4380、totalTax 380 |
| T-I2 | 税抜・標準 15円×1 を3行 | 切り捨て tax 4、四捨五入 5、切り上げ 5（行ごとに丸めた 3 にならない） |
| T-I3 | 税込・切り捨て・標準 1100×1 | tax 100、totalExcluded 1000、totalIncluded 1100 |
| T-I4 | 税込・軽減 1080×1 | tax 80、totalExcluded 1000 |
| T-I5 | 税込・標準 1000×1 | 切り捨て tax 90（税抜 910）、四捨五入 91（909）、切り上げ 91 |
| T-I6 | 数量 `'1.5'`、単価 `'1,000'` | `lineAmount` = 1500 |
| T-I7 | 明細が軽減だけ | byRate は軽減の1件のみ |
| T-I8 | 明細が空配列 | byRate `[]`、grandTotal 0 |
| T-I9 | `checkInvoice(emptyInvoice())` | error の field に `issuerName` `registrationNumber` `transactionDate` `items` `buyerName` を含む |
| T-I10 | 全項目を正しく入力（登録番号 `T7000012050002`） | error 0 件、warning 0 件 |
| T-I11 | T-I10 の登録番号を `T1234567890123` に | error 0 件、`registrationNumber` の warning 1 件 |
| T-I12 | T-I10 の登録番号を `1234` に | `registrationNumber` の error |
| T-I13 | 明細の内容あり・単価なし／単価あり・内容なし | それぞれ `items.0.unitPrice`／`items.0.description` の error |
| T-I14 | 発行日 2026-11-01、取引日 2026-11-30 | `issueDate` の warning |
| T-I15 | 軽減の明細を含む | 「※は軽減税率対象」の info |
| T-I16 | `roundYen(99.9999999, 'floor')` | 100 |

### freelanceTerms.test.ts
基準データ `valid`: 発注者「株式会社サンプル」、受託者「山田デザイン」、委託日 2026-11-01、内容「ロゴデザイン一式」、期日 2026-11-20、場所「メール納品（design@example.com）」、検査なし、報酬 `100,000`、税抜、支払期日 2026-12-25、銀行振込、再委託なし、未定なし。

| ID | 入力 | 期待値 |
|---|---|---|
| T-T1 | `emptyTerms()` | error の field: `clientName` `freelancerName` `commissionDate` `content` `deliveryDate` `rewardAmount` `paymentDueDate`。`deliveryPlace` は warning |
| T-T2 | `valid` | error 0、warning 0 |
| T-T3 | `valid` ＋ 検査あり・検査完了期日なし | `inspectionDate` の error |
| T-T4 | `valid` で金額を空にし算定方法「時給3,000円×実働時間」 | error 0 |
| T-T5 | 受領日 2026-11-01、支払期日 2026-12-30（60日目） | warning なし |
| T-T6 | 受領日 2026-11-01、支払期日 2026-12-31（61日目） | `paymentDueDate` の warning、メッセージに「60日」 |
| T-T7 | 再委託特例オン、元委託者名あり、元委託支払期日 2026-12-10、支払期日 2027-01-08（30日目）。受領日 2026-10-01 | warning なし（60日ルールは適用しない） |
| T-T8 | T-T7 の支払期日を 2027-01-09 | `paymentDueDate` の warning、メッセージに「30日」 |
| T-T9 | 再委託特例オン、元委託者名・元委託支払期日なし | `originalClientName` `originalPaymentDueDate` の error |
| T-T10 | 支払方法 `note`、詳細なし | `paymentMethodDetail` の error、メッセージに「満期」 |
| T-T11 | 支払方法 `digital`、詳細なし | 同 error、メッセージに「資金移動業者」 |
| T-T12 | `valid` で内容を空にし `unfixed: ['content']`、理由・予定期日なし | `content` の error なし。`unfixedReason` `unfixedPlannedDate` の error。info 1 件 |
| T-T13 | T-T12 に理由と予定期日を記入 | error 0 |
| T-T14 | 委託日 2026-11-10、期日 2026-11-01 | `deliveryDate` の warning |
| T-T15 | 期日 2026-11-20、支払期日 2026-11-10 | 「支払期日が…より前」の warning |
| T-T16 | 受領日なし、期間 2026-11-01〜2026-11-30、支払期日 2027-01-28（期間終了日から60日目） | warning なし。2027-01-29 なら warning |
| T-T17 | `termsSchema.safeParse` に委託日 `'2026/11/01'` | 失敗 |
| T-T18 | `valid` ＋ 経費欄に入力 | 「総額」を含む info |

### text.test.ts
| ID | 入力 | 期待値 |
|---|---|---|
| T-U1 | `daysBetween('2026-11-01','2026-12-30')` | 59 |
| T-U2 | `daysBetween('2028-02-28','2028-03-01')` | 2（うるう年） |
| T-U3 | `isIsoDate('2026-02-29')` / `'2028-02-29'` / `'2026-13-01'` / `''` | false / true / false / false |
| T-U4 | `formatDateJa('2026-11-30')` | `2026年11月30日` |
| T-U5 | `formatYen(1234567)` | `1,234,567円` |
| T-U6 | `normalizeAscii('Ｔ１２３ー４５６　７')` | `T1234567` |

## 6. 実装順序

各ステップの終わりに `npm run build && npm test && npm run lint` が通ること。コミットはステップ単位。

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | F9: `App.tsx` を空のシェル（ヘッダー・タブ・フッター・ハッシュルーティング）に置き換え。`index.css` に配色トークンと基本レイアウト | `npm run build` が通り、タブで5画面（中身は見出しのみ）が切り替わる |
| 2 | F7・F8: `rules.ts` を §4-5 のとおり更新。`unread` フラグ追加 | 型エラーなし |
| 3 | F6 と `transitional.test.ts`、`registrationNumber.test.ts`、`text.test.ts` | T-R*、T-X*、T-U* が通る |
| 4 | `invoice.test.ts` | T-I* が通る |
| 5 | F1〜F5 と `freelanceTerms.test.ts` | T-T* が通る |
| 6 | 共通部品（`Field` `IssueList` `SourceNote` `PrintButton` `Footer`）と `useDraftForm` | フッターに免責と全出典・確認日が出る |
| 7 | `RegNumberPage`、`TransitionalPage` | §3-C、§3-D の受け入れ条件 |
| 8 | `TermsPage` ＋ `TermsSheet` | §3-A の受け入れ条件 |
| 9 | `InvoicePage` ＋ `InvoiceSheet` | §3-B の受け入れ条件 |
| 10 | 印刷CSS | Chromium の PDF 出力で明示書・請求書が A4 に収まり、フォームやフッターが写らない |
| 11 | `PreRegister`、`AboutPage` | §3-E の受け入れ条件 |
| 12 | F10・F11、`index.html` の title・description、幅 360px と 1280px での目視確認（Playwright でスクリーンショット可） | 横スクロールなし。README に起動・テスト・制度値の更新手順 |
| 13 | 最終確認 | build・test・lint が通る。`git status` で `apps/freelance-docs/` 以外に差分がない。`node_modules` と `dist` はコミットしない |

完了の定義: 4機能が動く／単体テストが通る／免責と出典・確認日が全画面に出る／価格つき事前登録ボタンがある／デプロイはしていない。

## 7. リスクと割り切り

| リスク | 割り切り・対処 |
|---|---|
| 制度値が古くなる | `rules.ts` に集約し、画面に確認日を出す。未確認の項目は「未確認」と表示 |
| 2027年4月〜の飲食料品の税率引下げ | 未対応。`TAX_RATES_META.note` と請求書画面に注記。税率を期間つきで持つ拡張は後日 |
| 個人事業者の登録番号のチェックデジット | 根拠なし。不一致は警告にとどめ、公表サイトでの確認を促す |
| 公取委サイト・e-Gov を直接読めていない | 厚労省掲載の同一文書で確認した旨を出典に書く。条文番号は改正で繰り上がっているので、古い解説記事と番号が違うことがある |
| 取適法（旧下請法）の明示事項 | 対象外。画面に「フリーランス法の明示事項のみ」と明記 |
| 支払期日の判定は日数だけ | 月単位の締切制度の例外や、受託者の責めによる遅れは扱わない。超過は警告どまり |
| 現金以外の支払の必要事項 | 項目別の入力欄を作らず、自由記述＋ヒントで済ませる |
| 共通事項の事前明示、3割特例・2割特例の計算、源泉徴収、年1億円上限の判定 | 作らない。注記と出典リンクのみ |
| 印刷のブラウザ差 | Chromium で確認。ヘッダー・フッター（URL・日付）はブラウザの印刷設定で消すよう案内 |
| localStorage が使えない環境 | 黙って保存を諦める（既存の `storage.ts`）。入力は続けられる |
| 「助言」と受け取られる | 全画面の免責、印刷物の注記、断定を避けた警告文（「確認してください」） |
| 事前登録の受け皿がない | `VITE_PREREGISTER_URL` 未設定時は受付準備中と表示。クリック数は端末内のみで、需要の計測は公開後に別途用意 |
| 作らないもの（仕様どおり） | 公表サイト Web-API 照会、会計ソフト連携、電子帳簿保存、送付記録サーバー、ログイン、課金、AI 文面生成、デプロイ |
