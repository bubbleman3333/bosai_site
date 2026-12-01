# X（旧 Twitter）投稿の下書き — 16 本 × 5 本（ツール・入口・記事サイト）

- どれも X の上限内（全角 140 字＝重み 280。URL は 23、全角は 2、半角は 1 で数える）。`node marketing/sns/check-x.mjs` で全投稿を確認できます。
- コードブロックの中身をそのまま貼ってください。`🖼` は添付する画像の候補（リポジトリ内のパス）。
- ハッシュタグは 0〜1 個に抑えています。付けるなら投稿の最後に 1 つだけ。
- 【旬】は出すとよい時期。詳しくは [calendar.md](calendar.md)。
- 同じツールの投稿は 3 日以上あけ、画像は毎回変えると伸びやすいです。
- 返信欄に「使い方の補足」や「用途別ページの URL」を 1 つぶら下げると、リンクを複数見せられます（本文はリンク 1 つが基本）。

---

## 入口（tools / どうぐばこ）

### tools-1 【旬: 通年・固定ポスト向け】
🖼 `marketing/images/all-tools-1200x630.png`
```
請求書、税込計算、日数計算、文字数、画像の圧縮、PDF の結合、QR コード…

よく使う「ちょっとした計算・変換」を、無料・登録不要のツールにまとめました。入力した内容は外部に送らない作りです。

https://bubbleman3333.github.io/bosai_site/tools/
```

### tools-2 【旬: 4 月・新生活】
🖼 `marketing/images/tools-ogp-1200x630.png`
```
新生活でパソコン作業が増える人へ。

ブックマークを 1 つ足すだけで、文字数・日付・お金・画像・PDF・QR の道具がそろいます。キーワードで探すと用途別のページに直接飛べます。

https://bubbleman3333.github.io/bosai_site/tools/
```

### tools-3 【旬: 通年】
🖼 `marketing/images/tools-store-1280x800.png`
```
「pdf」「税込」「qr」「和暦」のように、やりたいことを入れると、そのためのページがすぐ出る道具箱です。

ログイン不要、広告の追跡なし。お気に入りは端末の中に保存します。

https://bubbleman3333.github.io/bosai_site/tools/
```

### tools-4 【旬: 通年】
🖼 なし（テキストのみ）
```
自分用に作っていた小さなツールを、ひとつの入口にまとめて公開しました。

・請求書キット
・お金の計算
・日付の計算
・画像の圧縮
・PDF の結合
・QR コード

「これ欲しかった」があれば教えてください。

https://bubbleman3333.github.io/bosai_site/tools/
```

### tools-5 【旬: 通年】
🖼 `marketing/images/hikidashi-ogp-1200x630.png`
```
ブラウザのツールに加えて、パソコン用のアプリも 3 つあります。

・コピー履歴と定型文（Hikidashi）
・スクショの自動整理（Shotdana）
・小窓の集中タイマー（Komado）

Windows・Mac・Linux 対応。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

---

## 記事サイト（guide）

> 記事は「役に立つ情報」なので、ツールの宣伝より拡散されやすい枠です。記事の中から各ツールに誘導されます。画像は記事ごとの OGP（`apps/guide/public/og/<slug>.png`）がカードに自動で出ます。

### guide-1 【旬: 12 月・年末年始】
🖼 なし（リンクカード）
```
「3 営業日後」って、年末年始をはさむといつ？

土日祝・年末年始の扱いと、営業日の数え方をまとめました。

https://bubbleman3333.github.io/bosai_site/guide/eigyoubi-kazoekata/
```

### guide-2 【旬: 1〜3 月・確定申告】
🖼 なし（リンクカード）
```
フリーランスの報酬の源泉徴収は 10.21%、100 万円を超える部分は 20.42%。

計算の仕方と、請求書への書き方を例つきでまとめました。

https://bubbleman3333.github.io/bosai_site/guide/gensen-choshu-keisan/
```

### guide-3 【旬: 12 月・忘年会、3〜4 月・歓送迎会】
🖼 なし（リンクカード）
```
飲み会の割り勘で端数が出たとき、どう決めるのがもめないか。

