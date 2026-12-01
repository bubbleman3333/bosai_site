# Hikidashi（ひきだし）— クリップボード履歴と定型文

どのアプリからでも **Ctrl+Shift+V**（Mac は **⌘+Shift+V**、設定で変更可）で開き、
過去にコピーした文字や画像、変数入りの定型文を選んで、そのまま前のアプリに貼り付けられるデスクトップアプリです。Windows・Mac・Linux で動きます。

![履歴](docs/screenshot-history.png) ![定型文](docs/screenshot-templates-list.png)

![変換](docs/screenshot-transform.png) ![ダークモード](docs/screenshot-dark.png)

## できること

### 呼び出してすぐ貼る
- **自動貼り付け**（設定でオン/オフ）: Enter で選んだ項目を前のアプリにそのまま貼り付ける。Shift+Enter はコピーだけ。
  | OS | 方法 | 注意 |
  |---|---|---|
  | Windows | 標準の `cscript`（WScript.Shell の SendKeys）で Ctrl+V を送る | 追加のインストール不要 |
  | Mac | `osascript`（System Events）で ⌘V を送る | 「システム設定 → プライバシーとセキュリティ → アクセシビリティ」で許可が必要。許可するまではコピーのみ（設定画面に説明とボタンあり） |
  | Linux (X11) | `xdotool` で Ctrl+V を送る | xdotool が無ければコピーのみ（画面で案内）。端末アプリは Ctrl+Shift+V のため貼れないことがある |
  | Linux (Wayland) | `wtype` | wtype が無ければコピーのみ |
- **ショートカットの変更**: 設定で「変更」を押して、新しいキーの組み合わせを押すだけ。登録できなければ元に戻して理由を表示。
- **数字キー 1〜9** で即選択（検索欄が空のとき。Ctrl/⌘+数字はいつでも）。
- **プレビュー欄**: 長文の全体・画像の大きな表示・定型文の展開見本。
- **マウスの近くにウィンドウを出す**（画面からはみ出さない。中央にも変更可）。

### 定型文
- **フォルダ分け**、**ドラッグで並べ替え**（キーボードは Alt+↑↓）、**検索**、**よく使う順**の表示（使用回数つき）。
- **変数**: `{日付}` `{時刻}` `{曜日}` `{明日}` `{明後日}` `{昨日}` `{来週の月曜}` `{今週の金曜}` `{次の水曜}` `{月末}` `{来月初}`
  `{日付+3日}` `{日付-1週}` `{日付+1か月}` `{時刻+1時間}` `{時刻+30分}` `{連番}`（使うたびに +1、`{連番:3}` で 001）
  `{クリップボード}` `{入力:相手の名前}`（使うときに入力）`{選択:午前|午後}`（使うときに選ぶ）。
  書式も付けられる: `{明日:M月D日(曜)}` → 12月2日(水)、`{日付:YYYY-MM-DD}`。エディタの変数ボタンで差し込み、見本をその場で確認。
- **書き出し/読み込み（JSON）**: 同じ定型文は飛ばし、無料版の上限を超える分は入れない。

### 履歴
- 文字と**画像**（サムネイル付き。無料版は直近 5 件、Pro は 100 件）。
- **ピン留め**と**ピン留めのフォルダ**（Ctrl+G）。すべて／ピン／フォルダ／画像で絞り込み（Alt+←→）。
- **記録しないもの**: パスワード管理アプリが「記録しないで」と印を付けたもの（既定でオン）、カード番号らしいもの（既定でオン、Luhn で判定）、パスワードらしい文字列（設定）、除外する文字・正規表現、除外するアプリ（Windows・Mac・Linux X11）。
- **保存期間**: 無期限・1 日・1 週間・30 日・90 日・1 年（ピン留めは消えない）。
- 検索は全角・半角、大文字・小文字を区別しない。一時停止もできる（トレイからも）。

### テキスト変換（Ctrl+T）
半角／全角（半角カナも）／大文字／小文字／改行を削除して 1 行に（日本語どうしは詰める）／前後の空白を削除／空行を削除／`"…"`・`「…」` で囲む／メールの引用 `> `／カタカナ／ひらがな。変換して貼り付け（またはコピー）。

### 快適さ
- **OS 起動時に自動起動**（裏で待機）、**ダークモード**（OS に合わせる・ライト・ダーク）、**初回ガイド**、
- **キーボードだけで全操作**（F1 で一覧）: ↑↓ / Enter / Shift+Enter / 1〜9 / Ctrl+T 変換 / Ctrl+P ピン / Ctrl+G フォルダ / Ctrl+D 削除 / Ctrl+N・Ctrl+E 定型文 / Alt+↑↓ 並べ替え / Alt+←→ 絞り込み / Ctrl+Tab 画面切り替え / Ctrl+F 検索 / Esc。

データはこのパソコンの中（`hikidashi.json` と `images/`）にだけ保存し、外部へは送信しません（Pro のライセンス確認のときだけ、キーを Gumroad に送ります）。

