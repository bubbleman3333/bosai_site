# Atena（あてな）— 宛名ラベル・封筒・はがき・名刺の印刷

住所録から、A4 の宛名ラベル、封筒（長形3号・長形4号・角形2号・洋形）、はがきの宛名面、名刺（A4 10 面）を作って、ブラウザの印刷で印刷・PDF 保存する無料の Web ツール。
紙面はすべて mm で組み、印刷の @page も用紙の大きさに合わせる（rireki と同じ方式）。入力した住所録は外部に送信しない（郵便番号からの住所検索もしない）。

- 公開先: https://bubbleman3333.github.io/bosai_site/atena/
- 構成: Vite + TypeScript + Preact、用途別ランディングの静的生成、FAQ・HowTo・パンくずの構造化データ、`src/retention/`（全アプリ共通）、`src/otherTools.ts`、Service Worker、CLS 対策

![](docs/screenshot-label.png)

## 機能

- **住所録**: 手入力（氏名・ふりがな・敬称・連名・会社名・部署・役職・郵便番号・住所 1／2・グループ・メモ）、CSV の取り込み（UTF-8・BOM 付き・Shift_JIS・EUC-JP・UTF-16 を自動判定、区切りも自動）、Excel からの貼り付け（タブ区切り）、見出しからの列の自動対応づけと選び直し（姓＋名、都道府県＋市区町村＋番地はつなげる）、郵便番号の書式チェックと 123-4567 へのそろえ、敬称の注意（御中と氏名の重ねづけ・二重敬称・殿）、検索・グループ・ふりがな順、印刷する人の選択、JSON（控え・復元）と CSV（Excel 用 BOM 付き）の書き出し、住所録の一覧の印刷。端末の localStorage に自動保存
- **宛名ラベル**: A4 の 8・10・12（余白あり／なし）・18・21・24（余白あり／なし）・44 面のプリセット（メーカー名・型番は書かない）、列・段・1 面の寸法・余白・間隔を mm で編集（はみ出しの警告）、開始位置（使いかけのシート。プレビューの面を押しても選べる）、縦書き・横書き、文字の自動縮小（氏名は余裕があれば大きく、縦書きで長い住所は番地の前で 2 行に）、1 人あたりの枚数、差出人ラベル、位置の補正と枠線の印刷
- **封筒・はがき**: はがき・長形3号・長形4号・洋形2号・洋形4号・角形2号。縦書き（番地を漢数字〈一二三／十二〉・縦中横・全角数字に、ハイフンは「ー」、英字は全角）、「1-2-3」→「1丁目2番3号」、郵便番号枠の位置（はがきの規格の目安を右端からの距離で各封筒に）と枠の印刷、連名の名の頭と敬称の位置そろえ、会社宛ての御中／役職＋氏名、はがき表の差出人と差出人の郵便番号枠、封筒の裏（差出人）、全体と郵便番号枠のずれ補正、テスト印刷（目盛り・十字・枠）
- **名刺**: 91×55mm を A4 10 面（上 11mm・左 14mm）に。テンプレート 5 種（スタンダード・帯・ライン・センター・縦書き）、色・書体、ロゴ画像（端末の中で長い辺 600px に縮小）、QR コード（vCard の連絡先か URL。qrin と同じ qrcode-generator で端末の中で生成）、裏面（英語表記・大きな QR・メッセージ）、両面印刷（長辺／短辺とじに合わせて裏の並びを入れかえ、表裏交互・表だけ・裏だけ）、開始位置・枚数・表裏別の補正
- **便利機能**: 印刷・PDF 保存（Ctrl + P も紙面だけを印刷）、プレビューの拡大縮小とページ送り、元に戻す／やり直す（100 回）、キーボード操作（? で一覧）、ダークモード（画面だけ。紙面はいつも白）、スマホでの住所録の編集
- **収益化の差し込み口**: `AdSlot`（既定オフ。印刷には出さない）

## 用途別ランディング（18 ページ。ビルド時に静的生成）

| path | name | 初期表示 |
| --- | --- | --- |
| `/label/` | 宛名ラベルの印刷 | `label:12` |
| `/label-12men/` | ラベル 12 面の印刷 | `label:12` |
| `/label-24men/` | ラベル 24 面の印刷 | `label:24` |
| `/label-44men/` | ラベル 44 面（小さなラベル） | `label:44` |
| `/fuutou/` | 封筒の宛名印刷 | `envelope:naga3` |
| `/nagagata3/` | 長形3号封筒の宛名印刷 | `envelope:naga3` |
| `/nagagata4/` | 長形4号封筒の宛名印刷 | `envelope:naga4` |
| `/kakugata2/` | 角形2号封筒の宛名印刷 | `envelope:kaku2` |
| `/yougata/` | 洋形封筒の宛名印刷 | `envelope:you2` |
| `/hagaki-atena/` | はがきの宛名印刷 | `envelope:hagaki` |
| `/tategaki/` | 縦書きの宛名（漢数字・縦中横） | `envelope:tate` |
| `/meishi/` | 名刺の作成と印刷 | `card` |
| `/sashidashi/` | 差出人ラベル・差出人の印刷 | `label:sender` |
| `/csv/` | CSV から宛名印刷 | `list:import` |
| `/excel/` | Excel の住所録からラベル印刷 | `list:import` |
| `/jushoroku/` | 住所録の作成と管理 | `list` |
| `/keishou/` | 宛名の敬称の使い分け | `list:keishou` |
| `/rengo/` | 連名の宛名の書き方と印刷 | `list:rengo` |

