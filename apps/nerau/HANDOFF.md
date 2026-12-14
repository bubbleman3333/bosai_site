# Nerau 引き継ぎ書（次に作業するモデル・人へ）

2026-12-14 時点。PR #67 で main にマージ済み。公開先は https://bubbleman3333.github.io/bosai_site/nerau/ 。
この文書だけ読めば作業を続けられるように書いている。リポジトリ全体のきまりは、ルートの `CLAUDE.md` を先に読むこと（この文書より優先）。

---

## 0. 最初に守ること（破ると壊れる・約束に反する）

1. **外部通信 0**。フォント・画像・音声・スクリプトを外部から読まない。`e2e/game.spec.ts` と `e2e/seo.spec.ts` が 0 件を確かめている。
2. **ソースにメールアドレスを書かない**。運営者名は `【運営者名】` のまま。
3. **既存の特定のゲームを再現しない**。名前・キャラクター・曲・ステージ・見た目を借りない。素材（文章・音・絵）はすべて自作。
4. **`src/retention/core.ts`・`mount.ts`・`style.ts` は全アプリ共通**。変えない（変えるのは `config.ts` だけ）。
5. `src/otherTools.ts` のラベルは `apps/dougubako/src/data/tools.ts` の `label` と一字一句同じ。
6. ページの文言（`src/site.ts`）に数字を書いたら、**ゲームの実装と一致**させる（§6 の対応表）。実装を変えたら文言も直す。
7. 作業の終わりに必ず `npm run verify`（apps/nerau）。dougubako・guide を触ったら、それぞれ `npx vitest run`。
8. main へ直接 push しない。ブランチ → REST で PR → マージ（`CLAUDE.md` の「Git と PR」）。コミットに AI のモデル名を書かない。

## 1. 全体の作り

```
ページ（src/main.tsx → src/app.tsx）   ← 軽い。最初に読みこむのはここだけ（gzip 約 20 KB）
   └「プレイする」→ import('./game/index.ts')  ← ゲーム本体（three.js こみ gzip 約 205 KB）
        mountGame(document.body, onExit, audioContext)
          └ Game（src/game/game.ts）: 場面 title | play | pause | choose | over
               ├ sim/   ルール。DOM・three.js に触れない純粋な TypeScript。World.step(dt, input) → World.drain() で出来事（Ev）
               ├ view/  three.js の描画。world を毎コマ読み、Ev で演出を出す
               ├ audio/ engine（経路と残響）・music（曲）・sfx（効果音）。Ev で鳴らす
               ├ ui/    hud（DOM の表示）・menus（メニュー）・touch（タッチのボタン）・game.css
               └ input.ts  キーボード・マウス・ゲームパッド・タッチを InputState にまとめる
```

- **向きの約束**: yaw 0 は −Z を向く。yaw が増えると左を向く。`lookDir(yaw, pitch)`（sim/math.ts）。
- **出来事（Ev）** の一覧は `sim/world.ts` の `export type Ev`。新しい演出・音・声は、まず Ev を足すか既存の Ev に反応させる。
- **アリーナ**（sim/level.ts）: 一辺 72 m（±36）。中心に炉心（高さ 9 m）と 2 段の台座、四方の壁ぎわに高台（高さ 2.4 m）、(±15, ±15) に柱、(0, ±23.5)・(±23.5, 0)・(±26, ±26) にジャンプ台。
- **保存**: `src/lib/storage.ts`。キーは `nerau:settings`・`nerau:records`。読みこみは必ず `normalizeSettings` / `normalizeRecords` を通す（項目を足したらここにも足す）。
- **テスト用の窓口**: 自動テスト（`navigator.webdriver`）か URL に `?debug` があると `window.__nerau` が出る（`state()`・`setInput()`・`clearWave()`・`hurt()`・`world()`・`audio()`）。`?debug=shot` は写真用（解像度を自動で下げない・こま数を出さない）。

## 2. コマンド

```sh
cd apps/nerau && npm ci
npm run dev                      # 開発サーバー
npm run verify                   # typecheck → vitest → build → Playwright（E2E と axe）
npx vitest run                   # 単体だけ
npx playwright test --trace off e2e/game.spec.ts   # ゲームの通しだけ
npm run build && npm run gen:assets -- --shots && npm run build   # ポスター・画面の例・OGP を撮りなおす
```

