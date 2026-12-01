# Microsoft Store 掲載用の文面

Microsoft Store に出すと、**ストアが署名するので SmartScreen の警告が出なくなり**、Windows の検索やストア内検索からも見つけてもらえます。個人の開発者アカウントは登録無料です（2024 年 9 月から）。

## 準備（ユーザー作業）

1. https://storedeveloper.microsoft.com/ から**個人**の開発者として登録（本人確認あり）
2. パートナーセンターで「新しいアプリ」→ 名前を予約（`Hikidashi`、`Shotdana`、`Komado`。取られていたら `Hikidashi - クリップボード履歴` のように）
3. 「製品 ID」ページに出る **Package/Identity/Name・Publisher・PublisherDisplayName** を控える
4. ビルドの設定に MSIX（appx）を足す（**このキットでは変更していません**。`marketing/README.md` の「ビルド設定の変更案」2 番）:

```json
"win": { "target": [ { "target": "nsis", "arch": ["x64"] }, { "target": "appx", "arch": ["x64"] } ] },
"appx": {
  "identityName": "【パートナーセンターの Package/Identity/Name】",
  "publisher": "【CN=… の Publisher】",
  "publisherDisplayName": "【PublisherDisplayName】",
  "applicationId": "Hikidashi",
  "displayName": "Hikidashi",
  "languages": ["ja-JP", "en-US"]
}
```

5. Windows のランナーで `npm run dist:win` → `release/*.appx` をパートナーセンターにアップロード
6. 下の文面と画像を入れて、審査に出す（数日）

> 注意: MSIX ではアプリがサンドボックス風の環境で動くため、**自動起動・グローバルショートカット・他アプリへのキー送信（Hikidashi の自動貼り付け）・フォルダの監視（Shotdana）** が NSIS 版と違う動きをすることがあります。提出前に MSIX 版で一通り試してください。`runFullTrust` の機能は electron-builder が既定で付けます。

## 共通の項目

| 項目 | 値 |
|---|---|
| 価格 | 無料（アプリ内での購入：Pro 版を外部の Gumroad で販売するなら、提出前に Microsoft Store のポリシー（アプリ外での購入・課金の項目）を確認し、「アプリ内で購入」欄を正しく申告。決まるまでは「なし」） |
| 年齢区分（IARC のアンケート） | 暴力・性的表現・ギャンブル・ユーザー間のやりとり・位置情報の共有・課金を **すべて「いいえ」** → 「3+（全年齢）」になる想定 |
| プライバシーポリシーの URL | 必要（個人情報を扱わなくても入力欄がある）。【各アプリのプライバシーポリシーを公開して URL を入れる。例: Tedori と同じく `/bosai_site/<アプリ>/privacy.html` に置く】 |
| サポート連絡先 | 【メールアドレス、または https://github.com/bubbleman3333/bosai_site/issues】 |
| Web サイト | https://bubbleman3333.github.io/bosai_site/tools/desktop/ |
| 著作権と商標 | © 2026 【運営者名】 |
| スクリーンショット | 1366×768 以上が推奨。`marketing/images/<アプリ>-store-1280x800-*.png` は 1280×800 なので、そのままでも登録可能（最小 1280×720）。実画面の `apps/<アプリ>/docs/screenshot-*.png` も併用 |
| ストアのロゴ | 300×300 の PNG（`apps/<アプリ>/build/icon.png` から書き出す） |
| 対応言語 | 日本語（UI）。英語の説明は「英語の説明文」を使って en-US の掲載情報として追加 |

---

## Hikidashi

- **カテゴリ**: 生産性（Productivity）／サブカテゴリなし
- **製品名**: Hikidashi - クリップボード履歴と定型文

**説明（日本語）**
```
どのアプリからでも Ctrl+Shift+V で開いて、過去にコピーした文字や画像、変数入りの定型文を選び、Enter でそのまま前のアプリに貼り付けられるクリップボード履歴アプリです。

■ 主な機能
・どのアプリからでもショートカット一発で呼び出し（キーは変更できます）
・コピーした文字と画像の履歴を検索、よく使うものはピン留め
・Enter で前のアプリに貼り付け、Shift+Enter でコピーだけ
・{日付} {連番} などの変数入りの定型文
・全角⇔半角、大文字⇔小文字に変換して貼り付け
・ダークモード対応、タスクトレイに常駐

■ プライバシー
履歴はこのパソコンの中だけに保存し、外部には送信しません。

■ 無料版でできること
文字の履歴 50 件、画像の履歴 5 件、定型文 5 件まで。
```

**機能の箇条書き（Product features、最大 20 個・各 200 字）**
```
Ctrl+Shift+V でどのアプリからでも呼び出し
コピーした文字・画像の履歴を検索して貼り付け
Enter で前のアプリに自動貼り付け
{日付}{連番} などの変数入り定型文
全角⇔半角・大文字⇔小文字に変換して貼り付け
ピン留めとダークモード
履歴はパソコンの中だけに保存
```

