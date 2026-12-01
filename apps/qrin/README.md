# Qrin（きゅーりん）— QR コードの作成と読み取り

URL・Wi-Fi・名刺（連絡先）・LINE・地図・予定の QR コードを作り、色・形・ロゴ・枠とラベルでデザインして PNG・SVG・PDF で保存。画像・貼り付け・カメラからの読み取りもできる Web ツール。
サーバー不要・ログイン不要。**入力内容や画像は外部に送信しません**（作成・読み取り・一括作成はすべてブラウザ内、履歴とテンプレートは localStorage）。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/qrin/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

## コマンド

```bash
cd apps/qrin
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト（各形式のエンコード・Wi-Fi のエスケープ・vCard・CSV・ZIP・PNG・PDF・デザイン・履歴）
npm run build        # 型チェック + dist/ に出力（ランディング 11 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/qrin/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す（Node 22.18+・Playwright・日本語フォント）
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/qrin/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/qrin/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | フッターの「お問い合わせ」の mailto、規約・ポリシーの連絡先 | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません。運営者名は `【運営者名】` のまま（`src/site.ts`、`terms/`、`privacy/`）。

```bash
cd apps/qrin && npm ci && VITE_CONTACT_EMAIL=… npm run build
```

## 機能

1. **作成**（10 種類、入力しながら即プレビュー）: URL（https の自動補完・形式チェック）、テキスト、Wi-Fi（WPA/WPA2/WPA3・WEP・なし、ステルス、`\ ; , : "` のエスケープ、16 進だけの値はクォート）、連絡先（vCard 3.0 / MECARD、日本語の氏名・ふりがな `X-PHONETIC-*`・会社・部署・役職・電話・FAX・メール・URL・住所・メモ）、メール（mailto）、電話、SMS（SMSTO）、地図（住所 / 緯度経度、Google マップのリンク / geo:）、予定（VEVENT、終日）、SNS（LINE 公式アカウント・LINE ID・招待 URL、X、Instagram、Facebook、YouTube、TikTok、Threads）
2. **デザイン**: 前景・背景・角の色（候補色、入れ替え、透明背景）とコントラスト比の表示・警告、ドットの形 6 種（四角・角丸・丸・ひし形・縦線・横線）、角の外枠・中心 4 種、中央のロゴ（内蔵アイコン 12 種・画像のアップロード、大きさ、下のドットを消す）→ **誤り訂正レベルを自動で上げる**、余白、誤り訂正レベル、枠（線・帯）とラベル（候補つき）、おすすめデザイン 6 種とテンプレートの保存
3. **読み取り確認**: 生成のたびに、描いた画像を独立したデコーダー（jsQR）で読み、元の文字列と一致するかを表示。読み取れない・コントラスト不足・白黒反転・透明背景・余白不足・ロゴが大きいなどを警告。バージョン・セル数・バイト数・印刷の最小サイズの目安
4. **出力**: PNG（256〜4096 px、または cm と 300/350/600 dpi を指定 → pHYs に解像度を記録）、SVG（ロゴを埋め込み）、A4 の PDF（1〜40 面、ページ数、切り取り線。自前の PDF 生成・画像は Flate 圧縮）、画像・中身の文字のクリップボードへのコピー
5. **一括作成**: CSV / タブ区切り（Excel の貼り付け）/ 1 行 1 件、見出し行の自動判定、Shift_JIS の CSV にも対応、最大 500 件。ラベルを印字、ZIP（PNG・SVG＋一覧.csv、自前の ZIP 生成）または A4 の PDF。全件を読み取り確認して結果を表示、中止ボタン
6. **読み取り**: 画像ファイル（複数・ドラッグ＆ドロップ）、貼り付け（Ctrl/⌘+V・ボタン）、カメラ（getUserMedia、背面カメラ優先・カメラ切り替え・続けて読み取る・タブを離れたら停止）。中身に応じた表示: URL はドメインを強調し、http・IP アドレス・国際化ドメイン・`@` の偽装・短縮 URL・アプリの直接ダウンロード・`javascript:` などを警告してから開く／Wi-Fi は SSID・パスワードとコピー／連絡先は .vcf で保存／予定は .ics／メール・電話・SMS・地図はアプリで開く／「この内容で QR コードを作る」
7. **便利機能**: 作成履歴（保存・コピーしたものを最大 50 件、サムネイル・検索・ピン留め・削除・オフ）、入力途中の自動保存、ダークモード（自動／ライト／ダーク）、ショートカット（Alt+1〜4、Ctrl/⌘+S で PNG、Ctrl/⌘+Shift+C で画像コピー、?）、スマホ対応（プレビューを入力欄の直後に）
8. **収益化の差し込み口**: 広告枠 `AdSlot`（既定オフ、環境変数で有効化）
9. **SEO**: トップ + 用途別ランディング 11 ページ（`url/`・`wifi/`・`meishi/`・`line/`・`sns/`・`yomitori/`・`logo-iri/`・`ikkatsu/`・`insatsu/`・`event/`・`chizu/`）を静的生成。各ページに固有の title・description・h1・説明・使い方・FAQ（`FAQPage`）・パンくず（`BreadcrumbList`）、トップは `WebApplication`。canonical・OGP 画像・sitemap.xml・robots.txt。ランディングページは用途に合わせた種類・画面で開く
10. フッターに お問い合わせ・利用規約・プライバシーポリシー・「QR コード」の登録商標表記

