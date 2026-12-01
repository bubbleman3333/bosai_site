# Kagi（かぎ）— パスワード生成・強度チェック・UUID・ハッシュ

強いパスワードを端末の中だけで作る、無料のツール。パスワード・パスフレーズ・PIN の生成、パスワードの強度チェック、開発者向けの UUID（v4・v7）・ULID・ランダム文字列・ハッシュ（SHA-1/256/384/512・MD5）・ファイルのチェックサム・HMAC・Base64。
公開先（予定）: `https://bubbleman3333.github.io/bosai_site/kagi/`

Vite + TypeScript + Preact。計算はすべてブラウザの中で行い、外部への通信は 0 件（E2E で確認。広告は既定でオフ）。一度開けばオフラインでも動く（Service Worker）。

![トップ](docs/screenshot-top.png)

## 機能（10 の道具）

- **パスワード**: 長さ 4〜128、英大文字・英小文字・数字・記号（32 種から 1 つずつ選べる・「よく使う記号」「- と _ だけ」）、紛らわしい文字（0Oo1lI|`'".,;:）の除外、使わない文字、各文字種を必ず含む、先頭を英字に、同じ文字を続けない、まとめて最大 500 個。サイトの条件の例（おすすめ・銀行の例・社内システムの例・記号なし・Wi-Fi・とても強い・小文字と数字）。この設定のエントロピー（包除原理で条件の分も正確に数える）と 5 段階の強さ
- **パスフレーズ**: 自作の単語リスト（ローマ字の日本語 272 語・やさしい英単語 362 語・両方）から、単語数・区切り・大文字・数字や記号の追加
- **PIN**: 4〜8 桁、連番（123・987）・同じ数字の連続やくり返し（111・1212）・よくある番号や西暦・月日に見える番号を避ける
- **強度チェック**: 「送信しません・保存しません」を大きく表示。見かけのエントロピーと、よくあるパターン（自作のよく使われるパスワード一覧＋leet 置きかえ・キーボード配列・連続・繰り返し・日付・西暦）を考えた実質のエントロピー（動的計画法で最小の分け方）、4 つの前提（ネット越し 制限あり／なし・遅いハッシュ・速いハッシュ）での見つかるまでの時間、指摘と改善案
- **UUID・ULID**: v4・v7（同じミリ秒でも生成順。12 ビットのカウンター）・ULID（単調増加）、大文字・ハイフン・{ }、最大 1000 個、貼りつけた UUID/ULID のバージョンと作成時刻の読み取り
- **ランダム文字列**: 16 進・Base64・URL セーフ Base64・英数字・英字・数字・使う文字の指定。API キー・トークン・秘密鍵などのプリセット
- **ハッシュ**: 文字列（UTF-8）の MD5・SHA-1・SHA-256・SHA-384・SHA-512 を同時に（SHA は Web Crypto、MD5 は自前実装で「安全性なし」と明記）、16 進（小・大）・Base64、期待値との照合
- **ファイル**: アップロードせずに端末内で計算（4MB ずつ読む・進み具合、2GB まで）、チェックサムの照合（長さで種類を判別、`sha256sum` の出力のままでも、Base64 でも）
- **HMAC**: HMAC-SHA1/256/384/512、鍵は文字列または 16 進（保存しない）
- **Base64**: UTF-8 のエンコード・デコード、URL セーフ、改行・= の省略・data: 付きも読める、壊れた入力は理由を表示、入れかえ
- **便利機能**: ワンクリックでコピー、コピー後 15 秒〜2 分でクリップボードを消す設定、伏せ字表示、生成履歴（既定オフ。オンでコピーしたものだけ最大 100 件を端末内に。オフで消去）、印刷用のパスワードカード、テキストで保存、キーボード操作（Alt+N もう一度・Alt+C コピー・Alt+1〜0 ツール切りかえ・タブの矢印キー・?）、ダークモード（自動・ライト・ダーク）、スマホ対応、オフライン、「もっと便利に」（全アプリ共通の retention）

乱数はすべて `crypto.getRandomValues`。範囲つきの整数は棄却法で剰余の偏りをなくし、「必ず含む」などの条件は条件を満たすまで作り直す（条件に合うものの中で一様）。

## 用途別ランディング（17 ページ。ビルド時に静的生成）

| path | name | ツール・指定 |
| --- | --- | --- |
| `password/` | パスワード生成 | password・preset=standard |
| `password-check/` | パスワード強度チェック | check |
| `passphrase/` | パスフレーズ生成 | passphrase・list=english |
| `oboeyasui/` | 覚えやすいパスワード | passphrase・list=romaji |
| `pin/` | PIN（暗証番号）生成 | pin |
| `kigou-nashi/` | 記号なしパスワード | password・preset=nosymbol |
| `wifi-password/` | Wi-Fi パスワード生成 | password・preset=wifi |
| `password-tairyou/` | パスワードの一括生成 | password・preset=office&count=100 |
| `uuid/` | UUID 生成 | ids・kind=uuid4 |
| `ulid/` | ULID 生成 | ids・kind=ulid |
| `random-string/` | ランダム文字列生成 | random |
| `api-key/` | API キー・トークン生成 | random・preset=api |
| `sha256/` | SHA-256 ハッシュ計算 | hash・algo=SHA-256 |
| `md5/` | MD5 ハッシュ計算 | hash・algo=MD5 |
| `hash-file/` | ファイルのハッシュ値・チェックサム | file |
| `hmac/` | HMAC 計算 | hmac |
| `base64/` | Base64 エンコード・デコード | base64 |

各ページに説明・使い方・安全な使い方（使い回さない・パスワード管理アプリ・二段階認証・偽サイト）・FAQ（FAQPage 構造化データ）・HowTo・パンくず（BreadcrumbList）・canonical・OGP。`sitemap.xml`・`robots.txt` も生成。

## 開発

```bash
npm ci
npm run dev        # 開発サーバー
npm run verify     # 型チェック + 単体テスト + ビルド + E2E
npm run gen:assets # OGP 画像・アイコン（public/）を作り直す
```

### ビルドの環境変数

| 変数 | 説明 |
| --- | --- |
| `VITE_SITE_URL` | 公開 URL（既定 `https://bubbleman3333.github.io/bosai_site/kagi/`）。canonical・OGP・sitemap に使う |
| `VITE_BASE` | 配信のパス（既定は `VITE_SITE_URL` のパス） |
| `VITE_CONTACT_EMAIL` | お問い合わせ先。ソースには書かない。未設定なら「準備中／【連絡先】」 |
| `VITE_APPS_ROOT` | 「ほかの無料ツール」のリンク先の置き場所（既定 `/bosai_site/`） |
| `VITE_NOINDEX` | `true` で noindex・robots で Disallow |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 広告枠（既定オフ。3 つそろったときだけツールの下に表示） |