100 円単位、幹事負担、傾斜割り勘の決め方をまとめました。

https://bubbleman3333.github.io/bosai_site/guide/warikan-hasu-kimekata/
```

### guide-4 【旬: 3〜6 月・就活】
🖼 なし（リンクカード）
```
ES の「400 字以内」は何文字書けばいい？

8〜9 割が目安と言われる理由と、オーバーしたときの削り方をまとめました。

https://bubbleman3333.github.io/bosai_site/guide/es-mojisu-meyasu/
```

### guide-5 【旬: 通年】
🖼 なし（リンクカード）
```
消費税の計算、1 円ずれるのはなぜ？

切り捨て・四捨五入のどれが正しいか、税込から税抜を逆算するときの注意などを記事にまとめています。

https://bubbleman3333.github.io/bosai_site/guide/
```

ほかに季節で使いやすい記事: `wareki-seireki-hayamihyou`（1 月・4 月）、`ryokou-tatekae-seisan`（旅行シーズン）、`pdf-ketsugou-smartphone`（2〜3 月）、`gazou-200kb-ika`（3〜4 月）、`genkou-youshi-kazoekata`（7〜8 月）、`pomodoro-yarikata`（1 月・受験）、`screenshot-seiri-houhou`（12 月・大掃除）、`dosoku-kingen-eigo-harigami`（2〜3 月・9〜10 月）、`x-mojisu-kazoekata`（通年）。URL は `https://bubbleman3333.github.io/bosai_site/guide/<slug>/`。

---

## フリーランス取引書類キット（freelance-docs）

### freelance-1 【旬: 1〜3 月・確定申告前】
🖼 `marketing/images/freelance-docs-ogp-1200x630.png`
```
請求書・見積書・領収書を、ブラウザだけで作って PDF にできるツールを作りました。

インボイスの登録番号、源泉徴収の計算にも対応。登録不要で、入力内容は端末の外に送りません。

https://bubbleman3333.github.io/bosai_site/freelance-docs/
```

### freelance-2 【旬: 通年・月末】
🖼 `apps/freelance-docs/docs/desktop-editor.png`
```
月末の請求書づくり、見積書の内容をコピペし直していませんか。

見積書から「この内容で作る」を押すと、宛先と明細を引き継いだ請求書ができます。請求書から領収書も同じように。

https://bubbleman3333.github.io/bosai_site/freelance-docs/seikyusho/
```

### freelance-3 【旬: 通年】
🖼 `apps/freelance-docs/docs/mobile-editor.png`
```
報酬の源泉徴収、100 万円を超える部分は 20.42% になるのを毎回調べていました。

なので計算を組み込みました。税抜／税込の選択と内訳の表示つき。

※税務の助言ではありません。最終確認は必ずご自身で。

https://bubbleman3333.github.io/bosai_site/freelance-docs/gensen-keisan/
```

### freelance-4 【旬: フリーランス法関連の話題が出たとき】
🖼 `apps/freelance-docs/docs/desktop-home.png`
```
発注する側の人へ。フリーランスに仕事を頼むときの「取引条件明示書」のひな形も作れます。

業務委託契約書も、条項を選んで第◯条を組み立てる形式。

※法律上の助言ではありません。

https://bubbleman3333.github.io/bosai_site/freelance-docs/torihiki-joken-meijisho/
```

### freelance-5 【旬: 12 月・年末の締め】
🖼 `apps/freelance-docs/docs/desktop-stats.png`
```
年末に「今年いくら請求したっけ」を数えるのが大変だったので、書類の一覧と集計の画面をつけました。

データはこのブラウザの中だけ。バックアップの保存もできます。

https://bubbleman3333.github.io/bosai_site/freelance-docs/
```

---

## Sanyo（お金の計算）

### sanyo-1 【旬: 通年】
🖼 `marketing/images/sanyo-ogp-1200x630.png`
```
税込⇔税抜、8% と 10% の混在、割引、給与の手取り、ローン返済、積立、時給換算、割り勘。

お金の計算をひとつのページにまとめました。入力した金額は外部に送りません。

https://bubbleman3333.github.io/bosai_site/sanyo/
```

