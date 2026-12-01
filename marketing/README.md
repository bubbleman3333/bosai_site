# 宣伝・配布キット（launch kit）

公開中のツールのアクセスを伸ばすための、**配布計画と「コピーして貼るだけ」の素材集**です。
ここにあるものは下書きで、**まだどこにも投稿・登録・送信していません**。実際に出すのはあなた（リポジトリの所有者）です。

- 入口: https://bubbleman3333.github.io/bosai_site/tools/
- 記事サイト（使い方・お役立ち 37 本）: https://bubbleman3333.github.io/bosai_site/guide/
- デスクトップアプリの配布ページ: https://bubbleman3333.github.io/bosai_site/tools/desktop/ （実体は GitHub Releases）

---

## 0. 最初にやること（上位 5 つ・合計 2〜3 時間）

| # | やること | 所要 | 素材 |
|---|---|---|---|
| 1 | **Google Search Console で `https://bubbleman3333.github.io/bosai_site/sitemap-apps.xml` を送信**（確認用ファイル `seo/googlef447a328fab76e95.html` はもう公開済み。サブフォルダの robots.txt は読まれないため、サイトマップの送信がほぼ唯一の発見手段。アクセス解析がないので、ここが「検索から何人来たか」の数字にもなる）。Bing Webmaster Tools は Search Console からインポート | 20 分 | 下の「4. 計測」、[seo-audit.md](seo-audit.md) |
| 2 | **X のアカウントで固定ポストを作り、1 日 1〜2 本ずつ予約投稿**を始める（12 月は hizuke・tatekae・freelance-docs が旬） | 30 分＋毎日 5 分 | [sns/x-posts.md](sns/x-posts.md) / [sns/calendar.md](sns/calendar.md) |
| 3 | **はてなブックマークに入口と freelance-docs を登録**、Qiita/Zenn に技術記事 1 本目（サーバーなしの共有 URL）を公開 | 1 時間 | [listings/hatena.md](listings/hatena.md) / [articles/tech-1-share-url-without-server.md](articles/tech-1-share-url-without-server.md) |
| 4 | **窓の杜・Vector に Hikidashi / Shotdana / Komado を登録申請**（無料・掲載されれば継続的に流入） | 45 分 | [listings/madonomori-vector.md](listings/madonomori-vector.md) |
| 5 | **確定申告シーズン（2〜3 月）に向けて note 記事 1 本目と freelance-docs・sanyo の投稿を 1 月中に予約** | 30 分 | [articles/note-1-freelance-docs.md](articles/note-1-freelance-docs.md) |

その次: Microsoft Store（個人は登録無料）→ winget → Product Hunt（英語。shindan 英語版と Hikidashi を軸に）。

---

## 1. 戦略（だれに・どこで・何を）

### 基本方針
1. **検索（SEO）が本命、SNS は「最初の火種」と「被リンク集め」**。各ツールにはすでに用途別ランディングページ（「請求書 作成」「画像 200KB 以下」「営業日計算」など）が 100 ページ以上、さらに「やり方」の検索に答える記事サイト（guide、37 本）があるので、まずは Google に早く・確実に見つけてもらうことが最優先。SNS とブックマークは、そのページへのリンクを外に増やす手段として使う。
2. **季節の検索需要に合わせて先回りする**。確定申告（2〜3 月）、年末年始（12〜1 月）、新歓・歓送迎会（3〜4 月）、忘年会（12 月）、夏休みの宿題（8 月）など、検索が増える 2〜4 週間前に投稿・記事を出す（[sns/calendar.md](sns/calendar.md)）。
3. **「無料・登録不要・データを外に送らない」を一貫した売り**にする。これは事実で（各アプリの README・E2E で外部通信 0 件を確認済み）、競合の多いジャンル（PDF 結合・画像圧縮・QR）で選ばれる理由になる。
4. **技術記事で開発者層に届かせる**。Qiita/Zenn は宣伝色を抑え、実装の知見（ブラウザ内処理、サーバーなしの共有 URL、Electron の自動リリース）を書き、最後に 1 行だけツールを紹介。はてブ経由で一般層にも広がりやすい。
5. **デスクトップアプリは「ソフト紹介サイト」と「ストア」で信頼を補う**。署名なしで SmartScreen の警告が出るため、窓の杜・Vector・Microsoft Store・winget への掲載が「怪しくない」ことの裏付けになる。

