# Tedori（テドリ）— フリマ手取り・利益計算 Chrome 拡張 MVP 実装計画

> 実装担当向けの計画書。コードはすべて `apps/chrome-ext/` の中だけに置く。
> このリポジトリ（防災サイト）は一時的に借りているだけなので、`apps/chrome-ext/` の外は**一切変更しない**（ルートの `.gitignore`・CI・README も触らない）。
> ブランチ: `claude/mvp-chrome-ext`。ストア公開はしない（unpacked 読み込みで動けばよい）。

---

## 1. テーマ選定

### 1.1 調査で分かったこと（2026-11-30 時点）

- **Easy Folders**（ChatGPT / Claude のチャットにフォルダを足す拡張）は、開発者の自己申告で公開6か月後に MRR 3,700ドル超・累計 42,000ドル超。「毎日開く画面の、狭い不便を1つ直す」型が強い。ただし AI チャット補助は現在すでに飽和。
- 収益検証済み拡張 112 本を集めた調査では、月 1,000ドルに届くものは少数。共通する助言は「広く浅く」より「狭い職種の毎日の作業」。
- Chrome Web Store 決済は 2020 年に廃止済み。課金は ExtensionPay / Stripe などを自前で組む必要がある（MVP では事前登録のみ）。
- タブ／セッション管理は Session Buddy（評価 4.7・2.5 万件）や「全機能無料」を掲げる競合が強く、低評価の主因は「更新で保存データが消えた」。差別化が難しい。
- フリマ利益計算は iOS アプリ（「フリマ計算」「かんたん利益計算」など）が複数あるが、検索した範囲では **Chrome 拡張としての専用ツールは見つからなかった**（見つかったのは販売履歴を CSV 化する別用途の拡張）。PC で出品・リサーチする人は、電卓か Web 計算サイトを別タブで開いている。
- 手数料は現在サービスごとに違う: メルカリ 10%、楽天ラクマ 4.5〜10%（月の販売実績で変動）、Yahoo!フリマ 5%。「どこに出すと手取りが最大か」は暗算しにくい。

出典は末尾「参考」。数字はいずれも自己申告・まとめ記事ベースで、独自検証はしていない。

### 1.2 候補3つの比較

| 観点 | A. フリマ手取り・利益計算（**採用**） | B. 日本語定型文スニペット展開 | C. タブセッション保存 |
|---|---|---|---|
| 誰が毎日使うか | フリマ出品者・せどり（出品や仕入れ判断のたび） | メール・CS・営業 | ほぼ全員 |
| 1晩で動くか | ◎ 純粋な計算＋保存。DOM 操作なし | △ 任意サイトの入力欄への挿入は contenteditable / IME で事故りやすい | ○ ただし復元の信頼性確保が重い |
| 外部 API・サーバー | 不要（完全ローカル） | 不要 | 不要 |
| 規約リスク | ◎ フリマサイトのページを読まない・操作しない | ○ ただし全サイトへの content script が必要 | ◎ |
| 必要権限 | `storage` `contextMenus` のみ | `<all_urls>` 相当（審査・信頼面で不利） | `tabs` `sessions`（履歴閲覧警告が出る） |
| 競合 | Chrome 拡張ではほぼ空白。iOS アプリと Web 計算サイト | Text Blaze など強い既存有料製品 | 無料の強豪多数・飽和 |
| お金を払う理由 | 「利益に直結する道具」。せどり層はツール課金に慣れている | あり（Text Blaze が証明）だが乗り換え理由が弱い | 弱い（無料で足りる） |
| Pro の線 | 明確（同時比較・逆算・履歴無制限・CSV） | スニペット数上限 | 保存数上限（不満が出やすい） |

### 1.3 決定: A「Tedori」

**一言で**: ツールバーから 1 クリックで開く、フリマ出品者のための手取り・利益計算機。販売価格・仕入れ値・送料を入れると、メルカリ／ラクマ／Yahoo!フリマそれぞれの手数料を引いた手取りと利益率が即座に出る。Web ページ上の金額を選択して右クリックすれば、その金額が入った状態で開く。

採用理由:
1. 権限が最小（ホスト権限ゼロ・content script ゼロ）で、規約リスクも審査リスクも最も低い。
2. 中核がテスト容易な純粋関数なので、1晩で品質を担保できる。
3. 「マーケットプレイス出品者向け」は個人開発で収益化しやすい層で、Chrome 拡張としては空白。
4. 無料と Pro の境界が自然（1サービスずつ計算 = 無料、全サービス同時比較・逆算・帳簿出力 = Pro）。

**やらないこと（規約順守のため明記）**: メルカリ等のページの DOM 読み取り・自動入力・自動操作・スクレイピング・各社 API 呼び出しは一切しない。ネットワーク通信もしない。ロゴ・商標画像も使わない（サービス名は文字で表記するだけ）。

---

## 2. 機能仕様

