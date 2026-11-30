# OGP画像 自動生成API「Kumihan OG」MVP 実装計画

> **料金表の最新は [PLAN-phase2.md](./PLAN-phase2.md) §B**（実装上の唯一の情報源は `src/core/store/plans.ts`）。

> 仮称: **Kumihan OG**（組版 OG）。開発者向けの OGP 画像（SNS シェア用サムネイル）生成 API。
> この文書は実装担当セッション向けの指示書。**`apps/og-api/` の外は一切変更しない**（リポジトリは防災サイトからの一時的な間借り）。
> デプロイなし・有料API なし・認証情報なし。すべてローカルで動作確認できること。

---

## 0. 一言でいうと

`GET /api/og?template=blog&title=日本語のタイトル` で 1200×630 の PNG が返る。
売りは 2 点だけ。

1. **日本語の文字組みがきれい** — 禁則処理、文節単位の改行（BudouX）、行のバランス調整、枠（幅と高さの両方）に収まるまでの自動縮小、和文フォント同梱。
2. **URL パラメータだけで使える** — テンプレ編集画面もSDKも不要。`<meta property="og:image">` に URL を書くだけ。

---

## 1. 競合と価格の比較

価格は 2026-11 時点の Web 検索による。**公式ページで直接確認できたものは無く、二次情報源ベース**（下の「出典」参照）。LP の比較表には具体的な他社価格を載せず、「自前実装 / テンプレ型SaaS / 本サービス」の特徴比較にとどめること。

| サービス | 方式 | 価格（月額・目安） | 無料枠 | 日本語組版 | 弱点（＝こちらの機会） |
|---|---|---|---|---|---|
| Vercel OG (`@vercel/og` / satori) | 自前で JSX を書く OSS ライブラリ | ライブラリ自体は無料（ホスティング費は別） | — | フォントは自分で読み込む。改行は satori 任せで、文節改行・行バランス・高さ方向の自動縮小は自作が必要 | 「コードを書いてデプロイする」手間。日本語フォントのサイズ制限との戦いは各自 |
| Bannerbear | GUI テンプレ＋REST API | $49（1,000 credits）/ $149（10,000）/ $299（50,000） | トライアル 30 credits | 汎用。和文禁則は売りにしていない | 高い。テンプレ作成が前提。URL だけでは完結しにくい |
| Placid | GUI テンプレ＋REST/URL API | $19（500 credits）/ $39（2,500）/ $89（25,000）/ $249（100,000） | 無料プランなし（トライアルのみ） | 汎用 | テンプレを作る手間。クレジット制が分かりにくい |
| OGPeek など新興 OG 専用 API | URL パラメータ型 | $9（10,000枚）程度 | 50枚/日 | 英語圏向け | 日本語フォント・禁則なし |
| HTML/CSS to Image 系 | HTML を投げる | $14〜 | 少量 | ブラウザ依存 | 遅い・高い・HTML を自分で書く |
| （参考）ScreenshotOne | スクリーンショット API | $17（2,000）/ $79（10,000）/ $259（50,000） | 100枚/月 | — | 個人運営で成立する価格帯・プラン構成の参考 |

### 差別化（LP のコピーにもそのまま使う）

- **禁則・文節改行・自動縮小が最初から入っている。** 「、」で始まる行、1 文字だけ残る最終行、はみ出すタイトルが起きない。
- **和文フォント同梱。** Noto Sans JP / Noto Serif JP / M PLUS Rounded 1c を選ぶだけ。
- **URL だけ。** テンプレを GUI で作らない。7 種の完成テンプレ＋色とフォントの上書き。
- **速い・安い。** ヘッドレスブラウザを使わない（satori + resvg）ので原価が低く、価格を 1 桁下げられる。
- **日本語ドキュメント・円建て。**

### 価格（決定）

カウント対象は「**新規レンダリング 1 回 = 1 枚**」。同一 URL のキャッシュヒットは数えない。

| プラン | 月額（税込） | 枚数/月 | レート | 透かし | 備考 |
|---|---|---|---|---|---|
| **Free** | ¥0 | 1,000 | 10 req/分 | 右下に小さく `kumihan-og` | クレカ不要。全テンプレ可 |
| **Hobby** | ¥980 | 10,000 | 60 req/分 | なし | 個人ブログ・個人開発向け |
| **Pro** | ¥2,980 | 100,000 | 300 req/分 | なし | 署名付きURL、アクセント色・フォント全開放、メールサポート |
| **Business** | ¥9,800 | 500,000 | 600 req/分 | なし | カスタムテンプレ・自社フォント持ち込み（将来） |

- キー無し（デモ）: 透かしあり、IP ごとに 20 req/分・100 枚/日。LP のプレビューと「まず試す」用。
- 有料 3 プランは MVP では**事前登録ボタンのみ**（決済なし）。超過課金は MVP では扱わず 429 を返す。
- 根拠: Placid $19/500枚・Bannerbear $49/1,000枚に対し 1/10 以下の単価。Free 1,000 枚は個人ブログなら実質使い放題で、口コミ（Zenn/Qiita）狙い。

---

## 2. 技術選定

**Node.js 22 + Hono (`@hono/node-server`) + satori + `@resvg/resvg-js` + BudouX + opentype.js、TypeScript、テストは Vitest。**

