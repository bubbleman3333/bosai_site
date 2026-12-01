# インバウンド向け多言語掲示物・アレルギー表示メーカー MVP 実装計画

- 仕様の出典: ブランチ `claude/admiring-pasteur-808wp2` の `reports/個人で稼げる新サービス案.md`「第3位」
- 作業ブランチ: `claude/mvp-inbound-signs`
- 置き場所: `apps/inbound-signs/`（独立アプリ）。**このディレクトリの外のファイルは一切変更しない**（ルートの `.gitignore`、`README.md`、CI 設定も触らない）
- デプロイはしない。完了の定義は「ローカルで build・test・型チェックが通り、`npm run preview` で全画面が動く」

## 1. スコープ

### 作る

1. 掲示物メーカー: 定型文テンプレート 46 種を 日本語・英語・簡体字・繁体字・韓国語 で表示し、A4／A5 で印刷する
2. メニューメーカー: 料理名（日本語・ローマ字・手入力の英語名）、価格、アレルゲン、ピクトグラムを入力する
3. メニューの印刷（A4／A5）。QR コード入り
4. QR コード生成。メニューデータを lz-string で圧縮して URL フラグメントに入れる
5. 閲覧ページ: フラグメントからサーバーなしで復元して表示。言語切り替えあり
6. 価格付きの「事前登録」ボタン（決済なし）
7. 免責表示（アレルゲンの最終確認は店舗の責任、翻訳は要ネイティブ確認）と出典表示

### 作らない

自由文の機械翻訳、注文・決済、店舗アカウント、画像からのメニュー読み取り、複数店舗の管理、課金、サーバー、アクセス解析、デプロイ。

## 2. 技術スタック

| 用途 | 採用 |
|---|---|
| ビルド | Vite + TypeScript（strict） |
| UI | Preact（`@preact/preset-vite`） |
| QR | `qrcode`（`QRCode.toString(..., {type:'svg'})` で SVG 出力。印刷で劣化しない） |
| 圧縮 | `lz-string`（`compressToEncodedURIComponent`） |
| テスト | Vitest（ロジックの単体テストのみ。DOM テストは書かない） |
| 状態保存 | `localStorage`（編集中のメニューと掲示物設定） |
| ルーティング | ライブラリなし。`location.hash` を自前で解釈 |

CSS はプレーン CSS。UI フレームワークやアイコンライブラリは入れない。`vite.config.ts` は `base: './'`（どのパスに置いても動くようにする）。

## 3. ディレクトリ構成

```
apps/inbound-signs/
├── PLAN.md
├── README.md               # 起動方法・免責・出典・辞書の品質注意
├── .gitignore              # node_modules, dist
├── package.json            # scripts: dev / build / preview / test / typecheck
├── tsconfig.json
├── vite.config.ts
├── index.html              # 単一エントリ
└── src/
    ├── main.tsx            # ハッシュを見て App か Viewer を描画
    ├── config.ts           # 価格、事前登録 URL、URL 長の閾値、確認日
    ├── router.ts           # parseHash(hash) -> Route
    ├── i18n/
    │   ├── langs.ts        # LANGS = ['ja','en','zh-Hans','zh-Hant','ko'] と表示名
    │   ├── ja.json  en.json  zh-Hans.json  zh-Hant.json  ko.json
    │   └── index.ts        # t(lang, key, vars) と型
    ├── data/
    │   ├── signs.ts        # 掲示物テンプレートのカタログ（ID・カテゴリ・種別・変数）
    │   ├── allergens.ts    # アレルゲン 29 品目（順序固定）
    │   └── pictograms.ts   # ピクトグラム 8 種（順序固定）
    ├── lib/
    │   ├── menu.ts         # Menu 型、検証、正規化
    │   ├── codec.ts        # encodeMenu / decodeMenu / ビットマスク
    │   ├── shareUrl.ts     # buildShareUrl / classifyUrlLength
    │   ├── romaji.ts       # かな→ヘボン式ローマ字（補助）
    │   ├── template.ts     # {name} プレースホルダの埋め込み
    │   └── storage.ts      # localStorage の読み書き（失敗しても落ちない）
    ├── components/
    │   ├── App.tsx  Header.tsx  Disclaimer.tsx  PreRegister.tsx
    │   ├── SignMaker.tsx  SignSheet.tsx
    │   ├── MenuEditor.tsx  MenuSheet.tsx  QrPanel.tsx
    │   └── Viewer.tsx
    ├── styles/
    │   ├── base.css  print.css
    └── __tests__/
        ├── dict.test.ts  allergens.test.ts  codec.test.ts
        ├── shareUrl.test.ts  menu.test.ts  romaji.test.ts
        ├── template.test.ts  router.test.ts
```

## 4. 言語と辞書 JSON のスキーマ

言語コードは `ja` `en` `zh-Hans` `zh-Hant` `ko`。表示する要素には必ず `lang` 属性を付ける（簡体字と繁体字、日本語の漢字で字形が変わるため）。フォントはシステムフォントのみ。

各言語 1 ファイル。5 ファイルとも**キーの集合が完全に一致**すること（テストで保証）。