### ツール別の狙い（優先度順）

| 優先 | ツール | 主な相手 | 主戦場 | 旬 |
|---|---|---|---|---|
| A | freelance-docs（請求書・見積書） | フリーランス・個人事業主・副業 | 検索「請求書 テンプレート 無料」、X のフリーランス界隈、note | 確定申告前（1〜3 月）、インボイス関連のニュース時、年度末 |
| A | tools（入口・どうぐばこ） | 全員 | はてブ、X の固定ポスト、プレスリリース | 通年 |
| A | guide（記事サイト・37 本） | 「やり方」を検索する人全員 | X で記事を 1 本ずつ紹介（ツールより「役に立つ情報」なので拡散されやすい）、はてブ、LINE オープンチャットでの質問への回答 | 記事ごとの旬（カレンダー参照） |
| A | sanyo（お金の計算） | 会社員・主婦・学生 | 検索「手取り 計算」「消費税 計算」 | 1 月（年収見直し）、3〜4 月（新生活・ローン）、6 月・12 月（ボーナス） |
| A | hizuke（日付） | 事務職・学生・子育て | 検索「営業日 計算」「和暦 西暦」「年齢 早見表」 | 12〜1 月（年末年始・新年度の和暦）、3〜4 月（入学・学年） |
| B | chijimi（画像）・tojiru（PDF）・qrin（QR） | 事務・学生・店舗・フリマ | 検索（競合多い → 用途別ページで勝負）、X | 3〜4 月（申請書類・入学手続き）、学園祭・イベント前 |
| B | tatekae（立替精算） | 旅行・飲み会の幹事、同居 | X・LINE オープンチャット・Instagram | 12 月（忘年会）、3〜4 月（歓送迎会・卒業旅行）、7〜8 月（夏旅行） |
| B | mojikazoe（文字数） | 就活生・学生・ブロガー | 検索「文字数 カウント」、X の就活界隈 | 3〜6 月（ES）、7〜8 月（読書感想文）、1 月（卒論） |
| B | shindan（推し活診断） | 推し活をしている人 | X（拡散型。結果画像のシェア）、Threads・Instagram | 通年。大型ライブ・ドラマの最終回・年末の振り返り時期 |
| B | inbound-signs（多言語掲示物） | 飲食店・宿・小売店 | 検索、LINE オープンチャット（店舗運営者）、地域の商工会 | 3〜4 月（桜）、7〜8 月、10〜11 月（紅葉）＝訪日客の繁忙期の前 |
| B | Hikidashi・Shotdana・Komado（デスクトップ） | PC で働く人・受験生 | 窓の杜・Vector・Microsoft Store・winget・Homebrew、Product Hunt | 4 月（新生活）、1 月（受験期 = Komado） |
| C | Tedori（Chrome 拡張・ストア審査前） | フリマ出品者 | Chrome ウェブストア公開後に X | 公開後。年末の大掃除・引っ越しシーズン（3 月）に出品が増える |

> 「hiroba」は依頼文に名前がありましたが、このリポジトリにはまだありません。公開されたら tatekae と同じ枠（新歓・忘年会）で使えるよう、カレンダーに枠だけ置いています。

---

## 2. どこに・いつ・何を（配布チャネル一覧）