| 候補 | 判定 | 理由 |
|---|---|---|
| Cloudflare Workers + satori + resvg-wasm（wrangler dev） | 不採用（将来の移行先） | (1) 和文フォントは 1 ウェイト数 MB あり、Workers のバンドルサイズ上限に MVP 初日から当たる（R2/KV 配置が必要になる）。(2) `wrangler dev` は workerd のダウンロードと WASM バンドル設定が要り、このサンドボックスで確実に動く保証がない。(3) テストが組みにくい |
| **Node + Hono**（採用） | 採用 | `npm install && npm run dev` だけで完結。フォントはファイルから読むだけ。Vitest で PNG まで単体テストできる。**Hono は Workers でもそのまま動く**ので、ルーティング・認証・組版コードは移行時に書き直さない |

移行を楽にするための制約（必ず守る）:

- `src/core/`（組版・テンプレ・レンダリング）は **Node API に依存しない**（`fs` / `path` / `process` 禁止）。フォントの `ArrayBuffer` とストアは外から注入する。
- SVG→PNG は `Rasterizer` インターフェース 1 つに閉じ込める（MVP 実装は resvg-js、将来 resvg-wasm に差し替え）。
- 使用量カウント・レート制限・キー・事前登録は `KVStore` インターフェース（`get/put/delete`＋TTL）越しに使う。MVP 実装は `MemoryKV`。
- Node 依存は `src/server.ts`（起動）と `src/node/`（フォント読込・静的配信）だけ。

依存パッケージ（実装時点の最新安定版を入れ、`package-lock.json` をコミット）:
`hono`, `@hono/node-server`, `satori`, `@resvg/resvg-js`, `budoux`, `opentype.js`, `@fontsource/noto-sans-jp`, `@fontsource/noto-serif-jp`, `@fontsource/m-plus-rounded-1c`, `@fontsource/jetbrains-mono` / dev: `typescript`, `tsx`, `vitest`, `@types/node`。
JSX は使わず、satori には素のオブジェクト（`{ type, props }`）を渡す小さなヘルパ `h()` を使う（ビルド設定を減らすため）。

---

## 3. API 仕様

ベース URL（ローカル）: `http://localhost:8787`

### 3.1 エンドポイント

| メソッド | パス | 内容 |
|---|---|---|
| GET / HEAD | `/api/og` | PNG を返す（本体） |
| GET | `/api/templates` | テンプレ一覧と受け付けるパラメータの JSON（LP とドキュメントが利用） |
| GET | `/api/usage?key=...` | そのキーの当月使用量 `{ plan, limit, used, remaining, resetAt }` |
| POST | `/api/waitlist` | 有料プラン事前登録 `{ email, plan }` → `{ ok: true }` |
| GET | `/healthz` | `{ ok: true }` |
| GET | `/`, `/docs`, `/assets/*` | ランディングページ・ドキュメント・静的ファイル |

### 3.2 `/api/og` パラメータ

すべてクエリ文字列（UTF-8 パーセントエンコード）。未知のパラメータは無視。

| 名前 | 必須 | 既定 | 値・制約 |
|---|---|---|---|
| `template` | – | `blog` | §4 の ID。未知なら 400 `unknown_template` |
| `title` | ✔ | – | 1〜200 文字（前後空白除去後、書記素単位）。`\n` で明示改行可（最大 3 つ） |
| `subtitle` | – | – | 〜120 文字。リード文 |
| `site` | – | – | 〜40 文字。サイト名 |
| `author` | – | – | 〜40 文字 |
| `date` | – | – | 〜30 文字。自由文字列（整形しない） |
| `tag` | – | – | 〜20 文字。カンマ区切りで最大 3 個 |
| `theme` | – | テンプレ既定 | `dark` \| `light` |
| `accent` | – | テンプレ既定 | `#` 無しの 3/6 桁 hex（例 `39ff14`） |
| `bg` | – | テンプレ既定 | 同上（単色背景の上書き。対応テンプレのみ） |
| `font` | – | テンプレ既定 | `sans` \| `serif` \| `rounded` |
| `align` | – | テンプレ既定 | `left` \| `center` |
| `size` | – | `og` | `og`=1200×630 / `twitter`=1200×600 / `square`=1200×1200 |
| `scale` | – | `1` | `1` \| `2`（2 は 2400×1260。Free/デモは 1 のみ → 403 `plan_required`） |
| `key` | – | – | API キー。`Authorization: Bearer <key>` でも可。無しはデモ扱い |
| `debug` | – | – | `1` で PNG の代わりに組版結果 JSON（行分割・採用フォントサイズ）を返す。カウント対象外・レート制限は対象 |

正規化: 文字列は NFC 正規化、制御文字除去、連続空白を 1 つに。色は小文字 6 桁へ。**キャッシュキー = 正規化後パラメータを名前順に並べた文字列＋テンプレバージョン＋プラン由来の透かし有無の SHA-256**（`key` 自体は含めない）。

絵文字: MVP ではグリフを持たないので**除去して描画**（ドキュメントに明記）。外部画像（ロゴ・アバター URL）は SSRF 対策が必要なので **MVP では非対応**。

### 3.3 成功レスポンス

```
200 OK
Content-Type: image/png
Cache-Control: public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800
ETag: "<キャッシュキー先頭16桁>"
X-OG-Cache: HIT | MISS
X-OG-Render-Ms: 42
X-OG-Font-Size: 64            # タイトルの採用フォントサイズ
X-RateLimit-Limit: 1000       # 月間上限
X-RateLimit-Remaining: 987
X-RateLimit-Reset: 1764547200 # 翌月1日 00:00 UTC の epoch 秒
```

- `If-None-Match` が一致すれば `304`（本文なし、カウントしない）。
- サーバ内 LRU（最大 200 件・合計 64MB 目安）にヒットしたら `X-OG-Cache: HIT`、**月間カウントは増やさない**。
- デモ（キー無し）は `Cache-Control: public, max-age=3600`。

