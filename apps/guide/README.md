# Dougubako ガイド（使い方・お役立ち記事）

「消費税 計算方法 端数」「PDF 結合 スマホ」「和暦 早見表 令和」のような「やり方・調べもの」の検索に答える記事のサイトです。
記事の中から、該当する無料ツール（`apps/<名前>/`、公開先 `/bosai_site/<名前>/`）へ誘導します。

- 公開先: `https://bubbleman3333.github.io/bosai_site/guide/`
- 記事は Markdown（`content/articles/<slug>.md`）。書き方は [CONTENT_GUIDE.md](CONTENT_GUIDE.md)
- 技術: Vite + TypeScript。ビルド時に Markdown（marked・yaml）から全ページを静的 HTML に書き出す。ブラウザで動く JS は記事検索だけ（約 1KB）
- 外部通信なし（フォント・解析・広告なし）。スマホ表示・ダークモード（`prefers-color-scheme`）対応
- `apps/guide/` だけで完結（`.github/` と他の apps は変更していない）

## コマンド

```bash
cd apps/guide
npm ci
npm run dev          # 開発サーバー（http://localhost:5173/bosai_site/guide/）。記事を保存すると再読みこみ
npm run build        # dist/ に書き出す（型チェックつき）
npm run preview      # dist/ を /bosai_site/guide/ で配信して確認
npm test             # 単体テスト（Vitest）
npm run e2e          # E2E・axe・スクリーンショット（Playwright。ビルドしてから配信して確かめる）
npm run gen:og       # 記事ごとの OGP 画像を public/og/ に生成（記事を足したら実行してコミット）
npm run verify       # typecheck → test → build → e2e
```

## 環境変数（ビルド時。`.env.example`）

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL。canonical・OGP・sitemap・RSS に使う。base（`/bosai_site/guide/`）とツールへのリンクのルート（`/bosai_site/`）もここから決まる | `https://bubbleman3333.github.io/bosai_site/guide/` |
| `VITE_CONTACT_EMAIL` | フッターと規約の「お問い合わせ」（mailto）。ソースには書かない | 「お問い合わせ（準備中）」 |
| `VITE_BASE` / `VITE_APPS_ROOT` | base とツールのルートを個別に変えるとき | 上の URL から決める |
| `VITE_NOINDEX` | `true` で全ページ noindex・robots.txt で Disallow | インデックス可 |

公開時のビルド例: `VITE_SITE_URL=https://bubbleman3333.github.io/bosai_site/guide/ VITE_CONTACT_EMAIL=... npm run build` → `dist/` を `/bosai_site/guide/` に置く。

## 出力されるページ

| パス | 内容 |
|---|---|
| `/` | 記事一覧（カテゴリ・タグ・記事検索。`?q=` で検索語を指定できる） |
| `/<slug>/` | 記事。パンくず・目次・更新日・FAQ・出典・ツールへのカード・関連記事 |
| `/category/<id>/` | カテゴリ別一覧（7 カテゴリ） |
| `/tag/<タグ>/` | タグ別一覧（記事が 1 本だけのタグは noindex・sitemap 外） |
| `/about/` `/terms/` `/privacy/` | 編集方針・利用規約・プライバシーポリシー（運営者名は【運営者名】のまま） |
| `/404.html` `/sitemap.xml` `/robots.txt` `/feed.xml` | 404・サイトマップ・robots・RSS 2.0 |

構造化データ: 記事は `Article`・`FAQPage`・`BreadcrumbList`、トップは `WebSite`（SearchAction）・`ItemList`、カテゴリは `CollectionPage`・`BreadcrumbList`。
OGP 画像は記事ごと（`public/og/<slug>.png`、1200×630）。無い記事はサイト共通の `og.png`。

## ツールへのリンクの検査

記事の `tool:<アプリ>/<ページ>` は `src/data/tools.ts` で解決し、`tests/links.test.ts` が各アプリのソース（sitemap の生成元: `apps/<id>/src/site.ts` の `ALL_PAGES`、`freelance-docs/scripts/pages.mjs`、`dougubako` のカテゴリなど）と照合します。
ツール側で用途別ページが消えたり名前が変わったりすると、このテストが落ちます。存在しない宛先・外部リンク・`article:` の誤りはビルドも止めます。

## 記事一覧（44 本）

