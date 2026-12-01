# Hikidashi（ひきだし）— クリップボード履歴と定型文

どのアプリからでも **Ctrl+Shift+V**（Mac は **⌘+Shift+V**）で開き、
過去にコピーした文字や、変数入りの定型文をすぐに貼り付けられるデスクトップアプリです。Windows・Mac・Linux で動きます。

![履歴](docs/screenshot-history.png) ![定型文](docs/screenshot-template.png)

## できること
- **クリップボード履歴**: コピーした文字を自動でためる。検索（全角・半角、大小文字を区別しない）、↑↓ と Enter でコピー、ピン留め。
- **定型文**: `{日付}` `{時刻}` `{曜日}` `{クリップボード}` と、使うときに聞く `{入力:相手の名前}` が使える。
- **全角→半角**: コピーするときに全角の英数字・記号を半角にそろえる（設定）。
- **一時停止**: パスワードを扱うときなどは記録を止められる。トレイのメニューからも切り替え可。
- データはこのパソコンの中（`hikidashi.json`）にだけ保存し、外部へは送信しない。

| | 無料 | Pro（準備中） |
|---|---|---|
| 履歴 | 50 件 | 1,000 件 |
| 定型文 | 5 件 | 無制限 |

## 開発
```bash
npm install
npm start          # 起動
npm test           # 単体テスト（node:test）
xvfb-run -a npm run e2e   # 実アプリを起動する E2E（Playwright の _electron）
npm run dist:linux # インストーラー（Mac/Windows は CI で作る）
```
- `src/core.js` 純粋ロジック（履歴・検索・半角化・定型文の展開）。main とレンダラーの両方で使う。
- `src/main.js` 常駐・トレイ・ショートカット・クリップボードの監視（0.6 秒ごと）・保存。
- `src/renderer/` 画面（素の HTML/CSS/JS、CSP あり、Node 連携なし）。

## リリース
`hikidashi-v0.1.0` のようなタグを push すると、`.github/workflows/hikidashi-release.yml` が
Mac（dmg, universal）・Windows（exe）・Linux（AppImage）を作り、GitHub Releases に置きます。

## 今後
- 有料版のライセンス（Gumroad のライセンスキー確認など）
- コード署名（Mac は Apple Developer Program 年 99 ドル、Windows は証明書）。署名なしだと初回起動時に警告が出る。
- 画像の履歴、自動貼り付け、ショートカットの変更
