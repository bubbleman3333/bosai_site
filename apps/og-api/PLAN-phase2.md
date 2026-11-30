# Kumihan OG 第2弾 実装計画（PLAN-phase2.md）

> 対象: 実装担当セッション。前提は [PLAN.md](./PLAN.md) と現行実装（858c052 時点）。
> 方針は「機能を増やす」「テストを厚くする」「公開準備をする」。**実際のデプロイ・課金・外部サービス登録はしない**（設定ファイルと手順書まで）。
> 制約は第1弾と同じ: **`apps/og-api/` の外は変更しない**（GitHub Actions も `.github/` には置かない）。認証情報・有料 API なし。ブランチは `claude/mvp-og-api`。
> PLAN.md と食い違う点は、この文書を優先する。

各ステップは「完了条件を満たしたらコミット」。A → B → C を先に終えてから機能追加（D）に入ること（テスト基盤を先に作り、以降の機能をその上で守るため）。

---

## A. 最優先バグ: 数字＋単位の途中で改行される

### 現象と原因

`template=blog&title=個人開発で月収10万円を目指すために本当に必要だったこと` で「月収10万｜円」と改行された。

原因は `src/core/typeset/tokenize.ts` の `opportunity()`。「数字の直後の単位 1 文字」だけを結合しているため、`10`→`万` は結合されるが `万`→`円` は「数字の直後」ではなく、改行可（low）になる。PLAN.md §6.2 の仕様（数字＋単位 1 文字）自体が不足していた。

### 直し方: 「数量表現」を 1 トークンにする

隣接 2 文字の判定をやめ、**段落テキストに対して正規表現で「分割禁止区間」を先に求め、区間内の境界はすべて `none`** にする（`kinsoku.ts` に `NUMERIC_EXPR` として定義、`tokenize.ts` で `noBreakSpans(gs)` を使う）。

数量表現 = 次を順につないだもの（半角・全角数字とも可）:

1. 前置（任意）: 通貨記号 `¥￥$＄€£`、または `第` `約` `計` `全` `No.` `Vol.` `v`
2. 数: `[0-9]+`（桁区切り `,`・小数点 `.` を含んでよい）。または概数の和語 `数` `何` `幾`（直後に位取りが続く場合のみ。例「数十万円」「何万人」）
3. 位取り（任意・連続可）: `十百千万億兆`
4. 単位（任意・最長一致）:
   `円 ドル ユーロ % ％ 年 ヶ月 か月 カ月 ヵ月 月 週間 週 日 時間 時 分 秒 個 件 人 名 社 回 倍 位 歳 才 本 枚 台 冊 点 割 選 つ 種類 種 記事 ページ 行 文字 字 章 話 巻 号 版 世代 代 度 桁 通 歩 km cm mm m kg mg g TB GB MB KB px ms fps`
5. 後置（任意・1 つ）: `間 目 台 分 半 以上 以下 未満 超 前 後 強 弱`（例「3年間」「2回目」「10万円台」「5人分」「100万円以上」）

加えて:

- 範囲表現 `10〜20万円` `2025-2026年` `3〜5個` は全体で 1 区間（数 + `〜～-–` + 数量表現）。
- 既存の「英数字の連なり」規則（`ALNUM_RUN`）は維持し、**英数字と数量表現が隣接する場合も区間を連結**する（`iPhone16` `React19` `GPT-5` `Web3.0` `2LDK` `3D`）。
- 区間が枠幅を超える場合だけ、従来どおり `splitWide` で文字単位に落とす（落とす場合も数字の連なりは最後まで保つ）。
- 省略記号で切り詰める処理（`fit.ts` 末尾）でも、区間の途中で切らない（区間ごと落として「…」）。

### あわせて直す（同じ原因の近縁）

- **文節内（low）改行の抑制**: あるフォントサイズで low の位置での改行が 1 つでも発生した場合、最大 2 段（=4px）まで小さいサイズを試し、low 改行なしで収まるならそちらを採用する。漢字熟語の途中（「必｜要」など）で切れるのを減らす。
- **`&amp;` 入りの URL を受け付ける**: HTML からコピーした URL は `&amp;` のまま届くことがある。クエリのパラメータ名が `amp;xxx` のとき `xxx` として扱う（`params.ts`、正規化後のキャッシュキーは同一になる）。

### 回帰テスト（`test/regression-numeric.test.ts`）

次の全文言 × 全 7 テンプレの `titleBox` × フォント 3 種で、「どの行境界も数量表現・英数字の連なりの内側に無い」ことを検証する（判定関数 `breaksInsideNoBreakSpan(lines, text)` をテストヘルパに置く）。

```
個人開発で月収10万円を目指すために本当に必要だったこと      ← 報告された文言。必ず含める
売上が前年比120%になった3つの理由
2026年11月30日に開催する第3回オンライン勉強会のお知らせ
フォロワー1万人までにやった100個のこと
年収1,200万円のエンジニアが毎朝5時間かけて続けていること
開発期間3ヶ月・費用50万円以下で作ったサービスが月間10万PVになるまで
数十万円かかると思っていた開発が3日間で終わった話
Next.js 15とReact 19で作る、表示速度0.8秒のブログ
10〜20万円台で買えるおすすめノートPC 5選
iPhone16とPixel 9を2週間使い比べてわかった3つの違い
```

さらにプロパティテスト: 「前置・数・位取り・単位・後置」をランダムに組み合わせた数量表現 300 個を、ランダムな日本語文の任意位置に挿入し、枠幅 3 種で分割禁止違反 0 を確認（シード固定）。既存 T15 の不変条件（禁則違反 0・幅超過 0・高さ超過 0）も同時に満たすこと。

**完了条件**: 上記テストが通る。`debug=1` で報告文言の `lines` に「10万円」が 1 行内に入っている。既存 46 テストが通る。gallery を再生成して目視で破綻なし。**このステップだけ先に push する。**

---

## B. 料金・プラン機能の整合（単一の情報源にする）

現状、PLAN.md の料金表には「Pro でアクセント色・フォント全開放」とあるが、実装は全プランで許可。README・LP・docs の文言がばらつく原因になるので、**`src/core/store/plans.ts` を唯一の情報源**にする。