**新しい版のお知らせ**: 起動時に、前回から 24 時間以上たっていれば 1 日 1 回だけ GitHub Releases の公開 API（`api.github.com/repos/bubbleman3333/bosai_site/releases`）を読み、新しい版があれば画面の上に小さく知らせます（ダウンロードはボタンを押したときにブラウザで。自動では入れ替えません）。**送るのはリクエストだけ**（`Accept` と固定の `User-Agent: Hikidashi-update-check`）で、設定・履歴・ライセンスなど**あなたの情報は送りません**。設定画面の「新しい版を確認する」でオフにできます。
**使い方のヒント**: 初回起動から 3 日たってから、1 日 1 つだけ画面の上に出します（閉じる・表示しないを選べます）。設定画面の「ご意見を送る」から、件名に版と OS を入れたメールを送れます。

| | 無料 | Pro |
|---|---|---|
| 履歴（文字） | 50 件 | 1,000 件 |
| 履歴（画像） | 5 件 | 100 件 |
| 定型文 | 5 件 | 無制限 |

## Pro（ライセンス）
- `src/config.js` の `GUMROAD_PRODUCT_ID` に Gumroad の product_id を入れると、設定画面にライセンスキーの入力欄が出ます（空のあいだは「準備中」）。`PURCHASE_URL` を入れると購入ボタンが出ます。
- キーは `https://api.gumroad.com/v2/licenses/verify` で確認（有効化のときだけ使用回数を数え、`LICENSE_MAX_USES` 台まで）。返金・チャージバック・定期購読の終了は無効。
- 1 日に 1 回確認し直し、**通信できないときは最後に確認できた日から 14 日間は Pro のまま**。
- 開発時（パッケージ化していないとき）だけ、環境変数 `HIKIDASHI_GUMROAD_PRODUCT_ID` `HIKIDASHI_PURCHASE_URL` `HIKIDASHI_LICENSE_VERIFY_URL` で差し替えられます。

## データの移行
v0.1.x の `hikidashi.json`（schemaVersion 1）は、起動時に schemaVersion 2 に移行します。移行前の内容は `hikidashi.v1.bak.json` として残します。
壊れた JSON は `hikidashi.broken-日時.json` として残して、既定値で始めます。移行は `src/migrate.js`（単体テストあり）。

## 開発
```bash
npm install
npm start                  # 起動
npm test                   # 単体テスト（node:test）
xvfb-run -a npm run e2e    # 実アプリを起動する E2E（Playwright の _electron）。docs/ のスクリーンショットも更新
npm run dist:linux         # インストーラー（Mac/Windows は CI で作る）
```
- `src/core.js` 純粋ロジック（履歴・画像・検索・変換・除外判定・定型文の変数と並べ替え・書き出し/読み込み・ライセンス判定・ショートカット・ウィンドウ位置）。main と画面の両方で使う。
- `src/migrate.js` 保存データの移行。`src/store.js` 読み書き。
- `src/platform.js` OS ごとの処理（自動貼り付け・前面アプリ名・Linux の自動起動）。ネイティブモジュールなし。
- `src/license.js` Gumroad のライセンス確認。`src/config.js` 販売まわりの定数。
- `src/main.js` 常駐・トレイ・ショートカット・クリップボードの監視（0.6 秒ごと、画像は 1.2 秒ごと）・保存。
- `src/renderer/` 画面（素の HTML/CSS/JS、CSP あり、Node 連携なし）。

E2E 用の環境変数: `HIKIDASHI_USER_DATA`（保存先）、`HIKIDASHI_SHOW_ON_START`、`HIKIDASHI_SKIP_GUIDE`、`HIKIDASHI_FAKE_PASTE`（貼り付けのキー送信を数えるだけにする）、`HIKIDASHI_FAKE_ACTIVE_APP`、`HIKIDASHI_AUTOSTART_DIR`、`HIKIDASHI_RELEASES_URL`（新しい版の確認先。`off` で確認しない）、`HIKIDASHI_NO_OPEN`（ブラウザ・メールを実際には開かない）。この 2 つはパッケージ化していないときだけ効く。`src/retention.js`・`src/retention-main.js`・`src/renderer/retention.js` は新しい版のお知らせ・ヒント・ご意見（3 アプリ共通）。

## リリース
`apps/hikidashi` の変更が main に入ると、`.github/workflows/hikidashi-release.yml` が package.json の version で
Mac（dmg, universal）・Windows（exe）・Linux（AppImage）を作り、GitHub Releases に置きます（同じ version があれば作り直さない）。

## 今後
- Gumroad の商品を作って `src/config.js` に product_id と購入ページを入れる
- コード署名（Mac は Apple Developer Program 年 99 ドル、Windows は証明書）。署名なしだと初回起動時に警告が出る。Mac の自動貼り付けの許可も署名があると安定する。
- 自動貼り付けと除外アプリは Windows・Mac の実機で確認する（CI と開発環境は Linux のみ）
