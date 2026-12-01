# Kawaru（かわる）— 文字の変換・整形

貼りつけてボタンを押すだけの、無料の文字変換・テキスト整形ツール。全角半角・かな・大文字小文字・ローマ字・旧字体の変換、改行・空白・重複行の削除や並べ替え、一括置換、URL エンコード・Base64・文字化けの復元まで。
公開先（予定）: `https://bubbleman3333.github.io/bosai_site/kawaru/`

Vite + TypeScript + Preact。変換はすべてブラウザの中で行い、入力した文章を外部に送らない（外部への通信 0 件を E2E で確認。広告は既定でオフ）。
文字数を数える機能は姉妹ツール `apps/mojikazoe/` に任せ、Kawaru は「変換・整形」に特化（画面とランディングから Mojikazoe へ案内）。

![トップ](docs/screenshot-top.png)

## 機能（45 種類の変換）

- **変換**: 全角→半角・半角→全角（英数字・記号・カタカナ・スペースを個別に選べる。ｶﾞ⇔ガ、結合用の濁点も）、ひらがな⇔カタカナ（半角カナも）、大文字・小文字・単語の先頭だけ大文字・文の先頭・入れかえ、camelCase・PascalCase・snake_case・CONSTANT_CASE・kebab-case、かな→ローマ字（ヘボン式・パスポート・訓令式・ワープロ式、長音: そのまま／マクロン／書かない、大文字の付け方）、ローマ字→かな（shi/si・tsu/tu・shimbun・ra-men・ō など）、旧字体⇔新字体（約 340 組＋人名の異体字）、漢数字⇔算用数字（二千二十六・二〇二六・3万5千、億・兆も BigInt で正確）、機種依存文字（NFKC 正規化）
- **整形**: 改行を削除、文中の改行だけ削除（段落は残す・英単語のあいだだけ空白）、文末で改行、文字数で折り返す（句読点の行頭禁則）、空白の削除（すべて／行頭行末／続いた空白を 1 つに／日本語のあいだだけ、半角・全角・タブを選べる）、タブ⇔空白、空行の削除、重複行の削除（最初を残す／1 回だけの行／重複していた行、空白・大文字小文字を無視）、並べ替え（あいうえお順・数の順・文字数順・文字コード順・逆順・シャッフル、降順）、行頭・行末に文字を付ける／外す、番号を付ける（`{n}. `・`第{n}条 `、開始・増分・0 埋め）／外す、行をつなげる・区切りで分ける、文字を逆順に（絵文字も崩さない）
- **置換**: 複数のルールを上から順に（大文字小文字・正規表現をルールごとに）、`\n`・`\t`、正規表現の `$1`・`$<name>`・`$&`、ルールごとの置換数。正規表現は安全に: 書き間違いは理由を表示、`(a+)+` のような入れ子の繰り返しや後方参照＋繰り返しは実行前に止める（ReDoS 対策）、置換回数の上限。ルールの保存・読みこみ、CSV／TSV からルール作成。HTML タグの削除
- **エンコード**: URL エンコード（記号も／URL の形は残す／すべて、空白を +）・デコード（UTF-8・Shift_JIS・EUC-JP、壊れた並びは読めるところだけ）、Base64（UTF-8・Shift_JIS・URL セーフ・折り返し・data: URL）、HTML エスケープ／アンエスケープ、Unicode エスケープ（`あ`・`\u{1F600}`・Python・`U+`・`&#x;`・CSS）／アンエスケープ（サロゲートペアをまとめる）、バイト列の表示（UTF-8・Shift_JIS・EUC-JP・UTF-16、16 進・%・\x・10 進、1 文字ずつ）、バイト列→文字
- **文字化け**: 「縺ゅ」（UTF-8 を Shift_JIS で）「ã‚¢」（UTF-8 を Latin-1 で）「‚±‚ñ」（Shift_JIS を Latin-1 で）「､ｳ､ﾋ」（EUC-JP を Shift_JIS で）などを、読み違えた文字コードでバイト列に戻して読み直し、日本語らしさ（ひらがな・第 1 水準漢字・半角カナ・Latin-1 記号などの点数）で候補を並べる。%XX・\uXXXX・&#x;・Base64 のままのものも候補に。「�」は戻せない旨を案内し、ファイルの読み直しをすすめる
- **便利機能**: 変換を組み合わせる「レシピ」（順に足す・並べかえ・はずす）と保存、レシピの共有 URL（`#recipe=`。手順だけで文章は入らない）、差分表示（行→文字の Myers 差分。空白・改行の変化を `·` `□` `↵` で見える化、追加・削除の文字数）、元に戻す／やり直す、ワンクリックでコピー、結果を入力へ（続けて変換）、ファイルの読みこみ（ドラッグ＆ドロップ、BOM・UTF-8・Shift_JIS・EUC-JP を自動判別、文字コードを変えて読み直す）と保存（UTF-8・BOM 付き・Shift_JIS、LF・CRLF）、入力の端末内保存（オン・オフ）、ダークモード（自動・ライト・ダーク）、キーボード操作（Ctrl+Enter・Alt+C・Alt+D・Alt+Z/Y・Alt+R・Alt+1〜5・タブの矢印キー・?）、スマホ対応、オフライン（Service Worker）、「もっと便利に」（全アプリ共通の retention）

サロゲートペア（𠮷・絵文字）・結合文字（か゛・👨‍👩‍👧）は、変換・数え方・折り返し・逆順・差分で崩さない（`Intl.Segmenter` の書記素単位）。

## 用途別ランディング（16 ページ。ビルド時に静的生成）

