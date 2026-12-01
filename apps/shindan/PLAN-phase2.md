# 推し活いきもの診断 — 第 2 弾 実装計画 (PLAN-phase2.md)

> 実装担当へ: 第 1 弾（PLAN.md、コミット `ce112d9` まで）の続き。このファイルだけで実装を完了できるように書いてある。
> 迷ったら「8. 受け入れ条件」を優先。**守ること（第 1 弾から変わらない）**:
> - 変更は `apps/shindan/` の中だけ。リポジトリ直下・`.github/` には何も置かない。
> - **実際のデプロイ・外部サービスへの登録はしない**（設定ファイルと手順書まで）。認証情報・有料 API は使わない。
> - 環境変数を何も設定しない既定のビルドでは、外部ホストへの通信が 1 件も発生しないこと。
> - PLAN.md 3・4 章の文章は変えない（追加はこのファイルに書いた分だけ）。
> - 各ステップごとにコミットして `claude/mvp-shindan` に push。

---

## 0. 公開前の名称確認（計画担当が 2026-11-30 に検索して確認）

- **「推し活いきもの診断」と完全に同じ名前の診断は見つからなかった。** 名称はこのまま使う。
- 近い分野の既存診断は多い。「推し活タイプ診断」という名前は少なくとも 5 件ある（[took.jp（16 の型）](https://took.jp/tools/oshikatsu)、[PR TIMES 掲載の全 16 タイプ版](https://prtimes.jp/main/html/rd/p/000000036.000135510.html)、[idolrunwaycollection](https://app.idolrunwaycollection.jp/ja/oshi-type)、[netlify 上の個人作](https://oshi-type-diagnosis.netlify.app/)、[Makko 上の診断](https://ma-kko.com/free_plan/user/P9Xm13Xv/9v67r456/contents)）。ほかに [オタクタイプ診断（6 分類）](https://tfp-group.co.jp/oshi-katsu-shindan/)、[推し活スタイル診断](https://college.coeteco.jp/d/8bdmp)、[推し活ガチ度診断](https://testiiapps.com/shindan/oshikatsu)。
  - → サイト内・メタ・シェア文で **「推し活タイプ診断」を名称として使わない**（説明文の一般語としては可）。必ず「推し活いきもの診断」と書く。
- Makko 上の推し活診断は結果例に「ラッコタイプ」がある（当方の「見せたがりラッコ」と動物が 1 つ重なる）。構成（4 成分の配合・12 種・文章）は別物で、動物 1 種の重なりは問題にしにくいが、気になる場合の差し替え候補は「見せたがりカワウソ」（絵は同じ 🦦 を使える）。**今回は変更しない。**
- 「動物占い®」は登録商標（[公式サイト](https://www.doubutsu-uranai.com/)）。**「動物占い」「動物キャラ診断」という語はサイト内で使わない。**「いきもの」で統一する。
- 名前の代案（同名が後から見つかった場合の控え）: ①「推しかたいきもの図鑑」 ②「オタクいきもの図鑑診断」 ③「推し活どうぶつえん診断」。名称は `src/data/site.ts` の 1 か所で定義し、差し替えやすくしておく（ステップ 1）。
- 商標の正式な調査（J-PlatPat）はしていない。DEPLOY.md の公開前チェックリストに入れる。

---

## 1. 機能追加（伸びやすさの高い順）

| 順 | 機能 | 伸びる理由 |
|---|---|---|
| F1 | 推し友相性診断（2 人の結果を URL で共有） | 1 人が診断すると友だちを 1 人以上連れてくる。拡散の輪が閉じる |
| F2 | いきもの図鑑ページ・もう一度診断・前回の結果・履歴 | 回遊と再訪。タイプページ流入の受け皿 |
| F3 | 結果カードのデザイン 3 種 × サイズ 2 種（縦長ストーリーズ用を追加） | Instagram・TikTok に貼れる。貼る理由が増える |
| F4 | あるあるチェック（「いきもの度」）とおすすめグッズ枠の実リンク化 | 結果画面の滞在と 2 回目のシェア文。収益の入口 |
| F5 | みんなの結果分布（静的 JSON）とこの端末の成分の推移 | 「少数派だった」が会話のネタになる |
| F6 | 診断を量産できる仕組み（質問・タイプ・文言を定義データ化） | 第 2 弾診断を数時間で出せる |
| F7 | 英語版（`/en/`） | 海外の fandom 層。優先度は最後 |

実装順は依存関係の都合で 6 章のとおり（テスト基盤 → F2 → F1 → F3 → F4 → F5 → 公開準備 → F6 → F7）。

### F1. 推し友相性診断

**流れ**
1. 本人の結果画面に「友だちとの相性を見る」ブロックを追加。
   - (a) **おさそいリンク**: `<サイト>/?with=<自分のタイプ ID>` を X・LINE・コピーで送る。X の本文: `わたしは【実況インコ】でした。あなたは何のいきもの？ 相性みてみよ！`（ハッシュタグ `推し活いきもの診断`）
   - (b) **その場で選ぶ**: 12 タイプのチップから相手を選ぶ → 相性ページへ。
2. `/?with=<id>` で開いたトップ: 上部に「【実況インコ】さんから相性診断のおさそいが届いています」と表示。`sessionStorage` の `shindan:with` に保存（不正な id は無視して通常のトップ）。
3. 診断を終えると通常どおり `/t/<id>/?me=1` へ。**結果の最上部に「実況インコさんとの相性を見る →」の目立つカード**を出す（相性ページへのリンク）。
4. 相性ページ `/pair/<a>_<b>/`。a・b は `TYPES` の並び順で小さい方を先に（正規形）。逆順で開かれたら `history.replaceState` で正規形に直す。同じタイプ同士（`go-say_go-say`）も有効。全 78 通り。

**相性の決め方**（上から順に、最初に当てはまったもの。純粋関数 `pairOf(a, b)` を `src/lib/pair.ts` に置く）

| # | 条件 | ラベル | 相性 % | 説明文 |
|---|---|---|---|---|
| 1 | 同じタイプ | ふたごの 2 人 | 88 | 考えることも動き方もそっくり。説明しなくても通じる心地よさがあります。同じ方向に走りすぎたら、どちらかがブレーキ役を。 |
| 2 | 鏡タイプ（`best`） | 最高の相棒 | 100 | 得意が入れ替わった関係。片方のいちばんが、もう片方の 2 番目。いっしょにいると推し活の幅がいちばん広がる組み合わせです。 |
| 3 | どちらかの `spark` が相手 | 刺激しあう 2 人 | 95 | 相手のやり方を見て「それ、やってみたい」と思える関係。会うたびに推し活の楽しみ方がひとつ増えます。 |
| 4 | メインが同じ | 同じ畑の仲間 | 85 | いちばん大事にしていることが同じ。話が早く、予定も合わせやすい 2 人です。サブのちがいが、ちょうどいい発見になります。 |
| 5 | 片方のメインが相手のサブ（鏡以外） | 先生と生徒、ときどき逆 | 82 | 片方の得意が、もう片方の「もっとやりたいこと」。教えたり教わったりが自然に起きる関係です。 |
| 6 | サブが同じ | かくれ共通点の 2 人 | 78 | 表向きはちがうタイプでも、2 番目に好きなことが同じ。話してみると意外なところで盛りあがります。 |
| 7 | 上のどれでもない | 正反対だから、補いあう | 72 | 楽しみ方がまったくちがう 2 人。だからこそ、ひとりでは見えなかった推しの魅力を教えあえます。 |

どの組み合わせも前向きな文にする（「相性が悪い」は作らない）。% は演出であり、ページ下部に小さく「相性は娯楽としての目安です」と書く。

**2 人におすすめの推し活**（2 人のメイン成分の組で決まる。10 通り）

| メインの組 | 文 |
|---|---|
| 通う × 通う | 次の遠征をいっしょに計画。行き先を決める時間から、もう楽しい。 |
| 通う × 叫ぶ | いっしょに現場へ。片方が見て、片方が語る、最強のレポ隊に。 |
| 通う × 掘る | 聖地めぐりへ。片方が道案内、片方が解説役でどうぞ。 |
| 通う × 積む | 物販も現場も、役割分担で全部まわる 1 日を。 |
| 叫ぶ × 叫ぶ | 通話をつないで語りあう夜を。時間は多めに確保して。 |
| 叫ぶ × 掘る | 考察を聞いて、広める。2 人で 1 本の布教資料を作ってみて。 |
| 叫ぶ × 積む | 開封会をひらこう。片方が開けて、片方が実況。 |
| 掘る × 掘る | 同じ作品を同時に見返す鑑賞会を。一時停止が多くなります。 |
| 掘る × 積む | 資料とグッズを持ちよって、2 人だけの展示会を。 |
| 積む × 積む | 交換会と収納の見せあいっこ。おたがいの棚に学びがあります。 |

**相性ページの中身**: 2 匹の絵とタイプ名、相性 %（大きく）、ラベル、説明文、おすすめの推し活、各タイプページへのリンク、シェア（X: `【実況インコ】×【祭壇ビーバー】の相性は 72%「正反対だから、補いあう」`）、相性カードのダウンロード（1080×1350、`drawPairCard`）、「あなたも診断する」CTA、広告枠。

**静的ページと OGP**: ビルド時に `dist/pair/<a>_<b>/index.html` を 78 個出力。title は `実況インコ × 祭壇ビーバーの相性｜推し活いきもの診断`。OGP 画像は共通の `og/pair.png`（1 枚、`gen:og` で生成）。相性ページは内容が薄いので **`<meta name="robots" content="noindex,follow">` を付け、sitemap には入れない**。

**計測**: `pair_invite_click {to}`、`pair_invite_open {from}`、`view_pair {a, b, label}`、`pair_share_click {to}`、`pair_card_download`。

### F2. 図鑑・再診断・履歴

- **`/types/`（いきもの図鑑）**: 12 タイプを成分ごとの絞りこみ（すべて／通う／叫ぶ／掘る／積む＝メイン成分）つきで一覧。静的ページとして出力し、sitemap に入れる。トップのタイプ一覧は「図鑑を見る」リンクつきの 12 個のまま。
- **結果・タイプページの下部**に「ほかのいきものを見る」（相棒・刺激の 2 タイプ＋図鑑へのリンク）と「もう一度診断する」。本人結果では「もう一度」を押すと確認なしで質問 1 に戻る（計測 `retry`）。
- **前回の結果**: 診断完了時に `localStorage` の `shindan:history` に `{typeId, counts, at}` を追加（最大 20 件、古い順に捨てる。壊れた値は無視）。トップに「前回の結果: 実況インコ（結果を見る）」を表示。
- **履歴**: 2 件以上あるとき、本人の結果画面に「これまでの結果」（日付・タイプ名、最大 5 件）を出す。「履歴を消す」ボタンあり。
- 404 画面にも図鑑へのリンクを足す。

### F3. 結果カードのデザイン選択

- デザイン 3 種（`CardTheme`）。本人の結果画面でカードの上にラジオ（見た目はチップ）で切り替え、即プレビューが変わる。選択は `localStorage` の `shindan:cardTheme` に保存。
  - `pop`（今のデザイン。成分色のグラデーション＋白パネル）
  - `milky`（背景 `#FFF5FB`、淡い成分色の丸模様、文字はプラム。写真の上に重ねても読みやすい）
  - `sticker`（白地、太いプラムの枠線 12px、黄色 `#FFD84D` の水玉、シール風）
- サイズ 2 種（`CardSize`）: `feed` 1080×1350（今のもの）、`story` 1080×1920（ストーリーズ・TikTok 用。上下 250px は重要な文字を置かない）。
- `drawCard(ctx, type, {variant, theme, size, percents})` に引数を足す。OGP 用（`variant: 'og'`）は `pop` 固定で見た目を変えない（**既存の `public/og/<id>.png` は再生成で差分が出ないこと**）。
- ダウンロードのファイル名: `oshikatsu-ikimono-<id>-<theme>-<size>.png`。計測 `card_download {type, theme, size}`、`card_theme_change {theme}`。
- どのデザインも黒・紺の背景にしない（配色トークンの範囲で）。

### F4. あるあるチェックとおすすめグッズ

**あるあるチェック（いきもの度）**
- 各タイプのあるあるを 3 → 5 個に増やす。追加分は `aruaruMore: [string, string]` として `types.ts` に足す（既存の `aruaru` は変えない）。本人の結果画面では 5 個をチェックボックスにし、チェック数 ×20% を「実況インコ度 80%」として表示。0 個のときは「まだ伸びしろしかない」と表示。
- 訪問者向けタイプページではチェックなしの箇条書き 5 個。
- X シェア文に 1 つでもチェックがあれば ` 実況インコ度80%` を足す。チェック状態は保存しない。計測 `aruaru_check {type, count}`（変更のたびではなく、シェア・ダウンロード時に 1 回）。

追加するあるある（全文確定。言い換えない）:

| タイプ | 追加 1 | 追加 2 |
|---|---|---|
| `go-say` 実況インコ | 開演前の会場の空気から実況している | 「レポ待ってました」と言われるのがうれしい |
| `go-dig` 巡礼ラクダ | 地図アプリの保存リストが推し関連で埋まっている | 「ここ、あの場面の場所だ」が口ぐせ |
| `go-buy` 物販ダッシュリス | 物販の開始時刻から逆算して家を出る | 会場限定の袋を捨てられない |
| `say-go` 連れ出しイルカ | 友達の予定を自分の手帳より把握している | 連れて行った友達が自分より泣いている |
| `say-dig` プレゼンフクロウ | 「初心者向け」と「上級者向け」の資料がある | 語り終わると「ご清聴ありがとうございました」と言う |
| `say-buy` おすそわけペンギン | 交換用のポーチを持ち歩いている | 友達の推しのグッズも見つけたら買っておく |
| `dig-go` 答え合わせキツネ | 終演後に答え合わせのメモを書く | 席についたら、まず舞台のすみを確認する |
| `dig-say` 深夜の考察コウモリ | 下書きに書きかけの考察が何本もある | 朝起きると通知が増えている |
| `dig-buy` 書庫番アナグマ | 同じ雑誌を保存用にもう 1 冊買う | 発売日と号数をだいたい覚えている |
| `buy-go` 完全武装クジャク | 天気予報より先に、当日の装備を決める | 会場で同じ推しの人とすぐ仲よくなる |
| `buy-say` 見せたがりラッコ | 光の入り方にこだわって撮りなおす | 開封の前に手を洗う |
| `buy-dig` 祭壇ビーバー | 新しいグッズが出ると、まず置き場所を考える | 棚の前に立つと時間を忘れる |

**おすすめグッズ枠の実リンク化**
- 環境変数が無いとき: 今と同じプレースホルダ（`href="#"`）。
- `VITE_AMAZON_TAG` があるとき: `https://www.amazon.co.jp/s?k=<カテゴリ名>&tag=<タグ>`。`VITE_RAKUTEN_AFF_ID` があるとき: 楽天の検索リンクも並べる（URL 形式は `src/lib/affiliate.ts` の 1 関数に閉じこめ、DEPLOY.md に「公開前に各社の管理画面で形式を確認」と書く）。
- 個別の商品 URL を入れたい場合のために `src/data/affiliate.ts` に `カテゴリ名 → { amazon?: string, rakuten?: string }` の上書き表（初期は空）。
- リンクは `target="_blank" rel="sponsored nofollow noopener"`。枠に「PR」。Amazon のタグが有効なときは枠の下とプライバシーポリシーに「Amazon のアソシエイトとして、当サイトは適格販売により収入を得ています。」を表示。
- URL 生成は純粋関数にしてテストする。

### F5. みんなの結果分布と成分の推移

サーバーが無いので、**実数の集計は「運営者が計測ツールから書き出した数字を静的 JSON として置く」方式**にする。うその数字は出さない。

- `public/stats.json`: `{ "updatedAt": null, "total": 0, "counts": { "<typeId>": 0, … } }`（初期値）。
- 本人の結果・タイプページ・図鑑で、`updatedAt` があり `total >= 100` のときだけ「みんなの結果」を表示（12 タイプの横棒、自分のタイプを強調、`全体の 6.2%・12 タイプ中 9 番目に多い` と表示、下に「◯年◯月◯日時点・◯人の結果」）。条件を満たさないときはブロックごと出さない。
- 割合の計算・順位づけは純粋関数（`src/lib/stats.ts`）。同数は `TYPES` の並び順。
- DEPLOY.md に「GA4 の `quiz_complete` をタイプ別に書き出して `stats.json` を更新する手順」を書く。
- **この端末の成分の推移**: 履歴が 2 件以上あるとき、本人の結果画面の履歴ブロックに「前回とのちがい」（例: `叫ぶ +17 ポイント、積む −8 ポイント`）を出す。

### F6. 診断を量産できる仕組み

- `src/quizzes/types.ts` に `QuizDefinition` を定義: `slug / locale / title / tagline / hashtag / elements[] / questions[] / types[] / bestReason / pairRules / ui（画面文言）`。
- 今の診断を `src/quizzes/oshikatsu/`（`ja.ts`）へ移し、画面・採点・OGP・カード・シェアは **定義を引数に取る**形にする。成分の数は 3 以上の任意（タイプ数 = n×(n−1)）。固定順のタイブレークは `elements` の並び順。
- URL: 第 1 診断は今のまま（`/`、`/t/<id>/`）。2 本目以降は `/q/<slug>/`、`/q/<slug>/t/<id>/`、`/q/<slug>/types/`、`/q/<slug>/pair/…`。`src/quizzes/index.ts` の登録一覧からビルド時の静的ページ・sitemap・OGP 生成がすべて回る。
- `validateQuiz(def)`（純粋関数）: 各問の選択肢が全成分に 1 つずつ／タイプ ID が全組み合わせと一致／`best` が鏡／`spark` が実在し自分・`best` と別／空文字なし／質問数 ≥ 成分数。**登録されている全診断に対して同じデータテストが回る**ようにする。
- 2 本目の診断の中身は今回は作らない。テスト用に成分 3 つ・質問 6 問・タイプ 6 種の小さな定義を `tests/fixtures/miniQuiz.ts` に置き、採点・検証・ルート・静的ページ出力が別定義でも動くことを確かめる。
- `docs/NEW_QUIZ.md`: 新しい診断を足す手順（定義ファイルを書く → 絵を 12 個選ぶ → `validate` → `gen:og` → 登録）。

### F7. 英語版

- URL: `/en/`、`/en/t/<id>/`、`/en/types/`、`/en/pair/…`。`<html lang>` を切り替え、日本語・英語の対応ページに `<link rel="alternate" hreflang>` を付ける。ヘッダーに `日本語 / English` の切り替え。
- 画面文言は辞書（`ui`）に出す。日本語の文言は 1 文字も変えない（スクリーンショット回帰で確認）。
- 英語の名称は下の表で確定。**質問 12 問・タイプ 12 種の本文・相性の文・あるある 5 個は実装担当が日本語から訳す**（直訳でなく、英語圏の fandom で自然な言い方に。stan / merch / bias など特定界隈に寄りすぎる語は避け、`fave` を「推し」に当てる）。訳は `src/quizzes/oshikatsu/en.ts`。
- OGP 画像は英語版も 13 枚＋ pair 1 枚（`public/og/en/`）。カードも英語で描ける（フォントは英字なので同梱フォントでそのまま）。
- 英語版にも sitemap・canonical を出す。法務ページ（規約など）は日本語のみで、英語版フッターからは日本語ページへリンクし `(Japanese)` と添える。

| 日本語 | English |
|---|---|
| 推し活いきもの診断 | Fandom Critter Quiz |
| あなたの推し方、いきものに例えると？ | What kind of fan creature are you? |
| `#推し活いきもの診断` | `#FandomCritterQuiz` |
| 通う / 叫ぶ / 掘る / 積む | Go / Shout / Dig / Collect |
| 実況インコ | Live-Report Parrot |
| 巡礼ラクダ | Pilgrim Camel |
| 物販ダッシュリス | Merch-Dash Squirrel |
| 連れ出しイルカ | Bring-a-Friend Dolphin |
| プレゼンフクロウ | Slide-Deck Owl |
| おすそわけペンギン | Sharing Penguin |
| 答え合わせキツネ | Fact-Check Fox |
| 深夜の考察コウモリ | Midnight Theory Bat |
| 書庫番アナグマ | Archive Badger |
| 完全武装クジャク | Full-Armor Peacock |
| 見せたがりラッコ | Show-and-Tell Otter |
| 祭壇ビーバー | Shrine-Builder Beaver |

---

## 2. テスト強化

### 2.1 単体テスト（Vitest）の追加

- **採点の網羅テスト**: 12 点を 4 成分に分ける全 455 通り × 「各成分が最後に選ばれた順」の全並び（点が 0 の成分は順序から除く）について回答列を機械的に作り、`score()` の結果を、テスト内に別に書いた素朴な参照実装（並べ替えで決める）と突き合わせる。さらに **12 タイプすべてに到達する**こと、どの回答でも `main !== sub` であることを確かめる。
- `pair.test.ts`: 78 通りすべてでラベルが 7 種のどれかに決まる／`pairOf(a,b)` と `pairOf(b,a)` が同じ／鏡は 100・同じタイプは 88／7 種のラベルすべてに到達例がある／正規形 ID の往復。
- `stats.test.ts`、`affiliate.test.ts`、`history.test.ts`（上限 20 件・壊れた JSON）、`validateQuiz.test.ts`（わざと壊した定義で各エラーが出る）、`i18n.test.ts`（日本語と英語で辞書のキー集合が一致、タイプ ID・質問数が一致）。
- `data.test.ts` に追加: `aruaruMore` が 2 件ずつ・空でない。本ファイルの追加文言（相性 7 種・おすすめ 10 種・あるある 24 個）がデータと一致。
- 画面テスト: `?with=` つきトップの表示、カードデザインの切り替え、あるあるチェックで % が変わる。

### 2.2 E2E（Playwright）— `npm run e2e`

- `@playwright/test` と `@axe-core/playwright` を devDependencies に足す。`playwright.config.ts`:
  - `webServer`: `npm run build && npm run preview -- --port 4173 --strictPort`（`VITE_SITE_URL=https://shindan.example.test` を渡す）。
  - Chromium の場所: 環境変数 `PW_CHROMIUM_PATH`、無ければ `/opt/pw-browsers/chromium` が存在すればそれを `launchOptions.executablePath` に、どちらも無ければ既定。**この実行環境では `playwright install` を実行しない**（入っているブラウザを使う）。CI の雛形では `npx playwright install --with-deps chromium` を実行する。
  - プロジェクト 2 つ: `mobile`（360×740）と `desktop`（1280×800）。`trace: 'off'`。
- 選択肢の並びを固定するため、URL に `?seed=<数値>` があるときはその値でシャッフルする（`shuffle.ts` の乱数注入を使う。本番でも無害）。
- シナリオ（`e2e/*.spec.ts`）:
  1. 完走: トップ → 12 問 → 結果。タイプ名・成分 % が出る。URL が `/t/<id>/?me=1`。
  2. キーボードのみで完走（Tab と Enter／Space だけ）。
  3. 「1 つ戻る」、ブラウザの戻る・進む、再読みこみ後も結果が表示される。
  4. カードのダウンロード: 3 デザイン × 2 サイズで PNG が落ち、寸法が正しい（PNG ヘッダを読む）。
  5. シェアリンクの `href`（X・LINE）が正しく、`me=1` をふくまない。
  6. タイプページ直アクセス（12 個すべて）で見出しにタイプ名、訪問者表示、CTA あり。未知の id と未知のパスは 404 表示。
  7. 相性: `/?with=go-say` → 診断 → 結果上部のカード → 相性ページ。逆順 URL が正規形に直る。チップから選んで相性ページへ。
  8. 図鑑の絞りこみ、前回の結果、履歴と「履歴を消す」。
  9. あるあるチェックで「◯◯度」が変わり、シェア文に入る。
  10. **外部通信なし**: 全シナリオを通して、`localhost` 以外へのリクエストが 0 件（`page.on('request')` で監視）。
  11. コンソールエラー 0 件、横スクロールなし（`scrollWidth <= clientWidth`）。
  12. 英語版の完走（F7 のあと）。
- **アクセシビリティ（axe）**: トップ・質問 1・本人結果・タイプページ・図鑑・相性・規約の 7 画面で、`wcag2a`・`wcag2aa` の違反が 0 件。見つかった違反は直す（ルールの無効化で逃げない。どうしても無理なものだけ理由を README に書いて個別に除外）。
- **スマホ幅の回帰スクリーンショット**: `mobile` で トップ／質問 1（`?seed=1`）／本人結果／タイプページ／図鑑／相性ページ の 6 枚を `toHaveScreenshot`（全ページ、アニメ無効、`maxDiffPixelRatio: 0.01`）。基準画像は `e2e/__screenshots__/` にコミット。日付など変わる表示はマスクする。更新は `npm run e2e:update`。

### 2.3 ビルド成果物の検査 — `npm run check:dist`

`scripts/check-dist.mjs`（依存なしの Node スクリプト。`npm run build` のあとに実行）:
- `dist/index.html`、`dist/404.html`、`dist/types/index.html`、タイプページ 12、相性ページ 78、`terms`・`privacy`・`about` の各 `index.html` がある（英語版を入れたあとは `/en/` 側も）。
- 各タイプページの `og:image` が指すファイルが `dist/` に実在し、PNG で 1200×630（IHDR を読む）。`og:title`・`og:url`・canonical が互いに矛盾しない。
- `sitemap.xml` に書かれた URL がすべて `dist/` 内のファイルに対応する。相性ページと `404` がふくまれていない。`robots.txt` が sitemap の絶対 URL を指している。
- `CHECK_SITE_URL=1` のとき、`dist/` のどのファイルにも `example.com` が残っていなければ合格（本番ビルドの確認用）。
- 失敗したら何が足りないかを一覧で出し、終了コード 1。

### 2.4 まとめて回す

`npm run verify` = `typecheck` → `test` → `build` → `check:dist` → `e2e`。README と CI 雛形はこれを使う。

---

## 3. 公開準備（設定と手順書まで。デプロイはしない）

### 3.1 サイト設定の一元化

`src/data/site.ts`: サイト名、ハッシュタグ、運営者名、連絡先、各種 ID を 1 か所に。値は環境変数から（下表）。未設定のときは `【運営者名】` のような目立つ仮の文字を出し、**本番ビルド（`VITE_SITE_URL` が既定値でない）で仮の文字が残っていたらビルド時に警告**する。

| 変数 | 用途 | 未設定のとき |
|---|---|---|
| `VITE_SITE_URL` | 公開 URL（末尾スラッシュなし） | `https://example.com`＋警告 |
| `VITE_BASE` | サブパス | `/` |
| `VITE_OPERATOR_NAME` | 運営者名（規約・運営者情報） | `【運営者名】` |
| `VITE_CONTACT_URL` | お問い合わせ先（フォームの URL か `mailto:`） | `【お問い合わせ先】` |
| `VITE_GA_ID` | GA4 の測定 ID | 計測タグを読みこまない |
| `VITE_PLAUSIBLE_DOMAIN` | Plausible を使う場合 | 読みこまない |
| `VITE_ADSENSE_CLIENT` | `ca-pub-…` | 広告枠はプレースホルダ表示 |
| `VITE_ADSENSE_SLOT_TOP` / `_RESULT` | 広告ユニット ID | 同上 |
| `VITE_AMAZON_TAG` / `VITE_RAKUTEN_AFF_ID` | アフィリエイト | プレースホルダ |

`.env.example` に全部書く。秘密の値は 1 つも無い（すべて公開されて困らない ID）。

### 3.2 Cloudflare Pages

- `DEPLOY.md` に手順: プロジェクト作成（Git 連携）、**ルートディレクトリ `apps/shindan`**、ビルドコマンド `npm ci && npm run build`、出力 `dist`、Node のバージョン指定（`.node-version` を置く）、環境変数の入れ方（本番とプレビューで `VITE_SITE_URL` を分ける）、独自ドメイン、公開後の確認。
- `public/_headers`: `/assets/*` に `Cache-Control: public, max-age=31536000, immutable`、`/og/*` に 1 日、全体に `X-Content-Type-Options: nosniff`・`Referrer-Policy: strict-origin-when-cross-origin`。CSP は広告・計測タグと衝突するので入れず、DEPLOY.md に注意書きだけ。
- `dist/404.html` を出力（`<meta name="robots" content="noindex">` つき。アプリが NotFound を描く）。これで未知のパスは 404 ステータスになる（Cloudflare Pages は最上位に `404.html` があると SPA フォールバックをやめる）。**その場合でも `/t/<id>/`・`/pair/…`・`/types/` などは実ファイルがあるので開ける**ことを E2E と同じ条件（`vite preview` ではなく、静的ファイルだけを返す小さなサーバー `scripts/serve-dist.mjs`）で 1 本確認する。
- `wrangler.toml` は置かない（Git 連携で足りる）。手動デプロイしたい人向けに `npx wrangler pages deploy dist` を DEPLOY.md に 1 行。

### 3.3 `robots.txt`・`sitemap.xml`

ビルド時に Vite プラグインで生成（`VITE_SITE_URL`・`VITE_BASE` を反映）。純粋関数 `buildSitemap(urls)`・`buildRobots(siteRoot)` をテスト。
- sitemap に入れる: トップ、`/types/`、タイプ 12、`/about/`、`/terms/`、`/privacy/`（英語版を入れたら `/en/` 側も、`xhtml:link` で hreflang）。入れない: 相性ページ、404、`?me=1` つき。
- `robots.txt`: 全許可＋ `Sitemap:` 行。`?og=`（OGP 描画モード）は `Disallow: /*?og=`。

### 3.4 利用規約・プライバシーポリシー・運営者情報（雛形）

静的ページ `/terms/`、`/privacy/`、`/about/` を追加し、フッターからリンク。各ページの冒頭に、仮の文字が残っている間だけ「このページは雛形です。公開前に運営者が内容を確認してください。」と出す。**法律の専門家の確認を受けたものではない**ことを DEPLOY.md に書く。

- **利用規約**（見出し）: サービスの内容（娯楽目的・性格や適性の判定ではない）／禁止事項／知的財産（文章・画像の扱い。結果カードは個人の SNS 投稿に自由に使える。商用利用・再配布は不可）／免責／広告・アフィリエイトをふくむこと／規約の変更／準拠法／制定日。
- **プライバシーポリシー**（見出し）: 取得する情報（氏名・メールアドレスなどは取得しない。回答と結果は利用者の端末内にだけ保存）／端末に保存するもの（キー名と用途の表: `shindan:last`、`shindan:history`、`shindan:with`、`shindan:cardTheme`、事前登録フラグ）／アクセス解析（GA4 を使う場合の説明とオプトアウトの案内）／広告配信（Google などの第三者配信事業者が Cookie を使って広告を配信すること、広告設定で無効にできること）／アフィリエイト（Amazon アソシエイトの定型文など）／**外部送信について**（送信先・送信される情報・目的の表。環境変数で有効になっているサービスだけ自動で行が出る）／お問い合わせ先／改定日。
- **運営者情報**: サイト名、運営者名、お問い合わせ先、このサイトについて（3〜4 文）、クレジット（Twemoji・フォント）。AdSense の審査で見られる「運営者がわかる・連絡できる・ポリシーがある」を満たすためのページ。

### 3.5 広告・アフィリエイト・計測タグの差しこみ口

- **AdSense**: `VITE_ADSENSE_CLIENT` があるときだけ `adsbygoogle.js` を読みこみ、`AdSlot` が `<ins class="adsbygoogle">` を描く。無いときは今のプレースホルダ。質問中の画面には広告を出さない。`public/ads.txt` は `VITE_ADSENSE_CLIENT` があるときだけビルド時に生成（`google.com, pub-…, DIRECT, f08c47fec0942fa0`）。
- **審査前チェックリスト**を DEPLOY.md に: 独自ドメイン／運営者情報・プライバシーポリシー・お問い合わせ先／十分な本文（タイプ 12 ページ＋図鑑）／仮の文字が残っていない／`ads.txt`／広告と本文の区別（「広告」ラベル）。
- **アフィリエイト**: F4 のとおり。DEPLOY.md に各プログラムの申しこみ時の注意（PR 表記、定型文）。
- **計測**: `src/lib/analytics-adapters.ts` に GA4（`gtag`）と Plausible のアダプタ。`main.tsx` で環境変数があるときだけ読みこんで `setAnalyticsAdapter` する。スクリプトの読みこみ失敗・広告ブロックで例外が出ても画面は動く。テスト: 変数なしでは `<script src>` が増えない／変数ありでは正しい URL のタグが 1 つだけ入る。

### 3.6 GitHub Actions の雛形（`.github/` には置かない）

`apps/shindan/ci/` に置き、DEPLOY.md に「自分のリポジトリでは `.github/workflows/` にコピーする」と書く。
- `ci/shindan-ci.yml`: `apps/shindan/**` の変更で起動。`working-directory: apps/shindan`。Node セットアップ → `npm ci` → `npx playwright install --with-deps chromium` → `npm run verify` → 失敗時に Playwright のレポートを成果物に。
- `ci/shindan-deploy.yml.example`: `main` への push で `npm run build`（`VITE_SITE_URL` などは Variables から）→ `wrangler pages deploy`。`CLOUDFLARE_API_TOKEN`・`CLOUDFLARE_ACCOUNT_ID` は Secrets に入れる前提と明記（値は書かない）。
- YAML として壊れていないことを `check:dist` と同じ系統の小さなテスト（`yaml` パッケージで読めること）で確かめる。

### 3.7 表示速度と Lighthouse

- **フォントの軽量化**: いまフォントの CSS が約 210KB。`scripts/gen-font.mjs` で、データ・画面文言・法務ページに出てくる文字だけを集めて `subset-font` で Zen Maru Gothic の 500・700 を woff2 に切り出し、`src/assets/fonts/` にコミット。`@font-face` は自前で 2 本だけ書く。**単体テストで「サイト内の全文字が切り出した文字一覧（`fonts/charset.txt`）にふくまれる」ことを確かめる**（文言を足したのに再生成を忘れるとテストが落ちる）。英語版の文字もふくめる。うまくいかない場合は今の `@fontsource` のまま 500・700 だけに絞り、理由を README に書く。
- フォント変更で OGP 画像・スクリーンショットに差分が出たら、目視で確認してから基準を更新する。
- `npm run lighthouse`（`scripts/lighthouse.mjs`）: `dist` を配信し、`lighthouse` パッケージで トップ・タイプページ・本人結果 をモバイル設定で計測、結果を `lighthouse-report/`（git 管理外）に保存し、スコアを表で出す。**目標: Performance 90 以上、Accessibility 95 以上、Best Practices 95 以上、SEO 95 以上**。届かない項目は直す。この環境で Lighthouse が動かせない場合は、理由と手元での実行方法を README に書き、代わりに `dist` の転送サイズ（初回表示に必要な JS・CSS・フォントの合計、gzip 後）を `check:dist` で出して 300KB 以下を確認する。
- 構造化データ: トップに `WebSite`、タイプページに `Article` の JSON-LD（ビルド時に埋めこみ）。

---

## 4. 画面とパスのまとめ（第 2 弾のあと）

| パス | 画面 | 静的 HTML | sitemap |
|---|---|---|---|
| `/` | トップ（`?with=<id>` でおさそい表示、`?seed=` で並び固定） | ○ | ○ |
| `/t/<id>/` | タイプ紹介（`?me=1` で本人結果） | ○ ×12 | ○ |
| `/types/` | いきもの図鑑 | ○ | ○ |
| `/pair/<a>_<b>/` | 相性 | ○ ×78（noindex） | × |
| `/about/` `/terms/` `/privacy/` | 運営者情報・規約・ポリシー | ○ | ○ |
| `/en/…` | 上の英語版（法務ページ以外） | ○ | ○ |
| `/q/<slug>/…` | 2 本目以降の診断（今回は登録なし） | — | — |
| その他 | 404（`404.html`） | ○ | × |

`localStorage`: `shindan:history`、`shindan:cardTheme`、事前登録フラグ。`sessionStorage`: `shindan:last`、`shindan:with`。

---

## 5. ディレクトリの追加・変更

```
apps/shindan/
  PLAN-phase2.md  DEPLOY.md  .node-version  playwright.config.ts
  ci/shindan-ci.yml  ci/shindan-deploy.yml.example
  docs/NEW_QUIZ.md
  public/_headers  public/stats.json  public/og/pair.png  public/og/en/*.png
  scripts/gen-og.mjs（pair・en 対応） gen-font.mjs  check-dist.mjs  serve-dist.mjs  lighthouse.mjs
  e2e/*.spec.ts  e2e/__screenshots__/
  src/
    data/site.ts  data/affiliate.ts
    quizzes/types.ts  quizzes/index.ts  quizzes/validate.ts
    quizzes/oshikatsu/ja.ts  en.ts  pair.ts（相性の文）
    lib/pair.ts  stats.ts  history.ts  affiliate.ts  analytics-adapters.ts  seo.ts（sitemap・robots・JSON-LD） i18n.ts
    components/ Pair.tsx  PairInvite.tsx  Zukan.tsx  History.tsx  CardThemePicker.tsx
                AruaruCheck.tsx  StatsBlock.tsx  Legal.tsx  LangSwitch.tsx
    assets/fonts/*.woff2  fonts/charset.txt
  tests/ （2.1 のファイル＋ fixtures/miniQuiz.ts）
```

---

## 6. 実装順序（小さなステップと完了条件）

各ステップの最後に `npm run verify`（その時点で存在する範囲）を通し、コミット・push する。

| # | やること | 完了条件 |
|---|---|---|
| 1 | `src/data/site.ts` にサイト名・ハッシュタグ・各種 ID を集約。「推し活タイプ診断」「動物占い」等の語が画面・メタに無いことを確認 | 既存 44 テストが通る。名称が 1 か所の変更で差し替わる |
| 2 | E2E 基盤: `@playwright/test`・`playwright.config.ts`・`?seed=`・`npm run e2e`。シナリオ 1〜6・10・11 | `npm run e2e` が mobile・desktop とも通る |
| 3 | `check:dist`・`serve-dist.mjs`・`npm run verify` | `npm run verify` が 1 コマンドで通る |
| 4 | 採点の網羅テスト（2.1） | 455 通り × 並びの全件で参照実装と一致、12 タイプ到達 |
| 5 | axe（その時点の画面）とスマホ幅スクリーンショットの基準作成 | 違反 0 件。基準画像をコミット |
| 6 | F2: 図鑑 `/types/`、導線、前回の結果、履歴 | 単体・E2E（シナリオ 8）が通る。`dist/types/index.html` がある |
| 7 | F1: `pair.ts` と相性の文言、相性ページ、おさそいリンク、78 ページ出力、`og/pair.png`、相性カード | `pair.test.ts` と E2E シナリオ 7 が通る。文言が 1 章の表と一致 |
| 8 | F3: カード 3 デザイン × 2 サイズ | E2E シナリオ 4 が通る。`gen:og` を回しても既存の OGP 12＋1 枚に差分が無い |
| 9 | F4: あるある 5 個とチェック、アフィリエイトの実リンク化 | 追加 24 文がデータと一致。`affiliate.test.ts`、E2E シナリオ 9 が通る |
| 10 | F5: `stats.json` と表示条件、成分の推移 | `total < 100` で非表示、テスト用データで表示。`stats.test.ts` が通る |
| 11 | 公開準備①: 規約・ポリシー・運営者情報、フッター、`.env.example`、仮の文字の警告 | 3 ページが静的出力され、axe 違反 0 件 |
| 12 | 公開準備②: `robots.txt`・`sitemap.xml`・`404.html`・`_headers`・JSON-LD | `check:dist` の sitemap 検査が通る。静的サーバーで未知のパスが 404、タイプページが 200 |
| 13 | 公開準備③: 計測アダプタ（GA4・Plausible）、AdSense、`ads.txt` | 変数なしで外部通信 0 件（E2E）。変数ありのタグ出力を単体テストで確認 |
| 14 | 公開準備④: `DEPLOY.md`、`ci/` の雛形 2 本、`.node-version` | 手順書だけで第三者が公開できる内容。YAML が読める |
| 15 | フォントの軽量化（3.7）。OGP・スクリーンショット基準の更新 | 文字一覧テストが通る。初回表示の転送サイズが減っている（前後の数字を README に） |
| 16 | F6: `QuizDefinition` への移行、`validateQuiz`、`miniQuiz` での検証、`docs/NEW_QUIZ.md` | 既存の全テスト・E2E・スクリーンショットが**変更なしで**通る。`miniQuiz` で採点・検証・ページ出力が動く |
| 17 | F7: 英語版（辞書・訳・`/en/` の静的ページ・hreflang・OGP 画像） | `i18n.test.ts`、E2E シナリオ 12、`check:dist` が通る。日本語側のスクリーンショットに差分なし |
| 18 | Lighthouse（3.7）、スクリーンショット基準に図鑑・相性を追加、README を第 2 弾の内容に更新、`npm run verify` を最初から通す | 8 章の全項目を満たす。完了報告を計画担当へ送る |

時間が足りなくなった場合に落としてよい順: F7（英語版）→ Lighthouse の自動実行 → フォントの軽量化。**落とした場合は README と完了報告にはっきり書く**（やったことにしない）。テスト（ステップ 2〜5）と公開準備（11〜14）は落とさない。

---

## 7. 完了報告に書いてほしいこと

- 最新コミット、`npm run verify` の結果（単体テスト件数、E2E 件数、失敗 0 か）。
- 実装した機能と、落とした・代替にした項目とその理由。
- Lighthouse のスコア（または動かせなかった理由と代わりの数字）。
- 公開までに人がやる作業の一覧（ドメイン、環境変数、仮の文字の差し替え、審査申しこみ、商標確認）。

---

## 8. 受け入れ条件

1. `cd apps/shindan && npm ci && npm run verify` が失敗 0 で通る（型・単体・ビルド・成果物検査・E2E）。
2. 環境変数なしのビルドで、全 E2E を通して外部ホストへのリクエストが 0 件。
3. 採点の網羅テストがあり、12 タイプすべてに到達できることが示されている。
4. E2E に axe（7 画面で違反 0）とスマホ幅の回帰スクリーンショット（6 枚）がふくまれる。
5. F1〜F6 が動く。相性の 7 ラベル・おすすめ 10 文・あるある追加 24 文が本ファイルと一字一句同じ。
6. F7（英語版）が動く。または、落とした旨が README と完了報告に明記されている。
7. `dist/` に `robots.txt`、`sitemap.xml`、`404.html`、`_headers`、規約・ポリシー・運営者情報、図鑑、タイプ 12、相性 78 がある。sitemap の URL はすべて実在する。
8. `DEPLOY.md` に Cloudflare Pages の設定、`VITE_SITE_URL` などの設定手順、公開前チェックリスト、広告審査前チェックリスト、`stats.json` の更新手順が書かれている。
9. `ci/` に GitHub Actions の雛形があり、リポジトリの `.github/` には何も足されていない。
10. `apps/shindan/` の外に差分が無い。実際のデプロイ・外部サービスへの登録はしていない。
11. PLAN.md 3・4 章の文章、配色トークン、既存の OGP 画像の見た目が変わっていない（フォント軽量化による差分は目視確認のうえ更新可）。
12. README が第 2 弾の内容（コマンド、環境変数、画面、テストの回し方）に更新されている。

---

## 9. リスクと対策

| リスク | 対策 |
|---|---|
| スクリーンショット回帰が環境差で不安定 | フォント同梱・アニメ無効・`?seed=` 固定・許容差 1%。基準は Linux の Chromium で作る旨を README に |
| この環境の Playwright と `@playwright/test` の版ずれ | `executablePath` で入っている Chromium を使う。起動できなければ版を合わせる（`playwright install` はしない） |
| F6 の作り替えで既存の動きが壊れる | 先に E2E とスクリーンショットを作ってから着手（順序 16）。「テスト変更なしで通る」を完了条件に |
| 相性ページ 78 枚が薄い内容として評価を下げる | noindex、sitemap に入れない |
| 統計を出せないのに「みんなの結果」を見せたくなる | 実数が 100 件を超えるまで表示しない。仮の数字は入れない |
| 法務ページの雛形をそのまま公開してしまう | 仮の文字が残ると画面に注意書き＋ビルド時の警告＋ DEPLOY.md のチェックリスト |
| 広告・計測タグで外部送信が発生する | 既定では読みこまない。有効にしたサービスがポリシーの「外部送信について」に自動で出る |
| フォント切り出しの文字抜け | 文字一覧テストで検出。抜けた文字は端末のフォントで表示されるだけで崩れない |
| アフィリエイト URL の形式が各社の規約と合わない | 生成を 1 関数に閉じこめ、公開前に管理画面で確認する項目を DEPLOY.md に |
| 英訳の質 | 名称は本ファイルで確定。本文は公開前に英語話者の確認を受ける項目を DEPLOY.md に |