### 決定（第2弾の機能を含めた最終形）

| | デモ | Free | Hobby | Pro | Business |
|---|---|---|---|---|---|
| 月額（税込） | – | ¥0 | ¥980 | ¥2,980 | ¥9,800 |
| 枚数 | 100/日 | 1,000/月 | 10,000/月 | 100,000/月 | 500,000/月 |
| 分間レート（新規レンダリング） | 20 | 10 | 60 | 300 | 600 |
| 透かし | あり | あり | なし | なし | なし |
| テンプレ全種・色（accent/bg/palette）・フォント・絵文字・縦書き | ✔ | ✔ | ✔ | ✔ | ✔ |
| `scale=2` | – | – | ✔ | ✔ | ✔ |
| ロゴ・背景画像の URL 指定 | – | – | ✔ | ✔ | ✔ |
| 署名付き URL（任意で使用） | – | ✔ | ✔ | ✔ | ✔ |
| 署名の必須化・許可ドメイン制限 | – | – | – | ✔ | ✔ |
| カスタムテンプレ（JSON 定義） | – | – | – | ✔ | ✔ |

- `Plan` 型に `features: { scale2, images, signedOnly, customTemplates }` を持たせる（既存の `scale2` は移行）。
- `GET /api/plans` を追加（プラン表の JSON）。**LP の料金表と docs のプラン表はこの JSON から描画**する。README の表は手書きだが、テストで `/api/plans` の数値と一致を検証する（README をパースして金額・枚数を突き合わせる簡易テスト）。
- 「分間レートは新規レンダリングと debug にだけ掛かる」ことを docs・README に明記（実装は現状のまま）。
- PLAN.md 冒頭に「料金表の最新は PLAN-phase2.md §B」と 1 行追記。

**完了条件**: LP・docs・README・`/api/plans` の金額／枚数／機能が一致（テストで保証）。plan_required（403）が表どおりに出る。

---

## C. テスト基盤の強化

npm scripts を次の形にそろえる。

| コマンド | 内容 |
|---|---|
| `npm test` | Vitest 単体・API・スナップショット（既存＋追加） |
| `npm run test:update` | 画像スナップショットの更新 |
| `npm run e2e` | Playwright（LP・docs・ダッシュボード・axe）。サーバは自動起動 |
| `npm run bench` | 負荷の簡易計測 |
| `npm run build` / `npm run start:prod` | 本番ビルドと起動（§E） |
| `npm run check` | typecheck → test → build → e2e を順に実行（CI と同じ） |

### C1. 組版の境界値テスト（`test/typeset-boundary.test.ts`）

- 文字数: 1 文字／ちょうど 200 文字／201 文字（400）。`\n` 0〜3 個／4 個目以降の扱い。空白のみ・絵文字のみ（→ `title_required`）。
- 幅の境界: 「ちょうど枠幅に収まる」文字数 N と N+1 で、行数またはフォントサイズが変わること。`maxLines` ちょうど／+1 行で縮小または切り詰め。
- `minFontSize` でも収まらない → `truncated` かつ「…」の直前が行末禁則文字・空白でない。
- 禁則文字が連続（`」」。` `（（「`）、行頭禁則だけの文字列、禁則文字 1 文字だけ。
- 1 トークンが枠幅超（長い英単語・長い数字・長い URL）。
- 全角英数・半角カナ・結合文字（が = か+゛）・異体字セレクタ・サロゲートペア（𠮷）・ZWJ 絵文字。
- 全テンプレ × 全 `size` × 全 `font` で、「幅超過 0・高さ超過 0」（計測値ベース）。
- balance: 2〜4 行で最長行と最短行の比が極端（最短 < 最長の 35%）にならない代表文言 20 本。

### C2. 画像スナップショット比較（ピクセル差分）

- 依存: `pngjs`, `pixelmatch`（dev）。`test/snapshot.test.ts`、基準画像は `test/__snapshots__/*.png` をコミット。
- 対象は約 24 枚: 7 テンプレ（＋縦書き・カスタム JSON）× {短文, 長文}、`size` 3 種、`theme` 2 種、絵文字入り、ロゴ・背景画像入り（ローカル fixture 画像）、透かし有無。容量を抑えるため **600×315 相当（内部で `scale` を落とすテスト専用オプション）か、1200×630 のままなら枚数を 24 以内**に。
- 判定: `pixelmatch` の threshold 0.1、**差分ピクセル 0.5% 以下で合格**。失敗時は `test/__diff__/`（gitignore）に actual と diff を出力。
- 基準が無い場合は失敗させる（CI で勝手に作らない）。更新は `npm run test:update` のみ。
- 併せて「構造スナップショット」: `debug=1` の JSON（`lines`・`fontSize`）を代表 30 文言ぶん `toMatchSnapshot` で固定（組版の意図しない変化を画像より鋭く検出する）。

### C3. API エラー系（`test/api-errors.test.ts`、表駆動）

§3.4 と今回追加する全エラーコードについて、最低 1 ケースずつ HTTP ステータス・`error.code`・`error.param`・`Cache-Control: no-store`・`Content-Type` を検証。追加コード:

| HTTP | code | 条件 |
|---|---|---|
| 400 | `invalid_signature` | `sig` 不一致・`exp` 形式不正 |
| 400 | `image_fetch_failed` | 画像 URL の取得失敗・非対応形式・サイズ超過・タイムアウト |
| 400 | `image_url_not_allowed` | https 以外・プライベート IP・リダイレクト先が不許可 |
| 400 | `invalid_template_def` | JSON テンプレ定義の検証エラー（`message` に JSON パス） |
| 401 | `signature_required` | 署名必須のキーで `sig` 無し |
| 403 | `expired` | `exp` 経過 |
| 403 | `origin_not_allowed` | 許可ドメイン外（Referer/Origin がある場合のみ判定） |
| 503 | `overloaded` | 同時レンダリング上限超過（`Retry-After`） |

ほか: 巨大クエリ（8KB 超 → 414 または 400）、不正な % エンコード、同名パラメータ重複（最初を採用）、`HEAD`、未知メソッド、`If-None-Match` の複数値・弱い ETag。