### 2.1 中核機能 ①: 手取り・利益計算（ポップアップ）

入力:
- 販売価格（円・整数・必須）
- 仕入れ値／原価（円・任意・既定 0）
- 送料（プリセットから選択、または手入力）
- 梱包材などその他経費（円・任意）
- 出品先（タブ切り替え: メルカリ / ラクマ / Yahoo!フリマ）
- メモ（任意・履歴保存用。商品名など）

出力（入力のたびに即時再計算。ボタンを押させない）:
- 販売手数料（円）
- **手取り** = 販売価格 − 販売手数料 − 送料（出品者負担の場合）
- **利益** = 手取り − 仕入れ値 − その他経費
- 利益率 = 利益 ÷ 販売価格（％、小数1桁）
- 赤字なら利益をコーラル色で表示し「赤字です」の文言を添える（色だけに頼らない）

計算ルール（`src/core/calc.ts` の純粋関数。すべて整数円で計算し浮動小数の誤差を出さない）:
- 手数料 = `round(販売価格 × 料率)`。丸め方は出品先ごとに `floor`（既定）/ `round` / `ceil` を持つ。料率は「千分率の整数」（10% = 100、4.5% = 45）で保持し、`Math.floor(price * permille / 1000)` のように整数演算する。
- 送料負担が「購入者（着払い）」なら送料は 0 として扱う。
- 販売価格が空・0以下・非数値のときは結果欄を「—」表示にし、エラー文言は出さない。上限は 9,999,999 円。

出品先の初期データ（`src/core/platforms.ts`。**料率・送料は改定されるので、すべて設定画面で編集可能にし、画面に「初期値の基準日: 2026-11」と表示する**）:

| id | 表示名 | 料率（初期値） | 丸め | 備考 |
|---|---|---|---|---|
| `mercari` | メルカリ | 10% | 切り捨て | |
| `rakuma` | 楽天ラクマ | 10% | 切り捨て | 4.5 / 6 / 7 / 8 / 9 / 10% から選択（販売実績で変動するため） |
| `yahoo` | Yahoo!フリマ | 5% | 切り捨て | |

送料プリセットの初期値（同じく編集可能。**実装時に各社公式ページで金額を確認し、違っていれば直すこと**。確認できなければこの値のまま「要確認」注記付きで入れる）:

| 表示名 | 金額 | 対象 |
|---|---|---|
| ネコポス | 210 | メルカリ |
| ゆうパケットポストmini | 160 | メルカリ |
| ゆうパケット | 230 | メルカリ |
| 宅急便コンパクト（箱代込） | 520 | メルカリ |
| 宅急便 60 サイズ | 750 | メルカリ |
| 宅急便 80 サイズ | 850 | メルカリ |
| 送料なし／購入者負担 | 0 | 共通 |

ラクマ・Yahoo!フリマは MVP では「共通」プリセット＋手入力で対応（各社専用の送料表は Pro／今後）。

### 2.2 中核機能 ②: 履歴の保存

- 「履歴に保存」ボタンで、その時点の入力と結果を `chrome.storage.local` に保存。
- ポップアップ下部に直近の履歴を新しい順で表示（メモ・出品先・販売価格・利益）。行クリックで入力欄に復元、× で削除。
- 無料版は**直近 10 件まで**。11 件目を保存すると最古が押し出される。押し出しが起きたとき「無料版は直近10件まで。Pro なら無制限」の一行を出す。

### 2.3 補助機能: 右クリックから開く

- コンテキストメニュー「Tedori で手取りを計算」（`contexts: ['selection']`）。
- 選択文字列から金額を抜き出す（`src/core/parsePrice.ts`）: 全角数字→半角、`¥` `￥` `円` `,` `，` 空白 `税込` などを除去し、最初の数値を採用。例: `¥12,800` → 12800、`１，５００円（税込）` → 1500、`3.5万円` → 35000。数値がなければ何もしない。
- 抜き出した金額を `chrome.storage.session` の `pendingPrice` に入れ、`chrome.action.openPopup()` を試みる。失敗した場合（古い Chrome・ウィンドウ非フォーカス等）はバッジに `¥` を出し、次にポップアップを開いたとき反映してバッジを消す。
- ホスト権限・`activeTab`・content script は不要（`info.selectionText` だけを使う）。

### 2.4 Pro 機能（MVP では実装するがロックする）

| 機能 | 内容 | MVP での扱い |
|---|---|---|
| 全出品先の同時比較 | 3 サービスの手数料・手取り・利益を横並び表示し、最大手取りに「いちばんお得」バッジ | 実装。無料版は比較タブを開くと結果がぼかされ、上にアップグレード案内が重なる |
| 目標利益から逆算 | 「利益 ◯円ほしい」→ 必要な販売価格を各サービスで算出 | 実装（`reversePrice()`）。無料版はロック |
| 履歴無制限＋CSV 出力 | 履歴を CSV（UTF-8 BOM 付き、Excel で開ける）でダウンロード | 実装。無料版はボタンがロック表示 |
| 独自の出品先・送料プリセット | 無料版はカスタム送料プリセット 3 件まで、Pro は無制限。独自出品先（eBay 等）の追加は Pro | 送料プリセット上限のみ実装。独自出品先の追加は**今後**（MVP 範囲外） |