### 3.4 エラー

JSON で返す（`Content-Type: application/json; charset=utf-8`、`Cache-Control: no-store`）。

```json
{ "error": { "code": "title_required", "message": "title は必須です。", "param": "title", "docs": "/docs#errors" } }
```

| HTTP | code | 条件 |
|---|---|---|
| 400 | `title_required` | title が無い／空 |
| 400 | `param_too_long` | 文字数上限超過（`param` に名前） |
| 400 | `invalid_param` | 色・enum・size などの形式不正 |
| 400 | `unknown_template` | template が未定義（`message` に候補一覧） |
| 401 | `invalid_key` | key が存在しない／無効化済み |
| 403 | `plan_required` | そのプランで使えない機能（`scale=2` など） |
| 404 | `not_found` | 未定義パス |
| 405 | `method_not_allowed` | `/api/og` への POST など |
| 429 | `rate_limited` | 分間レート超過。`Retry-After` 秒 |
| 429 | `quota_exceeded` | 月間上限超過。`X-RateLimit-Reset` 付き |
| 500 | `render_failed` | 内部エラー（詳細はログのみ、スタックは返さない） |

### 3.5 認証・カウント・レート制限

- キー形式: `og_live_` + 24 桁英数字。MVP は**シードキーを起動時に MemoryKV へ投入**（`src/data/seed-keys.ts`）:
  `og_live_free_demo000000000000`(free) / `og_live_hobby_demo00000000000`(hobby) / `og_live_pro_demo0000000000000`(pro)。README とドキュメントに記載。発行 UI は作らない。
- 月間カウント: KV キー `usage:{keyId}:{YYYY-MM}`（UTC）。**レンダリング成功後に +1**（失敗・キャッシュヒット・304・debug は数えない）。上限到達後の MISS は 429。
- 分間レート: 固定ウィンドウ `rl:{keyId|ip}:{epoch分}`、TTL 120 秒。デモの日次上限は `demo:{ip}:{YYYY-MM-DD}`。
- IP は `x-forwarded-for` 先頭 → 無ければソケットのアドレス。
- テスト用に上限値と「現在時刻」を注入できるようにする（`createApp({ kv, now, plans })`）。
- 注意書き（ドキュメントに載せる）: OGP の URL は公開されるためキーも公開情報になる。MVP は「公開キー」と割り切り、Pro 以上で署名付き URL（§10）を将来提供。

---

## 4. テンプレート（7 種＋任意 1 種）

共通: キャンバス 1200×630（`size` で変化）、セーフエリアは外周 64px。タイトル枠の幅・高さは各テンプレが宣言し、組版エンジン（§6）がその枠に収める。各テンプレは `src/core/templates/<id>.ts` で次を export する。

```ts
export const template: TemplateDef = {
  id: 'blog', name: 'ブログ', version: 1,
  defaults: { theme: 'dark', font: 'sans', align: 'left', accent: '39ff14' },
  supports: ['subtitle', 'site', 'author', 'date', 'tag', 'bg'],
  titleBox: (canvas) => ({ width, height, maxFontSize: 76, minFontSize: 36, maxLines: 4, lineHeight: 1.35, weight: 700 }),
  render: (ctx) => h('div', { style: {...} }, ...),   // ctx.titleLines は組版済みの行配列
};
```

| ID | 名前 | 既定 | デザイン |
|---|---|---|---|
| `blog` | ブログ（既定） | dark / sans / 左 | 背景 `#070b14`。左上にタグのピル（アクセント枠線）。中央やや上に大きな太字タイトル。下端にサイト名（左）と著者・日付（右）。左端に 8px のアクセント縦線。右下に薄いドットグリッド |
| `minimal` | ミニマル | light / sans / 左 | 白背景に黒文字のみ。上に細いアクセント線 1 本、下に小さくサイト名。余白を広く |
| `gradient` | グラデーション | dark / sans / 中央 | アクセント色から色相を約 60° ずらした 2 色の斜めグラデ背景。中央に白文字タイトル（文字影は使わず、内側に半透明黒 12% のパネル）。下中央にサイト名 |
| `terminal` | ターミナル | dark / sans(+mono) / 左 | 角丸ウィンドウ枠＋信号機風 3 ドット。1 行目に `$ cat <site>` をモノスペースで、本文にタイトル、末尾にアクセント色のブロックカーソル。技術記事向け |
| `paper` | 和文・明朝 | light / serif / 左 | 生成り `#f6f1e7` に墨色 `#1c1b19`、Noto Serif JP。細い二重罫の内枠、朱色 `#c8372d` の小さな角印風タグ。エッセイ・読み物向け |
| `event` | イベント・登壇 | dark / sans / 左 | 上部にアクセント色の帯（タグ＝イベント名）。タイトル、下段に `date`（大きめ）と `author`（登壇者）、`subtitle` を会場として表示 |
| `news` | ニュース・お知らせ | light / sans / 左 | 左に太い色帯＋カテゴリ（tag）の白抜きラベル、タイトルは黒の極太（900 相当が無ければ 700）、下に日付と媒体名。プレスリリース向け |
| `tategaki`（**任意・最後に余力があれば**） | 縦書き | light / serif | 1 文字ずつ絶対配置して右→左に列を組む。「ー」「〜」と括弧類は 90° 回転、「、。」は右上へオフセット。英数字は 1 文字ずつ正立。列数・文字サイズを自動縮小。**受け入れ条件には含めない** |

全テンプレで守ること: テキストは必ず枠内（はみ出し・重なりなし）、任意項目が無いときは詰める（空のピルや区切り線を残さない）、コントラスト比 4.5:1 以上（`accent` 上書き時は文字色を明度で白/黒に自動切替）。