### C4. 負荷の簡易計測（`scripts/bench.mjs` → `npm run bench`）

外部ツール不要（`fetch` と自前の並列制御）。サーバを子プロセスで起動し:

1. MISS: 異なる title 300 件を並列 8 で。
2. HIT: 同一 URL 3,000 回を並列 32 で。
3. 混在: 80% HIT / 20% MISS を 20 秒。

p50 / p95 / p99・スループット・最大 RSS を表で出力し、`bench-result.md`（gitignore）にも保存。**合否は緩く**: MISS p95 > 1,500ms、HIT p95 > 100ms、RSS > 1GB、エラー率 > 0 のいずれかで exit 1。結果の数値を README の「確認結果」に転記。

### C5. Playwright E2E と axe（`npm run e2e`）

- 依存: `@playwright/test`, `@axe-core/playwright`（dev）。**環境にプリインストールされた Playwright のバージョンを確認し（`node -e "console.log(require('playwright/package.json').version)"`）、`@playwright/test` を同じバージョンに固定**する。ブラウザは再インストールしない。合わない場合は `playwright.config.ts` で `launchOptions.executablePath` を環境変数 `PW_CHROMIUM_PATH`（既定 `/opt/pw-browsers/chromium`）から取る。トレースは off。
- `playwright.config.ts`: `webServer` で `npm run start`（ポート 8791、`KV_DRIVER=memory`）を自動起動。プロジェクトは desktop（1280×800）と mobile（375×812）。既存の `scripts/screenshot.cjs` の内容は E2E に移して削除。
- シナリオ（`e2e/*.spec.ts`）:
  1. LP 表示: 見出し・デモ・料金表・FAQ が見える。コンソールエラー 0。横スクロール無し（両ビューポート）。
  2. ライブデモ: テンプレ変更・タイトル入力 → プレビュー `<img>` の `naturalWidth === 1200`、URL 表示が更新、コピーでクリップボードに入る。
  3. バグ回帰: 報告文言を入力 → 表示された「組版結果」（debug の行）に「10万円」が 1 行で含まれる。
  4. エラー表示: タイトルを空に → エラーメッセージ表示、画像は前の状態を維持。
  5. 料金表: 表示金額が `/api/plans` と一致。事前登録ダイアログ → 不正メールでエラー → 正常登録で完了表示。Esc で閉じる、フォーカスが戻る。
  6. docs: パラメータ表・テンプレ表・プラン表が描画され、curl 例のコピーができる。スニペットのタブ切替。
  7. ダッシュボード（§D7）: キー発行 → 使用量 0 → デモで 1 枚生成 → 使用量 1。署名ツールで生成した URL が 200。
  8. 法務ページ 3 枚が 200・「雛形」表示あり。
  9. キーボードだけで LP の主要操作（Tab 順・Enter・Esc）ができる。
- axe: `/`, `/docs`, `/dashboard`, `/legal/*` で **serious / critical 違反 0**（wcag2a, wcag2aa）。コントラスト不足は配色トークン側を直す（`--text-faint` が怪しい。直したら PLAN.md §8.1 の値も更新）。

**完了条件（C 全体）**: `npm run check` が 1 コマンドで通る。README に各コマンドと結果を記載。

---

## D. 機能追加（価値の高い順）

### D1. 署名付き URL（HMAC）— 不正利用の防止

キーが URL に露出する問題への対策。Web Crypto（`crypto.subtle`）で実装し Node 非依存を保つ（`src/core/sign.ts`）。

- キーごとに `secret`（`og_sec_` + 32 桁、発行時のみ表示）を持つ。`KeyRecord` に `secret`, `requireSignature`, `allowedOrigins: string[]` を追加。
- 署名対象 = **`sig` を除く全パラメータ（`key`・`exp` を含む）を正規化し、名前順に `k=v` を `&` で連結した文字列**（`params.ts` の正規化と同じ関数を使う。キャッシュキー生成と二重実装しない）。
- `sig` = HMAC-SHA256 の base64url 先頭 32 文字。比較は定数時間。
- `exp`（任意）= UNIX 秒。過ぎたら 403 `expired`。`exp` 付きは `Cache-Control` の `max-age` を残り秒数以下にする。
- `sig` があれば常に検証（不一致は 400）。`requireSignature=true` のキーで `sig` 無しは 401。**署名済みリクエストは分間レートを 2 倍**に緩める（正規利用の優遇）。
- `allowedOrigins`: `Referer`/`Origin` ヘッダがある場合のみホスト名を照合（クローラは Referer を送らないため、無い場合は通す）。
- 署名ヘルパ: `examples/sign.mjs`（Node）・`examples/sign.php`（WordPress 用）・ブラウザ用はダッシュボード内（secret を入力してその場で署名、サーバに送らない）。
- テスト: 正しい署名で 200／1 文字改変で 400／パラメータ順を変えても検証 OK／`exp` 境界／必須化キー／Node と PHP 実装のテストベクタ一致（PHP が無ければ固定ベクタを docs に載せ Node 側だけ検証）。

### D2. 絵文字対応

- 方式: **カラー絵文字を SVG 画像として埋め込む**。npm で入手できる Twemoji の SVG パッケージ（`@twemoji/svg` 等。CC-BY 4.0）を使う。まず入手可否とファイル名規則（コードポイントをハイフン連結）を検証し、不可なら代替として `@fontsource/noto-emoji`（モノクロ、OFL）をフォントの代替チェーン末尾に入れる。採用方式を README に記録。
- 組版: 絵文字の書記素は幅 1em のトークンとして計測（`Measurer` に `emoji` 判定を追加、`\p{Extended_Pictographic}` と ZWJ・異体字セレクタ・肌色修飾・国旗（Regional Indicator 2 個）を 1 書記素で扱う）。行内では `<img>`（data URI、高さ 1em、ベースライン調整）として描画。1 行 = 1 div の構造は維持し、行内をテキスト片と画像に分ける。
- 絵文字は行頭禁則・行末禁則の対象外。直前の文字と分離可（low）。
- SVG は起動時に全読込しない。使用時に読み、LRU（500 件）に入れる。Node 依存部分は `src/node/emoji.ts`、コアには `EmojiProvider` を注入。
- 字形が無い絵文字は従来どおり除去。`emoji=0` で無効化（除去）できる。
- ライセンス表記を `THIRD_PARTY_LICENSES.md`・LP フッタ・docs に追加。
- テスト: 単体（👨‍👩‍👧・🇯🇵・👍🏽・1️⃣ が 1 書記素・1em）、スナップショット 1 枚、幅超過なし。