Pro 状態は `settings.plan: 'free' | 'pro'`。課金がないので、設定画面の最下部に「開発者向け: Pro を試す」トグルを置き、これで切り替える（テストでも使う。公開時は削除する旨を README に書く）。

### 2.5 「Pro にアップグレード」事前登録

- ロックされた機能に触れたとき、およびポップアップのフッター／設定画面に「Pro にアップグレード」ボタン。
- 押すと設定画面の `#pro` セクション（事前登録）へ移動。そこに Pro の内容・価格案・「事前登録する」フォーム（メールアドレス入力、任意）を表示。
- **決済も送信もしない**。登録すると `chrome.storage.local` の `waitlist: { email, registeredAt, source }` に保存し、「登録しました。公開時にお知らせします」と表示。`source` はどのロック機能から来たか（`compare` / `reverse` / `csv` / `history` / `preset` / `footer`）で、将来の需要計測に使う。
- 定数 `PRO_WAITLIST_URL`（`src/core/config.ts`、初期値は空文字）を用意。空でなければ登録後にその URL（将来の Google フォーム等）を新規タブで開く。MVP では空のまま。
- メールアドレスは端末内にしか保存されないことをフォーム直下に明記する。

---

## 3. 権限一覧とその理由

| 権限 | 理由 |
|---|---|
| `storage` | 設定・履歴・事前登録情報を `chrome.storage.local` に、右クリックで渡す金額を `chrome.storage.session` に保存するため |
| `contextMenus` | 選択した金額から「Tedori で手取りを計算」を出すため |

- `host_permissions`: **なし**。`content_scripts`: **なし**。`activeTab` / `tabs` / `scripting` / `downloads`: **なし**。
- CSV 出力は `Blob` ＋ `<a download>` で行い `downloads` 権限を使わない。
- 外部への通信は一切しない（`fetch` を書かない）。CSP は MV3 既定のまま。リモートコード・外部フォント・CDN も使わない（フォントはシステムフォント）。

---

## 4. 画面とデザイン

### 4.1 画面一覧

1. **ポップアップ**（幅 380px・高さは内容に応じて最大 600px）
   - ヘッダー: ロゴ（値札アイコン）＋「Tedori」＋ 右に設定歯車。Pro なら小さな `PRO` バッジ。
   - モード切替（セグメント）: `計算` / `比較 🔒` / `逆算 🔒`（Pro ではロックアイコンなし）
   - 計算モード: 出品先タブ → 入力欄 → **結果の値札カード** → 「履歴に保存」→ 履歴リスト
   - フッター: 無料版のみ「Pro にアップグレード」リンク
2. **設定画面**（`options.html`、タブで開く。最大幅 720px 中央寄せ）
   - 出品先ごとの料率・丸め方
   - 送料プリセットの追加・編集・削除（無料版はカスタム 3 件まで）
   - 既定の出品先、送料負担の既定（出品者／購入者）
   - 履歴: CSV 出力（Pro）・全削除（確認あり）
   - `#pro`: Pro の説明・価格案・事前登録フォーム
   - 「初期値に戻す」、開発者向け Pro トグル、バージョン、「料率・送料は改定されることがあります。公式情報をご確認ください」の注記

### 4.2 個性: 「値札（プライスタグ）」モチーフ

- 結果カードは**値札の形**: 左上に丸いパンチ穴、左辺が斜めに落ちた角、穴からオレンジの紐が1本出る（CSS の `clip-path` と疑似要素で描く。画像不要）。
- 内訳は**レシート風**: 項目名と金額の間を点線リーダー（`border-bottom: dotted`）でつなぎ、金額は等幅数字（`font-variant-numeric: tabular-nums`）で右揃え。
- 手取り額は大きく（28px・太字）ティールで。数字が変わるとき 150ms だけ軽く跳ねる（`prefers-reduced-motion` では無効）。
- 「いちばんお得」バッジはオレンジのスタンプ風（少し傾けた角丸ラベル）。
- 角丸は大きめ（12px）、影は薄く、背景はごく淡いミント。全体に明るく軽い印象にする。

### 4.3 配色トークン（`src/styles/tokens.css` に CSS 変数として定義。値はこの表のとおり）

