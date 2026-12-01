# Koyomi（こよみ）— カレンダーの作成と印刷（2026〜2028 年）

公開先: https://bubbleman3333.github.io/bosai_site/koyomi/

年間・月間・2〜3 か月・週間（バーチカル）・卓上（はがき・L 判・A5、A4 折り目つき）・手帳リフィル（A5・バイブル・M5、穴位置ガイド）を作って印刷・PDF 保存。
祝日（振替休日・国民の休日）・六曜・和暦・週番号・旧暦・二十四節気、予定・記念日・ゴミの日（毎週・第 n ○曜・月末、祝日を除く）、家族の色分け、テーマ 12 種＋白黒、表紙の写真、ICS 書き出し、自動保存・名前をつけて保存、ダークモード（画面のみ）。入力は外部に送信しない。

## コマンド

```sh
npm ci
npm run dev          # 開発
npm test             # 単体テスト（vitest）
npm run build        # dist/ に出力（ランディング・sitemap.xml・robots.txt も生成）
npm run e2e          # Playwright（ビルドして /bosai_site/koyomi/ で配信して確認）
npm run gen:assets   # OGP 画像とアイコン
node --experimental-strip-types scripts/gen-kyureki.ts > src/data/kyureki.ts  # 旧暦・節気の表
```

## ビルド時の環境変数

| 変数 | 内容 |
| --- | --- |
| `VITE_SITE_URL` | 公開 URL（既定 `https://bubbleman3333.github.io/bosai_site/koyomi/`） |
| `VITE_CONTACT_EMAIL` | お問い合わせ先（ソースに書かない。未設定なら「準備中」） |
| `VITE_BASE` | 配信パス（既定は公開 URL のパス） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（既定 `/bosai_site/`） |
| `VITE_NOINDEX` | `true` で noindex |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 広告枠（既定オフ。印刷には出ない） |

## 暦の計算と検証

- 祝日: 内閣府「国民の祝日」についてと祝日法の規則。2026・2027 年は公表値と照合（tests/holidays.test.ts）。2028 年の春分・秋分は推定。
- 旧暦・六曜・節気: 朔は Meeus 第 49 章、太陽黄経は第 25 章で計算し、表（src/data/kyureki.ts）に固定。テストで「計算＝表」「旧正月・中秋の名月・2028 年の閏 5 月・国立天文台の暦要項の節気日と一致」「朔・節気の時刻が日付の境目から 10 分以上離れている」を確認（tests/astro.test.ts）。

## スクリーンショット

docs/ を参照（screenshot-*.png は画面、print-*.png は印刷面）。