```jsonc
{
  "meta": {
    "lang": "en",
    "name": "English",          // 言語切り替えに出す自言語名
    "reviewed": false           // ネイティブ確認済みなら true。今夜は ja 以外すべて false
  },
  "signs": {
    "no-shoes": {
      "title": "Please remove your shoes",   // 大きく出す 1 行
      "body": "No shoes beyond this point."  // 任意。補足 1 行。省略可（省略時は全言語で省略）
    },
    "last-order": { "title": "Last order: {time}" }
  },
  "allergens": { "egg": "Egg", "milk": "Milk" },
  "pictograms": { "pork": "Contains pork" },
  "viewer": {
    "allergensLabel": "Allergens",
    "noAllergens": "No listed allergens selected",
    "disclaimer": "Allergen information is provided by the restaurant. ...",
    "askStaff": "If you have a food allergy, please tell our staff before ordering.",
    "machineNote": "Translations are fixed phrases and have not been reviewed by a native speaker.",
    "invalidData": "This menu link is broken or incomplete.",
    "price": "Price"
  }
}
```

規則:

- `signs` のキーは `data/signs.ts` の ID と一致する。`allergens` `pictograms` も同様
- プレースホルダは `{name}` 形式。同じ ID のプレースホルダ集合は全言語で一致する
- `body` の有無は全言語で一致する
- 作成画面の UI 文言（ボタン名など）は日本語のみ。辞書には入れず、コンポーネントに直接書く。多言語にするのは「掲示物」「アレルゲン・ピクトグラム名」「閲覧ページ」だけ
- `noAllergens` は「アレルゲンなし」と読める文にしない。「店舗が選択した表示対象アレルゲンはありません」の意味にする

型は `ja.json` から導出する（`type Dict = typeof ja`）。`t(lang, 'signs.no-shoes.title', vars)` 相当の関数は作らず、`dict[lang].signs[id]` を直接引いて `fill(text, vars)` に渡す単純な形にする。

## 5. 掲示物テンプレート一覧（46 種）

種別（`kind`）は枠とアイコンの色を決める: `prohibit`（赤・禁止）、`caution`（黄・注意）、`info`（青・案内）、`ok`（緑・できます）。

変数の型: `time`（`HH:MM`、全言語で同じ表記）、`number`（半角数字）、`text`（翻訳せずそのまま出す。Wi-Fi 名など）。

### A. 入店・マナー（8）

| ID | 日本語原文 | 種別 | 変数 |
|---|---|---|---|
| no-shoes | 土足厳禁（靴をお脱ぎください） | prohibit | |
| use-slippers | スリッパにお履き替えください | info | |
| no-smoking | 店内禁煙 | prohibit | |
| smoking-area | 喫煙所はこちら | info | |
| no-photo | 写真撮影禁止 | prohibit | |
| no-video | 動画撮影・ライブ配信はご遠慮ください | prohibit | |
| no-outside-food | 飲食物の持ち込みはご遠慮ください | prohibit | |
| no-pets | ペットの同伴はご遠慮ください | prohibit | |

### B. 支払い（8）

| ID | 日本語原文 | 種別 | 変数 |
|---|---|---|---|
| cash-only | お支払いは現金のみです | caution | |
| cards-ok | クレジットカードが使えます | ok | |
| emoney-ok | 電子マネー・QRコード決済が使えます | ok | |
| pay-at-register | お会計はレジでお願いします | info | |
| pay-at-table | お会計はテーブルでお願いします | info | |
| no-tipping | チップは不要です | info | |
| tax-free-no | 免税販売は行っていません | caution | |
| table-charge | お通し代（席料）としてお一人様{amount}円を頂きます | caution | amount:number |

### C. 注文・営業（12）

| ID | 日本語原文 | 種別 | 変数 |
|---|---|---|---|
| last-order | ラストオーダーは{time}です | info | time:time |
| open-hours | 営業時間 {open}〜{close} | info | open:time, close:time |
| closed-today | 本日は休業です | caution | |
| preparing | ただいま準備中です | caution | |
| full | ただいま満席です | caution | |
| reservation-only | 完全予約制です | caution | |
| one-order-each | お一人様一品以上のご注文をお願いします | caution | |
| ticket-first | 先に食券をお買い求めください | info | |
| queue-here | こちらに並んでお待ちください | info | |
| write-name | お名前を書いてお待ちください | info | |
| time-limit | お席は{minutes}分制です | caution | minutes:number |
| self-water | お水はセルフサービスです | info | |

### D. 設備・安全（7）

| ID | 日本語原文 | 種別 | 変数 |
|---|---|---|---|
| toilet | お手洗い | info | |
| flush-paper | トイレットペーパーは便器に流してください | info | |
| flush-paper-only | トイレットペーパー以外は流さないでください | prohibit | |
| staff-only | 関係者以外立入禁止 | prohibit | |
| wifi | 無料Wi-Fi　ネットワーク名: {ssid}　パスワード: {password} | info | ssid:text, password:text |
| mind-step | 段差にご注意ください | caution | |
| mind-head | 頭上にご注意ください | caution | |

### E. 宿・温泉（6）