| トークン | 値 | 用途 |
|---|---|---|
| `--color-bg` | `#F3FBFA` | ページ背景（淡いミント） |
| `--color-surface` | `#FFFFFF` | カード・入力欄 |
| `--color-surface-alt` | `#E6F6F4` | セグメント背景・ホバー |
| `--color-primary` | `#0FA3A3` | ティール。ロゴ、選択中タブ、手取り額、フォーカス枠 |
| `--color-primary-strong` | `#0B7C7C` | ボタン背景（白文字でコントラスト比 4.5 以上）・リンク |
| `--color-primary-soft` | `#CDEFED` | 選択中の淡い塗り、値札の縁 |
| `--color-accent` | `#FF8A3D` | オレンジ。値札の紐、スタンプ、Pro バッジ背景 |
| `--color-accent-strong` | `#C2560A` | オレンジ系の文字・「Pro にアップグレード」ボタン背景（白文字） |
| `--color-accent-soft` | `#FFEBDC` | アップグレード案内の背景 |
| `--color-text` | `#12383A` | 本文（深いティール寄りの墨色） |
| `--color-text-muted` | `#5B7A7C` | 補足・ラベル |
| `--color-border` | `#CFE5E3` | 枠線・点線リーダー |
| `--color-positive` | `#0B7C7C` | 黒字の利益 |
| `--color-negative` | `#D6455D` | 赤字（コーラル）。必ず文言も併記 |
| `--radius-md` / `--radius-lg` | `8px` / `12px` | 角丸 |
| `--shadow-card` | `0 2px 8px rgba(15,163,163,.12)` | カードの影 |
| `--font-sans` | `system-ui, -apple-system, "Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", sans-serif` | 全体 |

ダークモードは MVP では作らない（明るい配色が要件のため。`color-scheme: light` を明示）。
アイコン（16/32/48/128px）は「ティールの値札にオレンジの紐、中央に白い ¥」。SVG を1つ描き、ビルド前スクリプトか手作業で PNG 化して `public/icon/` に置く（生成が難しければ単色の値札 PNG でよい）。

---

## 5. 無料／Pro の線引きと価格案

| | 無料 | Pro |
|---|---|---|
| 手取り・利益計算（1サービスずつ） | ○ | ○ |
| 右クリックから金額を渡す | ○ | ○ |
| 料率・丸めの編集 | ○ | ○ |
| 履歴 | 直近 10 件 | 無制限 |
| カスタム送料プリセット | 3 件 | 無制限 |
| 全サービス同時比較 | ロック | ○ |
| 目標利益から逆算 | ロック | ○ |
| CSV 出力 | ロック | ○ |

考え方: 無料版だけで「毎日の1回の計算」は完結させ、不満なく使い続けてもらう。Pro は「出品先を選ぶ」「値付けを決める」「帳簿に残す」という、売上が増えるほど欲しくなる作業に置く。

価格案（事前登録画面に表示する文言もこれ）:
- **買い切り 1,480 円（先行登録者は 980 円）** を第一案とする。サーバー費用がかからない道具で、対象層は月額より買い切りを好むため。
- 併記案: 月額 300 円／年額 2,400 円。将来「料率・送料表の自動更新」「売上の月次集計」など継続価値のある機能を足す場合に切り替える。
- 事前登録の `source` 別件数と登録率を見て最終決定する。

---

## 6. 技術構成

- **WXT**（Vite ベースの拡張フレームワーク、MV3）＋ **TypeScript**（strict）＋ **Preact**（`@preact/preset-vite`。ポップアップが即時再計算の UI なので宣言的に書く。React より小さい）。
- 単体テスト: **Vitest**（`happy-dom` 環境。`chrome.storage` は WXT の `wxt/testing`（`fakeBrowser`）か自前の簡易モックで代替）。
- E2E: **Playwright**。ビルド済み拡張（`.output/chrome-mv3`）を `chromium.launchPersistentContext` に `--disable-extensions-except` / `--load-extension` で読み込み、service worker の URL から拡張 ID を取得し、`chrome-extension://<id>/popup.html` と `options.html` を通常ページとして開いて操作する。
- パッケージマネージャは npm。Node 22。
- 依存は最小限: `wxt` `preact` `@preact/preset-vite` `typescript` `vitest` `happy-dom` `@playwright/test`。UI ライブラリ・CSS フレームワークは入れない（素の CSS＋トークン）。

実行環境の注意（このクラウド環境で確認済みの事項）:
- Chromium と Playwright は導入済み。**`npx playwright install` は実行しない**。`@playwright/test` のバージョンが導入済みブラウザと合わない場合は `executablePath: '/opt/pw-browsers/chromium'` を指定する。
- 拡張の読み込みは従来 headed が必要。まず `channel: 'chromium'` ＋ `headless: true`（新ヘッドレスは拡張対応）で試し、service worker が出てこなければ `xvfb-run -a npx playwright test` に切り替える。どちらで動いたかを README に書く。
- Playwright はトレースを切って実行する（`--trace off`）。
- WXT が生成する `.wxt/` `.output/` と `node_modules/` `test-results/` `playwright-report/` は **`apps/chrome-ext/.gitignore`** で除外する（ルートの `.gitignore` は触らない）。