### sanyo-2 【旬: 6 月・12 月のボーナス、1 月】
🖼 `apps/sanyo/docs/desktop-tedori.png`
```
年収から手取りがいくらになるか、ざっくり知りたいときに。

社会保険料・所得税・住民税の目安を出して内訳も見られます。

※目安の計算です。正確な額は給与明細や自治体の通知で確認を。

https://bubbleman3333.github.io/bosai_site/sanyo/tedori/
```

### sanyo-3 【旬: 2〜3 月・確定申告、インボイス】
🖼 `apps/sanyo/docs/desktop-invoice.png`
```
8% と 10% が混ざったレシートや請求書の消費税、端数処理で 1 円ずれて悩んだことはありませんか。

税率ごとに合計してから端数処理する、インボイスの計算に対応しています。

https://bubbleman3333.github.io/bosai_site/sanyo/invoice/
```

### sanyo-4 【旬: 3〜4 月・住宅購入】
🖼 `apps/sanyo/docs/desktop-loan.png`
```
住宅ローンの返済表、繰上げ返済で利息がどれだけ減るか、年収からいくら借りられるか。

不動産屋さんに行く前に、自分で数字を見ておくと安心です。

https://bubbleman3333.github.io/bosai_site/sanyo/loan/
```

### sanyo-5 【旬: 11〜12 月・セール】
🖼 `apps/sanyo/docs/mobile-shohizei.png`
```
「30% オフからさらに 10% オフ」は 40% オフではありません。

割引の重ねがけ、ポイント還元、元値の逆算、グラム単価の比較も。セールの買い物前にどうぞ。

https://bubbleman3333.github.io/bosai_site/sanyo/waribiki/
```

---

## Hizuke（日付の計算）

### hizuke-1 【旬: 12〜1 月・年末年始】
🖼 `marketing/images/hizuke-ogp-1200x630.png`
```
年末年始の休みをはさむ「◯営業日後」、毎年手で数えていませんか。

土日祝と会社の休みを除いて計算できます。年末年始の休みも登録可。

https://bubbleman3333.github.io/bosai_site/hizuke/eigyoubi/
```

### hizuke-2 【旬: 1 月・新年】
🖼 `apps/hizuke/docs/desktop-shukujitsu.png`
```
来年の祝日と連休をカレンダーでまとめて確認。

振替休日も入っていて、カレンダーアプリに取り込める .ics でも保存できます。

https://bubbleman3333.github.io/bosai_site/hizuke/shukujitsu/
```

### hizuke-3 【旬: 通年・書類作成時】
🖼 `apps/hizuke/docs/desktop-nenrei.png`
```
書類に「令和◯年」と書くとき、西暦から毎回計算していませんか。

和暦⇔西暦、年齢、干支、学年（早生まれ）をまとめて出せます。年齢早見表・和暦早見表も。

https://bubbleman3333.github.io/bosai_site/hizuke/wareki/
```

### hizuke-4 【旬: 通年】
🖼 `apps/hizuke/docs/desktop-kigen.png`
```
「受け取ってから 14 日以内」「3 か月後の月末」みたいな期限を、日付で出してくれる計算機です。

支払期日や申請の締め切りの確認に。

https://bubbleman3333.github.io/bosai_site/hizuke/kigen/
```

### hizuke-5 【旬: 3 月・入学準備】
🖼 `apps/hizuke/docs/mobile-nenrei.png`
```
子どもの入学・卒業の年、早生まれだとどうなる？を早見表にしました。

生年月日を入れると、小学校から大学までの入学・卒業の年度がわかります。

https://bubbleman3333.github.io/bosai_site/hizuke/gakunen/
```

---

## Mojikazoe（文字数カウント）

### mojikazoe-1 【旬: 3〜6 月・就活】
🖼 `marketing/images/mojikazoe-ogp-1200x630.png`
```
ES の「400 字以内」、あと何文字書けるかを見ながら書けます。

文字数・改行・空白の数え方を切り替えられて、ら抜き言葉や重複表現のチェックも。文章は外部に送りません。

https://bubbleman3333.github.io/bosai_site/mojikazoe/es-moji-count/
```