- この実行環境に GPU はない。Playwright は SwiftShader（ソフトウェア描画）で動き、毎秒 3〜10 コマ。**時間で待たず、`__nerau.state()` の値で待つ**。
- `playwright install` はしない（入っている Chromium を使う。設定ずみ）。
- 見た目を変えたら、スクリーンショットを撮って**自分の目で見る**（数値のテストだけで済ませない）。

## 3. いま分かっている未確認・弱い点（優先順）

| # | 内容 | どうするか |
| --- | --- | --- |
| A | GPU のある実機で一度も動かしていない（滑らかさ・感度・難しさの手ごたえ） | 持ち主に遊んでもらい、感想を聞く。数値は `sim/defs.ts`・`sim/weapons.ts`・`sim/waves.ts` で調整 |
| B | 音を耳で聴いていない。音量は計測のみ（最大 −1.4 dBFS・音割れ 0）。静かな場面を約 +3 dB したあと測り直していない | scratch に計測スクリプトを書き（`__nerau.audio().engine.output` に AnalyserNode をつなぐ）、4 つの編成の最大値と RMS を測る |
| C | スマホ縦向きの HUD（ボスの体力バーと HP の重なりを CSS で直したが、直した後を見ていない） | 390×844・タッチでボス戦の画面を撮って確かめる（`game.css` の `.nr-tm` と portrait の @media） |
| D | iPhone / Android の実機、ゲームパッドの実機は未確認 | 持ち主に頼む |
| E | 既定の視野 74°（縦）は広め。武器が大きく見える | 実機の感想しだいで `DEFAULT_SETTINGS.fov` を 70 前後に |

## 4. 人間の声を入れる案（取りやめ。実装しない）

> **2026-12-14 に持ち主が取りやめた。この節は実装しないこと。** あらためて依頼されたときの参考としてだけ残す。

### 4.1 方針（決めたこと）

人が実際に録った声のファイルは、このリポジトリにない。作業するモデルは録音できない。そこで **3 段がまえ**にする。

1. **実況の声（読み上げ）**: ブラウザに入っている音声合成（Web Speech API の `speechSynthesis`）で、場面の合図を日本語で読み上げる。
   - **必ず `voice.localService === true` の声だけを使う**。Chrome の「Google 日本語」などは文章を外部へ送るので、外部通信 0 に反する。該当する日本語（`lang` が `ja` で始まる）の声がなければ、読み上げは出さない（2 にまかせる）。
2. **合成の声（かけ声・合唱）**: すでに `audio/music.ts` に、声の響き（母音のフォルマント）を作る合唱の経路 `this.choir` と `voice()` がある。同じしくみで、効果音側に短い「かけ声」（「オー」「ハッ」のような母音の一声）を足す。どの端末でも必ず鳴る。
3. **持ち主の録音（任意）**: 持ち主が自分の声を録ったファイルを `public/voice/<id>.webm`（または .m4a）に置けば、それを優先して鳴らす口だけ用意する。ファイルがなければ 1・2 にもどる。**他人の声・配布素材・AI 音声サービスの出力を勝手に入れない**（権利と「素材は自作」のきまり）。

### 4.2 せりふ（短く。場面の邪魔をしない）

| 出来事（Ev） | id | 読み上げ |
| --- | --- | --- |
| `countdown` n=3,2,1 | `count3` `count2` `count1` | 「さん」「に」「いち」 |
| `wave`（boss でない） | `wave` | 「ウェーブ {n}」 |
| `wave`（boss） | `boss` | 「警告。タイタン・コア、接近」 |
| `clear`（perfect でない / perfect） | `clear` / `perfect` | 「ウェーブ、クリア」/「無傷でクリア」 |
| `unlock` | `unlock` | 「新しい武器、{武器名}」 |
| `od` on | `od` | 「オーバードライブ」 |
| `laststand` | `danger` | 「危険。体力わずか」 |
| `boss` what=`phase2` | `rage` | 「暴走を確認」 |
| `boss` what=`laser` | `laser` | 「レーザー、跳べ」 |
| `boss` what=`dead` | `bossdown` | 「タイタン・コア、撃破」 |
| `death` | `over` | 「ここまでだ」 |
| `combo` n が 10・20・30 | `combo` | 「{n} コンボ」 |

きまり: 同時に 1 つだけ。新しいせりふは、優先度が高いとき（boss・danger・over）だけ前のを打ち切る。同じ id は 4 秒以内にくり返さない。ポーズ中・タブが裏のときは `speechSynthesis.cancel()`。

### 4.3 実装の手順