### D3. ロゴ・背景画像の URL 指定（Hobby 以上）

- パラメータ: `logo`（サイト名の左に高さ固定で表示）、`image`（背景画像、cover）、`overlay`（0〜90、背景上の黒/白の被せ濃度。既定 55。テーマに応じて黒か白）、`avatar`（著者名の左、円形）。対応テンプレは `supports` で宣言（背景は blog / gradient / event / minimal、ロゴ・アバターは全種）。
- **SSRF 対策（`src/core/image/fetch.ts` と `src/node/safe-fetch.ts`）**:
  - `https:` のみ。ポートは 443 のみ。ユーザー情報付き URL 不可。URL 長 1,024 以下。
  - DNS 解決後の全 IP を検査し、プライベート・ループバック・リンクローカル・CGNAT・メタデータ（169.254.169.254）・IPv6 の同等範囲・IPv4 射影アドレスを拒否。**検査した IP に固定して接続**（DNS リバインディング対策）。
  - リダイレクトは最大 2 回、毎回同じ検査。
  - タイムアウト 3 秒、本文 2MB 上限（ストリームで打ち切り）、`Content-Type` と先頭バイトの両方で PNG / JPEG / WebP / GIF（先頭フレーム）を判定。SVG は不可。画素数 4,096×4,096 以下。
  - 取得結果は URL ごとに 10 分の LRU（50MB）。失敗も 1 分キャッシュ。
- 画像 URL はキャッシュキーに含める。**画像の中身が変わっても URL が同じなら同じ PNG**（docs に明記。変えたいときは URL に `?v=2` を付ける）。
- テスト: フェッチャを注入できるようにし、ローカル fixture で正常系。拒否系は表駆動（`http:`、`127.0.0.1`、`10.x`、`169.254.169.254`、`[::1]`、`localhost`、10 進表記 IP、リダイレクトで内部へ、巨大ファイル、偽 Content-Type、タイムアウト）。デモ・Free は 403。

### D4. 色の指定を広げる（テーマカラー・和色パレット）

- 追加パラメータ: `fg`（文字色）、`bg2`（指定時は `bg`→`bg2` の斜めグラデ）、`palette`。
- `palette` プリセット（各テンプレで bg / fg / accent を一括上書き。個別指定があればそちらを優先）:
  `neon`（既定の黒×ネオングリーン）、`sumi`（墨 #1c1b19 × 生成り）、`ai`（藍 #1f3a5f × 白 × 浅葱）、`sakura`（桜 #fdeff2 × 蘇芳 #9e3d3f）、`matcha`（抹茶 #c5d6a0 × 深緑 #2f4f2f）、`akane`（茜 #b7282e × 白）、`yoru`（濃紺 #0b1e3f × 山吹 #f8b500）、`paper`（白 × 黒 × 朱）。
- コントラスト保証: `fg` と背景のコントラスト比が 3:1 未満なら `fg` を白/黒に自動補正し、`X-OG-Adjusted: fg` ヘッダで知らせる（エラーにはしない）。
- LP デモにパレット選択（色見本ボタン）を追加。`/api/templates` にパレット一覧を含める。
- テスト: 全パレット × 全テンプレでコントラスト 4.5:1 以上（タイトル）、スナップショット 2 枚。

### D5. 縦書きテンプレ `tategaki`（第1弾の残り）

- 1 文字ずつ絶対配置。列は右→左、列内は上→下。フォントは既定 serif。
- 組版は `src/core/typeset/vertical.ts` として横組みと同じ部品を再利用: トークン化（禁則・数量表現）→「列の高さ」を枠として列分割 → 列数 ≤ 上限かつ全列が枠高に収まる最大フォントサイズ → 列の長さのバランス。
- 字形の扱い:
  - 長音・波ダッシュ・ダッシュ・三点リーダ・括弧類（`ー 〜 ― … （） 「」 『』 【】 〈〉`）は 90° 回転。
  - 句読点 `、。` は右上へ寄せる（0.6em 相当のオフセット）。小書き仮名は右上へ少し寄せる。
  - 半角英数は **2 桁までの数字は縦中横**（1 文字幅に横並び・縮小）、それ以外は 1 文字ずつ正立（全角形に変換）。
  - 絵文字は正立。
- 任意項目: `site`・`author`・`date` は左下に横書きの小さい 1 行、`tag` は右上に朱の角印風。
- テスト: 行頭（列頭）禁則・列末禁則、数量表現の分割禁止、枠超過 0、スナップショット 2 枚（短文・長文）。gallery で長音と句読点の向き・位置を目視。
- `/api/templates`・LP のテンプレ一覧・docs に追加。

### D6. テンプレートを JSON で定義できる仕組み（Pro 以上）

宣言的な定義から satori の要素木を作る（`src/core/templates/custom.ts`）。任意コードは実行しない。

```json
{
  "id": "my-card", "version": 1, "name": "自社カード",
  "canvas": { "background": "{bg|#0b1e3f}" },
  "layers": [
    { "type": "rect",  "x": 0, "y": 0, "w": 16, "h": "100%", "fill": "{accent|#f8b500}" },
    { "type": "image", "src": "{logo}", "x": 64, "y": 56, "h": 48, "if": "logo" },
    { "type": "text",  "text": "{title}", "x": 64, "y": 140, "w": 1072, "h": 300,
      "font": "sans", "weight": 700, "color": "#ffffff",
      "maxFontSize": 72, "minFontSize": 36, "maxLines": 4, "lineHeight": 1.35, "align": "left", "valign": "middle" },
    { "type": "text",  "text": "{site}", "x": 64, "y": 540, "w": 700, "h": 40, "maxFontSize": 28, "minFontSize": 20, "maxLines": 1, "color": "#c9d4e5", "if": "site" }
  ]
}
```