| チャネル | 対象 | 素材 | 頻度・タイミング | 費用 |
|---|---|---|---|---|
| Google Search Console / Bing Webmaster | 全 Web ツール | sitemap.xml の URL（下記） | 初回のみ＋新ページ追加時 | 無料 |
| X（旧 Twitter） | 全部 | [sns/x-posts.md](sns/x-posts.md)（16 本 × 5 本＝80 本。guide の記事紹介を含む） | 1 日 1〜2 本。平日 7〜8 時台・12 時台・21〜22 時台 | 無料 |
| Threads / Instagram | tatekae・shindan・sanyo・chijimi・qrin | [sns/threads-instagram.md](sns/threads-instagram.md)、画像は `images/*-store-*.png` | 週 2〜3 本 | 無料 |
| LINE オープンチャット・Discord・Slack コミュニティ | 店舗運営、フリーランス、就活、旅行 | [sns/line-openchat.md](sns/line-openchat.md) | **ルールで宣伝が許可されている場所だけ**。同じ場所には月 1 回まで | 無料 |
| はてなブックマーク | 入口、freelance-docs、技術記事 | [listings/hatena.md](listings/hatena.md) | 初回＋記事公開時 | 無料 |
| note | 開発の裏話・使い方 | [articles/note-*.md](articles/) 3 本 | 月 1 本 | 無料 |
| Qiita / Zenn | 技術記事 | [articles/tech-*.md](articles/) 3 本 | 月 1 本（同じ記事を両方に出すなら canonical を意識して片方は要約＋リンクに） | 無料 |
| 窓の杜・Vector | デスクトップ 3 本 | [listings/madonomori-vector.md](listings/madonomori-vector.md) | 初回＋大きな更新時 | 無料 |
| Microsoft Store | デスクトップ 3 本（Windows） | [listings/microsoft-store.md](listings/microsoft-store.md) | 初回。**MSIX 化が必要**（下記） | 個人の開発者登録は無料 |
| winget | デスクトップ 3 本（Windows） | [listings/winget/](listings/winget/) | リリースごと（自動化案あり） | 無料 |
| Homebrew cask | デスクトップ 3 本（Mac） | [listings/homebrew/](listings/homebrew/) | **署名なしのため本家は不可 → 自分の tap** | 無料 |
| Product Hunt / AlternativeTo | Hikidashi・Komado・Shotdana・shindan(英語)・tojiru | [listings/product-hunt.md](listings/product-hunt.md) / [listings/alternativeto.md](listings/alternativeto.md) | Product Hunt は 1 製品につき 1 回の勝負。火〜木曜の太平洋時間 0:01 に公開 | 無料 |
| プレスリリース | 全体 | [press/press-release.md](press/press-release.md) | 1 回（無料枠のある配信サービス、または自分のサイト・note に掲載） | 無料〜 |
| 1 枚もの（PDF） | 入口 | [press/flyer.pdf](press/flyer.pdf) | 勉強会・コワーキング・商工会の掲示、名刺代わり | 印刷代のみ |

---

## 3. あなたがやる作業のチェックリスト

### 今週（12 月第 1 週）
- [ ] Google Search Console の URL プレフィックスのプロパティ `https://bubbleman3333.github.io/bosai_site/` で、`sitemap-apps.xml` を送信（各アプリと guide のサイトマップをまとめた索引。確認用 HTML はすでに `seo/` から公開されている）
- [ ] [seo-audit.md](seo-audit.md) の「ユーザー作業」を確認（運営者名【運営者名】を決める、など）
- [ ] Bing Webmaster Tools でも同じことをする（Search Console からインポートできる）。IndexNow はワークフローで送信済み
- [ ] X のプロフィールを整える（下の「プロフィール文」）、固定ポストに `images/all-tools-1200x630.png` ＋入口の URL
- [ ] [sns/x-posts.md](sns/x-posts.md) の「12 月」の印の付いた投稿を予約（X の予約投稿機能で可）
- [ ] はてなブックマーク: 入口と freelance-docs を自分でブックマーク（コメントは [listings/hatena.md](listings/hatena.md)）

### 12 月中
- [ ] Qiita か Zenn に技術記事 1（サーバーなしの共有 URL）を公開 → はてブ・X で告知
- [ ] 窓の杜（「窓の杜 ソフト 掲載依頼」フォーム）と Vector（作者登録 → ソフト登録）に 3 本を申請
- [ ] tatekae の忘年会・年末旅行向け投稿、hizuke の年末年始向け投稿（カレンダー参照）
- [ ] Hikidashi・Komado の Gumroad 商品を作るなら、作ってから Product Hunt（購入リンクがない状態で出すと機会損失）

