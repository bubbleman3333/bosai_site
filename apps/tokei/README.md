# Tokei（とけい）— タイマー・ストップウォッチ・時計

ワンタップで始まる無料のオンラインタイマー。授業・会議・料理・筋トレ・勉強・プレゼンに。
公開先（予定）: `https://bubbleman3333.github.io/bosai_site/tokei/`

Vite + TypeScript + Preact。外部への通信は 0 件（音は Web Audio で生成、フォント・画像の外部読み込みなし。広告は既定でオフ）。

![トップ](docs/screenshot-top.png)

## 機能

- **タイマー**: ワンタップのプリセット（1・3・5・10・15・30 分・1 時間）、時・分・秒の指定、「10:45 まで」の時刻指定、複数同時（最大 12）、名前つき（名前をタップで変更）、+1 分、5 種類の終了音（Web Audio で生成）・音量・鳴らす長さ、タブのタイトルに残り時間、通知（許可したときだけ）、振動、画面を消さない（Wake Lock、対応ブラウザのみ）、よく使う設定の保存、終了後の超過時間の表示
- **ストップウォッチ**: 1/100 秒、ラップ・スプリット、最速・最遅の印、記録の保存（50 件）と CSV
- **インターバル**: タバタ式（既定: 準備 10 秒・20 秒 × 8・休憩 10 秒）、HIIT、ポモドーロ（25 分 + 5 分 × 4、4 回目のあとに 15 分）、50 分集中、運動・休憩・回数・準備・長い休憩・クールダウンを自由に、3・2・1 の合図、次へ（区間を飛ばす）
- **プレゼン・授業**: 全画面の大きな表示（文字数に合わせて画面幅いっぱい）、残り時間で黄→赤、時間超過（+00:30）、予鈴・残り 1 分・終了 2 回のベル、標準・黒板・プロジェクター・ホワイトボードの配色。全画面中は広告を出さない
- **時計**: 大きなデジタル時計（12/24 時間制・全画面）、世界時計（47 都市から追加・並べ替え、時差・前日／翌日・夏時間）、時報（毎正時〜1 分ごと、ポッ・ポッ・ポッ・ポーン、読み上げ文）、日本標準時と端末の時計についての説明
- **便利機能**: 共有 URL（`?t=3m`・`?t=1h30m&n=会議`・`?at=15:00`・`?v=pres&t=15m&y=5m&rd=1m`・`?v=iv&w=40s&r=20s&x=6`・`?v=pomo`・`?v=world&c=newyork,london`・`?v=jihou&j=30`）、キーボード操作（Space・R・L・F・Esc・1〜6・N・?）、ダークモード、オフライン（Service Worker）、スマホで片手操作（大きなボタン・上に固定のタブ）、再読み込みしても続きから

### 時間がずれないしくみ

経過時間は「動き出した時刻（エポック ms）との差」で毎回計算する（`src/core/clockwork.ts`）。1 秒ごとに足していく方式ではないので、裏のタブで描画が間引かれても積み重なる誤差がない。状態は数値だけなので localStorage に保存でき、再読み込み後も続く。
終了音・合図・時報は 90 秒先までを AudioContext の時計に予約する（`src/audio.ts`・`src/core/schedule.ts`）。Chrome は裏のタブのタイマーを最大 1 分おきに間引くが、音は予約した時刻に鳴る。

## 用途別ランディング（16 ページ。ビルド時に静的生成）

各ページはその画面・設定で開く（「3分」などはスタートボタンにフォーカスがあり、ワンタップか Space で開始）。

| path | name | 最初の状態 |
| --- | --- | --- |
| `timer/` | オンラインタイマー | `?v=timer` |
| `1pun/` | 1分タイマー | `?t=1m` |
| `3pun/` | 3分タイマー | `?t=3m` |
| `5fun/` | 5分タイマー | `?t=5m` |
| `10pun/` | 10分タイマー | `?t=10m` |
| `30pun/` | 30分タイマー | `?t=30m` |
| `kitchen/` | キッチンタイマー | `?v=timer` |
| `countdown/` | カウントダウンタイマー | `?v=timer` |
| `stopwatch/` | ストップウォッチ | `?v=sw` |
| `interval/` | インターバルタイマー（タバタ式・HIIT） | `?v=iv&preset=tabata` |
| `pomodoro/` | ポモドーロタイマー | `?v=pomo` |
| `presentation/` | プレゼンタイマー | `?v=pres&t=10m&y=3m&rd=1m` |
| `jikan-gire/` | 授業・試験の残り時間表示 | `?v=pres&t=50m&y=10m&rd=5m&s=board` |
| `clock/` | デジタル時計（全画面） | `?v=clock` |
| `world-clock/` | 世界時計（時差） | `?v=world` |
| `jihou/` | 時報 | `?v=jihou` |

