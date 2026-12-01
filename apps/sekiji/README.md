# Sekiji（せきじ）— 席次表・座席表・招待客リストの作成と印刷

公開先: https://bubbleman3333.github.io/bosai_site/sekiji/

結婚式の招待客リスト（CSV 取り込み・人数の集計）から、席を自動で決めてドラッグで手直しし、席次表（A3・A4 の二つ折り）・座席表・席札・エスコートカード・受付名簿を印刷するツール。入力はすべて端末内で処理し、外部に送信しません。スクリーンショットの名前はすべて架空です。

![招待客](docs/screenshot-guests.png) ![席の配置](docs/screenshot-seating.png) ![印刷](docs/screenshot-print.png)

![A3 二つ折りの内側](docs/print-a3-inside.png)

## 機能
- **招待客リスト**: 新郎側／新婦側、グループ、肩書き（書き方の例つき・入力候補）、敬称、出欠、格（肩書きから自動で推定）、大人・子ども・幼児、アレルギー、引出物の区分、メモ、一緒にしない人。人数・引出物の集計。CSV の読み込み（Shift_JIS／UTF-8 を自動判定、見出しの言い換え、表計算ソフトからの貼り付け）と書き出し（BOM 付き UTF-8・式の無害化）
- **席の配置**: 円卓・長テーブル・くし形・コの字・教室型・会議室、卓の数・1 卓の人数・横の並び、高砂、卓名（A・B…／番号／花の名前／自由）。席の過不足と「〇 卓にする」
- **自動配置（シード付き）**: グループをまとめる、新郎側（向かって左）・新婦側（右）を分ける、上座から格の順、一緒にしない組み合わせ、固定した人を残して再配置。同じシードなら同じ結果
- **手直し**: ドラッグ（パソコン）、名前を選んでから席を押す（スマホ・キーボード）、入れ替え、席から外す、固定、卓の中を格の順に並べ直す。一緒にしない・反対側・欠席・未着席の確認。図と卓ごとの一覧の 2 つの表示
- **印刷**: 席次表（A3 二つ折り＝開いて 420×297mm／A4 二つ折り＝297×210mm／A3・A4 1 枚。表紙・あいさつ文の例・プロフィール欄・折り目の印）、座席表（A4 横・縦、A3 横）、席札（二つ折り 91×55mm・A4 4 面、90×45mm・6 面、名刺サイズ 10 面）、エスコートカード（五十音順）、受付名簿（五十音順の行見出し・テーブル順）。縦書き／横書き、位置の補正（mm）
- **デザイン**: 独自のテンプレート 11 種（和 4・洋 3・シンプル 2・白黒 2）、差し色、文字の大きさ。長い肩書き・名前は枠に合わせて自動で縮小（必要なら 2 行）
- **便利機能**: 複数のイベント、元に戻す・やり直す（Ctrl+Z／Ctrl+Y）、JSON バックアップと復元、PDF 保存、ダークモード（画面のみ・紙はいつも白）、キーボード（1〜4・/・Esc）、PWA、`src/retention/`（全アプリ共通）
- 広告枠は既定オフ。印刷物には出ない

## コマンド
```
npm ci
npm run dev
npm run build        # dist/ に 17 のランディング・sitemap.xml・robots.txt
npm test             # 単体テスト（vitest）
npm run e2e          # Playwright（ビルドして /bosai_site/sekiji/ で配信）
npm run gen:assets   # og.png・アイコン
```

## 環境変数（ビルド時）
| 変数 | 内容 |
| --- | --- |
| `VITE_SITE_URL` | 公開 URL（既定 https://bubbleman3333.github.io/bosai_site/sekiji/） |
| `VITE_CONTACT_EMAIL` | お問い合わせのメール（ソースには書かない） |
| `VITE_BASE` | base パス（既定は公開 URL のパス） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（既定 /bosai_site/） |
| `VITE_NOINDEX` | `true` で noindex |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 広告枠（既定オフ・印刷には出ない） |

## ランディング
`/`（トップ）、`sekijihyou/`、`sekijihyou-template/`、`tezukuri/`、`katagaki/`、`kamiza/`、`entaku/`、`takasago/`、`sekifuda/`、`escort-card/`、`shoutai-list/`、`zaseki-hyou/`、`enkai/`、`kaigi/`、`uketsuke-meibo/`、`nijikai/`、`aisatsu-bun/`、`profile/`（各ページに説明・使い方・FAQ（構造化データ）・パンくず・canonical・OGP）

上座・下座、肩書きの書き方は一般的な一例です。会場・地域・家や会社の慣習で違います。運営者名は【運営者名】のまま（公開前に確定）。