### 1 月
- [ ] note 記事 1（freelance-docs の裏話）を公開、確定申告向け投稿を週 2 本
- [ ] Microsoft Store のパートナーセンターに個人で登録（無料）し、MSIX 化（下記の変更案）を進める
- [ ] winget-pkgs に PR（[listings/winget/README.md](listings/winget/README.md) の手順）
- [ ] Homebrew の自分の tap を作る（`bubbleman3333/homebrew-tap`）

### 2〜3 月
- [ ] 確定申告ピーク（2/16〜3/15 前後）に freelance-docs・sanyo を集中投稿
- [ ] 新歓・歓送迎会向けに tatekae、入学・新年度向けに hizuke（学年早見表）・chijimi（証明写真・申請書類）・tojiru
- [ ] Product Hunt に Hikidashi か Komado を 1 本（英語 UI がないなら「Japanese UI」と明記）

### 毎月
- [ ] Search Console で「表示回数は多いのに順位が 8〜20 位」のページを洗い出し、そのページの X 投稿・記事を出す
- [ ] GitHub Releases のダウンロード数を確認（下の「4. 計測」）
- [ ] うまくいった投稿の型を `sns/x-posts.md` に追記

### X のプロフィール文（案・160 字以内）
```
ブラウザとパソコンで使える「ちいさな道具」を作っています。請求書・お金・日付・文字数・画像・PDF・QR の無料ツールと、クリップボード履歴などのデスクトップアプリ。どれも登録不要、入力内容は外部に送りません。
```

---

## 4. 計測（何を見て判断するか）

アプリはどれもアクセス解析を入れていません（外部通信 0 件が売りなので、入れない方針を推奨）。代わりに次を見ます。

| 指標 | どこで見るか | 目安 |
|---|---|---|
| 検索の表示回数・クリック・順位（ページ別） | Google Search Console / Bing Webmaster | 月 1 回。投稿・記事を出した週の変化を見る |
| デスクトップアプリのダウンロード数 | `gh api repos/bubbleman3333/bosai_site/releases --jq '.[] \| {tag: .tag_name, dl: [.assets[].download_count]}'` | リリースごと |
| X のインプレッション・リンククリック | X のアナリティクス | 投稿ごと |
| はてブ数・記事の いいね/ストック | 各サービス | 記事ごと |
| 被リンク | Search Console の「リンク」 | 月 1 回 |

**根拠のない数字（「利用者◯万人」など）は使わない**。上の指標で実数が出たら、その範囲で使う（例: 「GitHub Releases で累計◯ダウンロード」）。

---

## 5. ビルド設定の変更案（このキットでは変更していません）

winget・Microsoft Store・Homebrew を本格的に使うには、`.github/` と `apps/*/package.json` の変更が必要です。ここでは案だけ書きます。

1. **Windows のインストーラーを winget 向けに安定させる**: NSIS の `oneClick: false` + `allowToChangeInstallationDirectory: true` のままで winget は使えます（`InstallerType: nullsoft`、サイレント `/S`）。ただし `perMachine` が未指定なのでユーザー単位のインストール（`Scope: user`）として登録します。
2. **Microsoft Store 用に MSIX（AppX）を追加**: `apps/<app>/package.json` の `build.win.target` に `{ "target": "appx", "arch": ["x64"] }` を足し、`build.appx` に `identityName` / `publisher` / `publisherDisplayName`（パートナーセンターの「製品 ID」ページの値）を入れる。ストアが署名するので自前のコード署名証明書は不要。リリース用ワークフローの upload-artifact に `apps/<app>/release/*.appx` を追加。
3. **リリース時に SHA256 を自動で出す**: 各 `*-release.yml` の release ジョブで `sha256sum dist/* > dist/SHA256SUMS.txt` を足してリリースに添付すると、winget・Homebrew のマニフェスト更新が楽になる。
4. **winget の自動更新**: リリース後に `vedantmgoyal9/winget-releaser` アクション（要 PAT）で winget-pkgs に PR を自動作成できる。PAT は Secrets に入れる。
5. **Mac の署名と公証**: Homebrew 本家（homebrew/cask）は 2025 年以降、署名・公証されていないアプリを受け付けない方針。Apple Developer Program（年額）に入るまでは自分の tap で配る。
6. **リリース本文にツールの入口へのリンクを足す**: `body:` の最後に `ほかの無料ツール: https://bubbleman3333.github.io/bosai_site/tools/` を 1 行足すと、GitHub 経由で来た人を Web ツールにも回せる。