| ID | 日本語原文 | 種別 | 変数 |
|---|---|---|---|
| check-in-out | チェックイン {in}／チェックアウト {out} | info | in:time, out:time |
| quiet-hours | {time}以降はお静かにお願いします | caution | time:time |
| wash-before-bath | 湯船に入る前に体を洗ってください | info | |
| no-towel-in-bath | タオルを湯船に入れないでください | prohibit | |
| no-tattoo | 入れ墨・タトゥーのある方の入浴はご遠慮いただいています | prohibit | |
| sort-trash | ゴミは分別して捨ててください | info | |

### F. 小売（5）

| ID | 日本語原文 | 種別 | 変数 |
|---|---|---|---|
| no-open-before-pay | お会計前に商品を開封しないでください | prohibit | |
| ask-fitting | ご試着の際はスタッフにお声がけください | info | |
| no-returns | 返品・交換はお受けできません | caution | |
| do-not-touch | 商品に手を触れないでください | prohibit | |
| no-bargaining | 値引き交渉はお受けできません | caution | |

`tax-free-no` はここではなく B に置いている（支払い時の案内のため）。

合計 8 + 8 + 12 + 7 + 6 + 5 = 46。

食に関する表示（「豚肉を使用しています」「アルコールを使用しています」「アレルギーのある方はスタッフへ」）は掲示物ではなく、メニューのピクトグラムと閲覧ページの定型文（`viewer.askStaff`）で扱う。

### 掲示物の訳文の書き方

- 短く、命令形は丁寧な形にする（英: "Please ..."、韓: "~해 주세요"、中: "请…"／"請…"）
- 繁体字は簡体字の機械的な変換にしない。語彙も台湾・香港で通じるものを選ぶ（例: 信用卡／刷卡、洗手間）
- 自信のない訳は無理に凝らず、平易な直訳にする。全訳文に「要ネイティブ確認」が付く前提

## 6. アレルゲン項目

### 一次情報（消費者庁）と確認日

確認日: **2026-11-30**

| 区分 | 品目数 | 品目 |
|---|---|---|
| 特定原材料（表示義務） | 9 | えび、カシューナッツ、かに、くるみ、小麦、そば、卵、乳、落花生（ピーナッツ） |
| 特定原材料に準ずるもの（表示推奨） | 20 | アーモンド、あわび、いか、いくら、オレンジ、キウイフルーツ、牛肉、ごま、さけ、さば、大豆、鶏肉、バナナ、ピスタチオ、豚肉、マカダミアナッツ、もも、やまいも、りんご、ゼラチン |

改正の経緯（消費者庁の「お知らせ」欄の記載）:

- 2026 年 4 月 1 日: 特定原材料としてカシューナッツを追加（事務連絡に「２年間の経過措置期間」と記載）。同じ事務連絡でピスタチオを特定原材料に準ずるものに追加
- 2024 年 3 月 28 日: 準ずるものにマカダミアナッツを追加、まつたけを削除
- 2023 年 3 月 9 日: 特定原材料としてくるみを追加
- 2019 年 9 月 19 日: 準ずるものにアーモンドを追加

出典（いずれも消費者庁。2026-11-30 に直接取得して本文を確認）:

- 食物アレルギー表示に関する情報（トップ、改正履歴）: https://www.caa.go.jp/policies/policy/food_labeling/food_sanitation/allergy/
- 「アレルギー表示とは」（特定原材料等の表、「令和８年４月時点」と記載。上の 9 品目・20 品目はこの表の表記）: https://www.caa.go.jp/policies/policy/food_labeling/food_sanitation/allergy/assets/food_labeling_cms204_260401_01.pdf
- 事務連絡「アレルゲンを含む食品に関する表示について」（令和 8 年 4 月 1 日）: https://www.caa.go.jp/policies/policy/food_labeling/food_sanitation/allergy/assets/food_labeling_cms204_260401_03.pdf

補足:

- 表の表記は「落花生」。アプリの日本語名は通じやすさのため「落花生（ピーナッツ）」とする
- 経過措置の具体的な期限日（カシューナッツ: 令和 10 年 3 月 31 日、ピスタチオ: 令和 12 年 3 月 31 日）は検索結果の抜粋でしか確認できていない。アプリには期限日を表示しない
- 同資料は「入っているかもしれない」といった可能性表示を認めていない。アプリにも「含むかもしれない」の選択肢は作らない（選ぶ／選ばないの 2 値のみ）
- アプリの出典欄には「確認日 2026-11-30」と上の 2 つ目の URL を表示する

制度上の位置づけ: 表示義務・推奨は容器包装された加工食品が対象で、外食・中食のメニューには表示義務がない。このアプリは店舗の自主的な情報提供を手伝う道具であり、その旨を作成画面に書く。

### ID と順序（`data/allergens.ts`）

**順序はビットマスクの桁に対応するので、一度決めたら変更・削除しない。追加は末尾のみ。**