各ページ: title・description・canonical・OGP、説明・使い方・FAQ（FAQPage）・HowTo・パンくず（BreadcrumbList）、用途別リンク、ほかの無料ツール。sitemap.xml・robots.txt も出力。

## 開発

```bash
npm ci
npm run dev        # 開発サーバー
npm run verify     # 型チェック + 単体テスト + ビルド + E2E
npm run gen:assets # OGP 画像・アイコン（public/）を作り直す
```

### ビルドの環境変数

| 変数 | 説明 |
| --- | --- |
| `VITE_SITE_URL` | 公開 URL（既定 `https://bubbleman3333.github.io/bosai_site/atena/`）。canonical・OGP・sitemap に使う |
| `VITE_BASE` | 配信のパス（既定は `VITE_SITE_URL` のパス） |
| `VITE_CONTACT_EMAIL` | お問い合わせ先。ソースには書かない。未設定なら「準備中／【連絡先】」 |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（既定 `/bosai_site/`） |
| `VITE_NOINDEX` | `true` で noindex・robots.txt で全拒否（検証用） |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 広告枠（既定オフ。3 つそろったときだけ読み込む。印刷には出さない） |

### テスト

- 単体（Vitest・48 件）: CSV の解析（引用符・改行・区切りの推定・往復）、文字コードの判定（UTF-8・BOM・Shift_JIS・UTF-16）、列の対応づけ（見出しの推定・見出しの有無・姓名と住所の連結・敬称の取り出し・連名の区切り）、CSV／JSON の書き出しと読み直し、ラベルの面の座標（mm。12 面・全プリセットが A4 に収まる・はみ出し）、開始位置とページ分け、名刺 10 面と両面の裏の並び、郵便番号枠の位置、漢数字・縦中横・丁目番号、自動縮小（行の長さ・行数・縦書き・氏名の拡大）、敬称・連名・会社宛ての組み立て、郵便番号の書式、QR（モジュール数・vCard）、元に戻す
- E2E（Playwright・モバイル幅＋デスクトップ・55 件）: Shift_JIS の CSV の取り込み → 列の対応 → ラベル 12 面の印刷レイアウト（A4 の寸法と各面の mm 位置、PDF の MediaBox）、開始位置・差出人ラベル・寸法のはみ出し、長形3号の縦書き（漢数字・縦中横・郵便番号枠の位置・補正・裏の差出人・テスト印刷）、はがき（差出人の枠・横書き）、名刺 10 面（91×55mm・QR・両面の裏の並び）、保存と復元（再読み込み・JSON・CSV・元に戻す）、Excel の貼り付け、広告なし・ダークでも紙面は白、キーボード、スマホの横はみ出しなし、外部への通信 0 件、各ランディング（JS なしの SEO・初期タブ）、sitemap・robots・規約、CLS（< 0.05）、axe（ライト・ダーク）、ほかの無料ツール、retention
- この実行環境には明朝体が無いため、明朝の指定は日本語のゴシックにフォールバックする（`FONT_STACK`）

## 使っているライブラリ（同梱。外部 CDN は使わない）

| ライブラリ | 用途 | ライセンス |
| --- | --- | --- |
| [preact](https://github.com/preactjs/preact) 11 | 画面 | MIT |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 | 名刺の QR コード | MIT |

## スクリーンショット

| 住所録 | 長形3号 | はがき |
| --- | --- | --- |
| ![](docs/screenshot-list.png) | ![](docs/screenshot-envelope.png) | ![](docs/screenshot-hagaki.png) |

| 名刺 | ダーク | スマホ |
| --- | --- | --- |
| ![](docs/screenshot-card.png) | ![](docs/screenshot-dark.png) | ![](docs/screenshot-mobile.png) |

## 未対応・今後

- 郵便番号からの住所検索（外部通信をしない方針のため作らない）
- .xlsx の直接読み込み（CSV か貼り付けで対応）
- 郵便番号枠の位置は規格の目安。封筒の製品ごとの違いは補正で合わせる
- 往復はがき・レターパックなどの専用レイアウト、宛名の差し込み文面（案内状の本文）