- レイヤ種別は `rect`（単色・グラデ・角丸・枠線）、`text`（**必ず組版エンジンを通る**＝禁則・自動縮小が効く）、`image`（パラメータ由来の URL のみ。D3 の安全な取得を通る）の 3 つ。
- 値の中の `{名前|既定値}` を API パラメータで置換（`title` `subtitle` `site` `author` `date` `tag` `accent` `bg` `fg` `logo` `image` `avatar`）。`if` は「そのパラメータがあるときだけ描く」。
- 検証（`validateTemplateDef`）: レイヤ 30 個以下、定義 16KB 以下、座標はキャンバス内、色は hex、未知プロパティは拒否。エラーは JSON パス付きで 400 `invalid_template_def`。
- 置き場所と使い方:
  - **ファイル**: `templates/custom/*.json` を起動時に読み、`template=custom:<id>` で使える（全プラン。運営が用意したもの扱い）。サンプルを 2 つ同梱（`my-card`、`quote`）。
  - **キーに紐づく登録**: `PUT /api/templates/custom/:id`（Pro 以上のキー、`Authorization: Bearer`）で KV に保存、`template=custom:<id>` は同じキーでのみ使用可。`GET`・`DELETE` も用意。1 キー 20 件まで。
  - `POST /api/templates/validate`（キー不要・分間 20 回）: 定義を検証し、`debug` 相当の組版結果を返す。
- docs に「テンプレ定義リファレンス」節を追加。
- テスト: 検証エラーの表駆動、サンプル 2 種のスナップショット、登録 → 使用 → 削除、別キーからは 404、Hobby は 403。

### D7. 使用量ダッシュボード（ローカル版）と API キー発行

- `/dashboard`（`public/dashboard.html`、LP と同じ配色）:
  1. **キー発行**: メールを入れて「Free キーを発行」→ `POST /api/keys` → キーと secret を 1 回だけ表示（コピー可）。ローカル版はメール確認なしで即発行（本番はマジックリンク。§E）。同一メールは 1 キー、IP ごと 5 回/時。
  2. **使用量**: キーを入力（`localStorage` に保存可、チェックボックスで選択）→ 当月の使用枚数・残り・リセット日、**直近 30 日の日別棒グラフ**（素の SVG。HIT/MISS/エラーの内訳）、テンプレ別の件数。
  3. **署名ツール**: URL と secret を入れると署名付き URL を生成（ブラウザ内で計算）。
  4. **キーの設定**: 署名必須の ON/OFF、許可ドメイン（Pro 以上のみ。それ以外はグレーアウトして事前登録へ誘導）。
- API: `POST /api/keys`、`GET /api/usage`（拡張: `daily[]`, `byTemplate{}`, `cache: {hit, miss}`）、`PATCH /api/keys/me`（Bearer 認証）、`POST /api/keys/me/rotate-secret`。
- カウンタ追加: `usage:{keyId}:{YYYY-MM-DD}`（40 日 TTL）、`hits:{keyId}:{日}`、`tpl:{keyId}:{YYYY-MM}:{template}`。
- 管理用 CLI: `npm run keys -- create --plan pro --email a@example.com` / `list` / `disable <id>` / `set-plan <id> hobby`（`scripts/keys.mjs`、ストアを直接操作）。課金導入までの手動運用に使う。
- キーは KV に**ハッシュ（SHA-256）で保存**し、平文は発行時のみ返す（シードキーは開発用に例外。`SEED_DEMO_KEYS=0` で無効）。
- テスト: 発行 → 利用 → usage に反映、重複メール、レート、権限（他人のキー設定は不可）、E2E シナリオ 7。

### D8. 導入スニペットと URL ビルダ

- `examples/` に動作確認済みの最小例を置き、docs の「導入ガイド」にタブで掲載:
  - **素の HTML**（`<meta>` 一式: `og:image`, `og:image:width/height`, `twitter:card`）
  - **Next.js**（App Router の `generateMetadata`、署名あり・なし）
  - **Astro**（レイアウトの `<head>` コンポーネント）
  - **WordPress**（`functions.php` に貼る `wp_head` フック。投稿タイトル・サイト名・投稿日を渡す。アイキャッチがあればそちらを優先。署名版は `hash_hmac`）
  - **Hugo**（partial）、**Eleventy**（shortcode）
  - **はてなブログ／note など meta を触れない所では使えない**ことも明記
- `examples/build-og-url.mjs`: 依存なしの `buildOgUrl(base, params, { key, secret })`（正規化・エンコード・署名）。docs からコピーできる形で 40 行程度。
- LP のデモ下の「コード」欄を、HTML / Next.js / Astro / WordPress のタブ切替にする（入力内容が反映されたスニペット）。
- テスト: `buildOgUrl` の出力 URL をそのままアプリに投げて 200（署名あり・なし）。各スニペット内の URL 例がパラメータ検証を通ること（docs から URL を抽出して検証するテスト）。

### D9.（余力があれば）小さな改善

- `X-OG-Lines` ヘッダ（行数）と、`debug=1` に「改行位置の種類（high/low/force）」を追加。
- `/api/og.json?…`（debug の別名、ドキュメント上わかりやすい入口）。
- `maxLines`・`titleSize`（上限フォントサイズ）パラメータで微調整。
- LP のデモに「組版結果を見る」トグル（行ごとの枠線を重ねて表示）。

---

## E. 公開準備

### E1. ホスティングの決定: **Node のまま、コンテナで Fly.io（東京 nrt）＋ 前段に Cloudflare（CDN・DNS）**

| 観点 | Cloudflare Workers | Node コンテナ（採用） |
|---|---|---|
| 移行作業 | resvg-wasm 化、フォント約 15MB を R2/分割配置、`node:` 依存の除去、絵文字 SVG・画像取得の作り直し | **現行コードがそのまま動く** |
| 制約 | Free は CPU 10ms で不可（有料必須）。バンドルサイズ上限、メモリ 128MB でフォント 9 本＋画像処理が厳しい | 512MB〜1GB の VM で余裕 |
| ローカルとの一致 | workerd と Node で挙動差。テストを二重化 | テストした物をそのまま出す |
| 原価 | 従量（リクエスト＋CPU） | 小型 VM 1 台（月数ドル）＋ CDN 無料枠。レンダリング約 50ms なので 1 台で十分 |
| エッジ配信 | ◎ | CDN キャッシュで補う（OGP は同一 URL の再取得が大半） |