1. **`src/lib/storage.ts`**: `Settings` に `voice: number`（0〜1、既定 0.8）を足す。`DEFAULT_SETTINGS`・`normalizeSettings`（`num(r.voice, 0, 1, d.voice)`）にも足す。
2. **`src/game/audio/voice.ts`（新規）**: `export class Voice`
   - `constructor(engine: AudioEngine)`
   - `setVolume(v: number)`、`handle(ev: Ev, world: World)`（4.2 の表）、`stop()`、`dispose()`
   - `private say(id, text, priority)`: ① `public/voice/<id>` のファイルがあれば AudioBuffer で鳴らす（`engine.sfxIn` ではなく専用の GainNode → `engine` のまとめへ。engine に `readonly voiceIn: GainNode` を足し、master につなぐ）。② なければ `speechSynthesis` の local な日本語の声で読む（`utterance.volume = 設定 × 全体の音量`、`rate 1.05`、`pitch 0.9`）。③ どちらもなければ合成のかけ声（`shout()`）。
   - 録音ファイルの有無は、**起動時に 1 回だけ** `fetch(BASE + 'voice/manifest.json')` で調べる（同じオリジンなので外部通信ではない。無ければ 404 で、その後は取りに行かない）。manifest は `{ "files": { "boss": "boss.webm", ... } }`。
   - `shout()`: ノコギリ波 2 本（少しずらす）→ 帯域フィルター 3 本（母音「オ」: 500・900・2500 Hz 付近、「ア」: 800・1200・2500 Hz 付近）→ 0.25 秒ほどで高さを少し下げる。`music.ts` の合唱の経路（133〜146 行あたり）を参考にする。
   - 声の一覧は `speechSynthesis.getVoices()` が空で返ることがあるので、`voiceschanged` でも取り直す。
3. **`src/game/game.ts`**: `audio` に `voice` を足す（`initAudio`）。`tick` の `for (const ev of events)` で `audio?.voice.handle(ev, world)`。`pause`・`showTitle`・`dispose`・`visibilitychange`（hidden）で `voice.stop()`。`applySettings` で音量を渡す。
4. **`src/game/ui/menus.ts`** の設定（`settingsPanel`）: 「効果音」の下に `this.slider('声', 0, 1, 0.01, s.voice, pct, (v) => (s.voice = v))`。
5. **文言を直す**（`src/site.ts`。実装と合わせる）:
   - `ongaku/` のページに「声」の段落を足す（端末に入っている音声合成で読み上げること、端末によって声が違う・出ないこと、設定の「声」で消せること）。
   - 「音声ファイルは 1 つもありません」「音声ファイルを使わず」の類（TOP・ongaku・sumaho の FAQ・seoBodyHtml・`privacy/index.html`・README・dougubako の説明）は、**録音ファイルを実際に置いたときだけ**直す。置かないあいだは正しいので、そのままにする。
   - プライバシーポリシー 1. に 1 行足す:「合図の読み上げは、端末に入っている音声合成だけを使い、文章を外部へ送りません。」
6. **テスト**:
   - `tests/voice.test.ts`: せりふの対応（Ev → id・文）を純粋な関数 `lineFor(ev, world)` に出して単体テスト。くり返しの間隔・優先度も。
   - `tests/site.test.ts` の設定の読みこみに `voice` を足す。
   - `e2e/game.spec.ts`: 設定に「声」のスライダーがあること。**外部通信 0 が保たれること**（すでにある確認がそのまま効く）。`page.addInitScript` で `speechSynthesis.speak` を差し替えて、ウェーブ開始で 1 回呼ばれ、`voice.localService` が false の声は選ばれないことを確かめる。
   - `e2e/a11y.spec.ts` の設定画面の axe が通ること。
7. `apps/dougubako/src/data/updates.ts` に更新情報を 1 件足し、**同じ日付**を `apps/nerau/src/retention/config.ts` の `latestUpdate` に入れる（dougubako の `tests/updates.test.ts` が確かめる）。
8. `npm run verify` → dougubako の vitest → PR → マージ → hourly の成功を確認。

### 4.4 持ち主に聞くこと（聞けるときに 1 回だけ。答えがなくても 4.3 は進められる）

- ご自身（または許可のある人）の声を録って入れたいか。入れるなら、4.2 の表のせりふを 1 つずつ録って `apps/nerau/public/voice/` に置いてもらう。
- 声の雰囲気（落ち着いた司令官ふう・元気な実況ふう）。読み上げの速さと高さ（`rate`・`pitch`）で寄せる。

## 5. そのあとの候補（依頼があれば）