### 6.1 ディレクトリ構成

```
apps/chrome-ext/
├── PLAN.md
├── README.md                 # ビルド・unpacked 読み込み・テスト手順、既知の制限
├── .gitignore
├── package.json
├── tsconfig.json
├── wxt.config.ts             # manifest（name, permissions, action, icons）定義
├── vitest.config.ts
├── playwright.config.ts
├── public/
│   └── icon/{16,32,48,128}.png
├── src/
│   ├── entrypoints/
│   │   ├── background.ts     # contextMenus 登録・クリック処理・openPopup／バッジ
│   │   ├── popup/
│   │   │   ├── index.html
│   │   │   ├── main.tsx
│   │   │   └── App.tsx
│   │   └── options/
│   │       ├── index.html
│   │       ├── main.tsx
│   │       └── App.tsx
│   ├── core/                 # DOM にも chrome.* にも依存しない純粋ロジック
│   │   ├── types.ts
│   │   ├── config.ts         # FREE_HISTORY_LIMIT=10, FREE_PRESET_LIMIT=3, PRO_WAITLIST_URL, 価格文言
│   │   ├── platforms.ts      # 出品先・送料プリセットの初期データ
│   │   ├── calc.ts           # calcFee / calcResult / compareAll / reversePrice
│   │   ├── parsePrice.ts     # 選択文字列 → 金額
│   │   ├── history.ts        # addHistory（上限適用）/ removeHistory
│   │   ├── csv.ts            # 履歴 → CSV 文字列
│   │   └── plan.ts           # isPro / canUse(feature) / 上限値
│   ├── storage/
│   │   └── store.ts          # chrome.storage の読み書き・既定値マージ・schemaVersion
│   ├── components/           # PriceTagCard, ReceiptRow, PlatformTabs, MoneyInput,
│   │                         # HistoryList, ProLock, UpgradeButton, ComparePanel, ReversePanel
│   └── styles/
│       ├── tokens.css
│       └── base.css
├── tests/
│   └── unit/                 # calc / parsePrice / history / csv / plan / store
└── e2e/
    ├── fixtures.ts           # 拡張を読み込む context と extensionId のフィクスチャ
    ├── popup.spec.ts
    ├── options.spec.ts
    └── pro.spec.ts
```

（WXT の `srcDir: 'src'` を使う。構成が WXT の既定と合わず手間取る場合は、`entrypoints/` をプロジェクト直下に置く既定構成に変えてよい。`core/` を UI から分離することだけは守る。）

### 6.2 保存データ（`chrome.storage.local`）

```ts
type PlatformId = 'mercari' | 'rakuma' | 'yahoo';
type Rounding = 'floor' | 'round' | 'ceil';

interface PlatformConfig { id: PlatformId; name: string; feePermille: number; rounding: Rounding; }
interface ShippingPreset { id: string; name: string; amount: number; platform: PlatformId | 'all'; builtin: boolean; }

interface Settings {
  schemaVersion: 1;
  plan: 'free' | 'pro';
  platforms: PlatformConfig[];
  shippingPresets: ShippingPreset[];
  defaultPlatform: PlatformId;
  sellerPaysShipping: boolean;
}

interface HistoryEntry {
  id: string; savedAt: string;            // ISO 8601
  platform: PlatformId; memo: string;
  price: number; cost: number; shipping: number; otherCost: number;
  fee: number; payout: number; profit: number; marginPermille: number;
}

interface Waitlist { email: string; registeredAt: string; source: string; }

// キー: 'settings' | 'history' | 'waitlist'（local）、'pendingPrice'（session）
```

- 読み込み時は既定値とマージし、欠けたキーや壊れた値があっても落ちない（低評価の典型「更新でデータが消えた／壊れた」を避ける）。`schemaVersion` を持ち、将来の移行関数の置き場を `store.ts` に用意する。
- `storage.sync` は使わない（容量制限で履歴が入らないため。端末間同期は今後の Pro 候補）。

---

## 7. 受け入れ条件

実装完了とみなす条件。すべて満たすこと。