結論: **まず Node コンテナで出す。** Workers は「アクセスが増えて VM のスケールが課題になったら」の移行先として DEPLOY.md に手順の概略だけ残す（`wrangler.toml` は作らない。使わない設定ファイルを置くと保守対象が増えるため）。`src/core` の Node 非依存は引き続き守る。

### E2. 本番ビルドと設定

- `npm run build`: esbuild で `src/server.ts` を `dist/server.js` にバンドル（`--platform=node --format=esm --packages=external`）。`npm run start:prod` = `node dist/server.js`。`tsx` は開発専用に。
- 設定は環境変数（`src/config.ts` で一括パース・検証、不正なら起動時に落とす）。`.env.example` を置く。

| 変数 | 既定 | 内容 |
|---|---|---|
| `PORT` | 8787 | |
| `NODE_ENV` | development | `production` で: シードキー無効、エラー詳細を隠す、HTML に本番用ヘッダ |
| `PUBLIC_BASE_URL` | `http://localhost:8787` | LP・docs・スニペットに埋め込む URL |
| `KV_DRIVER` | `memory` | `memory` \| `sqlite` |
| `DATA_DIR` | `./.data` | SQLite ファイルの置き場所（Fly のボリューム） |
| `TRUST_PROXY` | `none` | `none` \| `cloudflare`（`CF-Connecting-IP`）\| `xff`（先頭）。**既定では転送ヘッダを信用しない**（IP 偽装でレート制限を回避されるため） |
| `ADMIN_TOKEN` | – | 管理 API（`/api/admin/*`）用。未設定なら管理 API 無効 |
| `SEED_DEMO_KEYS` | dev:1 / prod:0 | |
| `MAX_CONCURRENT_RENDERS` | 4 | 超過は待ち行列（最大 32）→ あふれたら 503 `overloaded` |
| `PNG_CACHE_MB` | 64 | LRU 上限 |
| `ALLOW_PRIVATE_IMAGE_HOSTS` | 0 | テスト専用 |

- **永続化**: `KVStore` の SQLite 実装（`src/node/sqlite-kv.ts`）。Node 22 内蔵の `node:sqlite` を使う（追加のネイティブ依存なし）。この環境で動かない／不安定なら `better-sqlite3` に切替え、採用を README に記録。テーブルは `kv(key TEXT PRIMARY KEY, value TEXT, expires_at INTEGER)`、カウンタは `INSERT … ON CONFLICT DO UPDATE SET value = value + 1` で原子的に。期限切れは 10 分ごとに掃除。WAL モード。`KVStore` に `incr(key, ttl)` を正式メソッドとして追加し、MemoryKV と SQLite の両方に**同じ契約テスト**（`test/kv-contract.test.ts`）を回す。
- **終了処理**: SIGTERM で新規受付を止め、処理中を待って終了（最大 10 秒）。`/healthz` は KV に読み書きできることを確認、`/readyz` はフォント読込完了後に 200。
- **HTTP ヘッダ**（HTML）: `Content-Security-Policy`（`default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; frame-ancestors 'none'`。インライン script/style があれば外部ファイルへ移す）、`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy`。`/api/og` は `Cross-Origin-Resource-Policy: cross-origin` と `Access-Control-Allow-Origin: *`。
- **ログ**: 1 リクエスト 1 行の JSON（時刻・パス・ステータス・ms・キャッシュ・keyId の先頭 8 桁・テンプレ）。**title などの本文と IP の生値は記録しない**（IP は日替わりソルトのハッシュ）。プライバシーポリシーの記載と一致させる。
- `robots.txt`（`/api/` を Disallow）、`sitemap.xml`、LP 自身の OGP 画像を自サービスの URL で設定（ドッグフーディング）、`favicon`、404 ページ。

### E3. キャッシュ戦略（docs と DEPLOY.md の両方に書く）

- URL が同じなら画像は同じ（不変）。レスポンスは `Cache-Control: public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800, immutable`。
- **`Authorization` ヘッダでキーを渡したリクエストは `Cache-Control: private`**（共有キャッシュに載せない。バグ予防）。`exp` 付きは残り時間まで。エラーは `no-store`。デモは 1 時間。
- 3 層: ① CDN（Cloudflare の Cache Rule で `/api/og` を「クエリ文字列込みで全キャッシュ」、Edge TTL はオリジン尊重）→ ② プロセス内 LRU → ③ レンダリング。
- 課金上の扱い: **数えるのはオリジンでの新規レンダリングのみ**。CDN・LRU のヒットは無料。プロセス再起動で LRU が消えると同一 URL が再カウントされ得るので、`rendered:{キャッシュキー}` を KV に 30 日保持し、**同じキャッシュキーの再レンダリングは 30 日間カウントしない**。
- テンプレのデザインを変えたら `version` を上げる（キャッシュキーと ETag が変わる）。利用者側で強制更新したいときは任意パラメータ `v=2`（無視されるがキャッシュキーには入る）を付ける、と docs に記載。
- 同一キャッシュキーの同時リクエストは 1 回のレンダリングにまとめる（既存の in-flight 集約を確認し、無ければ追加。テストあり）。

### E4. レート制限（本番想定の最終形）

- 分間レート: キーごと（プラン表の値）。デモは IP ごと。対象は新規レンダリング・debug・画像取得を伴うリクエスト。署名済みは 2 倍。
- 追加の防御: IP ごとに全 API 合計 600 回/分（キーの有無によらず）、`/api/keys` 5 回/時、`/api/waitlist` 5 回/分、`/api/templates/validate` 20 回/分、認証失敗（401）は IP ごと 30 回/分で以降 429。
- 同時レンダリング上限（`MAX_CONCURRENT_RENDERS`）と 1 リクエストのレンダリングタイムアウト 5 秒。
- 応答ヘッダ: 月間は現行の `X-RateLimit-*`、分間は `RateLimit-Limit` / `RateLimit-Remaining` / `RateLimit-Reset`、429 は `Retry-After`。
- すべて `KVStore.incr` ベース（単一プロセス前提。複数台にする時は Redis 等に差し替え、と DEPLOY.md に記載）。