```ts
export const ALLERGENS = [
  // 特定原材料（表示義務）— bit 0〜8
  { id: 'shrimp',    ja: 'えび',           tier: 'mandatory' },
  { id: 'cashew',    ja: 'カシューナッツ', tier: 'mandatory' },
  { id: 'crab',      ja: 'かに',           tier: 'mandatory' },
  { id: 'walnut',    ja: 'くるみ',         tier: 'mandatory' },
  { id: 'wheat',     ja: '小麦',           tier: 'mandatory' },
  { id: 'buckwheat', ja: 'そば',           tier: 'mandatory' },
  { id: 'egg',       ja: '卵',             tier: 'mandatory' },
  { id: 'milk',      ja: '乳',             tier: 'mandatory' },
  { id: 'peanut',    ja: '落花生（ピーナッツ）', tier: 'mandatory' },
  // 特定原材料に準ずるもの（表示推奨）— bit 9〜28
  { id: 'almond' }, { id: 'abalone' }, { id: 'squid' }, { id: 'salmon-roe' },
  { id: 'orange' }, { id: 'kiwi' }, { id: 'beef' }, { id: 'sesame' },
  { id: 'salmon' }, { id: 'mackerel' }, { id: 'soybean' }, { id: 'chicken' },
  { id: 'banana' }, { id: 'pistachio' }, { id: 'pork' }, { id: 'macadamia' },
  { id: 'peach' }, { id: 'yam' }, { id: 'apple' }, { id: 'gelatin' },
] as const; // 準ずるものは tier: 'recommended'
```

訳語の注意: 「乳」は英語で "Milk"、「そば」は "Buckwheat (soba)"、「やまいも」は "Yam (yamaimo)"、「いくら」は "Salmon roe"。中国語の「小麦」「大豆」などは簡体・繁体で字が違うものを取り違えない（例: 荞麦／蕎麥、虾／蝦、鸡蛋／雞蛋）。

### ピクトグラム（`data/pictograms.ts`、順序固定）

| bit | ID | 日本語 |
|---|---|---|
| 0 | pork | 豚肉を使用 |
| 1 | beef | 牛肉を使用 |
| 2 | alcohol | アルコールを使用 |
| 3 | seafood-stock | 魚介のだしを使用 |
| 4 | raw | 生ものを含む |
| 5 | spicy | 辛い |
| 6 | vegetarian | 肉・魚を使っていません |
| 7 | vegan | 動物性食材を使っていません |

- アレルゲンの `pork` `beef` とは別物として扱う（宗教・食習慣向けの表示とアレルギー表示は目的が違う）。連動させない
- 「ハラール」「コーシャ」は認証を連想させるので出さない
- `vegetarian` `vegan` は「ベジタリアン対応」と書かず、事実（使っていない食材）を書く
- アイコンは絵文字 + 種別の色枠で作る。画像素材は使わない

## 7. メニューデータの型と URL エンコード

### 作成画面の内部型（`lib/menu.ts`）

```ts
export interface MenuItem {
  ja: string;        // 料理名（日本語）必須、最大 40 文字
  romaji: string;    // ローマ字、任意、最大 60 文字
  en: string;        // 英語名（手入力）、任意、最大 60 文字
  price: number | null;  // 税込・円、整数、0〜999999。null は価格非表示
  allergens: string[];   // ALLERGENS の id
  pictograms: string[];  // PICTOGRAMS の id
}
export interface Menu {
  shop: string;      // 店名、最大 40 文字
  shopEn: string;    // 店名の英語・ローマ字表記、任意、最大 60 文字
  items: MenuItem[]; // 最大 40 品
}
```

`normalizeMenu(input: unknown): Menu | null` を用意する。文字列の trim と長さ切り詰め、未知の ID の除去、品数の上限適用、型が合わなければ `null`。URL から復元したデータは必ずこれを通す。

### 転送用の圧縮形式（`lib/codec.ts`）

キー名を省いた配列にする。

```ts
// v1 のワイヤ形式
type WireV1 = [
  1,                 // 形式バージョン
  string,            // shop
  string,            // shopEn
  Array<[
    string,          // ja
    string,          // romaji
    string,          // en
    number,          // price（null は -1）
    number,          // アレルゲンのビットマスク（29 bit、符号なしで扱う）
    number,          // ピクトグラムのビットマスク（8 bit）
  ]>
];
```

- ビットマスク: `mask = ids.reduce((m, id) => m + 2 ** indexOf(id), 0)`。ビット演算子（`|` `<<`）は 32bit 符号付きになるので使わず、`2 ** n` と `Math.floor(mask / 2 ** n) % 2` で扱う
- `encodeMenu(menu): string` = `LZString.compressToEncodedURIComponent(JSON.stringify(wire))`
- `decodeMenu(payload): { ok: true, menu } | { ok: false, reason: 'empty' | 'corrupt' | 'version' | 'invalid' }`
  - 解凍結果が `null`／空、`JSON.parse` 失敗 → `corrupt`
  - 先頭が 1 以外 → `version`
  - `normalizeMenu` が `null` → `invalid`
  - 例外は外に投げない

### URL の形

```
<origin><path>#m=<payload>            閲覧ページ
<origin><path>#m=<payload>&l=en       言語を指定した閲覧ページ
<origin><path>#/signs  #/menu  #/      作成画面
```

`buildShareUrl(menu, baseUrl)` は `baseUrl`（既定は `location.origin + location.pathname`）に `#m=` を付けて返す。フラグメントはサーバーに送られないので、メニュー内容は外部に出ない。

### URL 長の上限と対策（`lib/shareUrl.ts`、閾値は `config.ts`）

`classifyUrlLength(len)`:

| URL 全体の文字数 | 判定 | 画面の挙動 |
|---|---|---|
| 〜1,200 | `ok` | QR を表示。誤り訂正レベル M |
| 1,201〜2,000 | `warn` | QR を表示（誤り訂正レベル L）。「QR が細かくなります。3cm 角より大きく印刷し、印刷後に必ず読み取りを確認してください」と表示 |
| 2,001〜 | `too-long` | QR を出さない。「品数を減らすか、料理とドリンクなど複数のメニューに分けてください」と表示。現在の文字数と上限を出す |

根拠: QR は理論上 2,953 バイト（バージョン 40・レベル L）まで入るが、紙に小さく印刷してスマホで読むには高バージョンは実用的でない。2,000 文字はおおむねバージョン 30 前後で、A4 に 5cm 角で刷れば読める範囲とみなす。

目安: 日本語は lz-string でも 1 文字あたり URL 2〜3 文字になる。1 品あたり 40〜70 文字、20 品で 1,000〜1,400 文字程度と見込む。**実測はステップ 5 のテストで出し、見込みと大きく違えば閾値と品数上限を調整して README に書く。**

そのほかの対策:

- 作成画面に現在の URL 文字数と判定を常時表示する
- 品数は 40 品で入力を止める
- QR の余白（quiet zone）は 4 モジュール確保し、印刷時は最小 30mm 角（`warn` のときは 50mm 角）

## 8. 画面一覧

単一ページ。`main.tsx` が `parseHash` の結果で分岐する。

### 8.1 作成画面（`#/`、`#/signs`、`#/menu`）

共通ヘッダー: サービス名、タブ（掲示物／メニュー）、事前登録ボタン。共通フッター: 免責、出典（消費者庁 URL と確認日）、「翻訳は定型文で、ネイティブ未確認」の注意。

**掲示物タブ（`SignMaker`）**

- 左: カテゴリ別のテンプレート一覧（日本語原文で表示、絞り込み検索 1 つ）
- 右: 設定とプレビュー
  - 変数入力（テンプレートに変数があるときだけ）
  - 表示言語のチェック（日本語は常に表示。他 4 言語は既定で全部オン）
  - 用紙サイズ A4／A5、向き 縦／横
  - プレビュー（`SignSheet`）: 種別アイコン、日本語を最大、続いて各言語。各訳文の脇に小さく「要ネイティブ確認」は**画面のみ**表示し、印刷物には出さない（印刷物の隅には小さく「定型訳」を入れない。店頭の掲示として使える見た目を優先）
  - 「印刷する」ボタン → `window.print()`

**メニュータブ（`MenuEditor`）**

- 店名、店名の英語表記
- 品目の行: 日本語名、ローマ字（「かなから自動入力」ボタン。漢字が混じる場合は空のまま手入力）、英語名、価格、アレルゲン（義務 9 品目を先に、推奨 20 品目は折りたたみ）、ピクトグラム
- 行の追加・削除・上下移動
- アレルゲン欄の直上に免責を常時表示（8.4）
- `QrPanel`: URL 文字数と判定、QR（SVG）、「閲覧ページを開く」リンク、URL コピー
- 「メニューを印刷する」: 用紙サイズ選択 → `MenuSheet` を印刷
- 入力は 300ms デバウンスで `localStorage` に保存。再訪時に復元。「すべて消す」ボタンあり（確認つき）

**事前登録（`PreRegister`）**

- ヘッダーのボタンと、ページ下部の料金欄の両方から開く
- 料金欄の表示（`config.ts` の値）:
  - 無料: 今使える機能すべて
  - ライト 月額 980 円（税込）: 店舗ロゴ入り、メニューの保存と更新しても変わらない QR
  - スタンダード 月額 1,980 円（税込）: ライトの内容 + 対応言語の追加、ネイティブ確認済みの訳文
- 各有料プランに「事前登録する（決済はありません）」ボタン
- 押すとダイアログ: 「このプランは準備中です。事前登録しても料金は発生しません。提供開始時にお知らせします」
  - `config.PREREGISTER_URL` が設定されていれば、その URL（外部フォームを想定）を `?plan=light` 付きで新しいタブで開くリンクを出す
  - 空なら「受付フォームは準備中です」とだけ表示する（今夜の既定値は空）
- メールアドレス等の個人情報はアプリ内で集めない・保存しない

### 8.2 印刷（`print.css`）

- 印刷時は `.print-target` 以外をすべて非表示にする。作成画面の UI は印刷しない
- 用紙サイズは `<style id="page-size">` の中身を `@page { size: A4 portrait; margin: 12mm; }` のように差し替えて切り替える（A4／A5 × 縦／横）
- 掲示物: 1 枚に収める。文字サイズは `clamp()` と行数に応じたクラス（言語数 1〜5）で調整する。長い訳文は `overflow-wrap: anywhere`、韓国語は `word-break: keep-all`
- メニュー: 店名、品目表（日本語名・ローマ字・英語名・価格・アレルゲン・ピクトグラム）、QR、免責。品目の行は `break-inside: avoid`。複数ページになってよい
- 印刷メニューのアレルゲン表記は日本語 + 英語の 2 言語（紙面の都合）。他言語は QR の閲覧ページに任せる
- 色は印刷で消えても意味が通るようにする（禁止は斜線つき、背景色に頼らない）。`print-color-adjust: exact` を指定