Free/デモの透かし: 右下 64px 内側に `kumihan-og` を 18px・不透明度 55% で。

---

## 5. フォントとライセンス

| 用途 | フォント | ウェイト | ライセンス | 入手 |
|---|---|---|---|---|
| `sans`（既定） | Noto Sans JP | 400 / 700 | SIL OFL 1.1 | `@fontsource/noto-sans-jp` |
| `serif` | Noto Serif JP | 700（＋余裕があれば 400） | SIL OFL 1.1 | `@fontsource/noto-serif-jp` |
| `rounded` | M PLUS Rounded 1c | 700 | SIL OFL 1.1 | `@fontsource/m-plus-rounded-1c` |
| 等幅（terminal、LP） | JetBrains Mono | 400 / 700 | SIL OFL 1.1 | `@fontsource/jetbrains-mono` |

- OFL 1.1 は商用利用・同梱・画像への埋め込みが可能。**フォント単体での販売は不可**、再配布時は著作権表示とライセンス文の同梱が必要。→ `apps/og-api/THIRD_PARTY_LICENSES.md` に各フォントの著作権表示と OFL へのリンクを書き、LP フッタにも「Fonts: Noto Sans JP ほか（SIL OFL 1.1）」と記載。
- **satori は WOFF2 を読めない**（TTF / OTF / WOFF のみ）。fontsource の `files/*-japanese-<weight>-normal.woff` を使う。
- **最初の実装ステップで必ず検証する**: その `.woff` が satori と opentype.js で読め、常用漢字・JIS 第一/第二水準・かな・全角記号を含むこと（例:「鬱」「髙」は無くてもよいが「檸檬」「薔薇」「憂鬱」が出ること）。足りない場合の代替順:
  1. fontsource の数値サブセット（`-[0-119]-`）を全部読み込み、satori の `fonts` 配列に同名ファミリで全件渡す（メモリは増えるが動く）。
  2. `scripts/fetch-fonts.mjs` で GitHub（`notofonts/noto-cjk` もしくは `google/fonts`）から OTF/TTF を `fonts/` に取得（ネットワーク制限で失敗しうる。`fonts/` は `.gitignore`）。
- フォントは起動時に 1 回読み、`ArrayBuffer` を保持。opentype.js の `Font` も同じバッファから作り、幅計測に使う。
- 収録外文字（絵文字など）は「除去」。豆腐（□）を出さない。

---

## 6. 日本語組版の方式（中核）

**satori には改行させない。** 自前で行分割とフォントサイズを決め、1 行 = 1 つの `div`（`white-space: nowrap`）として渡す。こうすると結果が決定的になり、単体テストできる。

配置: `src/core/typeset/`（純関数のみ、Node 非依存）。

### 6.1 処理の流れ

```
入力文字列
 → normalize()      NFC・制御文字除去・絵文字除去・空白整理
 → tokenize()      「分割してはいけない最小単位（トークン）」の列にする
 → fit()            maxFontSize から minFontSize まで 2px 刻みで下げながら breakLines() を試し、
                    「行数 ≤ maxLines かつ 全行の幅 ≤ 枠幅 かつ 行数×fontSize×lineHeight ≤ 枠高」
                    を満たす最大サイズを採用
 → balance()        採用サイズのまま、行の長さのばらつきを減らす
 → （収まらない場合）minFontSize・maxLines で切り、最終行末を「…」にする
出力: { fontSize, lines: string[], truncated: boolean }
```

### 6.2 tokenize（分割禁止単位を作る）

1. `Intl.Segmenter('ja', { granularity: 'grapheme' })` で書記素に分ける（サロゲートペア・結合文字を壊さない）。
2. **BudouX**（`loadDefaultJapaneseParser().parse()`）で文節に分け、文節境界を「望ましい改行位置（優先度 高）」として記録。文節内の文字境界は「可能だが避けたい改行位置（優先度 低）」。
3. 次はまとめて 1 トークンにする（＝中で改行しない）:
   - 連続する半角英数字と `.,:/@#%&+-_'`（英単語・数値・URL・バージョン番号）。ただし 1 トークンが枠幅を超える場合のみ文字単位で分割可。
   - 数字＋単位・助数詞 1 文字（`2026年` `10月` `5個` `30%` `¥980` `$49` のうち、通貨記号＋数字、数字＋`年月日時分秒個件円%％`）。
   - 分離禁止: `……` `――` `──` `〜〜` などの連続、`々` とその直前の字。
4. 禁則をトークンの結合で実現する（追い出し方式。ぶら下げはしない）:
   - **行頭禁則文字**は直前のトークンに結合: `、。，．・：；？！` `）〕］｝〉》」』】` `ー` `ぁぃぅぇぉっゃゅょゎ` `ァィゥェォッャュョヮヵヶ` `々ゝゞヽヾ` `%％` `,.!?:;)]}` `…‥` `〜`
   - **行末禁則文字**は直後のトークンに結合: `（〔［｛〈《「『【` `([{` `¥＄$#＃@`
5. 明示改行 `\n` は強制改行トークン。

文字リストは `kinsoku.ts` に定数で置き、テストから参照する。

### 6.3 幅の計測

- opentype.js で `font.charToGlyph(ch).advanceWidth / unitsPerEm × fontSize`。カーニングは無視（satori 側でも `letter-spacing: 0`、`font-kerning` 相当は使わない）。
- 書記素→幅は `Map` でキャッシュ（em 単位）。
- 行幅には 1% の安全マージンを見込む（計測と描画の誤差吸収）。**テストで実測 SVG と突き合わせる**（§8）。