1. `cd apps/chrome-ext && npm install && npm run build` が成功し、`.output/chrome-mv3/manifest.json` ができる。`manifest_version` は 3、`permissions` は `["storage","contextMenus"]` のみ（順不同）、`host_permissions` と `content_scripts` は存在しない。
2. `chrome://extensions` の「パッケージ化されていない拡張機能を読み込む」で `.output/chrome-mv3` を読み込むと、エラーなしでアイコンが出る（README に手順）。
3. ポップアップで メルカリ・販売価格 3000・仕入れ 1000・送料 210 を入れると、手数料 300／手取り 2,490／利益 1,490／利益率 49.7% と表示される。入力のたびに即時更新される。
4. 出品先を Yahoo!フリマ に切り替えると、同じ入力で手数料 150／手取り 2,640／利益 1,640 になる。
5. 赤字になる入力では利益がコーラル色になり「赤字」の文言が出る。
6. 「履歴に保存」で履歴に行が増え、ポップアップを閉じて開き直しても残っている。行クリックで入力が復元される。
7. 無料版で 11 件保存すると履歴は 10 件のままで、最古が消え、上限の案内が出る。
8. 無料版で「比較」「逆算」「CSV 出力」はロック表示で、結果は読めない。「Pro にアップグレード」を押すと設定画面の事前登録セクションが開く。
9. 事前登録フォームにメールを入れて登録すると完了表示になり、再読み込み後も「登録済み」のまま。ネットワーク通信は発生しない。
10. 設定画面の開発者向けトグルで Pro にすると、比較（3 サービス横並び＋最大手取りにバッジ）・逆算・CSV 出力・11 件目以降の履歴が使える。
11. 設定画面でメルカリの料率を変えると、ポップアップの計算結果に反映される。「初期値に戻す」で戻る。
12. Web ページで `¥12,800` を選択 → 右クリック →「Tedori で手取りを計算」で、販売価格 12800 が入ったポップアップが開く（開けない環境ではバッジ `¥` が出て、次に開いたとき反映）。※これは自動テストが難しいので手動確認＋ `parsePrice` と background ハンドラの単体テストで担保。
13. 配色が 4.3 のトークンどおりで、結果カードが値札の形になっている（スクリーンショットを `e2e` 実行時に `test-results/` へ出力し、目視確認）。
14. `npm run test`（Vitest）と `npm run e2e`（Playwright）がすべて通る。`npm run typecheck`（`tsc --noEmit`）がエラーなし。
15. `git status` で `apps/chrome-ext/` の外に変更がない。

---

## 8. テストケース

### 8.1 単体（Vitest）

`calc.test.ts`
- 手数料: 3000円×10% = 300／333円×10% 切り捨て = 33／333円×10% 四捨五入 = 33、335円 → 34（round）／切り上げ 331円 → 34
- 4.5%（45‰）: 1000円 → 45、1999円 → 89（切り捨て。浮動小数誤差が出ないこと）
- `calcResult`: 受け入れ条件 3・4 の数値／送料が購入者負担なら送料 0 扱い／仕入れ未入力は 0 扱い
- 利益率: 1490/3000 → 497‰（表示 49.7%）。販売価格 0 のとき例外を投げず `null` 結果
- 赤字: 価格 300・送料 750 → 利益が負、`isLoss: true`
- `compareAll`: 3 件返り、最大手取りの `best: true` は 1 件だけ（同額なら並び順で先頭）
- `reversePrice`: 目標利益 1000・仕入れ 1000・送料 210・メルカリ 10% → 返った価格で `calcResult` すると利益 ≥ 1000、かつ価格 −1 円では利益 < 1000（最小価格であること）。3 サービスすべてと各丸め方で同じ性質を検証
- 不正入力（負数・NaN・小数・上限超え）は `null` 結果

`parsePrice.test.ts`
- `¥12,800` → 12800／`１，５００円（税込）` → 1500／`3.5万円` → 35000／`1万2千円` は対象外で null でも可（仕様として固定してテスト）／`価格: 980 円 送料込み` → 980／`abc` → null／空文字 → null／`0` → null／`12,800〜15,000` → 12800

`history.test.ts`
- 追加で先頭に入る／無料は 10 件で打ち切られ `evicted: true`／Pro は 11 件以上残る／削除／壊れたデータ（配列でない）を渡しても空配列として扱う

`csv.test.ts`
- ヘッダー行が日本語／BOM 付き／メモ内のカンマ・改行・ダブルクォートがエスケープされる／`=` `+` `-` `@` で始まるメモは先頭に `'` を付けて数式として解釈されないようにする

`plan.test.ts`
- `canUse('compare', 'free')` は false、`'pro'` は true ほか各機能／上限値

`store.test.ts`（storage モック）
- 初回は既定値が返る／一部キーだけ保存されていても既定値とマージ／料率変更が保存・再読込される／`resetSettings` で初期値に戻る（履歴と waitlist は消えない）

### 8.2 E2E（Playwright、拡張を読み込んだ Chromium）

`popup.spec.ts`
1. ポップアップが開き、タイトル「Tedori」と出品先タブ 3 つが見える
2. 受け入れ条件 3 の入力 → 表示値を検証
3. Yahoo!フリマ に切替 → 受け入れ条件 4 を検証
4. 赤字入力 → 「赤字」文言が見える
5. 保存 → 履歴に 1 行 → ページ再読み込み後も残る → 行クリックで入力復元
6. 11 回保存 → 履歴 10 行＋上限案内
7. `chrome.storage.session` に `pendingPrice: 12800` を仕込んでからポップアップを開く → 販売価格欄が 12800