### E5. API キー発行の流れ（本番の設計。実装は D7 のローカル版まで）

1. ダッシュボードでメール入力 → 確認メールのリンク（15 分有効のワンタイムトークン）→ キーと secret を 1 回表示。**メール送信はインターフェース `Mailer` だけ定義**し、実装は `ConsoleMailer`（リンクをサーバログと画面に出す）。本番は Resend 等に差し替え。
2. Free は即時発行。有料は Stripe Checkout 完了の Webhook でプラン変更（未実装。`docs/billing.md` に設計メモ: 商品・価格 ID、Webhook イベント、プラン反映、解約・失敗時の Free 降格、管理 CLI での手動対応）。
3. 再発行（ローテーション）は旧キーを 24 時間併用可。漏えい時は即時無効化。
4. 課金導入までは、事前登録者に管理 CLI で手動発行できる（D7）。

### E6. デプロイ用ファイルと手順書

```
apps/og-api/
├── Dockerfile               # node:22-slim、マルチステージ（npm ci → build → 本番依存のみ）、非 root、HEALTHCHECK
├── .dockerignore
├── fly.toml                 # app 名はプレースホルダ、primary_region = "nrt"、[mounts] data、http_service、checks /readyz
├── .env.example
├── DEPLOY.md
└── ci/
    ├── github-actions-ci.yml.example      # push/PR: npm ci → typecheck → test → build → e2e（apps/og-api に paths 限定）
    └── github-actions-deploy.yml.example  # 手動実行（workflow_dispatch）: flyctl deploy。FLY_API_TOKEN は Secrets
```

**DEPLOY.md に書くこと**: 前提（Fly アカウント・ドメイン・Cloudflare）、初回手順（`fly launch --no-deploy` → ボリューム作成 → secrets 設定 → `fly deploy`）、環境変数一覧、Cloudflare 側の設定（DNS プロキシ ON、`/api/og*` の Cache Rule、`TRUST_PROXY=cloudflare`、オリジンへの直アクセス制限）、ワークフロー雛形を `.github/workflows/` へコピーする手順（**このリポジトリでは実行しない**。独立リポジトリへ切り出す前提と、切り出し手順 `git subtree split`）、バックアップ（SQLite のスナップショット）、監視（`/healthz`、ログ、Fly のメトリクス、外形監視の例）、障害時の手順（ロールバック `fly releases` / キー無効化 / 全キャッシュ無効化）、スケール方針（縦 → 複数台＋共有ストア → Workers）、**公開前チェックリスト**（法務ページの記入、他社価格の再確認、フォント・絵文字ライセンス表記、シードキー無効、ADMIN_TOKEN 設定、負荷計測、問い合わせ先）。

Docker がこの環境で使えない場合は、ビルド確認は `npm run build && NODE_ENV=production KV_DRIVER=sqlite npm run start:prod` で代替し、Dockerfile は「未検証」と DEPLOY.md に明記する（使えるなら `docker build` して起動まで確認）。

### E7. 法務ページの雛形

`public/legal/terms.html`（利用規約）、`privacy.html`（プライバシーポリシー）、`tokushoho.html`（特定商取引法に基づく表記）。LP フッタからリンク。

- 各ページ冒頭に目立つ注意書き: **「これは雛形です。事業者情報を記入し、公開前に専門家の確認を受けてください」**。未記入箇所は `【要記入: 事業者名】` の形で統一し、**`npm run check:legal`** が残っている `【要記入` の数を数えて表示（本番ビルド時は警告）。
- 利用規約の項目: 定義、アカウントと API キーの管理、料金と支払い、無料プランと透かし、禁止事項（違法・なりすまし・権利侵害・過度な負荷・再販売）、生成画像の権利（利用者に帰属、入力内容の責任は利用者）、フォント・絵文字のライセンス、サービスの変更・停止、SLA なし（ベストエフォート）、免責と責任の上限、解約、準拠法・管轄。
- プライバシーポリシー: 取得する情報（メール、API キー、使用量、ハッシュ化 IP、決済は決済事業者が保持）、**画像の文言は保存しない／ログに残さない**（キャッシュとして画像を一時保持する旨）、利用目的、第三者提供・委託先（ホスティング・CDN・決済・メール）、保存期間、開示・削除の請求窓口、Cookie（ダッシュボードの `localStorage` のみ）、改定。
- 特商法表記: 販売事業者、運営責任者、所在地、連絡先、販売価格（プラン表へのリンク）、対価以外の費用、支払方法・時期、提供時期、返品・キャンセル（デジタルサービスのため返金不可、解約は次回更新から）、動作環境。個人事業者向けに「請求があれば遅滞なく開示」方式の注記も入れる。
- 事前登録フォームの近くに「メールは公開のお知らせにのみ使用」と表示し、プライバシーポリシーへリンク。

### E8. ドキュメントの充実（`/docs`）

現状の 1 ページを、左ナビ付きの複数セクションに再構成（1 ファイルのままで可。見出しアンカーと目次）:

1. クイックスタート（30 秒で 1 枚）
2. 導入ガイド（D8 のスニペット、タブ切替）
3. パラメータ・リファレンス（`/api/templates` から描画。新パラメータ含む）
4. テンプレート一覧（サムネイル付き、縦書き・カスタム含む）とパレット見本
5. 日本語組版のしくみ（禁則・文節改行・数量表現・自動縮小・絵文字。`debug=1` の見方）
6. 画像の指定（ロゴ・背景、制限と安全対策）
7. 署名付き URL（手順・各言語の例・テストベクタ）
8. カスタムテンプレ（JSON リファレンス）
9. 認証・プラン・使用量（`/api/plans` から描画）
10. キャッシュの挙動と更新方法
11. レート制限とヘッダ
12. エラー一覧（コード表は `/api/errors` か埋め込み JSON から描画し、実装の `errors.ts` と一致をテスト）
13. FAQ・制限事項（非対応の文字、SNS 側のキャッシュ更新方法 = X / Facebook / LINE / Slack のデバッガ案内）
14. 変更履歴（`CHANGELOG.md` を新設し docs からリンク）