### 6.4 breakLines（1 つのフォントサイズでの行分割）

- 貪欲法: トークンを順に詰め、入らなければ改行。ただし改行位置は「直近の文節境界（優先度 高）」まで戻す。戻すと行が枠幅の 60% 未満になる場合は戻さず、優先度 低の位置で切る。
- 行頭の空白は除去。

### 6.5 balance（見た目の調整）

- 行数は変えずに、「最長行の幅」を最小化する方向で各行の目標幅を二分探索（＝ `text-wrap: balance` 相当）。再分割も文節境界優先。
- **孤立行の回避**: 最終行が 3 文字以下、かつ全体が 2 行以上なら、前行から文節 1 つを送る（送れなければフォントを 1 段下げて再計算）。
- `align=center` のテンプレでは balance を必須、`left` でも既定で有効。

### 6.6 副次テキスト

`subtitle` は同じエンジンを `maxLines: 2`、固定に近いサイズ範囲（例 28〜24px）で使う。`site` `author` `date` `tag` は 1 行・はみ出し時は末尾「…」。

---

## 7. ディレクトリ構成

```
apps/og-api/
├── PLAN.md
├── README.md                    # 起動方法・シードキー・curl 例
├── THIRD_PARTY_LICENSES.md
├── package.json / package-lock.json / tsconfig.json / vitest.config.ts / .gitignore
├── src/
│   ├── server.ts                # Node 起動（PORT 既定 8787）
│   ├── app.ts                   # createApp(deps): Hono アプリ（ルーティング・ミドルウェア）
│   ├── routes/
│   │   ├── og.ts                # /api/og
│   │   ├── meta.ts              # /api/templates, /api/usage, /healthz
│   │   └── waitlist.ts          # /api/waitlist
│   ├── middleware/
│   │   ├── auth.ts              # キー解決 → c.set('plan', ...)
│   │   └── limits.ts            # 分間レート・月間カウント・ヘッダ付与
│   ├── core/                    # ★ Node 非依存
│   │   ├── params.ts            # パース・検証・正規化・キャッシュキー
│   │   ├── errors.ts            # ApiError と code 一覧
│   │   ├── render.ts            # params → SVG(satori) → PNG(Rasterizer)
│   │   ├── h.ts                 # satori 用要素ヘルパ
│   │   ├── color.ts             # hex 検証、明度、コントラスト、色相回転
│   │   ├── typeset/
│   │   │   ├── normalize.ts / tokenize.ts / kinsoku.ts
│   │   │   ├── measure.ts       # opentype.js による幅計測
│   │   │   ├── break.ts / balance.ts / fit.ts
│   │   │   └── index.ts         # typeset(text, box, font) → { fontSize, lines, truncated }
│   │   ├── templates/
│   │   │   ├── index.ts         # レジストリ
│   │   │   ├── blog.ts minimal.ts gradient.ts terminal.ts paper.ts event.ts news.ts
│   │   │   └── shared.ts        # 透かし・ピル・フッタなど共通部品
│   │   └── store/
│   │       ├── kv.ts            # KVStore インターフェース + MemoryKV
│   │       ├── lru.ts           # PNG キャッシュ
│   │       └── plans.ts         # プラン定義（上限・レート・機能）
│   ├── node/
│   │   ├── fonts.ts             # node_modules から .woff を読む
│   │   └── rasterizer.ts        # resvg-js 実装
│   └── data/seed-keys.ts
├── public/                      # ビルド不要の静的 LP
│   ├── index.html               # LP（ヒーロー・デモ・テンプレ一覧・料金・FAQ）
│   ├── docs.html                # ドキュメント
│   └── assets/ style.css  app.js  favicon.svg
├── scripts/
│   ├── gallery.mjs              # 全テンプレ×代表文言を out/ に PNG 出力（目視確認用）
│   └── fetch-fonts.mjs          # 代替フォント取得（必要時のみ）
└── test/
    ├── typeset.test.ts  kinsoku.test.ts  params.test.ts
    ├── api.test.ts  limits.test.ts  templates.test.ts
    └── fixtures/titles.ts       # テスト用の日本語タイトル集
```

`.gitignore`: `node_modules/`, `out/`, `fonts/`, `.data/`。

npm scripts: `dev`（`tsx watch src/server.ts`）, `start`, `test`（`vitest run`）, `typecheck`（`tsc --noEmit`）, `gallery`。

---

## 8. ランディングページ

ビルドなしの HTML/CSS/素の JS。1 ページ＋ドキュメント 1 ページ。日本語。

### 8.1 配色トークン（`public/assets/style.css` の `:root` に定義）

コンセプト: **「深夜のターミナル」**。黒〜濃紺の地にネオングリーン 1 色、補助にシアン。紫系グラデや白カードは使わない。

| トークン | 値 | 用途 |
|---|---|---|
| `--bg` | `#05070d` | ページ背景（ほぼ黒の紺） |
| `--bg-raised` | `#0b1120` | カード・コードブロック |
| `--bg-inset` | `#02040a` | 入力欄・プレビューの下地 |
| `--line` | `#1c2740` | 罫線・枠 |
| `--line-strong` | `#2b3b5e` | ホバー時の枠 |
| `--text` | `#e6edf7` | 本文 |
| `--text-muted` | `#8b98b0` | 補足 |
| `--text-faint` | `#76829b` | 注記・プレースホルダ（第2弾で #55617a から変更: axe のコントラスト基準 4.5:1 を満たすため） |
| `--accent` | `#39ff14` | ネオングリーン（CTA・強調・カーソル） |
| `--accent-ink` | `#04140a` | アクセント背景上の文字 |
| `--accent-dim` | `#1f8f12` | 枠線・押下時 |
| `--accent-glow` | `rgba(57,255,20,.35)` | `box-shadow` / `text-shadow` の発光 |
| `--cyan` | `#22d3ee` | リンク・コードの文字列色 |
| `--amber` | `#ffb020` | 警告・注意 |
| `--danger` | `#ff4d6d` | エラー |
| `--radius` | `10px` | 角丸 |
| `--font-ui` | `"Noto Sans JP", system-ui, sans-serif` | 本文 |
| `--font-mono` | `"JetBrains Mono", ui-monospace, monospace` | 見出しの一部・コード・数値 |

