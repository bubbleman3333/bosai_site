# Shoumei（しょうめい）— 証明写真の作成と L 判・2L 判への面付け印刷

スマホやデジカメの写真を、履歴書・パスポート・マイナンバーカード・運転免許・在留カード・受験票・ビザ・自由サイズ（mm）に切り抜き、L 判・2L 判・はがき・A4 に並べて JPEG / PNG / PDF で保存・印刷できる Web ツール。
サーバー不要・ログイン不要。**写真は外部に送信しません**（読み込み・切り抜き・調整・背景処理・面付けはすべてブラウザ内。写真は既定では保存せず、設定だけを localStorage に記憶）。

- 技術: Vite + TypeScript（strict）+ Preact、Vitest、Playwright（E2E・axe）
- 公開先（想定）: `https://bubbleman3333.github.io/bosai_site/shoumei/`（サブパス配信）
- このディレクトリだけで完結します（`.github/` や他の apps は触っていません）

## コマンド

```bash
cd apps/shoumei
npm ci
npm run dev          # 開発サーバー
npm test             # 単体テスト（mm→px と dpi、面付けの座標と枚数、混在配置、切り抜き・回転、色の距離と塗りつぶし、色調整、PDF、設定）
npm run build        # 型チェック + dist/ に出力（ランディング 16 ページ・sitemap.xml・robots.txt も）
npm run preview      # dist/ を /bosai_site/shoumei/ の下で配信して確認
npm run e2e          # E2E（build してから Playwright。mobile 390×844 と desktop）
npm run verify       # typecheck → test → build → e2e
npm run gen:assets   # OGP 画像・アイコン（public/*.png）を作り直す（Playwright・日本語フォント）
```

公開用の成果物は `dist/` です。GitHub Pages では `dist/` の中身を `/bosai_site/shoumei/` に置いてください。

## ビルド時の環境変数