あわせて `GET /api/openapi.json`（OpenAPI 3.1、手書きで可）を置き、テストで主要パス・パラメータ名が実装と一致することを確認。

---

## F. ステップ一覧と完了条件

| # | 内容 | 完了条件 |
|---|---|---|
| 1 | **A: 数量表現の分割禁止**＋ low 改行抑制＋ `&amp;` 対応＋回帰テスト | 回帰・プロパティテスト通過、報告文言で「10万円」が 1 行内、既存テスト通過。**先に push** |
| 2 | B: `plans.ts` を情報源に、`/api/plans`、LP・docs・README の整合 | 一致テスト通過。403 が表どおり |
| 3 | C1・C3: 境界値テスト、エラー系の表駆動テスト | 追加テスト通過（見つかったバグは直して回帰テスト化し、README の「見つけて直した不具合」に列挙） |
| 4 | C2: 画像スナップショット＋構造スナップショット | `npm test` で比較が走り、わざと 1 テンプレの余白を変えると失敗することを確認して戻す |
| 5 | C5: Playwright E2E＋axe、`npm run e2e` | 両ビューポートで全シナリオ（その時点で存在する画面ぶん）通過、axe serious/critical 0 |
| 6 | E2 前半: `config.ts`、`build`/`start:prod`、SQLite KV＋契約テスト、`incr` | `KV_DRIVER=sqlite` で再起動後も使用量が残る（テストで検証）。`npm run check` 通過 |
| 7 | D1: 署名付き URL | 単体・API テスト通過、docs 記載 |
| 8 | D7: キー発行・ダッシュボード・使用量拡張・管理 CLI | テスト通過、E2E シナリオ 7 通過 |
| 9 | D4: `fg`/`bg2`/`palette` | 全パレット × 全テンプレのコントラストテスト通過、LP に色見本 |
| 10 | D2: 絵文字 | 単体＋スナップショット通過、ライセンス表記追加 |
| 11 | D3: ロゴ・背景画像（SSRF 対策込み） | 拒否系の表駆動テスト全通過、正常系スナップショット |
| 12 | D5: 縦書き | テスト通過、gallery 目視（長音・句読点・縦中横） |
| 13 | D6: JSON テンプレ | 検証・登録・権限テスト通過、サンプル 2 種、docs リファレンス |
| 14 | D8: スニペット・`buildOgUrl`・LP のコードタブ | スニペット URL の検証テスト通過 |
| 15 | E3・E4: キャッシュ（private 化・30 日の再カウント防止）、レート制限の最終形、同時実行上限 | テスト通過。`npm run bench` 合格、数値を README に記載 |
| 16 | E2 後半・E6: セキュリティヘッダ、ログ、graceful shutdown、Dockerfile、fly.toml、`.env.example`、`ci/*.example`、DEPLOY.md | 本番モードで起動し E2E 通過（CSP 違反 0）。DEPLOY.md の手順が上から読んで実行可能 |
| 17 | E7・E8: 法務 3 ページ、docs 再構成、`openapi.json`、CHANGELOG | E2E シナリオ 6・8 通過、axe 通過、`check:legal` が件数を表示 |
| 18 | D9（余力）と仕上げ: README 全面更新、PLAN.md に追記、`npm run check`、`git status` で外部差分なし | **`npm run check` が通る**。完了報告に: テスト件数、E2E 件数、bench 数値、未実装項目とその理由、PLAN からの変更点 |

時間が足りない場合に削る順: D9 → D6 の「キーに紐づく登録」（ファイル定義だけ残す）→ D5 の縦中横 → D3 の `avatar` → E8 の openapi。**削ってはいけないもの: ステップ 1〜6、D1、SSRF 対策（D3 を入れるなら必須。入れないなら D3 ごと落とす）、E6 の DEPLOY.md。** 未実装のまま LP・docs・料金表に「できる」と書かないこと（プラン表は実装済み機能だけ `✔`、未実装は「近日」）。

---

## G. リスク

| リスク | 対策 |
|---|---|
| 数量表現の正規表現が広すぎて、改行できる場所が減り過ぎる（長い区間で縮小・切り詰めが増える） | 区間長の上限 12 書記素（超える場合は位取りと単位の間でのみ分割可）。構造スナップショットで副作用を監視 |
| 画像スナップショットが環境差（resvg のバージョン・CPU）で不安定 | 閾値 0.5%、`package-lock` 固定、差が出たら構造スナップショットを主・画像を従に（閾値 2% まで緩めてよい。理由を README に） |
| プリインストールの Playwright と `@playwright/test` の版ずれ | 版を合わせて固定、`executablePath` の逃げ道。ブラウザの再インストールはしない |
| Twemoji パッケージが取得できない／巨大 | 代替（Noto Emoji モノクロ）を用意。SVG は遅延読込 |
| 外部画像取得が SSRF・DoS の入口になる | E/D3 の対策を全て入れる。デモ・Free は不可。テストで拒否系を固定 |
| `node:sqlite` が実験的 API | 契約テストで守り、だめなら `better-sqlite3`。`KVStore` 越しなので差し替えは 1 ファイル |
| JSON テンプレで任意のレイアウトが組め、崩れた画像の問い合わせが増える | 検証を厳しく、`validate` エンドポイントで事前確認、テキストは必ず組版エンジン経由 |
| 機能が増えて LP が散らかる | LP は「組版の違い・デモ・料金」を主役のまま。新機能は docs とデモの折りたたみ（詳細設定）へ |
| 法務雛形がそのまま公開される | 冒頭の警告表示、`【要記入` の検出、DEPLOY.md の公開前チェックリスト |
| 範囲が広く、途中で品質が落ちる | ステップ 1〜6 を先に固め、以降は 1 機能ごとにテスト付きでコミット。削る順を上に明記 |
