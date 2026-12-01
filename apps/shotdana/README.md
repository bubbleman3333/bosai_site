# Shotdana（スクショ棚）

デスクトップが「スクリーンショット 2026-…png」だらけになる困りごとを解決する、スクリーンショット自動整理アプリです（Windows・Mac・Linux）。
新しいスクリーンショットを見つけると、画像の中の文字を読み取って **`2026-12-01_1405_請求書の件.png`** のような名前を付け、**年/月** のフォルダに移します。

対象: デザイナー、エンジニア、ブロガー、事務職など、スクリーンショットをよく撮る人。

![棚（一覧）](docs/screenshot-shelf.png)

## 機能

| 機能 | 内容 |
| --- | --- |
| フォルダを見張る | 既定は OS のスクリーンショット保存先（Mac: `screencapture` の保存先、未設定ならデスクトップ / Windows: ピクチャ\Screenshots / Linux: ピクチャ/Screenshots、無ければピクチャ）。設定で変更できます。起動前からあった画像は勝手に動かさず、「今ある画像も整理する」で明示的に整理します。既定では「スクリーンショット」「Screenshot」などで始まる名前の画像だけを対象にします（設定で全画像にもできます）。 |
| 文字の読み取り（OCR） | [tesseract.js](https://github.com/naptha/tesseract.js)（WebAssembly）で日本語+英語をローカルで読み取ります。**画像は外部に送りません。** 言語データ（約 5MB）は初回だけ取得し、`<userData>/tessdata` に保存して以後はそれを使います。取得できないときは、文字なし（`スクショ`）の名前で整理を続けます。 |
| 自動リネーム・移動 | 規則は設定で変えられます。既定はファイル名 `{年}-{月}-{日}_{時}{分}_{文字}`、フォルダ `{年}/{月}`。使える記号: `{年}{月}{日}{時}{分}{秒}{文字}{元の名前}`。`{文字}` は OCR の先頭にある意味のある語（時刻・URL・記号だけの行は飛ばす）、日時はファイル名（Mac / Windows / GNOME の形式）から、読めなければファイルの日時から。同名は `(2)` を付けます。整理先の既定は `ピクチャ/Shotdana`。 |
| 元に戻す | 各カードの「元に戻す」、上部の「直前の整理を元に戻す」、整理直後に出るお知らせの「元に戻す」で、元の場所・元の名前に戻します（戻した画像は再び整理されません。空になった年/月フォルダは片付けます）。 |
| 棚（一覧） | 撮影月ごとの段にサムネイルを並べます。画像の中の文字・ファイル名で全文検索（全角半角・大文字小文字・空白を無視、スペース区切りで AND）。クリックで開く、フォルダで表示、画像をクリップボードへコピー、読み取った文字をコピー。 |
| 常駐 | ウィンドウを閉じてもトレイ（メニューバー）に常駐して見張り続けます。トレイから一時停止・直前の undo・終了。 |

![検索](docs/screenshot-search.png)
![設定](docs/screenshot-settings.png)

## 無料版 / Pro

- **無料版**: 自動整理は 1 日 20 枚まで（「今ある画像も整理する」も含む）。上限を超えた画像はそのまま残し、画面上部でお知らせします。翌日になるとまた整理します。
- **Pro（準備中）**: 枚数無制限。買い切りで提供予定です。内部的には `settings.pro` で上限が外れる作りになっています（購入・ライセンス確認は未実装）。
- 設定画面の「お問い合わせ」から、メール（件名「【お問い合わせ】Shotdana」）を送れます。

## 開発

```bash
cd apps/shotdana
npm ci
npm start              # アプリを起動
npm test               # 純粋ロジックと整理処理の単体テスト（node:test）
xvfb-run -a npm run e2e   # 実アプリを起動する E2E（Playwright の _electron）。画面がある環境なら xvfb-run は不要
npm run icons          # build/ のアイコンを作り直す
node scripts/make-fixtures.js   # E2E 用の文字入りテスト画像（e2e/fixtures）を作り直す（Playwright の Chromium を使う）
```

構成:

- `src/core.js` — 純粋ロジック（リネーム規則、日付の読み取り、ファイル名の安全化、OCR テキストからの見出し語抽出、検索、無料枠）
- `src/organizer.js` — フォルダの見張り（定期確認 + `fs.watch`、書き込み完了を待つ）、整理（OCR → 名前 → 移動）、元に戻す
- `src/ocr.js` — tesseract.js のワーカー（1 枚ずつ順番に処理）。テスト用のモック
- `src/main.js` — Electron のメインプロセス（IPC、トレイ、サムネイル用の `shotdana://` プロトコル）
- `src/renderer/` — 画面（素の HTML / CSS / JS）
- データは `<userData>/shotdana.json`、サムネイルは `<userData>/thumbs/`

### テストについて

- 単体テスト（`npm test`）: 16 件。リネーム規則・日付・安全化・見出し語・検索・無料枠に加え、一時フォルダでの整理 → undo、監視、保存の読み書き。
- E2E（`npm run e2e`）: 4 件。一時フォルダを見張るフォルダ / 整理先にして実アプリを起動し、画像を置く → 整理される、検索できる、画像をクリップボードへコピーできる、undo で戻る（再整理されない）、名前の規則の変更、再起動後も一覧が残る、1 日 20 枚の上限、画面のスクリーンショット（`docs/`）。
- **OCR**: 1 件目の E2E は本物の tesseract.js で `e2e/fixtures/*.png`（小さな文字入り画像）を読みます。開発環境では言語データの CDN（cdn.jsdelivr.net）に接続できなかったため、devDependencies の `@tesseract.js-data/jpn`・`eng`（npm で配布されている同じ言語データ）をアプリのキャッシュ（`<userData>/tessdata`）に置いてから起動しています。つまり「キャッシュから読む」経路は本物で確認済みで、「初回に CDN から取得する」経路は E2E では確認していません。言語データのパッケージが無い場合、このテストは自動で OCR モック（`SHOTDANA_OCR_MOCK`）に切り替わります。ほかの E2E は速さのため OCR モックを使います。
- テスト用の環境変数: `SHOTDANA_USER_DATA`（保存先）、`SHOTDANA_WATCH_DIR` / `SHOTDANA_OUTPUT_DIR`（既定のフォルダ）、`SHOTDANA_SHOW_ON_START`（起動時に画面を出す）、`SHOTDANA_OCR_MOCK`（`{ "画像の sha256 かファイル名の一部": "読み取り結果" }` の JSON）、`SHOTDANA_LANG_PATH`（言語データの取得元を変える）。

## ビルド

```bash
npm run dist:linux   # release/Shotdana-<version>.AppImage
npm run dist:mac     # release/Shotdana-<version>-mac.dmg（universal、署名なし）
npm run dist:win     # release/Shotdana-Setup-<version>.exe（署名なし）
```

tesseract.js はワーカー（worker_threads）と wasm をファイルから読むため、`node_modules` は asar の外（`app.asar.unpacked`）に置いています。パッケージ版（Linux）で OCR が動くことを確認済みです。

GitHub Actions でのリリース案は [`ci/release.yml.example`](ci/release.yml.example)（`hikidashi-release.yml` と同じ形。`.github/workflows/shotdana-release.yml` に置くと動きます）。

## 未対応・今後

- Pro の購入・ライセンス確認
- ログイン時の自動起動、コード署名・公証
- 言語データを最初からアプリに同梱するオプション（オフライン環境向け）
- 整理済みファイルを Shotdana の外で動かした場合の追従（一覧では薄く表示されます）