### mojikazoe-2 【旬: 7〜8 月・読書感想文】
🖼 `apps/mojikazoe/docs/desktop-genkou.png`
```
読書感想文「原稿用紙 3 枚以上」。

貼り付けるだけで、400 字詰めで何枚何行になるかがわかります。改行や句読点のぶら下げも考えて数えます。

https://bubbleman3333.github.io/bosai_site/mojikazoe/genkou-youshi/
```

### mojikazoe-3 【旬: 通年】
🖼 `apps/mojikazoe/docs/desktop-target.png`
```
X、Instagram、YouTube の概要欄、ブログのメタディスクリプション。

それぞれの上限に合わせて残り文字数を出す文字数カウンターです。

https://bubbleman3333.github.io/bosai_site/mojikazoe/
```

### mojikazoe-4 【旬: 1 月・卒論、レポート期】
🖼 `apps/mojikazoe/docs/desktop-check.png`
```
レポートを出す前に、ら抜き言葉、「です・ます」と「だ・である」の混在、長すぎる文をチェック。

ブラウザの中だけで動くので、提出前の文章を貼っても外に出ません。

https://bubbleman3333.github.io/bosai_site/mojikazoe/bunsho-check/
```

### mojikazoe-5 【旬: 通年】
🖼 なし
```
システムの入力欄の「全角 50 文字まで」「100 バイトまで」。

UTF-8 と Shift_JIS のバイト数を並べて数えられるページも作りました。

https://bubbleman3333.github.io/bosai_site/mojikazoe/byte-count/
```

---

## Chijimi（画像の圧縮・変換）

### chijimi-1 【旬: 3〜4 月・申請書類】
🖼 `marketing/images/chijimi-ogp-1200x630.png`
```
「画像は 200KB 以下でアップロードしてください」に困ったとき。

目標のサイズを入れると、収まるいちばん高い画質を自動で探します。画像は外部に送らず、ブラウザの中で処理します。

https://bubbleman3333.github.io/bosai_site/chijimi/200kb/
```

### chijimi-2 【旬: 通年】
🖼 `apps/chijimi/docs/desktop-compress.png`
```
iPhone の HEIC の写真が、パソコンや応募フォームで開けないときに。

JPG・PNG・WebP への変換、リサイズ、まとめて ZIP 保存まで、ブラウザだけでできます。

https://bubbleman3333.github.io/bosai_site/chijimi/heic-jpg/
```

### chijimi-3 【旬: 通年・SNS 投稿前】
🖼 `apps/chijimi/docs/desktop-dark-exif.png`
```
スマホの写真には撮影場所（GPS）が入っていることがあります。

ネットに上げる前に、位置情報などの EXIF をまとめて消せます。処理は端末の中だけ。

https://bubbleman3333.github.io/bosai_site/chijimi/exif-sakujo/
```

### chijimi-4 【旬: 3 月・大掃除・引っ越しでフリマ出品が増える時期】
🖼 `apps/chijimi/docs/desktop-mercari-crop.png`
```
フリマに出す写真を正方形に切り抜いて、軽くしてまとめて保存。

出品前のひと手間を短くするページです。※各フリマサービスとは関係のない非公式ツールです。

https://bubbleman3333.github.io/bosai_site/chijimi/mercari/
```

### chijimi-5 【旬: 通年】
🖼 `apps/chijimi/docs/mobile-compress.png`
```
ブログやサイトの画像を WebP にして軽くしたい人向け。

何枚でもドロップして、サイズ・画質・ファイル名のルールを決めて一括変換。アップロード不要なので待ち時間もありません。

https://bubbleman3333.github.io/bosai_site/chijimi/webp/
```

---

## Qrin（QR コード）

### qrin-1 【旬: 通年】
🖼 `marketing/images/qrin-ogp-1200x630.png`
```
URL・Wi-Fi・名刺・LINE・地図の QR コードを作れて、色・形・ロゴ・枠もデザインできます。

PNG・SVG・印刷用 PDF で保存。登録不要、入力内容は外部に送りません。

https://bubbleman3333.github.io/bosai_site/qrin/
```