- **遊びの幅**: アリーナの 2 面目（`buildLevel` に種類を足す。`Nav` は 1 m のマス目なので、段差は 0.3 m × 奥行き 1 m を守る）、新しい敵 1 種（`defs.ts` に定義 → `ai.ts` に動き → `view/models.ts` に形 → `sfx.ts` に音 → `site.ts` の「7 種類」をすべて直す）。
- **日替わりの挑戦**: 日付から乱数の種を作り、同じ敵の並びで競う（通信なし。`World({ seed })` がすでにある）。
- **軽さ**: `game-*.js` は 761 KB。three.js の addons の読みこみを見直す。
- **使いやすさ**: キーの割り当て変更、色覚に合わせた敵の色、左きき用のタッチ配置。

## 6. ページの文言と実装の対応（片方を変えたら、もう片方も）

| ページに書いてあること | 実装の場所 |
| --- | --- |
| 武器の数字（ダメージ・弾数・弱点の倍率・使えるウェーブ） | `sim/weapons.ts` の `WEAPONS`（図鑑のタブは自動で追従。`site.ts` の本文は手で直す） |
| しまった武器は 3.5 秒で装填 | `sim/world.ts` `HOLSTER_RELOAD` |
| ダッシュは 2 秒弱（1.7 秒）で再使用 / シールドは 3.6 秒で回復開始 / コンボは 4.5 秒・最大 4 倍 | `sim/world.ts` `DASH_CD`・`SHIELD_DELAY`・`COMBO_TIME` |
| 無傷クリアでボーナス 1.5 倍 | `sim/world.ts` `stepWave` |
| 敵の登場ウェーブ・弱点・倒し方 | `sim/defs.ts` `ENEMIES` |
| ボスの 4 つの攻撃・装甲が開く場面・体力半分で暴走・増援はドローンとボマー | `sim/ai.ts` `boss()` |
| 強化カード 18 種類・重ねられる回数 | `sim/upgrades.ts` `UPGRADES` |
| 画質 4 段階と中身・どの画質でも解像度を自動で下げる | `view/renderer.ts` `QUALITY`・`adapt()` |
| 感度 0.2〜3.0・視野 55〜95 | `lib/storage.ts` `normalizeSettings`、`ui/menus.ts` |
| 操作の一覧（キー・ボタン） | `input.ts`、`ui/touch.ts`、`app.tsx` の `CONTROLS`、`ui/menus.ts` のタイトルの一覧、`game.ts` の `HINTS` |
| 曲はニ短調・4 つの編成・楽器の作り方 | `audio/music.ts` |
| 「この端末・ブラウザでは 3D 表示が使えません」 | `app.tsx` の `play()` |

## 7. ほかの場所への登録（すでに済み。アプリ名やページを変えたら直す）

- `.github/workflows/hourly.yml`（ビルド行・`for app in` のループ・`inject_analytics.py` の引数）
- `seo/sitemap-apps.xml`
- `apps/dougubako/src/data/tools.ts`（`landings` は `site.ts` の `LANDINGS` と一致）、`tests/catalog.test.ts`、`src/data/updates.ts`
- `apps/guide/src/data/tools.ts`、`tests/links.test.ts`

## 8. はまりやすい点

- **別のページを開くとゲームが止まる**: Playwright で新しいページを開くと、ゲームのページが裏に回ってポーズになる。写真は PNG のまま貯めて、最後に変換する（`scripts/gen-assets.mjs`）。
- **ばねの計算**（武器の反動・着地）は、こま落ちすると発散する。細かく刻んで計算している（`viewmodel.ts`・`renderer.ts`）。新しいばねも同じにする。
- **マウスを固定した瞬間**に大きな移動量が来るブラウザがある。`input.ts` で 120 ms のあいだ無視している。
- **ポーズを開いたキー入力で、すぐ閉じてしまう**ことがあった。`game.ts` の `pausedAt`（250 ms）で防いでいる。
- **Esc** はマウスの固定をブラウザが外すだけで、キー入力としては届かないことがある。固定が外れたらポーズ、で扱っている。
- **音**は、ボタンを押したその場で AudioContext を作る（`app.tsx` の `unlockAudio`）。読みこみを待ってから作ると、iPhone で鳴らない。
- **Vite は public にあるファイルだけ** `/xxx` を `/bosai_site/nerau/xxx` に書きかえる。画像を足したら、ビルド後の HTML でパスを確かめる。
- **敵をカメラの近くに置いた写真**は、画面が敵でうまる。クローラーは飛びかかる（`cd2` を大きくすると止められる）。