| path | name | 最初の変換 |
| --- | --- | --- |
| `zenkaku-hankaku/` | 全角・半角変換 | `hankaku` |
| `hiragana-katakana/` | ひらがな・カタカナ変換 | `katakana` |
| `oomoji-komoji/` | 大文字・小文字変換 | `upper` |
| `kaigyou-sakujo/` | 改行削除 | `join-para` |
| `kuuhaku-sakujo/` | 空白削除 | `spaces` |
| `chouhuku-sakujo/` | 重複行の削除 | `dedupe` |
| `narabekae/` | 行の並べ替え | `sort` |
| `ikkatsu-chikan/` | 一括置換 | `replace` |
| `url-encode/` | URL エンコード・デコード | `url-dec` |
| `base64/` | Base64 エンコード・デコード | `b64-dec` |
| `mojibake/` | 文字化けの復元 | `mojibake` |
| `romaji-henkan/` | ローマ字変換 | `romaji` |
| `kyuujitai/` | 旧字体・新字体変換 | `shinjitai` |
| `kansuji/` | 漢数字・算用数字変換 | `kansuji2num` |
| `gyou-bangou/` | 行頭に番号・文字を付ける | `number` |
| `furigana/` | ふりがな・フリガナの表記変換 | `hiragana` |

各ページに説明・使い方・早見表（全角半角・ローマ字の方式・旧字体）・FAQ（FAQPage 構造化データ）・HowTo・パンくず（BreadcrumbList）・canonical・OGP。`sitemap.xml`・`robots.txt` も生成。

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
| `VITE_SITE_URL` | 公開 URL（既定 `https://bubbleman3333.github.io/bosai_site/kawaru/`）。canonical・OGP・sitemap に使う |
| `VITE_BASE` | 配信のパス（既定は `VITE_SITE_URL` のパス） |
| `VITE_CONTACT_EMAIL` | お問い合わせ先。ソースには書かない。未設定なら「準備中／【連絡先】」 |
| `VITE_APPS_ROOT` | 「ほかの無料ツール」のリンク先の置き場所（既定 `/bosai_site/`） |
| `VITE_NOINDEX` | `true` で noindex・robots で Disallow |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 広告枠（既定オフ。3 つそろったときだけ結果欄の下に表示） |

```bash
VITE_SITE_URL=https://bubbleman3333.github.io/bosai_site/kawaru/ VITE_CONTACT_EMAIL=you@example.com npm run build
```

## 構成

- `src/lib/` — DOM に触れない変換（`width` 全角半角・`kana`・`case`・`romaji`・`kyuji`・`kansuji`・`lines` 整形・`replace` 置換と正規表現の安全確認・`encode`・`charset`（TextDecoder の逆引きで Shift_JIS・EUC-JP・Windows-1252 を符号化）・`mojibake`・`diff`（Myers）・`text`（書記素）・`ops`（変換の一覧とレシピの実行・保存値の検証）・`storage`・`file`）
- `src/app.tsx`・`src/components/` — 画面（入力・変換を選ぶ・適用する変換・結果／差分・設定・キーボード操作）と広告枠
- `src/site.ts` — ランディング・SEO の文言とビルド時の HTML 生成（`vite.config.ts` から使う）
- `src/retention/` — 「もっと便利に」の欄と Service Worker の登録（全アプリ共通の core・mount・style。`config.ts` だけこのアプリ用）
- `src/otherTools.ts` — 「ほかの無料ツール」（Dougubako・mojikazoe・tatan・qrin）

## テスト

- 単体（`tests/`）: 各変換の往復と境界（空文字・サロゲートペア・結合文字・絵文字・ZWJ）、濁点の合成・分解、ローマ字の各方式と往復、旧字体表の重複なし、漢数字の往復（0〜15 けた）、Shift_JIS・EUC-JP・UTF-16 のバイト列（あ=82 A0・①=87 40・髙=FB FC、表せない文字）、URL・Base64・HTML・Unicode エスケープの往復と壊れた入力、文字化けの推定と復元（4 パターン＋エスケープ、ふつうの文章は直さない）、置換（ルール順・$ の扱い・名前つきグループ・危ない正規表現は 500ms 以内に止まる・回数上限）、差分（足しあわせると元に戻る・長文）、全 45 変換が例文で動く・空文字で落ちない、保存データの検証、retention
- E2E（Playwright。mobile + desktop。`seo`・`a11y`・`cls`・`retention`・`other-tools`・`screenshots` は mobile のみ）: 各変換・整形・置換・エンコード・文字化け、レシピ（組み合わせ・並べかえ・保存・共有 URL）、差分、元に戻す・コピー・キーボード、ファイル（Shift_JIS の自動判別と Shift_JIS・CRLF での保存）、ダークモード・入力の保存、10 万行、全機能を使っても外部通信 0 件、全ランディング（JS なし）と初期状態、sitemap・robots・規約、CLS、axe（ライト／ダーク）
- スクリーンショット: `docs/`

## 未完了・公開前に確認すること

- 運営者名（`【運営者名】`）と連絡先（`VITE_CONTACT_EMAIL`）
- 公開用のワークフロー（`.github/`）への組み込みと、Dougubako（`apps/dougubako/src/data/tools.ts`）への登録は別途（このブランチでは変更していません）
- 漢字の読み（ふりがなの自動付与）は辞書を持たないため非対応（ランディングと FAQ で明記）
- 文字化けの復元は「試み」。UTF-8 を Shift_JIS で読んだもので末尾などに「�」が出た部分は戻せない