### qrin-2 【旬: 年末年始の帰省・来客】
🖼 `apps/qrin/docs/mobile-create.png`
```
来客に Wi-Fi のパスワードを口で伝えるのをやめました。

Wi-Fi の QR コードを作って印刷しておけば、カメラで読むだけでつながります。

https://bubbleman3333.github.io/bosai_site/qrin/wifi/
```

### qrin-3 【旬: 学園祭・イベント前（10〜11 月、4 月）】
🖼 `apps/qrin/docs/desktop-batch.png`
```
展示やイベントで QR コードを何十枚も作るとき、1 枚ずつ作っていませんか。

CSV や Excel の表を貼ると、まとめて作って ZIP で保存できます。

https://bubbleman3333.github.io/bosai_site/qrin/ikkatsu/
```

### qrin-4 【旬: 通年】
🖼 `apps/qrin/docs/desktop-read.png`
```
パソコンの画面に出ている QR コード、スマホを出さずに読みたいとき。

スクショを貼り付けるか、画像をドロップすると中身を表示します。怪しい URL には注意の表示も。

https://bubbleman3333.github.io/bosai_site/qrin/yomitori/
```

### qrin-5 【旬: 3〜4 月・新しい名刺】
🖼 `apps/qrin/docs/desktop-dark.png`
```
名刺に連絡先の QR コード（vCard）を入れておくと、読むだけで電話帳に登録してもらえます。

ロゴ入り・色つきも作れます。

https://bubbleman3333.github.io/bosai_site/qrin/meishi/
```

---

## Tojiru（PDF）

### tojiru-1 【旬: 通年】
🖼 `marketing/images/tojiru-ogp-1200x630.png`
```
PDF の結合・分割・ページの削除・回転・並べ替えを、ブラウザだけで。

ファイルはアップロードしないので、契約書や明細書のような見せたくない PDF でも使えます。

https://bubbleman3333.github.io/bosai_site/tojiru/
```

### tojiru-2 【旬: 2〜3 月・確定申告の書類】
🖼 `apps/tojiru/docs/desktop-merge.png`
```
確定申告や申請で「1 つの PDF にまとめて提出」と言われたら。

ドロップしてサムネイルを見ながら並べ替え、結合して保存するだけです。

https://bubbleman3333.github.io/bosai_site/tojiru/ketsugou/
```

### tojiru-3 【旬: 通年】
🖼 `apps/tojiru/docs/desktop-split.png`
```
100 ページの PDF から必要な 3 ページだけ送りたいとき。

「1-3, 10」のように範囲を書くか、サムネイルで選んで抜き出せます。分割して ZIP で保存も。

https://bubbleman3333.github.io/bosai_site/tojiru/bunkatsu/
```

### tojiru-4 【旬: 4 月・新年度】
🖼 `apps/tojiru/docs/mobile-merge.png`
```
スマホで撮った書類の写真を PDF にまとめたいとき。

画像を並べて、用紙サイズと余白を選んで PDF に。逆に PDF のページを画像にする変換もあります。

https://bubbleman3333.github.io/bosai_site/tojiru/gazou-pdf/
```

### tojiru-5 【旬: 通年】
🖼 `apps/tojiru/docs/desktop-dark-stamp.png`
```
配布資料の PDF にページ番号や「社外秘」の透かしを入れる機能もつけました。

メール添付で重すぎるときの軽量化も。全部ブラウザの中で処理します。

https://bubbleman3333.github.io/bosai_site/tojiru/
```

---

## Tatekae（立替の精算）

### tatekae-1 【旬: 12 月・忘年会、年末旅行】
🖼 `marketing/images/tatekae-ogp-1200x630.png`
```
旅行の精算、「A さんが B さんに…」と考えるのが面倒なので作りました。

誰がいくら立て替えたかを入れると、誰が誰にいくら払えば終わるかを、送金の回数が最少になるように出します。

https://bubbleman3333.github.io/bosai_site/tatekae/
```