## 構成

```
src/lib/payload.ts   各形式の文字列（URL・Wi-Fi・vCard/MECARD・mailto・tel・SMSTO・地図・VEVENT・SNS）
src/lib/parse.ts     読み取った文字列の解釈と URL の安全確認
src/lib/qr.ts        QR のマトリクス（qrcode-generator、UTF-8）、ロゴのときの誤り訂正レベル
src/lib/render.ts    デザイン → 図形（シーン）→ SVG、色のコントラストと警告
src/lib/draw.ts      シーンを Canvas に描く・読み取り確認
src/lib/decode.ts    jsQR でのデコード（UTF-8 / Shift_JIS）
src/lib/exporter.ts  PNG・SVG・PDF の書き出し
src/lib/pdf.ts       A4 の PDF（自前）
src/lib/zip.ts       ZIP（自前・無圧縮・UTF-8 のファイル名）
src/lib/png.ts       CRC32・PNG の dpi（pHYs）
src/lib/csv.ts       一括作成の CSV
src/lib/icons.ts     ロゴ用の内蔵アイコン（自作 SVG）
src/lib/storage.ts   履歴・テンプレート・下書き・設定
src/site.ts          ページの文言（説明・FAQ）と head/フッター/sitemap の生成
vite.config.ts       HTML への差し込み、ランディングページ・sitemap・robots の書き出し
e2e/                 E2E・axe・SEO・カメラ・スクリーンショット
docs/                スクリーンショット（mobile / desktop）
```

## テスト

- 単体 74 件（`tests/`）
- E2E 85 件（mobile + desktop。`seo`・`a11y`・`screenshots`・`camera` は mobile のみ）: 作成 → ダウンロードした PNG を **Node 側の jsQR でデコードして中身一致**（URL・Wi-Fi の記号・日本語の vCard・印刷サイズ・ロゴ入り（内蔵アイコン／アップロード画像）・色と形と枠）、SVG をブラウザで描いてデコード、PDF の中の画像を取り出してデコード（ページ数・面数・切り取り線）、ZIP を展開して全件デコード（PNG・SVG・ファイル名・一覧.csv）、Shift_JIS の CSV → PDF、クリップボードの画像をデコード、読み取り（画像・貼り付け・危険な URL・Wi-Fi・.vcf・.ics・失敗）、作成→読み取りの往復、偽カメラの映像（Y4M）からの読み取りと停止、履歴・テンプレート・下書き・テーマ・キーボード、**外部通信 0 件**（作成・保存・読み取り・一括の全操作）、全 12 ページの SEO（JS 無効で FAQ・構造化データ）、sitemap・robots、規約、フッター、axe（ライト/ダーク）
- jsQR は高解像度の「丸」「ひし形」「線」のドットが苦手なため、E2E の Node 側のデコードは原寸で読めなければ縮小（カメラで写したくらいの解像度）して読みます。アプリ内の読み取りも同じく数段階の大きさで試します

## ライセンス（同梱している npm パッケージ）

| パッケージ | 用途 | ライセンス |
|---|---|---|
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 | QR コードの生成 | MIT License（Copyright (c) 2009 Kazuhiko Arase） |
| [jsQR](https://github.com/cozmo/jsQR) 1.4.0 | QR コードの読み取り | Apache License 2.0（Copyright (c) Cosmo Wolfe） |
| [Preact](https://preactjs.com/) | UI | MIT License |

ビルドした JS にはこれらのコードが含まれます（ライセンス表記は各パッケージの `LICENSE` を参照）。PDF・ZIP・PNG の書き出しは自前の実装で、追加の依存はありません。
「QR コード」は株式会社デンソーウェーブの登録商標です。
