---
媒体: Zenn（Qiita にも可）
公開の目安: すぐ
topics 案: ["vite", "preact", "githubpages", "playwright", "seo"]
type: idea（または tech）
【】の部分は、あなた自身の言葉に書き換えてください。
---

# サーバーなし・登録なしの無料 Web ツールを 40 本、GitHub Pages だけで公開した構成

文字数カウント、PDF の結合、シフト表、カレンダー印刷、残業代の計算……。日常のちょっとした作業に使える無料の Web ツールを 40 本ほど、**サーバーを持たずに GitHub Pages だけで** 公開しています。

https://bubbleman3333.github.io/bosai_site/tools/

この記事では、1 本ずつは小さいツールを大量に作って保つための構成と、決めごとを書きます。

## 決めごと

1. **入力内容を外部に送らない**: 計算もファイル処理もブラウザの中だけ。保存は localStorage。
2. **登録なし・広告なしで使える**
3. **1 ツール 1 ディレクトリで、ビルドも独立**: 1 本壊れても他に影響しない。
4. **検索で見つけてもらえるよう、用途別のページを静的に生成する**

## 構成

```
apps/
  kinmu/        # シフト表
    src/
      site.ts       # 用途別ランディング（タイトル・説明・FAQ）の定義
      retention/    # 全アプリ共通の「更新のお知らせ・ホーム画面に追加」
      otherTools.ts # ほかのツールへのリンク
    e2e/          # Playwright
  koyomi/       # カレンダー
  ...
.github/workflows/hourly.yml  # 全アプリをビルドして 1 つの dist にまとめて Pages へ
```

- **Vite + TypeScript + Preact**: Preact は小さく、静的ホスティングとの相性が良い。
- **用途別ランディングの静的生成**: `site.ts` に「シフト表 介護」「シフト表 飲食店」のような用途ごとのページを定義し、ビルド時に HTML を書き出します。各ページに `FAQPage`・`BreadcrumbList`・`HowTo` の構造化データ、canonical、OGP、sitemap.xml を出力。
- **Service Worker**: 一度開けばオフラインでも動く。
- **デプロイ**: GitHub Actions で全アプリを順にビルドし、`dist/<app>/` に集めて `actions/deploy-pages`。最後に IndexNow で更新した URL を通知。

## 「外部通信ゼロ」をテストで保証する

「入力内容を送らない」は、口で言うだけでなくテストで確かめています。Playwright でページを操作しながら、同じオリジン以外へのリクエストを数えます。

```ts
test('外部への通信がない', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== new URL(page.url()).origin && !url.protocol.startsWith('data')) external.push(req.url());
  });
  await page.goto('/bosai_site/kinmu/');
  // ……メンバー登録 → 自動作成 → 印刷 までひと通り操作……
  expect(external).toEqual([]);
});
```

同じ考えで、axe（ライト/ダーク両方）、CLS（レイアウトのずれ）、印刷レイアウトの寸法（A4 が 210×297mm になっているか、PDF のページサイズ）も E2E で見ています。

## 印刷を mm で組む

シフト表・カレンダー・宛名ラベル・席次表など、「印刷して使う」ツールが多いので、印刷用 CSS は mm で組んでいます。

```css
@page { size: A4 landscape; margin: 0; }
.sheet { width: 297mm; height: 210mm; padding: 10mm; box-sizing: border-box; }
@media print { .no-print { display: none !important; } }
```

ブラウザの「PDF に保存」がそのまま書き出し機能になるので、PDF ライブラリを抱えずに済みます。

## うまくいっていないこと

正直に書くと、【公開から〇週間で、検索からの訪問はまだほとんどありません】。新しいドメインで、外部からのリンクもないサイトは、検索に出るまで時間がかかります。この記事もその一歩です。

## 使ってみてください

- 全ツールの一覧: https://bubbleman3333.github.io/bosai_site/tools/
- 例: シフト表の自動作成 https://bubbleman3333.github.io/bosai_site/kinmu/ ／ 2027 年カレンダー https://bubbleman3333.github.io/bosai_site/koyomi/2027/ ／ CSV の文字化け https://bubbleman3333.github.io/bosai_site/hyou/csv-mojibake/

不具合や「こういうツールがほしい」があれば、各ページのお問い合わせから教えてください。