### tatekae-2 【旬: 2〜3 月・卒業旅行】
🖼 `apps/tatekae/docs/screenshot-settle.png`
```
卒業旅行の幹事さんへ。

アプリのインストールもログインもなし。精算結果は URL で LINE に送れて、受け取った人もそのまま開けます。

https://bubbleman3333.github.io/bosai_site/tatekae/
```

### tatekae-3 【旬: 通年・同居】
🖼 `apps/tatekae/docs/screenshot-stats.png`
```
同棲・ルームシェアの生活費、どっちがどれだけ払ったか曖昧になりがち。

家賃や光熱費の「毎月の立替」を登録しておけば、月ごとに精算できます。比率指定（6:4 など）にも対応。

https://bubbleman3333.github.io/bosai_site/tatekae/
```

### tatekae-4 【旬: 7〜8 月・海外旅行】
🖼 `apps/tatekae/docs/screenshot-expense.png`
```
海外旅行で円とドルとウォンが混ざった立替も、レートを入れれば精算通貨にまとめて計算します。

1 人あたり 10 円単位にそろえて、端数を誰が持つかも選べます。

https://bubbleman3333.github.io/bosai_site/tatekae/
```

### tatekae-5 【旬: 12 月・3〜4 月・飲み会】
🖼 `apps/tatekae/docs/screenshot-top.png`
```
飲み会の二次会だけ参加した人がいる、先輩は多めに払う…みたいな割り方も、立替ごとに「対象の人」と「割り方」を選べます。

結果はレシート風の画像でも保存できます。

https://bubbleman3333.github.io/bosai_site/tatekae/
```

---

## 多言語掲示物メーカー（inbound-signs）

### inbound-1 【旬: 2〜3 月・桜シーズン前】
🖼 `marketing/images/inbound-signs-ogp-1200x630.png`
```
お店や宿の「土足厳禁」「現金のみ」「撮影禁止」の貼り紙を、7 言語で作れるツールです。

英語・中国語（簡体・繁体）・韓国語・タイ語・ベトナム語。A4 で印刷するだけ。

https://bubbleman3333.github.io/bosai_site/inbound-signs/
```

### inbound-2 【旬: 通年】
🖼 `marketing/images/inbound-signs-store-1280x800.png`
```
飲食店の方へ。アレルゲン（特定原材料）を多言語で表示したメニューを作れます。

QR コードもつけられるので、スマホで詳しく見てもらうこともできます。

https://bubbleman3333.github.io/bosai_site/inbound-signs/
```

### inbound-3 【旬: 6〜7 月・夏の繁忙期前】
🖼 なし
```
機械翻訳だと不安な貼り紙の文言を、定型文の辞書から選ぶ方式にしました。

「先に食券をお買い求めください」「関係者以外立入禁止」など、よく使う文をそのまま多言語で。

https://bubbleman3333.github.io/bosai_site/inbound-signs/
```

### inbound-4 【旬: 9〜10 月・紅葉シーズン前】
🖼 `marketing/images/inbound-signs-ogp-1200x630.png`
```
訪日のお客さんが増える前に、入口と会計の貼り紙だけでも多言語にしておくと、説明の手間がかなり減ります。

無料・登録不要。

https://bubbleman3333.github.io/bosai_site/inbound-signs/
```

### inbound-5 【旬: 通年】
🖼 なし
```
商店街や観光協会で貼り紙をそろえたい方へ。

A4・A5 で、用紙設定が同じものはまとめて印刷できます。7 言語の貼り紙とアレルゲン表示のメニューを無料で。

https://bubbleman3333.github.io/bosai_site/inbound-signs/
```

---

## 推し活いきもの診断（shindan）

### shindan-1 【旬: 通年】
🖼 `marketing/images/shindan-ogp-1200x630.png`
```
あなたの推し方、いきものに例えると？

12 問・約 1 分で、全 12 タイプから判定する診断を作りました。通う・叫ぶ・掘る・積む、あなたはどの成分が多い？

https://bubbleman3333.github.io/bosai_site/shindan/

#推し活いきもの診断
```