`pro.spec.ts`
1. 無料版で「比較」を開く → ロック表示とアップグレードボタン
2. アップグレードボタン → `options.html#pro` が開く → メール入力・登録 → 完了表示 → 再読み込み後も登録済み
3. 開発者トグルで Pro → ポップアップの「比較」に 3 行と「いちばんお得」バッジ 1 つ（受け入れ条件 3 の入力なら Yahoo!フリマ）
4. Pro で「逆算」に目標利益 1000 → 各サービスの必要価格が表示される
5. Pro で CSV 出力 → `download` イベントが発生し、ファイル名が `tedori-history-YYYYMMDD.csv`

`options.spec.ts`
1. メルカリ料率を 8% に変更 → ポップアップで 3000 円の手数料が 240
2. カスタム送料プリセットを 3 件追加 → 4 件目は追加できずアップグレード案内
3. 「初期値に戻す」→ 料率 10% に戻る

共通: service worker が起動し、テスト中にコンソールエラーが出ていないこと。最後に manifest の権限が受け入れ条件 1 どおりであることをファイルから検証する。

---

## 9. 実装順序（小さなステップと完了条件）

各ステップの終わりにコミットする（コミットは `apps/chrome-ext/` 配下のみ）。詰まったら後ろの「削ってよい順」に従って範囲を縮め、止まらず先へ進む。

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | 雛形: `package.json`、WXT＋Preact＋TS、`.gitignore`、`wxt.config.ts`（manifest: 名前「Tedori — フリマ手取り計算」、権限 2 つ）、空の popup / options / background | `npm run build` 成功。manifest が受け入れ条件 1 を満たす |
| 2 | `core/types.ts` `config.ts` `platforms.ts` `calc.ts` とテスト | `calc.test.ts` 全通過 |
| 3 | `parsePrice.ts` `history.ts` `csv.ts` `plan.ts` とテスト | 単体テスト全通過 |
| 4 | `storage/store.ts`（既定値マージ・変更購読）とテスト | `store.test.ts` 通過 |
| 5 | `tokens.css` `base.css`、`PriceTagCard` `ReceiptRow` `MoneyInput` `PlatformTabs` | ポップアップに値札カードが配色どおり表示される |
| 6 | ポップアップ計算モード（即時再計算・赤字表示） | 受け入れ条件 3〜5 を手動で確認 |
| 7 | 履歴の保存・一覧・復元・削除・無料上限 | 受け入れ条件 6・7 |
| 8 | Playwright 構成（`fixtures.ts`、headless で読み込めるか確認、だめなら xvfb）と `popup.spec.ts` | `npm run e2e` で popup.spec 通過 |
| 9 | 設定画面: 料率・丸め・送料プリセット・初期値に戻す・開発者 Pro トグル | 受け入れ条件 11、`options.spec.ts` 通過 |
| 10 | `ProLock` `UpgradeButton`、事前登録セクション（`#pro`） | 受け入れ条件 8・9 |
| 11 | Pro: 比較パネル・逆算パネル・CSV 出力 | 受け入れ条件 10、`pro.spec.ts` 通過 |
| 12 | background: コンテキストメニュー、`pendingPrice`、`openPopup` とバッジのフォールバック | 受け入れ条件 12（E2E 7 番＋手動） |
| 13 | アイコン、細部の見た目（スタンプ・数字アニメ・フォーカス表示・キーボード操作）、スクリーンショット確認 | 受け入れ条件 13 |
| 14 | README（ビルド・読み込み・テスト手順、既知の制限、公開前に消すもの）、全テスト・typecheck、`git status` で範囲外変更なしを確認、push | 受け入れ条件 14・15 |

削ってよい順（時間や不具合で厳しいとき）: ①数字アニメ・スタンプの装飾 → ②逆算 → ③`openPopup`（バッジ方式だけ残す）→ ④CSV 出力 → ⑤カスタム送料プリセット上限。**計算・履歴・ロック表示・事前登録・E2E 構成は削らない**。削ったものは README の「未実装」に書く。

実装上の注意:
- UI 文言は日本語。金額は `Intl.NumberFormat('ja-JP')` で 3 桁区切り、`¥` 付き。
- 入力欄は `inputmode="numeric"`、全角数字が入っても半角に直して受け付ける（`parsePrice` の正規化を再利用）。
- ポップアップは開いた瞬間に販売価格欄へフォーカス。Tab 順は 価格 → 仕入れ → 送料 → 経費 → 保存。
- 状態表示は色だけに頼らず文言・アイコンを併用。ボタンには `aria-label`、ロック要素は `aria-disabled` と説明文。
- E2E から要素を取りやすいよう、主要な値に `data-testid`（`fee` `payout` `profit` `margin` `history-row` `lock-compare` など）を付ける。
- `innerHTML` に利用者入力（メモ）を入れない（Preact の通常の描画に任せる）。
- コミットメッセージやコード中にモデル名は書かない。

---

