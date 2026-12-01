# Noshi（のし）— ご祝儀・香典・のし・お返しの便利帳

公開先: https://bubbleman3333.github.io/bosai_site/noshi/

ご祝儀・香典などの金額の目安、金額の大字（壱萬圓）変換と中袋・外袋の書き方、表書き・水引の選び方、のし紙の印刷（A4・B5・A3・短冊）、内祝い・香典返し・快気祝いの計算と記録帳。入力はすべて端末内で処理し、外部に送信しません。

![トップ](docs/screenshot-top.png) ![目安](docs/screenshot-soba.png) ![書き方](docs/screenshot-kakikata.png) ![のし紙](docs/screenshot-noshigami.png) ![お返し](docs/screenshot-okaeshi.png)

## 機能
- **金額の目安**: 14 場面 × 関係 × 年代（または子どもの学年）で一般的な目安の幅。4・9・偶数（結婚・弔事）・端数・目安外れを自動で注意。新札・時期・袋・包み方・お返し。早見表
- **書き方**: 大字変換（旧字体/新字体・也・すべて大字）、表書き（場面 × 宗教）、外袋・中袋（表/裏）の図（独自 SVG）、水引 3 種、薄墨の要否
- **のし紙印刷**: 20 種のプリセット、連名（3 人まで・4 人以上は「外一同」）・会社名、水引の色と結び方、のしの有無、薄墨。紙は実寸 mm（`@page` を紙に合わせて設定）、ブラウザの印刷で PDF 保存。印刷にはのし紙以外（広告を含む）は出ない
- **お返し**: 半返し・3 分の 1・4 分の 1（100 円単位に四捨五入）、合計、時期（四十九日＝命日の 48 日後、五十日祭、内祝い 1 か月以内など）、CSV（BOM・CRLF・式の無害化）
- **記録帳**: いただいた/贈った、検索、合計、CSV、お返しの一覧へ
- ダークモード（画面のみ）、キーボード（1〜5・/・矢印）、PWA、`src/retention/`（全アプリ共通）

## コマンド
```
npm ci
npm run dev
npm run build        # dist/ に 17 のランディング・sitemap.xml・robots.txt
npm test             # 単体テスト（vitest）
npm run e2e          # Playwright（ビルドして /bosai_site/noshi/ で配信）
npm run gen:assets   # og.png・アイコン
```

## 環境変数（ビルド時）
| 変数 | 内容 |
| --- | --- |
| `VITE_SITE_URL` | 公開 URL（既定 https://bubbleman3333.github.io/bosai_site/noshi/） |
| `VITE_CONTACT_EMAIL` | お問い合わせのメール（ソースには書かない） |
| `VITE_BASE` | base パス（既定は公開 URL のパス） |
| `VITE_APPS_ROOT` | ほかのツールの置き場所（既定 /bosai_site/） |
| `VITE_NOINDEX` | `true` で noindex |
| `VITE_ADS_ENABLED` / `VITE_ADSENSE_CLIENT` / `VITE_ADSENSE_SLOT` | 広告枠（既定オフ・印刷には出ない） |

金額・表書きは一般的な目安です。地域・宗教・宗派・家の考え方で違います。運営者名は【運営者名】のまま（公開前に確定）。