演出: 背景に 32px の極薄グリッド線（`--line` 30%）、ヒーローの URL 末尾に点滅ブロックカーソル、CTA はネオン発光（`prefers-reduced-motion` で点滅停止）。LP 用フォントは `/assets/fonts/` として fontsource の woff2 を Hono から配信（外部 CDN に依存しない）。

### 8.2 セクション

1. **ヒーロー**: 見出し「日本語がきれいな OGP 画像を、URL ひとつで。」＋ 等幅で表示した API URL（その場で画像に変わる）＋ CTA「無料で試す（登録不要）」「ドキュメント」。
2. **ライブデモ**: 左に入力（テンプレ選択・title・subtitle・site・author・tag・テーマ・アクセント色・フォント）、右にプレビュー `<img>`（入力から 300ms デバウンスで `src` 更新）。下に生成された URL と「コピー」ボタン、`<meta>` タグのスニペット。エラー時は JSON の `message` を表示。
3. **組版の違い**: 「禁則なし・自動縮小なし」と本サービスの比較画像 2 枚（同じ長文タイトル）。比較用は `/api/og?...&debug` ではなく、LP 専用の隠しパラメータ `_naive=1`（デモ扱いのみ有効、単純な文字数折り返し）で生成する。
4. **テンプレ一覧**: 7 種のサムネイル（クリックでデモに反映）。
5. **料金表**: §1 の 4 プラン。有料は「事前登録する」ボタン → メール入力ダイアログ → `POST /api/waitlist` → 「登録しました。公開時にお知らせします」。「決済はまだ始まっていません」と明記。
6. **FAQ**: キャッシュ、キーが公開される件、絵文字、商用利用、フォントライセンス。
7. **フッタ**: フォントのライセンス表記。

`/docs`: クイックスタート（curl / HTML meta / Next.js `generateMetadata` の例）、パラメータ表、テンプレ別対応パラメータ、エラー一覧、レート制限とヘッダ、キャッシュの挙動、組版ルールの説明。パラメータ表とテンプレ表は `/api/templates` から描画（二重管理しない）。

`POST /api/waitlist`: `email`（簡易正規表現・254 文字以下）と `plan`（`hobby|pro|business`）を検証し KV に `waitlist:{email}` で保存（重複は上書きで 200）。IP ごと 5 回/分。

アクセシビリティ: ラベル付きフォーム、キーボード操作可、フォーカスリング（`--accent`）、プレビュー画像に `alt`、幅 375px でも横スクロールなし。

---

## 9. 受け入れ条件

1. `cd apps/og-api && npm install && npm run dev` で起動し、`http://localhost:8787/` に LP が表示される。外部ネットワーク・認証情報なしで動く。
2. `curl -s 'http://localhost:8787/api/og?title=こんにちは' -o a.png` が有効な PNG（1200×630）を返す。
3. テンプレ 7 種すべてが 200 で PNG を返し、`npm run gallery` で `out/` に一覧が出る。
4. 禁則: どの行も行頭禁則文字で始まらず、行末禁則文字で終わらない（テストで保証）。
5. 自動縮小: 10 文字のタイトルと 120 文字のタイトルで `X-OG-Font-Size` が異なり、どちらも枠内に収まる。200 文字でも破綻せず、収まらない分は「…」。
6. 文節改行: 「文節の途中で折り返さない」ことを代表文言で確認できる。
7. 認証とカウント: シードキーで `X-RateLimit-Remaining` が減る。同一 URL の再リクエストは `X-OG-Cache: HIT` で減らない。上限超過で 429 `quota_exceeded`。不正キーで 401。
8. キャッシュ: `Cache-Control` と `ETag` が付き、`If-None-Match` で 304。
9. エラーは §3.4 の形式と HTTP ステータスで返る。
10. LP: デモ入力でプレビューが更新される、URL をコピーできる、料金表が表示される、事前登録が完了メッセージまで動く。配色は §8.1 のトークンどおり。
11. `npm test` と `npm run typecheck` が全て通る。
12. `git status` で `apps/og-api/` の外に差分がない。
13. 性能目安: ウォーム状態の MISS で 1 枚 500ms 以内（ローカル）、HIT は 20ms 以内。

---

## 10. テストケース

### 組版（`typeset.test.ts` / `kinsoku.test.ts`）— 計測はテスト用の実フォントで行う