**検索キーワード（最大 7 個）**: `クリップボード` `コピー履歴` `定型文` `スニペット` `貼り付け` `clipboard` `snippets`

**英語の説明文（en-US）**
```
Hikidashi opens with Ctrl+Shift+V from any app. Pick an item from your clipboard history (text or images) or a snippet with variables such as {date} and {counter}, then press Enter to paste it into the app you were using. Convert full-width/half-width characters or upper/lower case as you paste. Your history is stored only on this PC and is never sent anywhere. The user interface is in Japanese.
```

---

## Shotdana

- **カテゴリ**: 生産性（Productivity）または「写真とビデオ」
- **製品名**: Shotdana - スクリーンショット自動整理

**説明（日本語）**
```
デスクトップが「スクリーンショット 2026-…png」だらけになる困りごとを解決する、スクリーンショットの自動整理アプリです。

新しいスクリーンショットを見つけると、画像の中の文字を読み取って「2026-12-01_1405_請求書の件.png」のような名前と、「請求書」「エラー」「会話」などのタグを付け、年/月のフォルダに移します。

■ 主な機能
・スクリーンショットの保存先を見張って自動で整理
・画像の中の文字（日本語・英語）を読み取って名前とタグを付ける
・文字・タグ・期間で検索
・名前・タグの編集
・すべての操作を履歴から元に戻せる
・起動前からある画像は、頼んだときだけ整理

■ プライバシー
文字の読み取りはパソコンの中で行い、画像を外部に送信しません。初回だけ読み取り用の言語データ（約 5MB）をダウンロードします。

■ 無料版でできること
自動整理は 1 日 20 枚まで。検索・タグ・編集・元に戻すはすべて使えます。
```

**機能の箇条書き**
```
新しいスクリーンショットを自動で整理
画像の中の文字を読み取ってわかりやすい名前に
請求書・エラー・会話などのタグを自動で付与
年/月のフォルダに自動で移動
画像の中の文字やタグで検索
すべての操作を元に戻せる
画像は外部に送信しない
```

**検索キーワード**: `スクリーンショット` `スクショ` `整理` `OCR` `ファイル名変更` `screenshot` `organizer`

**英語の説明文（en-US）**
```
Shotdana keeps your screenshot folder tidy. When a new screenshot appears, it reads the text in the image with on-device OCR (Japanese and English), gives the file a readable name such as 2026-12-01_1405_invoice.png, adds tags, and moves it into year/month folders. Search screenshots by the text inside them, edit names and tags, and undo any action from the history. Images are never uploaded. The user interface is in Japanese.
```

---

## Komado

- **カテゴリ**: 生産性（Productivity）
- **製品名**: Komado - 小窓の集中タイマーと作業記録

**説明（日本語）**
```
画面の隅に浮かぶ小さな丸い窓（小窓）で、ポモドーロや自由な時間のタイマーを動かしながら、何に・どれだけ時間を使ったかを自動で記録するアプリです。在宅ワーク、受験勉強、副業、時間で請求するお仕事に。

■ 主な機能
・いつも手前に出せる小さな丸い窓。クリックで開始/一時停止、ドラッグで移動
・大きさ（90〜300px）と透明度を自由に調整
・ポモドーロ・自由な時間・カウントアップ
・タスクとプロジェクト。プロジェクトの色で小窓の輪の色が変わる
・作業時間を自動で記録し、日・週・月のグラフで振り返り
・休憩中に雨・カフェ・ホワイトノイズの環境音

■ プライバシー
データはこのパソコンの中だけに保存し、外部には送信しません。

■ 無料版でできること
タイマー・小窓・タスク・休憩・環境音はすべて使えます。記録の表示は直近 7 日、プロジェクトは 3 つまで。
```

**機能の箇条書き**
```
画面の隅に浮かぶ小さな丸いタイマー
クリックで開始・一時停止
ポモドーロ・自由な時間・カウントアップ
タスク・プロジェクトごとの作業時間を自動で記録
日・週・月のグラフで振り返り
休憩中の環境音（雨・カフェ・ホワイトノイズ）
データはパソコンの中だけに保存
```

**検索キーワード**: `タイマー` `ポモドーロ` `集中` `作業時間` `勉強` `pomodoro` `time tracking`

**英語の説明文（en-US）**
```
Komado puts a small round timer window in the corner of your screen. Click it to start or pause, drag it anywhere, and adjust its size and opacity so it never gets in the way. Run Pomodoro sessions, free-length timers or count-up timers, and Komado automatically records how much time you spent on each task and project, with daily, weekly and monthly charts. Ambient sounds (rain, cafe, white noise) for your breaks are generated inside the app. All data stays on this PC. The user interface is in Japanese.
```