### 8.3 閲覧ページ（`#m=...`）

- `decodeMenu` に成功: 店名、言語切り替え（5 言語のボタン。自言語名で表示）、品目一覧、免責
  - 初期言語: `&l=` → `navigator.languages` の先頭一致（`zh-TW` `zh-HK` `zh-Hant*` は `zh-Hant`、その他の `zh*` は `zh-Hans`）→ `en`
  - 品目: 日本語名は常に表示。選択言語が `en` なら英語名を主、他言語ではローマ字と英語名を補助として表示（料理名は翻訳しない。辞書にないため）
  - アレルゲンとピクトグラムは選択言語の辞書で表示。義務品目と推奨品目は区別せず、アレルゲンとして並べる
  - 上部に `viewer.askStaff`、下部に `viewer.disclaimer` と `viewer.machineNote`
  - 言語を切り替えたら `<html lang>` も変える
- 失敗: `viewer.invalidData` を 5 言語すべてで表示。作成画面へのリンクは出さない（客が見るページのため）
- スマホ幅（360px）を基準にレイアウトする。作成画面のヘッダーや事前登録ボタンは出さない
- 表示は Preact のテキストノードだけで行い、`dangerouslySetInnerHTML` を使わない（URL 由来の文字列を HTML として解釈しない）

### 8.4 免責・出典の文言（日本語の基準文）

- アレルゲン免責（作成画面・印刷メニュー・閲覧ページ）:
  「アレルゲン表示は店舗が入力した情報です。内容の最終確認は店舗の責任で行ってください。調理場では他の食材と同じ器具を使うため、微量の混入（コンタミネーション）を完全には防げません。」
- 閲覧ページ向け（各言語に訳す）:
  「アレルゲン情報は店舗が入力したものです。食物アレルギーのある方は、注文の前に必ずスタッフにお伝えください。同じ調理場で他の食材を扱うため、微量の混入の可能性があります。」
- 翻訳の注意: 「翻訳はあらかじめ用意した定型文で、ネイティブスピーカーによる確認は済んでいません。」
- 出典: 「アレルゲンの品目は消費者庁の食物アレルギー表示（特定原材料 9 品目、特定原材料に準ずるもの 20 品目）に基づきます。確認日 2026-11-30」+ URL
- 制度の注意: 「外食のメニューにアレルゲン表示の義務はありません。このツールは店舗の自主的な情報提供を補助するもので、表示内容の正しさを保証しません。」

### 8.5 配色（和風）と配色トークン

方針: 生成りの地に墨の文字、朱を主役、藍を脇役にする。訪日客に日本らしさが伝わることを狙うが、掲示物の読みやすさを優先する。他アプリ（紺＋白、ピンク紫、ダーク＋ネオン、ティール＋オレンジ）と被らないよう、**主色は朱、地色は生成り**とし、藍は面積の小さい脇役に限る（ヘッダーやボタンを藍で塗らない）。

`styles/base.css` の `:root` に定義し、色の直書きはしない。

| トークン | 値 | 和名 | 用途 |
|---|---|---|---|
| `--color-bg` | `#F7F3E8` | 生成り | 画面の地色 |
| `--color-surface` | `#FFFDF7` | 白練 | カード・入力欄・印刷プレビューの紙 |
| `--color-ink` | `#2B2B2B` | 墨 | 本文 |
| `--color-ink-soft` | `#5E5A52` | 鈍色 | 補足文・注記 |
| `--color-line` | `#D9D0BC` | 砂色 | 罫線・枠 |
| `--color-primary` | `#C8371F` | 朱 | 主ボタン、選択中のタブ、見出しの飾り |
| `--color-primary-ink` | `#FFFDF7` | | 朱の上の文字 |
| `--color-primary-soft` | `#F6DDD5` | 薄朱 | 選択中の行、事前登録欄の地 |
| `--color-accent` | `#1F3A5F` | 藍 | リンク、副ボタンの枠と文字 |
| `--sign-prohibit` | `#B7282E` | 茜 | 掲示物: 禁止 |
| `--sign-caution` | `#E6A600` | 山吹 | 掲示物: 注意（文字は墨で載せる） |
| `--sign-info` | `#1F3A5F` | 藍 | 掲示物: 案内 |
| `--sign-ok` | `#2F6B4F` | 松葉 | 掲示物: できます |
| `--color-danger` | `#B7282E` | 茜 | エラー、URL 長 `too-long` |
| `--color-warn` | `#8A6100` | 黄土 | URL 長 `warn` の文字 |

規則:

- 文字と地のコントラスト比は 4.5:1 以上（山吹は地色・帯としてのみ使い、山吹の文字は置かない）
- 掲示物の紙面は白地（`--color-surface`）に墨の文字。和柄の背景や筆文字フォントは使わない。和の表現は、種別の色帯と、角に入れる細い二重罫だけにする
- 閲覧ページも同じトークンを使う。スマホで読むので地は生成り、アレルゲンのチップは薄朱の地に墨の文字
- 印刷で色が出なくても意味が通ること（8.2 と同じ）
- ダークモードは作らない

## 9. 受け入れ条件