### shindan-2 【旬: 12 月・年末の振り返り】
🖼 `apps/shindan/public/og/go-dig.png`
```
今年の推し活をふり返りながら、推し方タイプ診断はいかがですか。

全 12 種のいきもの図鑑もあります。友だちとの相性診断も。

https://bubbleman3333.github.io/bosai_site/shindan/types/

#推し活いきもの診断
```

### shindan-3 【旬: 通年】
🖼 `apps/shindan/public/og/default.png`
```
現場に通うタイプ？グッズを積むタイプ？沼を掘るタイプ？

推し方の「配合」から、あなたに近いいきものを出します。結果は画像でシェアできます。

https://bubbleman3333.github.io/bosai_site/shindan/

#推し活いきもの診断
```

### shindan-4 【旬: 大型ライブ・イベントの前後】
🖼 `apps/shindan/public/og/say-go.png`
```
同じ推しを持つ友だちと、推し方タイプの相性を見てみよう。

タイプどうしの組み合わせで、相性のいいところを出します。

https://bubbleman3333.github.io/bosai_site/shindan/
```

### shindan-5 【旬: 通年・海外ファン向け】
🖼 `apps/shindan/public/og/default.png`
```
英語版もあります。海外の推し仲間にもどうぞ。

Fandom Critter Quiz — 12 questions, about a minute, 12 critter types.

https://bubbleman3333.github.io/bosai_site/shindan/en/
```

---

## Hikidashi（クリップボード履歴と定型文・デスクトップ）

### hikidashi-1 【旬: 通年】
🖼 `marketing/images/hikidashi-ogp-1200x630.png`
```
さっきコピーした文字、もう一回コピーしに戻っていませんか。

Ctrl+Shift+V で過去のコピー履歴（文字・画像）を開いて、選んで Enter でそのまま貼れるアプリです。Windows・Mac・Linux。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### hikidashi-2 【旬: 4 月・新生活】
🖼 `apps/hikidashi/docs/screenshot-templates-list.png`
```
メールの挨拶や日報のひな形を「定型文」として登録しておけます。

{日付} {連番} のような変数入りなので、貼るたびに今日の日付が入ります。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### hikidashi-3 【旬: 通年】
🖼 `apps/hikidashi/docs/screenshot-transform.png`
```
コピーした文字を、全角⇔半角、大文字⇔小文字に変換してから貼ることもできます。

住所や電話番号を入力欄のルールに合わせるときに便利。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### hikidashi-4 【旬: 通年】
🖼 `apps/hikidashi/docs/screenshot-dark.png`
```
クリップボード履歴アプリで気になるのは「どこに保存されるか」。

Hikidashi は履歴をパソコンの中にだけ保存して、外部には送りません。ダークモードにも対応しています。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### hikidashi-5 【旬: 通年】
🖼 `marketing/images/hikidashi-store-1280x800-1.png`
```
Windows 標準のクリップボード履歴（Win+V）より、もう少し検索やピン留めがしたい人向けに作りました。

よく使う項目をピン留め、キーワードで検索、Enter で前のアプリに貼り付け。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

---

## Shotdana（スクショ棚・デスクトップ）

### shotdana-1 【旬: 12 月・大掃除】
🖼 `marketing/images/shotdana-ogp-1200x630.png`
```
デスクトップが「スクリーンショット 2026-…png」だらけ問題。

新しいスクショの文字を読み取って「2026-12-01_請求書の件.png」のような名前とタグをつけ、年/月のフォルダに整理するアプリを作りました。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### shotdana-2 【旬: 通年】
🖼 `apps/shotdana/docs/screenshot-search.png`
```
「あのエラーのスクショどこだっけ」を、画像の中の文字で検索できます。

文字の読み取り（OCR）はパソコンの中で動くので、画像は外に送りません。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### shotdana-3 【旬: 通年】
🖼 `apps/shotdana/docs/screenshot-history.png`
```
勝手にファイルを動かされるのが不安な人へ。

