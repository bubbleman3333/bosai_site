# 推し活いきもの診断（MVP）

「あなたの推し方、いきものに例えると？」— 12 問・約 1 分・全 12 タイプの診断サイト。
推し活の行動 4 成分（通う・叫ぶ・掘る・積む）の配合から、メイン × サブ成分で 12 種のいきものを判定します。
仕様の詳細は [PLAN.md](./PLAN.md)。

- 技術: Vite + TypeScript（strict）+ Preact + Vitest（jsdom）+ @testing-library/preact
- 静的配信のみ。サーバー・外部 API・外部フォント／CDN への通信なし（フォント・絵はすべて同梱）
- このディレクトリは単独のプロジェクト。リポジトリ直下の防災サイトとは無関係です

## 使い方

```bash
cd apps/shindan
npm install
npm run dev        # 開発サーバー http://localhost:5173/
npm test           # 単体テスト（Vitest）
npm run typecheck  # tsc --noEmit
npm run build      # dist/ に出力（型チェック込み）
npm run preview    # dist/ をローカル配信して確認
npm run gen:og     # OGP 画像 public/og/*.png を再生成（下記）
```

### 環境変数（`.env`、例は `.env.example`）

| 変数 | 既定 | 説明 |
|---|---|---|
| `VITE_SITE_URL` | `https://example.com` | 公開先の絶対 URL（末尾スラッシュなし）。`og:image`・`og:url`・シェア URL に使う。**本番では必ず設定**（既定値のままビルドすると警告が出る） |
| `VITE_BASE` | `/` | サブパス配信時のベースパス（例 `/shindan/`）。ルーティングとアセット参照が追従する |

### 出力物

`npm run build` で次が出力されます。`dist/` をそのまま静的ホスティングに置けば動きます。

- `dist/index.html` — トップ（既定 OGP: `og/default.png`）
- `dist/t/<id>/index.html` × 12 — タイプごとの OGP 付き HTML（クローラーは JS を実行しないため、ビルド時に `vite.config.ts` 内のプラグインで書き出し）
- `dist/og/*.png` — OGP 画像 13 枚（1200×630）

ホスティング側の設定: 未知のパスは `index.html` を返す（SPA フォールバック）と 404 画面が出ます。返さない場合はホスティングの 404 になります。

### OGP 画像の再生成

`npm run gen:og` は build → `vite preview` → Playwright で `/?og=<id>`（OGP 用 Canvas だけを描く隠しモード）を開き、
`canvas.toDataURL()` を `public/og/` に保存します。生成済みの PNG はコミットしてあるので、通常のビルドにブラウザは不要です。
Playwright は `package.json` の依存に入れていません（実行環境にグローバルで入っている前提。`require('playwright')` が解決できること）。
タイプ名・キャッチ・カードのデザインを変えたら再生成してください。

## 画面

| パス | 内容 |
|---|---|
| `/` | トップ → 「診断スタート」で同じ URL のまま質問 12 問 |
| `/t/<id>/?me=1` | 本人向け結果（成分 %、結果カード画像のダウンロード、シェア、事前登録など）。回答は `sessionStorage` の `shindan:last` に保存。データが無い／一致しない場合は訪問者表示 |
| `/t/<id>/` | 訪問者向けタイプ紹介（上下に「あなたも診断する」）。シェアされる URL は常にこちら |
| その他 | 404 |

## 構成

```
src/data/      elements.ts（4 成分）questions.ts（12 問）types.ts（12 タイプ）animals.ts（絵の URL）
src/lib/       scoring.ts（採点・同点処理）route.ts share.ts ogp.ts card.ts（Canvas 描画）wrapText.ts
               storage.ts analytics.ts shuffle.ts config.ts
src/components/ 画面と部品（Top / Quiz / Result / TypeDetail / NotFound / ResultCard / ShareButtons / AdSlot …）
src/styles/    tokens.css（配色トークン）base.css
scripts/       gen-og.mjs
tests/         Vitest（採点・データ・シェア・OGP・折り返し・ルート・計測・画面フロー）
```

### 採点ルール（要約）

各問の 4 択が 4 成分に 1 つずつ対応し、選んだ成分に +1。最高点がメイン、残りの最高点がサブ。
同点は「より後ろの質問で選ばれた成分」が勝ち、どちらも 0 点なら `go > say > dig > buy`。

### 計測

`src/lib/analytics.ts` の `track()` が `window.dataLayer` に積みます（既定で外部送信なし）。
`setAnalyticsAdapter(fn)` で GA4・Plausible などに差し替え可能。
イベント: `view_top` `quiz_start` `quiz_answer` `quiz_complete` `view_type` `share_click` `card_download` `affiliate_click` `premium_interest` `retry`

### 収益化まわり（プレースホルダ）

- 広告枠 2 か所（`AdSlot`: トップ下・結果下）— 点線枠に「広告」ラベル。実際の広告タグは未設置
- アフィリエイト枠（`AffiliateSlot`）— タイプごとの 3 カテゴリ。リンクは `href="#"` のプレースホルダ、「PR」表記
- 有料レポート事前登録（`PremiumCta`）— 押下を計測して `localStorage` に記録するだけ。決済・個人情報の収集なし

## 確認済みのこと

- `npm run build` / `npm test`（8 ファイル 44 件）/ `npx tsc --noEmit` が通る
- Playwright で 360px・1280px 幅を通し確認: キーボードのみで 12 問を完走 → 結果表示 → カード PNG（1080×1350）ダウンロード、
  タイプページ直アクセス、404、ブラウザの「戻る」。横スクロールなし、コンソールエラーなし、外部ホストへのリクエストなし
- PLAN.md 3・4 章の文章がデータに一字一句入っていることをスクリプトで照合

## 今後の課題

- `VITE_SITE_URL` を本番 URL にしてビルドし、X・LINE のカードプレビューを実機で確認する
- 公開前に名称「推し活いきもの診断」の重複を検索して確認する
- 広告タグ・アフィリエイトリンク（実 URL）・計測サービス（GA4 など）の接続
- フォント CSS が約 210KB（unicode-range 分割の宣言が多い）。使う文字だけにサブセット化すると軽くなる
- 結果の偏りを `quiz_complete {type}` の分布で見て、選択肢を調整する
- 推し友 2 人相性診断、ジャンル別版などの続編（PLAN.md 12 章）
- E2E（Playwright）テストをリポジトリに組み込む（今回は手元のスクリプトで確認のみ）

## クレジット

- いきものイラスト: [Twemoji](https://github.com/jdecked/twemoji) © Twitter, Inc and other contributors — [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/)（`src/assets/animals/`）
- フォント: [Zen Maru Gothic](https://fonts.google.com/specimen/Zen+Maru+Gothic)（SIL Open Font License 1.1、`@fontsource/zen-maru-gothic` で同梱）

娯楽目的のコンテンツです。性格や適性を判定するものではありません。