| 変数 | 内容 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾 `/`）。canonical・OGP・sitemap に使う | `https://bubbleman3333.github.io/bosai_site/shoumei/` |
| `VITE_BASE` | 配信パス（Vite の base） | `VITE_SITE_URL` のパス部分 |
| `VITE_CONTACT_EMAIL` | フッターの「お問い合わせ」の mailto、規約・ポリシーの連絡先、ご意見の mailto | 「お問い合わせ（準備中）」「【連絡先】」（ビルド時に警告） |
| `VITE_APPS_ROOT` | 「ほかの無料ツール」のリンク先の置き場所 | `/bosai_site/` |
| `VITE_ADS_ENABLED` | `true` で広告枠を有効化 | オフ（外部通信 0 件） |
| `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | AdSense の値（上と 3 つそろったときだけ表示） | — |
| `VITE_NOINDEX` | `true` で noindex・robots で全拒否（検証用ビルド） | インデックス許可 |

連絡先メールアドレスはソースに書いていません（E2E で確認）。運営者名は `【運営者名】` のまま（`src/site.ts`、`terms/`、`privacy/`）。
広告枠は画面の説明部分にだけ置き、**印刷・書き出す画像（canvas で描く）には入りません**。

```bash
cd apps/shoumei && npm ci && VITE_CONTACT_EMAIL=… npm run build
```

## 機能

1. **撮影・読み込み**: ファイル選択・ドラッグ＆ドロップ・貼り付け（Ctrl/⌘+V）・カメラ撮影（getUserMedia、規格の比率のガイド枠と顔の楕円、タイマー 3/5/10 秒、前後カメラの切り替え、画面は鏡表示・保存は実際の向き）、図形のサンプル。EXIF の向きを反映、長辺 2000 px に縮めて処理
2. **サイズ**（`src/lib/specs.ts`）: 履歴書（縦 40 × 横 30）、パスポート（縦 45 × 横 35、頭頂〜あご 34 ± 2 mm・上の余白 4 ± 2 mm の目安線）、マイナンバーカード（縦 45 × 横 35）、運転免許（縦 30 × 横 24）、在留カード（縦 40 × 横 30）、受験票 3 種、ビザ 3 種（51×51・50×50・48×33）、就活、自由サイズ（10〜120 mm）。各サイズに出典の機関名と「申請先の最新の案内を確認」を表示
3. **調整**: ドラッグ・ピンチ・ホイールで位置と拡大（指の下を中心に拡大）、傾き補正（±45°）、頭頂とあごの位置ガイド・中心線、枠に余白が出たら警告、明るさ・コントラスト・鮮やかさ・色味、モノクロ、背景を白・オフホワイト・青・グレー・任意の色に近づける簡易処理（上と左右の端の色を基準にした色の近さによる塗りつぶし＋境目のぼかし＋手動ブラシ「背景にする／元に戻す」。機械学習モデルは読み込まない）
4. **出力**: L 判（89×127）・2L 判・はがき・A4 に同じ写真を面付け（向きは自動で多く入るほう、枚数指定、余白・間隔、切り取り線（トンボ／枠線／なし）、余白にサイズ表記）。違うサイズの混在（最大 4 種を追加、入りきらない枚数を表示）。JPEG / PNG の保存（用紙と同じ比率なのでプリントで実寸）、印刷（用紙と同じ mm の `@page`）、PDF（JPEG をそのまま埋め込む自前生成）、写真 1 枚の保存。写真の実効解像度（dpi）を表示し、300 dpi 未満で警告。書き出しは 300 / 350 / 400 dpi
5. **便利機能**: 前回の設定を記憶（写真は既定で保存しない。「写真もこの端末に保存する」をオンにしたときだけ端末内に保存、オフで削除）、元に戻す・やり直す（Ctrl/⌘+Z、Ctrl/⌘+Shift+Z）、キーボード操作（矢印・＋−・［］・Ctrl/⌘+S・Ctrl/⌘+P・?）、ダークモード（画面のみ。書き出す画像は常に白地）、スマホ対応
6. **リピーター化**: `src/retention/`（全アプリ同一の core・mount・style）。ホーム画面に追加・ヒント・次はこれ（Rireki・Chijimi）・更新情報・ご意見。Service Worker（オフライン）
7. **SEO**: トップ + 用途別ランディング 16 ページを静的生成。各ページに固有の title・description・h1・説明・使い方・FAQ（`FAQPage`）・パンくず（`BreadcrumbList`）、トップは `WebApplication`。canonical・OGP 画像・sitemap.xml・robots.txt。ランディングは用途に合わせたサイズ・用紙・タブで開く。申請の可否は申請先の基準によることを各ページに明記
8. フッターに お問い合わせ・利用規約・プライバシーポリシー・「ほかの無料ツール」（Dougubako・Rireki・Chijimi・Atena）

| path | name |
|---|---|
| `/` | トップ |
| `rirekisho/` | 履歴書の写真（縦 40 × 横 30 mm） |
| `passport/` | パスポートの写真（縦 45 × 横 35 mm） |
| `mynumber/` | マイナンバーカードの写真 |
| `menkyo/` | 運転免許の写真（縦 30 × 横 24 mm） |
| `zairyu-card/` | 在留カードの写真（縦 40 × 横 30 mm） |
| `juken/` | 受験票・資格試験の写真 |
| `visa/` | ビザ（査証）の写真 |
| `shuukatsu/` | 就活・エントリーシートの写真 |
| `l-ban/` | 証明写真を L 判に印刷 |
| `2l-ban/` | 証明写真を 2L 判に印刷 |
| `convenience-print/` | コンビニ印刷用のデータ |
| `haikei-shiro/` | 証明写真の背景を白にする |
| `size-ichiran/` | 証明写真のサイズ一覧 |
| `smartphone/` | スマホで証明写真を作る |
| `jiyuu-size/` | 自由なサイズの証明写真 |
| `a4-insatsu/` | A4・はがきにまとめて印刷 |

## 構成

```
src/lib/specs.ts      サイズ（出典つき）・用紙・mm→px・頭頂とあごのガイド・dpi の目安
src/lib/layout.ts     面付け（格子・混在の棚詰め・向きの自動選択・トンボ）
src/lib/transform.ts  切り抜きの行列（位置・拡大・回転）・逆変換・実効 dpi・余白の判定・指の下を中心に拡大
src/lib/imageops.ts   色の調整・色の距離・塗りつぶし・ブラシ・境目のぼかし・背景の合成
src/lib/render.ts     canvas の描画（読み込み・調整後の画像・写真 1 枚・用紙）、保存・印刷、図形のサンプル
src/lib/pdf.ts        JPEG 1 枚の PDF
src/lib/storage.ts    設定（と、オンのときだけ写真）の保存
src/components/       Editor（位置合わせ・ブラシ）・Camera・SizePanel・PrintPanel・AdSlot・ui
src/site.ts           ページの文言・SEO・フッター（ビルド時の HTML 生成とアプリで共用）
src/retention/        リピーター化（全アプリ同一。config.ts だけアプリごと）
```

## テスト

- 単体（Vitest）: 41 件
- E2E（Playwright、mobile 45 件 + desktop 17 件 = 62 件）: 画像読み込み→サイズ選択→調整→L 判の面付け（書き出し JPEG が 1051×1500 px・L 判の比率）→PDF→印刷レイアウト（`#print-area` の mm と `@page`）、2L 判・はがき・A4 の枚数、混在、写真 1 枚の寸法と背景白・青・モノクロの画素、ブラシと元に戻す、dpi 警告、キーボード、設定の記憶と写真を保存しない既定、自由サイズ、ダーク（書き出しは白地）・広告なし、ドラッグ＆ドロップ、偽のメディアでのカメラ撮影、外部通信 0 件、各ランディング（SEO・構造化データ・初期状態）、CLS、axe（ライト・ダーク）、リピーター化、ほかの無料ツール
- スクリーンショット: `docs/`（人物写真は使わず、図形のイラストで）