各ページに説明・使い方・早見表（ゆで時間・タバタ式・ポモドーロ・世界の時差）・FAQ（FAQPage 構造化データ）・HowTo・パンくず（BreadcrumbList）・canonical・OGP。`sitemap.xml`・`robots.txt` も生成。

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
| `VITE_SITE_URL` | 公開 URL（既定 `https://bubbleman3333.github.io/bosai_site/tokei/`）。canonical・OGP・sitemap に使う |
| `VITE_BASE` | 配信のパス（既定は `VITE_SITE_URL` のパス） |
| `VITE_CONTACT_EMAIL` | お問い合わせ先。ソースには書かない。未設定なら「準備中／【連絡先】」 |
| `VITE_APPS_ROOT` | 「ほかの無料ツール」のリンク先の置き場所（既定 `/bosai_site/`） |
| `VITE_NOINDEX` | `true` で noindex・robots で Disallow |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 広告枠（既定オフ。3 つそろったときだけ表示。全画面中は出さない） |

```bash
VITE_SITE_URL=https://bubbleman3333.github.io/bosai_site/tokei/ VITE_CONTACT_EMAIL=you@example.com npm run build
```

## 構成

- `src/core/` — DOM に触れない計算（時間の解析・表示、タイマー・ストップウォッチ、インターバル、プレゼン、世界時計・時報、音の楽譜と予定、状態の修復と共有 URL）
- `src/audio.ts`（Web Audio の予約）・`src/device.ts`（Wake Lock・通知・振動・全画面）
- `src/components/` — 各画面（タイマー・ストップウォッチ・インターバル・プレゼン・時計・設定・全画面）と広告枠
- `src/site.ts` — ランディング・SEO の文言とビルド時の HTML 生成（`vite.config.ts` から使う）
- `src/retention/` — 「もっと便利に」の欄と Service Worker の登録（全アプリ共通の core・mount・style。`config.ts` だけこのアプリ用）
- `src/otherTools.ts` — 「ほかの無料ツール」（Dougubako・hizuke・kujibiki・mojikazoe）

## テスト

- 単体 66 件（`tests/`）: 時間の解析（3m・1h30m・1:30・3分・全角）と表示、開始時刻との差による経過（一時停止のくり返し・時計の巻き戻り・描画の間引き）、+1 分、ラップ・CSV、インターバルの区間と合図、ポモドーロの長い休憩、プレゼンの色とベル、世界時計の時差（夏時間・30/45 分ずれ）と日付の違い、時報の区切り、共有 URL の読み書き、壊れた保存データの修復、音の予定
- E2E 56 件（mobile + desktop。`seo`・`a11y`・`cls`・`retention`・`other-tools`・`screenshots` は mobile のみ）: Playwright の時計を差し替えて早送りし、タイマーの終了（音の予約・タイトル・止める）、裏のタブ相当（時刻だけ進める）でも正確・再読み込みで続く、複数同時・+1 分・一時停止・名前・よく使う設定、時刻指定、キーボード、ストップウォッチ（ラップ・保存・CSV）、インターバル（準備→運動→休憩→完了・合図・ポモドーロ）、プレゼン（黄→赤→超過・ベル・全画面に広告なし・配色）、世界時計・時報、共有 URL（別コンテキストで開いて外部通信 0 件）、設定、全ランディング（JS なし）と初期状態、sitemap・robots、規約、CLS、axe（ライト/ダーク）
- スクリーンショット: `docs/`（スマホ幅）

## 未完了・公開前に確認すること

- 運営者名（`【運営者名】`）と連絡先（`VITE_CONTACT_EMAIL`）
- 公開用のワークフロー（`.github/`）への組み込みと、Dougubako（`apps/dougubako/src/data/tools.ts`）への登録は別途（このブランチでは変更していません）
- 実機（iPhone Safari・Android Chrome）での音・通知・Wake Lock・画面を消したときの挙動の確認。スマホで画面を消すとブラウザが止まり、音が鳴らないことがある（ページ内で注意を表示済み）
- キッチンのゆで時間は一般的な目安