## 10. ストア公開と課金の今後（MVP の範囲外）

1. **公開前の整理**: 開発者向け Pro トグルを削除、プライバシーポリシー（「データは端末内のみ、外部送信なし」）、ストア掲載文・スクリーンショット 5 枚・プロモ画像。単一用途の説明は「フリマ販売の手数料と利益を計算する」。権限が 2 つだけなので審査は通りやすい見込み。
2. **商標への配慮**: 掲載名・アイコン・画像に他社ロゴや誤認させる表現を使わない。「メルカリ対応」等は説明文での事実記載にとどめ、「非公式ツール」と明記する。
3. **課金**: 第一候補は ExtensionPay（Stripe 連携、サーバー不要、買い切り・サブスク両対応）。導入時は `plan` 判定を `plan.ts` の 1 か所に集約してあるので、そこを差し替える。ExtensionPay は自社ドメインへの通信と content script を要するため、その時点で権限とプライバシー記載を更新する。
4. **事前登録の受け皿**: `PRO_WAITLIST_URL` に Google フォーム等を設定し、端末内保存だけの現状から実際の連絡先収集へ移す（送信前に同意文言を表示）。
5. **次の機能候補**（登録の `source` を見て優先度を決める）: 独自出品先（eBay・Etsy・ヤフオク・Amazon）、各社専用の送料表とサイズ・重量からの自動選択、月次の売上・利益集計、振込手数料を含めた計算、端末間同期、サイドパネル表示、英語版（Etsy / eBay 出品者向けに世界展開）。
6. **料率・送料の更新**: 当面は拡張の更新に同梱して配布。自動更新するなら自前の公開 JSON を配信する形にし、各社サイトの自動取得はしない。

---

## 11. リスクと対策

| リスク | 対策 |
|---|---|
| 料率・送料の初期値が古い／誤っている | すべて設定で編集可能、基準日と「公式情報をご確認ください」を表示。実装時に公式ページで再確認。計算結果は目安である旨を明記 |
| headless Chromium で拡張が読み込めず E2E が動かない | `channel: 'chromium'` の新ヘッドレス → だめなら `xvfb-run`。それでも無理なら E2E は popup / options を拡張コンテキストなしで開く方式（`chrome.storage` を注入モック）に落とし、README に明記 |
| `chrome.action.openPopup()` が環境により失敗 | try/catch してバッジ方式へフォールバック。E2E は `pendingPrice` の反映だけを検証 |
| WXT・Preact のバージョン差異で雛形が動かない | `npx wxt@latest init` の出力を基準にする。Preact 連携でつまずいたら素の TypeScript＋DOM に切り替えてよい（`core/` は無影響） |
| 1 晩で範囲が収まらない | 9 章の「削ってよい順」。純粋ロジックを先に固めるので UI が遅れても品質の芯は残る |
| 更新時に保存データが壊れる（競合の低評価の典型） | `schemaVersion`、既定値マージ、壊れた値を無視する読み込み、単体テストで担保 |
| Web 計算サイトや無料アプリで足りると判断され課金されない | 無料版は十分便利にして常用させ、Pro は「比較・逆算・帳簿」という売上が増えた人の作業に限定。事前登録の件数で需要を先に測る |
| 規約・商標 | ページの読み取り・自動操作・API 呼び出しをしない。ロゴ不使用、非公式と明記 |
| 借りているリポジトリを汚す | 変更は `apps/chrome-ext/` のみ。ルートの設定に触れない。push 前に `git status` と `git diff --stat origin/main` で確認 |

---

## 参考（調査時に参照）

- Easy Folders の 6 か月報告（Indie Hackers）: https://www.indiehackers.com/product/easy-folders/6-months-post-launch-my-chrome-extension-has-hit-3-700-in-mrr-and-42-000-in-total-revenue--O3qs28VAnAkcJw0j--M
- 個人開発拡張の収益例（ExtensionPay）: https://extensionpay.com/articles/browser-extensions-make-money
- 拡張の収益化調査（BigIdeasDB）: https://bigideasdb.com/how-to-monetize-a-chrome-extension
- Session Buddy のレビュー（Chrome Web Store）: https://chromewebstore.google.com/detail/session-buddy/edacconmaakjimmfgnblocblbcdcpbko/reviews?hl=en
- ラクマの手数料解説（Shopify ブログ）: https://www.shopify.com/jp/blog/rakuma-commission
- フリマ計算（iOS アプリ、競合）: https://apps.apple.com/jp/app/id1663617623
- かんたん利益計算（iOS アプリ、競合）: https://apps.apple.com/jp/app/id1505894196
- メルカリ便の案内（メルカリ公式）: https://jp-news.mercari.com/more/rakuraku-mercari
- Playwright の拡張テスト手順: https://playwright.dev/docs/chrome-extensions
- WXT での E2E 例（TurboStarter）: https://www.turbostarter.dev/docs/extension/tests/e2e