```bash
VITE_SITE_URL=https://bubbleman3333.github.io/bosai_site/kagi/ VITE_CONTACT_EMAIL=you@example.com npm run build
```

## 構成

- `src/lib/` — DOM に触れない処理（`rng` 乱数と棄却法・`password` パスワード／パスフレーズ／PIN／ランダム文字列とエントロピー・`words` 自作の単語リスト・`strength` 強度チェック・`ids` UUID v4/v7・ULID・`hash` MD5 自前実装・SHA・HMAC・ファイル・照合・`encoding` 16 進・Base64・`storage` 設定と履歴・ランディングの指定）
- `src/app.tsx`・`src/components/` — 画面（タブ・コピーと履歴の設定・印刷用カード・キーボード操作）と広告枠
- `src/site.ts` — ランディング・SEO の文言とビルド時の HTML 生成（`vite.config.ts` から使う）
- `src/retention/` — 「もっと便利に」の欄と Service Worker の登録（全アプリ共通の core・mount・style。`config.ts` だけこのアプリ用）
- `src/otherTools.ts` — 「ほかの無料ツール」（Dougubako・qrin・kawaru・kujibiki）

## テスト

- 単体（`tests/`、49 件）: 文字種の条件を多数回の生成で検証（全プリセット）、偏りのなさ（カイ二乗検定: randInt・バイト列・パスワードの各位置・「必ず含む」ときの位置・PIN の数字）、紛らわしい文字・使わない文字・同じ文字を続けない、矛盾した条件のエラー、エントロピー（包除原理を総当たりの数と照合）、パスフレーズ・PIN・ランダム文字列、強度チェック（よく使われるパスワード・leet・キーボード・連続・繰り返し・日付、スコアの境目、時間の表示）、UUID v4/v7 と ULID の書式・時刻・同じミリ秒での順序・時計の巻き戻り、MD5（RFC 1321 と分割入力・パディング境界）、SHA-1/256/384/512（FIPS 180 の例）、HMAC（RFC 4231・RFC 2202・空の鍵）、ファイルのハッシュ（9MB の分割読み）とチェックサム照合、Base64（RFC 4648・往復・壊れた入力）、設定の検証・履歴・ランディングの指定、retention
- E2E（Playwright。mobile + desktop。`seo`・`a11y`・`cls`・`retention`・`other-tools`・`offline`・`screenshots` は mobile のみ、計 72 件）: 生成→コピー（クリップボードの中身）、条件の変更・サイトの条件の例・記号の選択・エラー、伏せ字・保存・印刷用カード、一括生成、パスフレーズ・PIN・ランダム文字列・UUID/ULID、強度チェック（入力を保存しないことも）、文字列とファイルのハッシュと照合、HMAC、Base64、クリップボードの自動消去、履歴（既定オフ）、キーボード、ダークモードと設定の保存、全ツールを使っても外部通信 0 件、オフライン動作、全ランディング（JS なし）と初期ツール、sitemap・robots・規約、CLS、axe（ライト／ダーク）