---

## 6. 書き方のルール（このキット全体）

- 事実だけを書く。機能・対応環境は各アプリの README と `apps/dougubako/src/data/tools.ts` に合わせた。
- 「No.1」「◯万人が利用」などの根拠のない表現は使わない。
- メルカリ・ラクマ・Yahoo!フリマ・LINE・PayPay・X・Instagram などの名前は**対応先・用途の説明としてだけ**使い、ロゴは使わない。Tedori と chijimi の「メルカリの画像サイズ」などは**各社とは関係のない非公式ツール**と明記する。
- freelance-docs・sanyo は「税務・法律上の助言ではありません」を添える（記事・プレスリリース）。
- 投稿は宣伝が許可された場所だけ。同じ文面の連投・無差別なリプライ・DM はしない（アカウント停止とブランド毀損の原因になる）。

---

## ファイル一覧

```
marketing/
├── README.md                     … この計画書
├── seo-audit.md                  … SEO 監査（別セッション作成）
├── retention.md                  … リピーター化の計画（別セッション作成）
├── sns/
│   ├── x-posts.md                … X の投稿 80 本（ツール・入口・記事サイト × 5）
│   ├── check-x.mjs               … X の文字数（重み付き）を確かめるスクリプト
│   ├── threads-instagram.md      … Threads / Instagram 向け
│   ├── line-openchat.md          … LINE オープンチャット・コミュニティ向けの短文
│   └── calendar.md               … 12 か月の季節カレンダー
├── articles/
│   ├── note-1-freelance-docs.md  … note: 請求書キットを作った理由
│   ├── note-2-no-server-tools.md … note: 「データを送らない」道具箱の話
│   ├── note-3-desktop-apps.md    … note: 3 つのデスクトップアプリの使い方
│   ├── tech-1-share-url-without-server.md … Qiita/Zenn: サーバーなしの共有 URL
│   ├── tech-2-browser-image-pdf.md        … Qiita/Zenn: ブラウザ内の画像圧縮と PDF 処理
│   └── tech-3-electron-release.md         … Qiita/Zenn: Electron の 3 OS リリース自動化
├── listings/
│   ├── hatena.md / product-hunt.md / alternativeto.md
│   ├── madonomori-vector.md / microsoft-store.md
│   ├── winget/  (README.md と 3 アプリ × 4 ファイルの YAML。Hikidashi 0.2.1・Shotdana 0.2.1・Komado 0.1.1)
│   └── homebrew/ (README.md と 3 アプリの cask)
├── press/
│   ├── press-release.md          … プレスリリース
│   ├── flyer.html / flyer.pdf    … 入口を紹介する 1 枚もの（A4。flyer-preview.png は確認用）
│   ├── qr-tools.svg              … 入口（/tools/）の QR コード
│   └── make-flyer.mjs
└── images/                       … 紹介画像 37 枚と生成スクリプト
```

### 画像の一覧と作り直し方

`images/<id>-ogp-1200x630.png`（OGP・X のカード風）と `images/<id>-store-1280x800[-n].png`（ストア・紹介サイト用）。
`id`: tools, freelance-docs, sanyo, hizuke, mojikazoe, chijimi, qrin, tojiru, tatekae, inbound-signs, shindan, hikidashi(3 枚), shotdana(3 枚), komado(3 枚), tedori(OGP のみ。ストア用は `apps/chrome-ext/store/assets/`)。全体の 1 枚は `images/all-tools-1200x630.png`。

```bash
node marketing/images/make-images.mjs      # 各アプリの docs/ のスクリーンショットから合成（Playwright + IPAGothic）
python3 marketing/images/shrink.py         # 256 色に減色して軽くする（約 1/8）
node marketing/press/make-flyer.mjs        # 1 枚もの PDF
```
