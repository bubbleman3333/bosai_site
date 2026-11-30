# 新しい診断を足す手順（NEW_QUIZ.md）

画面・採点・相性・OGP・カード・シェア・静的ページ・sitemap は、すべて **診断の定義データ（`QuizDefinition`）** から動きます。
2 本目以降の診断は、定義ファイルを書いて登録するだけで `/q/<slug>/` 以下に出ます。

| URL | 画面 |
|---|---|
| `/q/<slug>/` | トップ・質問 |
| `/q/<slug>/t/<id>/` | タイプ紹介（`?me=1` で本人結果） |
| `/q/<slug>/types/` | 図鑑 |
| `/q/<slug>/pair/<a>_<b>/` | 相性 |
| `/en/q/<slug>/…` | 英語版（英語の定義も登録した場合） |

最初の診断（推し活いきもの診断、slug `oshikatsu`）だけは URL に `/q/<slug>/` が付きません。

## 1. 定義ファイルを書く

`src/quizzes/<slug>/ja.ts` を作り、`QuizDefinition`（`src/quizzes/types.ts`）を export します。`src/quizzes/oshikatsu/ja.ts` が完全な見本です。

- `slug`: URL に使う英小文字・数字・ハイフン
- `elements`: 成分。**3 つ以上**。並び順が同点時の固定順になります。タイプ数は 成分数 ×（成分数 − 1）
- `questions`: 質問。各問の選択肢は **全成分に 1 つずつ**。質問数は成分数以上
- `types`: `id` は `メイン-サブ`。全組み合わせをそろえる。`best` は鏡タイプ（`a-b` ↔ `b-a`）、`spark` は自分・`best` 以外の実在タイプ。`aruaru` 3 個＋`aruaruMore` 2 個、`affiliate` 3 個
- `pairRules`: 相性 7 種のラベル・%・説明文（判定のしかたは `src/lib/pair.ts` の `pairOf`）
- `pairActivities`: メイン成分の全組（`a|b`、`elements` の並び順で小さい方が先。同じ成分同士もふくむ）
- `ui`: 画面文言の辞書。日本語は `UI_JA`（`src/quizzes/ui.ts`）をそのまま使い、診断に合わせて変えたいキーだけ上書きします（例: `{ ...UI_JA, youAre: 'あなたの◯◯タイプは…' }`）

## 2. いきものの絵を選ぶ

各タイプの `twemoji` に Twemoji のコードポイント（例 `1f99c`）を書き、`node_modules/@twemoji/svg/<code>.svg` を `src/assets/animals/` にコピーします（CC-BY 4.0。クレジットはフッターと運営者情報に記載済み）。絵が無いタイプは、成分色の丸＋名前の最後の文字で代わりに描きます。

## 3. 検証する

```bash
npm test
```

`tests/validateQuiz.test.ts` が、登録されているすべての診断に `validateQuiz()` をかけます（選択肢の対応、タイプ ID の全組み合わせ、鏡、spark、空文字、相性のおすすめの抜け）。エラーは日本語で何が足りないかを返します。

## 4. 登録する

`src/quizzes/index.ts` の `QUIZZES` に追加します。

```ts
import { FOO_JA } from './foo/ja.ts';
export const QUIZZES: QuizDefinition[] = [OSHIKATSU_JA, OSHIKATSU_EN, FOO_JA];
```

これで、ビルド時の静的ページ（OGP 付き）・sitemap・`gen:og` の対象に自動で入ります。

## 5. フォントと OGP 画像を作る

```bash
npm run gen:font   # 新しい文言の文字をフォントに足す（忘れると tests/fonts.test.ts が落ちる）
npm run gen:og     # public/og/q/<slug>/ に OGP 画像（default・pair・各タイプ）を生成
```

## 6. 確認する

```bash
npm run verify     # 型・単体・ビルド・成果物検査・E2E
```

`npm run dev` で `/q/<slug>/` を開いて、診断・結果・カード・相性を目で確かめます。

## 注意

- 保存キーは診断ごとに分かれます（`shindan:<slug>:history` など）
- 「みんなの結果」（`public/stats.json`）は最初の診断だけが対象です
- 法務ページ（規約など）はサイト共通で 1 つです
