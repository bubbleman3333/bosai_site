# Kumihan OG（仮称）— 日本語に強い OGP 画像生成 API（MVP）

`GET /api/og?template=blog&title=日本語のタイトル` で 1200×630 の PNG を返す、開発者向けの OGP 画像生成 API。
禁則処理・文節単位の改行（BudouX）・行バランス・枠（幅と高さ）に収まるまでの自動縮小を最初から備え、和文フォントを同梱している。
設計と仕様は [PLAN.md](./PLAN.md) を参照。

> このディレクトリは防災サイトのリポジトリを一時的に借りているだけで、`apps/og-api/` の外には依存も変更もない。

## 起動方法

Node.js 22 以上。外部ネットワーク・認証情報は不要（フォントは npm パッケージに同梱）。

```bash
cd apps/og-api
npm install
npm run dev          # http://localhost:8787/ （PORT で変更可）
```

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバ（tsx watch） |
| `npm start` | サーバ起動 |
| `npm test` | 単体テスト（Vitest） |
| `npm run typecheck` | 型チェック（`tsc --noEmit`） |
| `npm run gallery` | 全テンプレ × 代表文言を `out/` に PNG 出力（`out/index.html` で一覧） |
| `node scripts/screenshot.cjs` | LP を Playwright で 1280px / 375px 撮影し、デモ操作と事前登録を確認（サーバ起動中に実行。Playwright は別途必要） |

## 使い方

```bash
# 最小
curl -o og.png 'http://localhost:8787/api/og?title=%E3%81%93%E3%82%93%E3%81%AB%E3%81%A1%E3%81%AF'

# 任意項目つき（curl にエンコードさせる）
curl -G -o og.png 'http://localhost:8787/api/og' \
  --data-urlencode 'template=paper' \
  --data-urlencode 'title=「檸檬」と「薔薇」――日本語の文字組みを、ちゃんと美しく' \
  --data-urlencode 'subtitle=禁則処理と自動縮小を URL ひとつで。' \
  --data-urlencode 'site=kumihan.dev' --data-urlencode 'date=2026-11-30' \
  --data-urlencode 'key=og_live_free_demo000000000000'

# 組版結果だけ確認（JSON、カウント対象外）
curl -G 'http://localhost:8787/api/og' --data-urlencode 'title=今日は良い天気です。明日も晴れるでしょう。' --data-urlencode 'debug=1'
```

```html
<meta property="og:image" content="http://localhost:8787/api/og?title=...&key=og_live_free_demo000000000000">
```

- テンプレ: `blog`（既定）/ `minimal` / `gradient` / `terminal` / `paper` / `event` / `news`
- 主なパラメータ: `title`（必須）, `subtitle`, `site`, `author`, `date`, `tag`（カンマ区切り 3 個まで）, `theme`, `accent`, `bg`, `font`（sans/serif/rounded）, `align`, `size`（og/twitter/square）, `scale`（1/2）, `key`, `debug`
- 全仕様・エラー一覧・ヘッダ: LP の `/docs`、または `GET /api/templates`

### プラン

料金・枚数・機能の唯一の情報源は `src/core/store/plans.ts`（`GET /api/plans`）。LP・docs の表はこの JSON から描画し、下の表はテスト（`test/plans.test.ts`）で一致を確認している。

<!-- plans-table:start -->
| プラン | 月額（税込） | 枚数 | 分間レート | 透かし |
|---|---|---|---|---|
| デモ | – | 100 / 日 | 20 | あり |
| Free | ¥0 | 1,000 / 月 | 10 | あり |
| Hobby | ¥980 | 10,000 / 月 | 60 | なし |
| Pro | ¥2,980 | 100,000 / 月 | 300 | なし |
| Business | ¥9,800 | 500,000 / 月 | 600 | なし |
<!-- plans-table:end -->

分間レートは新規レンダリングと `debug=1` にだけ掛かる（キャッシュヒット・304 は対象外）。

### シードキー（MVP。発行 UI は無い）

| プラン | キー | 上限 |
|---|---|---|
| （キー無し）デモ | – | 上の表のデモ |
| Free | `og_live_free_demo000000000000` | 上の表の Free |
| Hobby | `og_live_hobby_demo00000000000` | 上の表の Hobby |
| Pro | `og_live_pro_demo0000000000000` | 上の表の Pro |

