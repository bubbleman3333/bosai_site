# CLAUDE.md

無料の Web ツール群（GitHub Pages）と Mac/Windows のデスクトップアプリを作って公開しているリポジトリ。ユーザーへの報告は日本語で。

## 構成
- `apps/<name>/`: 1 アプリ 1 フォルダ。公開先は `https://bubbleman3333.github.io/bosai_site/<name>/`。
  - Web: Vite + TypeScript + Preact。用途別ランディングを静的生成（`src/site.ts` の `ALL_PAGES`）、FAQPage・BreadcrumbList・HowTo の構造化データ、sitemap.xml・robots.txt・canonical・OGP、Service Worker、CLS 対策。
  - 共通部品: `src/retention/`（core・mount・style は全アプリ同一）、`src/otherTools.ts`（ラベルは `apps/dougubako/src/data/tools.ts` の `label` と一字一句同じ）。
  - 検証: `npm run verify`（typecheck → vitest → build → Playwright E2E と axe ライト/ダーク）。単体だけなら `npx vitest run`。
  - 全ツールの入口は `apps/dougubako`（/tools/）、記事サイトは `apps/guide`。`apps/tedori-web` は /tedori/ に出る。
  - デスクトップ: `apps/hikidashi`・`apps/shotdana`・`apps/komado`（Electron）。package.json の version を上げて main にマージすると `*-release.yml` が `<app>-v<version>` を出す。
- `seo/`: `cp seo/* dist/` でサイト直下へ。`seo/sitemap-apps.xml` が全アプリの sitemap の索引。
- `marketing/`: 告知文・SEO 監査・リテンション方針。
- `bosai/` ほか旧防災サイトの部分は今は手を入れない。

## 新しい Web アプリを公開する手順（1 PR にまとめる）
1. `apps/<name>` を追加（`dist/`・`node_modules/` はコミットしない）。
2. `.github/workflows/hourly.yml`: ビルド行 `(cd apps/<name> && npm ci --no-audit --no-fund && VITE_SITE_URL="$PAGES_ROOT/<name>/" npm run build)` を足し、`for app in ...` のループの最後と、`inject_analytics.py` の引数に `<name>` を追加。
3. `seo/sitemap-apps.xml` に `<sitemap><loc>…/<name>/sitemap.xml</loc></sitemap>`。
4. `apps/dougubako/src/data/tools.ts` に登録（landings は site.ts のページと一致させる）。`apps/dougubako/tests/catalog.test.ts` の `LANDING_SOURCES` と otherTools の `FILES` にも追加。キーワードが既存ツールの検索順位を奪わないこと（search.test.ts）。
5. `apps/guide/src/data/tools.ts` に pages を、`apps/guide/tests/links.test.ts` の `actualPages` に `case '<name>':` を追加。
6. dougubako・guide・新アプリの vitest と YAML の妥当性を確認してから PR。

## Git と PR
- main への直接 push とタグの push はできない。ブランチを push して REST で PR を作り、マージする:
  `gh api repos/bubbleman3333/bosai_site/pulls -f title=... -f head=<branch> -f base=main -f body=...` → `gh api -X PUT repos/bubbleman3333/bosai_site/pulls/<N>/merge -f merge_method=merge`（405 は hourly のボットが main を更新しただけなので再試行）。GraphQL は使えない。
- push は `git -c push.negotiate=true push -u origin <branch>`。fetch は `git fetch origin main:refs/remotes/origin/main` のように参照先を明示する。
- マージ後は `gh run list --branch main` で hourly の build と deploy の成功を確認。デプロイ後に IndexNow で全 URL を通知している。

## 守ること
- 運営者名は `【運営者名】` のまま（ユーザーが決める）。連絡先はビルド時の `VITE_CONTACT_EMAIL` から入れ、ソースにメールアドレスを書かない。
- `seo/googlef447a328fab76e95.html`（Search Console の所有確認）を消さない。
- 入力内容は外部に送らない（各アプリの E2E で外部通信 0 を確認）。広告枠は既定オフで、印刷・書き出し画像には出さない。
- アクセス解析は GoatCounter（https://dougubako.goatcounter.com）。公開直前に `.github/scripts/inject_analytics.py` が計測タグとプライバシーポリシーの説明を入れる（送るのはページのパスだけ。? と # の後ろは送らない）。Kagi は「外部通信ゼロ」を約束しているので対象外。新しいアプリは hourly.yml のこのスクリプトの引数にも追加する。
- 法律・税・医療・お金の数値は「一般的な目安」とし、出典名を示して断定しない。年度で変わる値は年度を書く。
- 他社の製品名・商標をアプリ名に使わない。サンプルの文章・データ・画像は自作。
- 名前の取り違えに注意: Tedori はフリマの手数料・利益計算。給与の手取りは sanyo の tedori/ ページ。
- 使用量: 同時に動かす作業は最小限（ユーザーの指示でセッションは 1 つ）。上限の警告が出たら新しい作業を始めず報告する。