1. `cd apps/inbound-signs && npm ci && npm run typecheck && npm test && npm run build` がすべて成功する
2. `git diff --stat origin/main...HEAD` に `apps/inbound-signs/` の外のファイルが出ない
3. 掲示物 46 種すべてが 5 言語で表示でき、変数つきテンプレートは入力値が全言語に反映される
4. 掲示物を A4／A5、縦／横で印刷プレビューしたとき 1 枚に収まり、作成画面の UI が写らない（Chromium で確認）
5. メニューに 3 品入力 → QR が出る → 「閲覧ページを開く」で同じ内容が表示される
6. 閲覧ページで 5 言語を切り替えると、アレルゲン名・ピクトグラム名・免責文が切り替わる
7. アレルゲン 29 品目（義務 9・推奨 20）が選択でき、義務と推奨が区別して表示される
8. URL が 2,000 文字を超えると QR が出ず、対策の案内が出る
9. 壊れた `#m=` では落ちずに、エラー文が表示される
10. アレルゲン免責が作成画面・印刷メニュー・閲覧ページの 3 か所にある。出典 URL と確認日が作成画面にある
11. 訳文が未確認であることが作成画面と閲覧ページに表示される
12. 料金（980 円・1,980 円）と「事前登録する（決済はありません）」ボタンがあり、押しても決済や送信が起きない
13. ページを再読み込みしても入力中のメニューが残る
14. 外部への通信がない（フォント・解析・API を読み込まない。ビルド成果物だけで動く）
15. 配色が 8.5 のトークンだけで構成され、朱と生成りが主体になっている

## 10. テストケース（Vitest）

**dict.test.ts**
- 5 言語の JSON でキーの集合（ネストを含む）が一致する
- `signs` のキー集合が `data/signs.ts` の ID 集合と一致し、46 件である
- `allergens` `pictograms` のキー集合がそれぞれのデータと一致する
- 空文字の値がない
- 同じ ID の `title` `body` に含まれるプレースホルダ集合が全言語で一致し、`data/signs.ts` の変数定義とも一致する
- `body` の有無が全言語で一致する
- `zh-Hans` と `zh-Hant` の `signs` が全件同一文字列ではない（コピーしただけを検出。一致が全体の 5 割を超えたら失敗）
- `meta.reviewed` は `ja` だけ `true`

**allergens.test.ts**
- 全 29 件、`mandatory` 9 件、`recommended` 20 件
- ID に重複がない
- 義務 9 品目の日本語名が「えび、カシューナッツ、かに、くるみ、小麦、そば、卵、乳、落花生（ピーナッツ）」と一致する
- 先頭 9 件が `mandatory`（順序の固定を守るためのスナップショット: ID 配列全体を文字列で比較）
- ピクトグラム 8 件の ID 配列もスナップショットで固定

**codec.test.ts**
- 空メニュー（店名のみ、0 品）の往復
- 3 品の往復で全フィールドが一致
- 価格 `null` の往復、価格 0 の往復
- アレルゲン全 29 件を選んだ品目の往復（ビット 28 まで欠けない）
- アレルゲンなしの往復
- 絵文字・全角記号・`#` `&` `=` `%` を含む料理名の往復
- 出力が `[A-Za-z0-9+\-$]*` だけで構成される
- `decodeMenu('')` → `empty`、`decodeMenu('!!!')` → `corrupt`、有効な圧縮だが JSON でない → `corrupt`
- バージョン 2 のデータ → `version`
- 品目が配列でない、要素数が足りない → `invalid`
- 未知ビットが立ったマスク（例 `2 ** 40`）は無視して復元できる
- 41 品以上のデータは 40 品に切り詰められる
- `decodeMenu` はどの入力でも例外を投げない（ランダムな文字列 200 件）

**shareUrl.test.ts**
- 1,200 → `ok`、1,201 → `warn`、2,000 → `warn`、2,001 → `too-long`
- `buildShareUrl` の結果が `base + '#m='` で始まり、`parseHash` → `decodeMenu` で元に戻る
- 実測: 日本語名 8 文字・ローマ字 15 文字・英語名 20 文字・アレルゲン 3 件の品目を 10／20／30／40 品並べたときの URL 長を `console.info` に出し、20 品が `too-long` にならないことを確認する

**menu.test.ts**
- `normalizeMenu` が前後の空白を除き、上限を超える文字列を切り詰める
- 未知のアレルゲン ID・ピクトグラム ID を除く。重複 ID を 1 つにする
- 価格が負・小数・`NaN`・文字列のとき `null` になる
- オブジェクトでない入力は `null`

**romaji.test.ts**
- `らーめん` → `ramen`、`ラーメン` → `ramen`（長音は母音を重ねず省く）
- `てんぷら` → `tempura`（b/m/p の前の「ん」は m）
- `しょうゆ` → `shoyu`、`きゃべつ` → `kyabetsu`、`まっちゃ` → `matcha`、`かっぱ` → `kappa`
- `ぎょうざ` → `gyoza`、`おちゃづけ` → `ochazuke`
- 漢字を含む入力（`醤油ラーメン`）は `null` を返す（中途半端に変換しない）
- 空文字 → `''`

**template.test.ts**
- `fill('ラストオーダーは{time}です', {time:'21:30'})` が置換される
- 未指定の変数は `＿＿` を埋める（印刷後に手書きできるように）
- 変数値に `{` `}` が入っても再帰的に置換しない