数えるのは新規レンダリングのみ（キャッシュヒット・304・debug・エラーは数えない）。ストアはメモリ上（`MemoryKV`）なので、再起動で使用量・事前登録はリセットされる。

## 構成

```
src/
  server.ts            Node 起動（フォント読込・シードキー投入・ウォームアップ）
  app.ts               createApp(deps): Hono アプリ（Node 非依存）
  routes/ middleware/  /api/og・メタ・事前登録、認証・レート/使用量
  core/                ★ Node 非依存（Workers へ移植可能）
    typeset/           組版エンジン（normalize → tokenize → measure → break → fit → balance）
    templates/         テンプレ 7 種と共通部品
    render.ts          params → satori(SVG) → Rasterizer(PNG)
    params.ts errors.ts color.ts fonts.ts h.ts store/(kv, lru, plans)
  node/                fonts.ts（woff 読込）・rasterizer.ts（resvg-js）・static.ts（LP 配信）
public/                LP（index.html）とドキュメント（docs.html）。ビルド不要
scripts/               gallery.mjs, screenshot.cjs
test/                  Vitest
```

### フォントの採用方式（PLAN §11 ステップ 2 の検証結果）

fontsource の `*-japanese-<weight>-normal.woff` を直接使う方式を採用（代替案は不要だった）。
- satori・opentype.js とも読み込めることを確認。1 ファイル約 1.6MB・約 6,900 字（ASCII・かな・JIS 第 1/第 2 水準相当）。「檸檬」「薔薇」「憂鬱」は描画できる。
- 収録外: 「髙」などの一部異体字、丸数字「①」、`―`(U+2015)。U+2015 は `—` に置換、その他は除去（豆腐を出さない）。
- M PLUS Rounded 1c は収録字数が少ない（約 5,400 字）ため、無い字は Noto Sans JP で補う（計測も satori も同じ順の代替チェーン）。
- satori は既定の `box-sizing` が content-box、`radial-gradient` が描画されない点に注意（`h.ts` で border-box を既定化、ドットは div で描画）。

## 確認結果（2026-11-30、ローカル）

| 項目 | 結果 |
|---|---|
| `npm test` | 6 ファイル・46 テスト すべて成功（組版 T1〜T16、パラメータ、API、制限、テンプレ） |
| `npm run typecheck` | エラーなし |
| 計測幅と satori 描画幅の差（T16） | 10 文 × 3 書体で 2% 以内 |
| `curl /api/og?title=こんにちは` | 200・PNG 1200×630 |
| gallery（7 テンプレ × 短文/任意項目すべて/長文/禁則文言 ＋ サイズ違い = 30 枚） | 目視で重なり・はみ出し・豆腐なし |
| 性能（ウォーム） | MISS 約 50ms/枚、HIT 約 2ms、`If-None-Match` で 304 |
| LP 1280px / 375px（Playwright） | 崩れなし・横スクロールなし・コンソールエラーなし |
| LP 操作 | テンプレ変更＋タイトル入力 → プレビュー更新、URL コピー、事前登録（Pro）→「登録しました」まで成功 |
| `git status` | `apps/og-api/` の外に差分なし |

## 今後の課題

- **永続化**: `MemoryKV` は再起動で消える。本番は Workers KV / D1 / Durable Objects（使用量の正確なカウントは原子的なカウンタが必要）。
- **デプロイ**: Cloudflare Workers へ（`Rasterizer` を resvg-wasm に、フォントは R2、PNG は Cache API）。あるいは Node のまま Fly.io / Cloud Run ＋ CDN。
- **キー発行・課金**: マジックリンクのダッシュボード、Stripe Checkout（円建て）。現状はシードキーのみ・有料プランは事前登録のみ。
- **署名付き URL・許可ドメイン**（キーが URL に露出する問題への対策）。
- **絵文字**（Twemoji 同梱）、ロゴ・アバター画像（SSRF 対策込み）、`tategaki`（縦書き）テンプレ（任意ステップのため未実装）。
- **組版の改善余地**: BudouX の境界が不自然な場合の補正、balance 時の文節境界優先度の重み付け、ぶら下げ組み。
- **起動時間・メモリ**: 和文フォント 9 本（約 15MB）を起動時に全読込している。未使用ファミリの遅延ロード。
- **競合価格**は二次情報ベース（PLAN 出典参照）。LP には他社の具体価格を載せていない。本番前に公式ページで再確認。
- 本番化時にはプライバシーポリシー・特商法表記が必要（事前登録メールの扱いを含む）。