| カテゴリ | スラッグ | タイトル | 狙う検索語 |
|---|---|---|---|
| bunsho | `es-mojisu-meyasu` | ES・志望動機の文字数は何割書く？8〜9割が目安の理由と削り方 | ES 文字数 何割 / 志望動機 文字数 目安 |
| bunsho | `genkou-youshi-kazoekata` | 原稿用紙の数え方と使い方のルール｜句読点・かぎかっこ・改行と枚数の換算 | 原稿用紙 数え方 ルール / 原稿用紙 使い方 |
| bunsho | `ranuki-kotoba-miwakekata` | ら抜き言葉の見分け方｜「見れる」「来れる」はどう直す？簡単な判定法と例の表 | ら抜き言葉 見分け方 |
| bunsho | `x-mojisu-kazoekata` | X（旧Twitter）の文字数の数え方｜全角140字・半角280字とURLは23 | X 文字数 数え方 / ツイッター 文字数 半角 |
| desktop | `clipboard-rireki-tsukaikata` | クリップボード履歴の使い方｜Windows は Win+V・Mac は Spotlight | クリップボード 履歴 Windows / クリップボード 履歴 Mac |
| desktop | `pomodoro-yarikata` | ポモドーロ・テクニックのやり方｜25分集中+5分休憩の手順と続けるコツ | ポモドーロ テクニック やり方 / ポモドーロ 25分 5分 |
| desktop | `romaji-typing-renshu` | ローマ字入力のタイピング練習法｜ホームポジションから速く正確に打つコツ | タイピング 練習 方法 / ローマ字入力 練習 |
| desktop | `screenshot-seiri-houhou` | スクリーンショットの整理方法｜保存先の変更とファイル名・フォルダのルール | スクショ 整理 方法 / スクリーンショット 保存先 変更 |
| gazou-pdf | `gazou-200kb-ika` | 画像を200KB以下にする方法｜100KB・1MB以下の容量指定と画素数の目安 | 画像 200KB 以下 / 画像 容量 指定 |
| gazou-pdf | `heic-jpg-henkan` | HEICをJPGに変換する方法｜開けないときの対処（Windows・Mac・iPhone） | HEIC JPG 変換 / HEIC 開けない |
| gazou-pdf | `iphone-gazou-yoryo-chiisaku` | iPhoneで画像の容量を小さくする方法｜設定・切り取り・ブラウザで圧縮 | 画像 容量 小さくする iPhone / iPhone 写真 容量 圧縮 |
| gazou-pdf | `pdf-bunkatsu-houhou` | PDFを分割する方法｜必要なページだけ抜き出す（印刷・Macプレビュー・ツール） | PDF 分割 方法 / PDF ページ 抜き出し |
| gazou-pdf | `pdf-ketsugou-smartphone` | スマホでPDFを結合する方法｜iPhone・Androidで複数のPDFを1つに | PDF 結合 スマホ / PDF 結合 iPhone |
| gazou-pdf | `pdf-yoryo-chiisaku` | PDFの容量を小さくする方法｜重くなる原因と無料で圧縮する手順 | PDF 容量 小さくする / PDF 圧縮 無料 |
| gazou-pdf | `qr-insatsu-size` | QR コードの印刷サイズの最小は？セルの大きさ・余白・誤り訂正の目安 | QR コード 印刷 サイズ 最小 / QR コード 余白 クワイエットゾーン |
| gazou-pdf | `qr-yomitori-pc` | QR コードをパソコンで読み取る方法｜画像・スクショから読み取る手順 | QRコード 読み取り パソコン / QR コード 画像から読み取り |
| gazou-pdf | `color-code-yomikata` | カラーコードの読み方とコントラスト比｜HEX・RGB の変換と読みやすい配色の基準 | カラーコード 読み方 / HEX RGB 変換 / コントラスト比 基準 |
| gazou-pdf | `shashin-ichijouhou-kesu` | 写真の位置情報を消す方法｜EXIF・GPSの削除（iPhone・Android・PC） | 写真 位置情報 消す / EXIF 削除 |
| gazou-pdf | `wifi-qr-tsukurikata` | Wi-Fi の QR コードの作り方｜読み取るだけで接続・書式と記号の注意点 | QR コード Wi-Fi 作り方 / Wi-Fi QR コード 作成 |
| keisan | `eigyoubi-kazoekata` | 営業日の数え方｜「3営業日後」はいつ？土日祝・年末年始の扱い | 営業日 数え方 / 3営業日後 いつ / 営業日以内 起算日 |
| keisan | `mannenrei-keisan` | 満年齢の計算方法｜4月1日生まれが早生まれになる理由と数え年 | 満年齢 計算方法 / 4月1日生まれ 早生まれ なぜ / 満年齢 数え年 違い |
| keisan | `nissu-keisan-shonichi` | 日数計算の方法｜初日を含む・含まない？民法の期間の数え方 | 日数計算 初日 含む / 期間 計算 民法 / 何日間 数え方 |
| keisan | `wareki-seireki-hayamihyou` | 和暦と西暦の換算方法と早見表｜令和・平成は何を足す？引く？ | 和暦 早見表 令和 / 令和 西暦 変換 計算 / 平成 西暦 換算 |
| kurashi | `kouhei-na-chusen-houhou` | 公平な抽選・くじ引きのやり方｜ルーレットやチーム分けで不公平にならないコツ | 抽選 公平 やり方 / くじ引き ツール 無料 |
| kurashi | `nittei-chousei-yarikata` | 日程調整のやり方｜登録なしで候補日を集めて飲み会・会議の日を決める手順 | 日程調整 やり方 / 日程調整 登録なし |
| kurashi | `tabata-interval-timer` | タバタ式トレーニングとインターバルタイマーの使い方｜20秒×8セットの時間の組み方 | タバタ式 やり方 / インターバルタイマー 使い方 |
| kurashi | `tsubo-heibei-kanzan` | 坪と平米（㎡）の換算方法｜1坪は何平米？畳・坪単価の計算もわかりやすく | 坪 平米 換算 / 1坪 何平米 |
| kurashi | `dousei-seikatsuhi-wakekata` | 同棲・ルームシェアの生活費の分け方｜折半・収入比・項目別と家賃の日割り | 同棲 生活費 分け方 / ルームシェア 割り勘 |
| kurashi | `oshikatsu-type-shindan` | 推し活のタイプ診断｜あなたの推し方を12のいきものに例えると？ | 推し活 タイプ 診断 / 推し方 タイプ |
| okane | `furima-tesuryo-rieki-keisan` | フリマの手数料と利益の計算方法｜メルカリ・ラクマ・Yahoo!フリマの手取りを比べる | フリマ 手数料 計算 / メルカリ 利益 計算 |
| okane | `oshikatsu-okane-kanri` | 推し活のお金の管理方法｜予算の立て方・％配分・遠征費の割り勘 | 推し活 お金 管理 / 推し活 予算 |
| okane | `percent-keisan-houhou` | パーセントの計算方法｜割合・増加率・前年比・％ポイントの違い | パーセント 計算 方法 / 増加率 計算 |
| okane | `ryokou-tatekae-seisan` | 旅行の立て替え精算のやり方｜記録の付け方と送金回数を減らす計算方法 | 旅行 立て替え 精算 方法 / 立替 精算 計算 |
| okane | `shohizei-keisan-hasu` | 消費税の計算方法と端数処理｜切り捨て・四捨五入はどれが正しい？ | 消費税 計算方法 端数 / 消費税 端数処理 |
| okane | `tedori-keisan-houhou` | 給料の手取りの計算方法｜年収別の目安と額面から引かれるもの | 手取り 計算方法 / 年収 手取り 目安 |
| okane | `warikan-hasu-kimekata` | 飲み会の割り勘で端数が出たときの決め方｜100円単位・幹事負担・傾斜割り勘 | 飲み会 割り勘 端数 / 割り勘 傾斜 計算 |
| okane | `zeikomi-zeinuki-gyakusan` | 税込から税抜を逆算する計算方法｜÷1.1・÷1.08で1円ずれる理由 | 税込 税抜 計算 方法 / 税込から税抜 逆算 |
| shigoto | `allergy-hyouji-tagengo` | メニューのアレルギー表示を英語・多言語で｜特定原材料9品目と準ずる20品目の訳語表 | アレルギー 表示 英語 メニュー / アレルゲン 多言語 |
| shigoto | `dosoku-kingen-eigo-harigami` | 「土足厳禁」「現金のみ」の英語は？店舗の貼り紙の英語・中国語・韓国語表現 | 土足厳禁 英語 / 現金のみ 英語 貼り紙 |
| shigoto | `freelance-hou-torihiki-joken` | フリーランス新法の取引条件の明示｜明示事項と60日以内の支払期日 | フリーランス新法 取引条件 明示 / フリーランス新法 明示事項 |
| shigoto | `gensen-choshu-keisan` | 源泉徴収の計算方法｜フリーランスの報酬は10.21%・100万円超は20.42% | 源泉徴収 計算 フリーランス / 源泉徴収 10.21 計算 |
| shigoto | `invoice-seikyusho-kakikata` | インボイス（適格請求書）の書き方｜記載事項6つと記載例・端数処理 | インボイス 請求書 書き方 / 適格請求書 記載事項 |
| shigoto | `mitsumorisho-kakikata` | 見積書の書き方｜個人事業主・フリーランス向けの項目と記入例 | 見積書 書き方 個人事業主 / 見積書 書き方 フリーランス |
| shigoto | `ryoshusho-kakikata-inshi` | 領収書の書き方と収入印紙｜いくらから必要？5万円以上の早見表 | 領収書 書き方 / 領収書 収入印紙 いくらから |

## 事実確認について

- 税・法律・制度は国税庁などの一次情報を確認し、本文と front matter の `sources` に出典名と時点を書いています。確認できなかった値や、成立を確認できていない改正（飲食料品の消費税の引き下げ案など）は断定していません。
- 執筆環境のネットワーク制限で、e-Gov・内閣府・文化庁・Apple・Microsoft・Google のヘルプ、qrcode.com などは直接開けず、検索結果の抜粋で確認したものがあります。公開後に人の目で出典を開いて確認することを勧めます。
- 制度は変わるため、少なくとも年 1 回（4 月の料率改定・税制改正の後）に `updated` を見直してください。

## スクリーンショット

`docs/` に置いています（`npm run e2e` で更新）: `top-light.png` `top-dark.png` `article-light.png` `article-dark.png` `article-table-*.png` `top-desktop.png` `article-desktop.png`。