**router.test.ts**
- `''` `'#'` `'#/'` → 作成（掲示物タブ）
- `'#/menu'` → 作成（メニュータブ）
- `'#m=abc'` → 閲覧、payload `abc`、言語未指定
- `'#m=abc&l=ko'` → 言語 `ko`。`'#m=abc&l=xx'` → 言語未指定
- 初期言語の決定: `['zh-TW']` → `zh-Hant`、`['zh-CN']` → `zh-Hans`、`['fr-FR','en-US']` → `en`、`['ko-KR']` → `ko`、`[]` → `en`

## 11. 実装順序

各ステップの終わりに `npm run typecheck && npm test` を通し、1 ステップ 1 コミットにする。

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | 雛形: `package.json`、`tsconfig.json`、`vite.config.ts`、`index.html`、`.gitignore`、空の `App` | `npm run dev` で空ページ、`npm run build` 成功、`npm test` がテスト 0 件で成功（`passWithNoTests`） |
| 2 | `data/allergens.ts` `data/pictograms.ts` とテスト | allergens.test.ts 合格 |
| 3 | `data/signs.ts`（46 件のカタログ）と `ja.json` | dict.test.ts のうち ja に関する項目が合格 |
| 4 | `en` `zh-Hans` `zh-Hant` `ko` の JSON、`template.ts` | dict.test.ts・template.test.ts 全合格 |
| 5 | `lib/menu.ts` `lib/codec.ts` `lib/shareUrl.ts` `router.ts` とテスト | 該当テスト全合格。URL 長の実測値を確認し、必要なら閾値を調整 |
| 6 | `lib/romaji.ts` とテスト | romaji.test.ts 合格 |
| 7 | 掲示物タブ（`SignMaker` `SignSheet`）と `print.css` | 受け入れ条件 3・4 を手元の Chromium で確認 |
| 8 | メニュータブ（`MenuEditor` `QrPanel`）と `storage.ts` | 受け入れ条件 5（QR 表示まで）・7・8・13 |
| 9 | 閲覧ページ（`Viewer`） | 受け入れ条件 5・6・9 |
| 10 | メニュー印刷（`MenuSheet`） | 印刷プレビューに QR と免責が出る |
| 11 | 免責・出典・要ネイティブ確認の表示、事前登録（`PreRegister`） | 受け入れ条件 10・11・12 |
| 12 | `README.md`、全体確認 | 受け入れ条件 1〜15 をすべて確認。Playwright（プリインストール済み、`require('playwright')`）で作成→QR の URL→閲覧の一連と、`page.pdf()` による A4／A5 の出力を 1 回流して目視する。確認用スクリプトはコミットしない |

時間が足りないときに削る順: ステップ 6（ローマ字の自動入力。手入力だけにする）→ 掲示物の絞り込み検索 → メニュー行の上下移動。テンプレート数は 30 を下回らせない。ステップ 5・9・11 は削らない。

## 12. リスクと割り切り

| リスク | 対応・割り切り |
|---|---|
| 訳文の品質（ネイティブ未確認） | 全言語 `reviewed: false` とし、作成画面と閲覧ページに明記。訳は平易な直訳に寄せる。公開前にネイティブ確認が必要だと README に書く |
| アレルゲン表示の誤りによる健康被害 | 入力は店舗、最終確認は店舗の責任と 3 か所で明示。混入の可能性も書く。「アレルゲンなし」「安全」と読める表現を使わない。「特定原材料不使用」のような保証表現も出さない |
| 制度改正で品目が変わる | 確認日を画面に出す。順序固定・末尾追加の規則により、古い QR は壊れない。削除された品目も ID は残し、`deprecated` フラグで選択肢から隠す方針（今夜は未実装） |
| URL が長くなり QR が読めない | 文字数の常時表示、3 段階の判定、40 品上限、分割の案内。印刷後の読み取り確認を促す |
| QR を刷った後にメニューを変えると QR も変わる | 仕様上の制約として作成画面に明記（「メニューを変更したら QR も印刷し直してください」）。変わらない QR は有料プランの訴求点にする |
| フラグメントは誰でも書き換えられる（偽のメニューを作れる） | サーバーがない以上防げない。閲覧ページは入力を検証し、テキストとしてのみ描画する。店の公式情報を保証するものではないと割り切る |
| 料理名は翻訳されない | 英語名は手入力、他言語はローマ字と英語名で補う。仕様どおり（自由文の機械翻訳は作らない） |
| 事前登録のクリック数を測れない | 解析を入れないため今夜は計測不可。`PREREGISTER_URL` に外部フォームを設定すればフォームの回答数で測れる。デプロイ時に利用者が設定する項目として README に書く |
| 印刷結果のブラウザ差 | Chromium でのみ確認。Safari・Firefox は未確認と README に書く |
| 絵文字アイコンの見た目が OS で違う | 割り切る。意味は必ず文字でも伝える |
| `localStorage` が使えない環境 | `storage.ts` で例外を握り、保存なしで動かす |
| 借りているリポジトリへの影響 | `apps/inbound-signs/` の外を変更しない。`node_modules` と `dist` はアプリ内の `.gitignore` で除外。ルートの CI・依存に追加しない |