| # | 入力・条件 | 期待 |
|---|---|---|
| T1 | `こんにちは`（短い） | 1 行、`fontSize == maxFontSize` |
| T2 | 「、」が行頭に来る幅に調整した文 | どの行も行頭禁則文字で始まらない |
| T3 | `「` が行末に来る幅に調整した文 | どの行も行末禁則文字で終わらない |
| T4 | `ファッション` `チェック` など拗音・促音・長音を含む語を境界に置く | `ッ` `ョ` `ー` が行頭に来ない |
| T5 | `Next.js 15 と React Server Components で作るブログ` | `Next.js` `Components` の途中で切れない |
| T6 | `2026年10月の売上は¥1,280,000でした` | `2026年` `10月` `¥1,280,000` が分かれない |
| T7 | `今日は良い天気です。明日も晴れるでしょう。` を 2 行幅で | 改行位置が文節境界（BudouX の境界集合に含まれる） |
| T8 | 最終行が 1〜3 文字になる幅 | balance 後、最終行が 4 文字以上（または 1 行に収まる） |
| T9 | 120 文字の文 | `fontSize < maxFontSize`、行数 ≤ maxLines、全行の計測幅 ≤ 枠幅、総高 ≤ 枠高 |
| T10 | 200 文字の文 | `truncated == true`、最終行が `…` で終わり、枠内 |
| T11 | 空白なしの 80 文字 URL | 文字単位で分割され枠内に収まる（例外にならない） |
| T12 | `一行目\n二行目` | 2 行で、指定位置で改行 |
| T13 | `👨‍👩‍👧家族の話🎉` | 絵文字が除去され、例外なし・豆腐なし |
| T14 | `……` `――` を境界に置く | 分離されない |
| T15 | 固定シードのランダム日本語文 200 本 × 枠幅 3 種 | 全件で 禁則違反 0・幅超過 0・高さ超過 0（プロパティテスト） |
| T16 | 計測の妥当性 | 代表 10 文について satori 出力 SVG の実描画幅（パスの bbox か `width` 属性）と計測幅の差が 2% 以内 |

### パラメータ（`params.test.ts`）

- `title` 無し → `title_required`／201 文字 → `param_too_long`／`accent=zzz` → `invalid_param`／`template=nope` → `unknown_template`／`size=huge` → `invalid_param`。
- 同じ内容でパラメータ順が違う 2 つの URL → 同じキャッシュキー。`title` の全角/半角空白・NFD 入力 → 正規化後に一致。
- `accent=fff` → `ffffff` に展開。

### API（`api.test.ts` / `limits.test.ts`）— `app.request()` で実サーバを立てずに検証

- 200 / `image/png` / PNG シグネチャ `89 50 4E 47` / IHDR の幅高が `size` と `scale` どおり（`og`, `twitter`, `square`, `scale=2`）。
- 全テンプレ × {短文, 長文, 任意項目すべて指定, 任意項目なし} が 200。
- 1 回目 MISS・2 回目 HIT、HIT で使用量が増えない。`If-None-Match` → 304。
- キーなし → 透かしあり扱い・デモ上限ヘッダ。free キーで `scale=2` → 403。存在しないキー → 401。
- 月間上限を 3 に注入 → 4 枚目（別 title）が 429 `quota_exceeded`。`now` を翌月に進めると復活。
- 分間レートを 2 に注入 → 3 回目が 429 `rate_limited` と `Retry-After`。
- `HEAD /api/og` が 200・本文なし。`POST /api/og` → 405。`/api/nope` → 404 JSON。
- `/api/usage` が正しい `used` を返す。`/api/templates` が 7 件以上。
- `/api/waitlist`: 正常 → 200、不正メール → 400、不正 plan → 400。
- `debug=1` → JSON に `lines` と `fontSize`、使用量は増えない。
- `GET /` が 200 で `text/html`、`/docs` も同様。

### 目視（実装者が Playwright か gallery で確認し、結果を README に 1 行ずつ記録）

- gallery の全 PNG で、文字の重なり・はみ出し・豆腐がない。
- LP を 1280px と 375px でスクリーンショットし、崩れ・横スクロールがない。デモ入力 → プレビュー更新 → 事前登録完了までを 1 回通す。

---

## 11. 実装順序（小さなステップと完了条件）

各ステップ完了ごとにコミット（`apps/og-api/` 内のみ）。ブランチは `claude/mvp-og-api`。

| # | やること | 完了条件 |
|---|---|---|
| 1 | 雛形: `package.json`・tsconfig・vitest・`.gitignore`・Hono で `/healthz` | `npm run dev` で `/healthz` が 200、`npm test`（空）と typecheck が通る |
| 2 | **フォント検証スパイク**: fontsource の woff を読み、satori + resvg-js で「日本語の文字組み、檸檬と薔薇。」を PNG 化する最小スクリプト | PNG に全文字が出る（豆腐なし）。だめなら §5 の代替へ切替え、採用方式を README に記録 |
| 3 | `core/typeset`: normalize → tokenize（BudouX・禁則・分離禁止）→ measure → break → fit → balance | T1〜T15 が通る |
| 4 | `core/render` + `h` + `Rasterizer` + テンプレ `blog` | `title` だけで PNG が出る。T16 が通る |
| 5 | `core/params`・`errors`・`/api/og` ルート（検証・正規化・エラー JSON・`size`/`scale`/`debug`） | params テストと API の基本ケースが通る |
| 6 | 残りテンプレ 6 種＋共通部品（透かし・ピル・フッタ）＋ `/api/templates` ＋ `scripts/gallery.mjs` | 全テンプレ × 4 パターンが 200。gallery を目視して崩れなし |
| 7 | KV・プラン・認証・月間カウント・分間レート・LRU・ETag/304・キャッシュヘッダ・`/api/usage` | limits テストが通る |
| 8 | LP（`index.html`・`style.css`・`app.js`）: ヒーロー、ライブデモ、組版比較、テンプレ一覧、料金、FAQ、事前登録＋ `/api/waitlist` | 受け入れ条件 10 を満たす。1280px / 375px で崩れなし |
| 9 | `docs.html`、`README.md`、`THIRD_PARTY_LICENSES.md` | ドキュメントの curl 例がそのまま動く |
| 10 | 仕上げ: 全テスト・typecheck・性能目安の計測・`git status` で外部差分なしを確認して push | 受け入れ条件 1〜13 すべて満たす |
| 11（任意） | `tategaki` テンプレ | 短文・長文で列が枠内に収まり、長音と句読点が正しい向き・位置 |

