# Nerau（ねらう）

ブラウザで遊べる 3D の FPS（ウェーブ制のシューティング）。公開先: https://bubbleman3333.github.io/bosai_site/nerau/

- 描画は three.js（WebGL 2）。モデル・模様・空はすべてプログラムで生成し、画像や 3D モデルのファイルは使わない。
- 音楽と効果音は Web Audio で合成（音声ファイルなし）。戦いの激しさで 4 つの編成を切りかえる。
- ゲーム本体（`src/game/`）は「プレイする」を押したときにだけ読みこむ。記録と設定は localStorage のみ。

## 構成

| 場所 | 内容 |
| --- | --- |
| `src/game/sim/` | ゲームのルール（DOM に触れない純粋な計算。武器・敵・強化・ウェーブ・AI・当たり判定） |
| `src/game/view/` | 3D の描画（アリーナ・敵・武器・エフェクト・後処理） |
| `src/game/audio/` | 音楽と効果音の合成 |
| `src/game/ui/` | 画面の表示（HUD）・メニュー・タッチ操作 |
| `src/app.tsx` | ページ側（プレイの入口と、遊び方・武器・敵・強化・記録のタブ） |
| `src/site.ts` | ページの文言と SEO（トップ + 10 ランディング） |

## コマンド

```sh
npm ci
npm run dev            # 開発サーバー（?debug でテスト用の窓口と、こま数の表示）
npm run verify         # typecheck → vitest → build → Playwright（E2E と axe）
npm run gen:assets     # アイコンと OGP 画像
npm run build && npm run gen:assets -- --shots && npm run build   # ポスターと画面の例も撮りなおす
```

E2E は GPU のない環境でもソフトウェア描画（SwiftShader）で動く。自動テストのときだけ `window.__nerau` が出る。

![トップ](docs/screenshot-top.png)