Shotdana の移動や名前の変更は、すべて履歴からワンクリックで元に戻せます。起動前からあった画像は、頼まない限り触りません。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### shotdana-4 【旬: 通年】
🖼 `apps/shotdana/docs/screenshot-shelf.png`
```
デザイナー、エンジニア、ブロガー、事務の人。スクショをよく撮る人ほど、名前のない画像が溜まります。

「請求書」「エラー」「会話」などのタグで棚のように並べて見られます。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### shotdana-5 【旬: 通年】
🖼 `apps/shotdana/docs/screenshot-guide.png`
```
初回のガイドで、スクショがたまっているフォルダを自動で探して候補に出します。

設定はほぼそのままで使い始められます。Windows・Mac・Linux 対応。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

---

## Komado（小窓の集中タイマー・デスクトップ）

### komado-1 【旬: 1 月・受験直前、通年】
🖼 `marketing/images/komado-ogp-1200x630.png`
```
画面の隅に小さな丸い窓を浮かべて、ポモドーロタイマー。

作業しながらでも残り時間が見えて、クリックで開始・一時停止。何に何分使ったかは自動で記録します。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### komado-2 【旬: 月末・請求前】
🖼 `apps/komado/docs/screenshot-stats.png`
```
時間で請求するフリーランスの人へ。

プロジェクトごとの作業時間を自動で集計。週・月のグラフで振り返れます。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### komado-3 【旬: 通年】
🖼 `apps/komado/docs/screenshot-break.png`
```
休憩中は雨音・カフェ・ホワイトノイズを流せます。

音はアプリの中で合成していて、音声ファイルも通信も使いません。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### komado-4 【旬: 4 月・新年度】
🖼 `apps/komado/docs/screenshot-mini.png`
```
タイマーのウィンドウが大きくて邪魔、という不満から作ったアプリです。

90〜300px の丸い小窓。透明度も変えられるので、動画や資料の上に置いても気になりません。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

### komado-5 【旬: 通年】
🖼 `apps/komado/docs/screenshot-tasks.png`
```
今日やることをタスクにして、タイマーを回すだけで「何にどれだけ」が残ります。

データはパソコンの中だけに保存。Windows・Mac・Linux。

https://bubbleman3333.github.io/bosai_site/tools/desktop/
```

---

## Tedori（フリマの手取り計算・Chrome 拡張）

> **Chrome ウェブストアで公開されてから**使ってください。公開前は「準備中」の告知（tedori-1）だけ。URL は公開後にストアの URL に差し替え。

### tedori-1 【公開前の予告】
🖼 `marketing/images/tedori-ogp-1200x630.png`
```
フリマに出品するとき、手数料と送料を引いて「結局いくら残るか」を毎回計算していませんか。

Chrome のツールバーから 1 クリックで手取りと利益率を出す拡張機能を準備中です。

※各フリマサービスとは関係のない非公式ツールです。
```

### tedori-2 【公開後】
🖼 `apps/chrome-ext/store/assets/screenshot-1.png`
```
フリマの手取り・利益計算を Chrome 拡張にしました。

販売価格・仕入れ値・送料を入れると、手数料を引いた手取り・利益・利益率がすぐ出ます。

※各フリマサービスとは関係のない非公式ツールです。

【ストアの URL】
```

### tedori-3 【公開後】
🖼 `apps/chrome-ext/store/assets/screenshot-3.png`
```
商品ページの「¥12,800」を選んで右クリック →「Tedori で手取りを計算」。

その金額が入った状態で開きます。値下げ前に、赤字にならないかの確認に。

【ストアの URL】
```

### tedori-4 【公開後】
🖼 `apps/chrome-ext/store/assets/screenshot-2.png`
```
利益がマイナスになる値付けは、赤で表示します。

送料のプリセットや料率は設定で変えられるので、料金が改定されても自分で直せます。

【ストアの URL】
```

### tedori-5 【公開後】
🖼 `apps/chrome-ext/store/assets/screenshot-5.png`
```
拡張機能の権限は「保存」と「右クリックメニュー」の 2 つだけ。

閲覧中のページを読んだり、外部に送信したりはしません。計算の履歴はブラウザの中に保存します。

【ストアの URL】
```