時間が足りない場合に削る順: 11 → `event`/`news` のどちらか（5 種は死守）→ 組版比較セクションの `_naive` → `scale=2`。**組版エンジン（ステップ 3）と LP のライブデモは削らない。**

---

## 12. 将来のデプロイと課金の方針（MVP では実施しない）

- **デプロイ**: Cloudflare Workers へ。`Rasterizer` を `@resvg/resvg-wasm` に、`MemoryKV` を Workers KV（使用量の正確さが要る部分は Durable Objects か D1）に差し替え。フォントは R2 に置き、起動時取得＋Cache API。生成済み PNG は Cache API / R2 に保存し、CDN キャッシュヒットは無課金のまま。代替として Fly.io / Cloud Run に Node のまま載せて CDN を前段に置く案も可（移行コスト最小）。
- **課金**: Stripe Checkout＋Customer Portal（円建て・月額サブスク）。Webhook でプランを KV/D1 に反映。超過は当面 429、需要が見えたら従量（Stripe Metered）を追加。インボイス対応は Stripe Tax。
- **キー発行**: メールのマジックリンクでダッシュボード（キー発行・再発行・使用量グラフ・許可ドメイン）。
- **署名付き URL**（Pro〜）: `sig = HMAC-SHA256(secret, 正規化クエリ)` を付け、第三者が勝手に文言を変えて枚数を消費するのを防ぐ。あわせて Referer/許可ドメイン制限。
- **機能の次の一手**: 絵文字（Twemoji 同梱）、ロゴ・アバター画像（許可リスト＋サイズ上限＋プライベート IP 拒否で SSRF 対策）、自社フォント持ち込み、カスタムテンプレ（JSON 定義）、WebP/AVIF、Next.js / Astro / Hugo 向けの 3 行スニペット集、Zenn/Qiita 記事での獲得。
- **事前登録の扱い**: 収集したメールは公開通知以外に使わない旨を LP に明記（本番化時はプライバシーポリシーと特商法表記が必要）。

---

## 13. リスクと対策

| リスク | 影響 | 対策 |
|---|---|---|
| fontsource の woff が satori/opentype.js で読めない、または漢字が不足 | 中核が動かない | ステップ 2 で最初に検証。§5 の代替 2 段を用意 |
| 計測幅と satori の描画幅のずれ | はみ出し | 1% マージン＋ T16 で実測比較。ずれるなら satori 内蔵と同じ opentype.js の値に合わせ、カーニング無効を確認 |
| satori の CSS 対応が限定的（`display:flex` 前提、grid・`z-index`・一部の影が不可） | テンプレが崩れる | 全要素に `display:flex` を明示。装飾は単純な矩形・線・グラデに限定。gallery で毎回目視 |
| BudouX の文節境界が不自然なケース | 改行位置が微妙 | 行が 60% 未満になるなら文字境界に落とす規則（§6.4）。禁則は BudouX に依存せず自前で保証 |
| 和文フォント読込でメモリ・起動時間が増える | 起動が遅い | 起動時 1 回のみ。使うウェイトを 5 本程度に絞る。`font` 未使用ファミリは遅延ロード |
| `@resvg/resvg-js` のネイティブバイナリが環境に合わない | 起動不可 | `Rasterizer` を差し替え可能にしてあるので `@resvg/resvg-wasm` に切替（Node でも動く） |
| API キーが URL に露出する | 第三者による枚数消費 | MVP は公開キーと明記＋分間レート。本番で署名付き URL と許可ドメイン |
| 任意の文言を画像化できる（なりすまし・不適切表現） | 悪用 | 透かし（Free/デモ）、レート制限、利用規約。本番で通報窓口 |
| DoS（長文・大量リクエスト） | CPU 逼迫 | 文字数上限、`scale` 制限、LRU、同一キャッシュキーの同時レンダリングを 1 本にまとめる（in-flight Map） |
| 競合価格の情報が二次情報 | LP の記載が誤る | LP に他社の具体価格を書かない。本番前に公式ページで再確認 |
| Vercel OG が無料で強い | 「自前で十分」と言われる | 訴求を「日本語組版を自作する手間」と「Vercel 以外（WordPress・Hugo・はてな等）でも URL だけ」に絞る |
| OFL の表記漏れ | ライセンス違反 | `THIRD_PARTY_LICENSES.md` とフッタ表記を受け入れ条件に含める（ステップ 9） |

---

## 出典（価格調査・2026-11、いずれも二次情報を含む）

- Bannerbear: https://www.bannerbear.com/pricing ／ https://umatechnology.org/bannerbear-pricing-in-2026-plans-api-limits-and-cheaper-options/ ／ https://toolradar.com/tools/bannerbear/pricing
- Placid: https://placid.app/pricing ／ https://www.trustradius.com/products/placid.app/pricing ／ https://placid.app/help/how-do-placid-credits-work
- OGPeek ほか OG 専用 API（ベンダー自身の比較記事）: https://todd-agent-prod.web.app/blog/ogpeek-pricing-vs-competitors-2026.html
- HTML/CSS to Image: https://www.spotsaas.com/compare/html-css-to-image-api-vs-og-impact
- ScreenshotOne: https://screenshotone.com/pricing ／ https://www.positioniseverything.net/cheapest-screenshot-apis-in-2026-free-tiers-compared/
