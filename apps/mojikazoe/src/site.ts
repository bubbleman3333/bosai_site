/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。
 * DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
export const APP_NAME = 'Mojikazoe';
export const APP_NAME_JA = 'もじかぞえ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/mojikazoe/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Mojikazoe';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  /** サイト内のパス（'' はトップ、'x-moji-count/' など） */
  path: string;
  /** パンくず・リンクで使う短い名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

/** 全ページ共通で載せる FAQ（トップに載せる） */
const COMMON_FAQ: Faq[] = [
  {
    q: '入力した文章はどこかに送信されますか？',
    a: '送信されません。文字数のカウントや文章チェックはすべてお使いのブラウザの中で計算しています。下書きもブラウザ（localStorage）にだけ保存され、運営者のサーバーには届きません。',
  },
  {
    q: '文字数は何を「1 文字」として数えていますか？',
    a: '見た目の 1 文字を 1 として数えます。全角も半角も 1 文字、絵文字（👨‍👩‍👧 など）や国旗も 1 文字です。改行は「空白・改行を含む」では 1 文字、「空白・改行を除く」では数えません。',
  },
  {
    q: '空白や改行を含めるかどうかは、どちらで数えればいいですか？',
    a: '提出先の指示に従ってください。指示がない場合、レポートや ES では「空白・改行を除く」で数えるのが一般的です。目標文字数の判定にどちらを使うかは、目標の設定で切り替えられます。',
  },
  {
    q: '無料で使えますか？ 登録は必要ですか？',
    a: '無料で、登録やログインも不要です。下書きは無料版で 5 つまで保存できます。下書きの無制限保存や詳しいチェックができる Pro 版を準備中です。',
  },
  {
    q: 'スマホでも使えますか？',
    a: '使えます。iPhone・Android のブラウザで開くだけで、パソコンと同じ機能を使えます。文字の大きさやダークモードも切り替えられます。',
  },
  {
    q: 'Word のファイルを読み込めますか？',
    a: '.txt・.md などのテキストファイルと、Word の .docx ファイルを読み込めます。ファイルの中身も端末の中だけで読み取り、外部には送りません。',
  },
];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  title: '文字数カウント＆文章チェック｜Mojikazoe（もじかぞえ）無料・登録不要',
  description:
    '貼り付けるだけで文字数（空白・改行あり/なし）・バイト数・行数・原稿用紙の枚数をリアルタイムでカウント。X・Instagram・ES の上限チェック、ら抜き言葉や重複表現の文章チェック、全角半角の整形までできる無料ツール。入力した文章は外部に送信しません。',
  h1: '文字数カウント＆文章チェック',
  lead: '貼り付けるだけで、文字数・原稿用紙の枚数・SNS の残り文字数がすぐわかる。ら抜き言葉や長すぎる文もチェック。入力した文章は外部に送信しません。',
  sections: [
    {
      h: 'Mojikazoe でできること',
      body: [
        '文字数（空白・改行を含む／除く）、バイト数（UTF-8・Shift_JIS）、行数、段落数、単語数、原稿用紙（400 字詰め）の枚数、読む時間・話す時間の目安を、入力しながらリアルタイムで表示します。',
        '「800 字以内」「1,200〜1,600 字」などの目標を決めると、プログレスバーと色で「あと何字」「何字オーバー」かがひと目でわかります。X（旧Twitter）・Instagram・YouTube・メタディスクリプション・ES など、媒体ごとの上限もワンタップで切り替えられます。',
        '文章チェックでは、一文が長すぎる箇所、同じ文末の連続、「の」の連続、重複表現、ら抜き言葉、文体（です・ます／だ・である）の混在、全角・半角の混在、連続した空白などを本文の上でハイライトし、理由と直し方を表示します。',
      ],
    },
  ],
  steps: ['文章を入力するか、貼り付ける（ファイルの読み込みも可）', '文字数・原稿用紙の枚数・残り文字数を確認する', '「チェック」で気になる箇所を確認して直す', '「整形」で全角半角や改行をそろえ、コピーして提出先へ'],
  faq: COMMON_FAQ,
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'x',
    path: 'x-moji-count/',
    name: 'X（旧Twitter）の文字数カウント',
    title: 'X（旧Twitter）文字数カウント｜全角140字・半角280字の残りを表示',
    description:
      'X（旧Twitter）のポストの文字数を、公式と同じ重み付け（日本語は 2・英数字は 1、URL は 23）で数えて残り文字数を表示。全角 140 字・半角 280 字の上限をオーバーしていないか、投稿前にすぐ確認できます。',
    h1: 'X（旧Twitter）の文字数カウント',
    lead: '日本語は 1 字＝2、英数字は 1 字＝1、URL は 23 として数える X の数え方で、あと何文字書けるかをリアルタイムで表示します。',
    sections: [
      {
        h: 'X の文字数の数え方',
        body: [
          'X（旧Twitter）の上限は「280」です。ひらがな・カタカナ・漢字・全角記号・絵文字は 1 文字で 2 として数えるため、日本語だけなら 140 文字、英数字だけなら 280 文字まで投稿できます。',
          'URL は長さに関係なく 1 つ 23（全角 11.5 字分）として数えます。改行と半角スペースは 1、全角スペースは 2 です。',
          'このページでは X の数え方で数えた値と、全角に換算した文字数の両方を表示します。有料プランの長文ポストは、この上限とは別の扱いです。',
        ],
      },
    ],
    steps: ['ポストの文章を入力する', '「残り」の数字と色で上限までの余裕を確認する', '超えた場合は赤く表示されるので、言い回しを短くする', '「コピー」で X に貼り付ける'],
    faq: [
      { q: 'X は何文字まで投稿できますか？', a: '無料のアカウントでは、全角（日本語）で 140 文字、半角英数字で 280 文字までです。全角と半角が混ざる場合は、全角 1 字を 2、半角 1 字を 1 として合計 280 までです。' },
      { q: 'URL は何文字として数えられますか？', a: 'URL は長さに関係なく 23 として数えます。全角に換算すると 11.5 文字分です。短縮 URL にしても数え方は同じです。' },
      { q: '絵文字は何文字になりますか？', a: '絵文字は 1 つで 2（全角 1 文字分）です。肌の色の違いや家族の絵文字のように複数の絵文字を組み合わせたものも 2 として数えます。' },
      { q: '改行は文字数に入りますか？', a: '入ります。改行 1 つで 1（半角 1 文字分）として数えます。' },
    ],
    priority: '0.8',
  },
  {
    id: 'genkou',
    path: 'genkou-youshi/',
    name: '原稿用紙の枚数換算',
    title: '原稿用紙 換算ツール｜400字詰めで何枚・何行かを禁則つきで計算',
    description:
      '文章が 400 字詰め原稿用紙で何枚・何行になるかを計算。段落ごとの改行、句読点のぶら下げ（行頭禁則）、段落の頭の 1 字下げも考えて換算し、マス目のプレビューも表示します。作文・小論文・読書感想文に。',
    h1: '原稿用紙の枚数換算（400 字詰め）',
    lead: '文字数を 400 で割るだけでは合わない「原稿用紙で何枚か」を、改行や句読点のルールも考えて計算。マス目に書いたときの見た目もプレビューできます。',
    sections: [
      {
        h: '文字数と原稿用紙の枚数がずれる理由',
        body: [
          '原稿用紙では、段落が変わるたびに新しい行から書きます。そのため行の途中で改行すると残りのマスは空白になり、同じ文字数でも使う行数が増えます。段落の頭を 1 字下げる場合も 1 マス使います。',
          'また、句読点（、。）や閉じかっこ（」）が行の最初に来るときは、前の行の最後のマスに一緒に書く（ぶら下げる）のが一般的です。このツールはこうしたルールをふまえて、実際に書いたときの行数と枚数を近似します。',
        ],
      },
      {
        h: '設定できること',
        body: ['「段落の頭を 1 字下げ」のオン・オフ、半角の英数字を 2 字で 1 マスにするかどうか、マス目の数（20×20 の 400 字詰めのほか、20×10 の 200 字詰め）を切り替えられます。'],
      },
    ],
    steps: ['作文・小論文を入力する', '「原稿用紙」タブで枚数と行数を確認する', '必要なら「段落の頭を 1 字下げ」をオンにする', 'マス目のプレビューで行末・行頭の見た目を確かめる'],
    faq: [
      { q: '「原稿用紙 3 枚以上」は何文字書けばいいですか？', a: '400 字詰めなら 3 枚目に入っていることが条件なので、少なくとも 801 字分（2 枚と 1 行）以上が必要です。改行が多いと行数が増えるので、このツールで実際の行数を確認するのが確実です。' },
      { q: '句読点が行の最初に来たらどうしますか？', a: '前の行の最後のマスに、文字と一緒に書き入れます（ぶら下げ）。このツールの換算とプレビューもこのルールで計算しています。' },
      { q: '段落の頭は 1 字下げるべきですか？', a: '作文や小論文では、段落の書き始めを 1 マス空けるのが基本です。会話文のかぎかっこ（「）から始まる段落は下げないことが多いため、このツールでもかぎかっこで始まる段落は下げません。' },
      { q: '数字や英語はどう書きますか？', a: '横書きでは半角の数字やアルファベットを 1 マスに 2 字入れるのが一般的です。設定で 1 マスに 1 字にも変えられます。' },
    ],
    priority: '0.8',
  },
  {
    id: 'es',
    path: 'es-moji-count/',
    name: 'ES・志望動機の文字数カウント',
    title: 'ES（エントリーシート）文字数カウント｜400字の9割チェック付き',
    description:
      'エントリーシート・志望動機・自己 PR の文字数を数えて、指定字数（200・300・400・600・800 字）の 9 割以上・上限以内かを色で表示。文体の混在や長すぎる文、ら抜き言葉もチェックできる就活生向けの無料ツールです。',
    h1: 'ES・志望動機の文字数カウント',
    lead: '「400 字以内」の ES なら 360 字以上が目安。指定字数に対して足りているか・超えていないかを色とバーで表示し、敬語や文体のミスもチェックします。',
    sections: [
      {
        h: 'ES は「指定字数の 9 割以上」が目安',
        body: [
          'エントリーシートの「〇〇字以内」は、上限を守るのはもちろん、9 割以上を埋めるのが一般的な目安と言われます。字数が少なすぎると、意欲が低い印象を与えることがあるためです。',
          'このページでは 400 字以内を初期設定にしています。目標の設定から 200 字・300 字・600 字・800 字や、自由な字数に変えられます。',
        ],
      },
      {
        h: '提出前にチェックしたいポイント',
        body: [
          'ES は「です・ます」で統一するのが基本です。「文体の混在」のチェックで、「〜だ。」「〜である。」が混ざっていないか確認できます。',
          '「拝見させていただく」のような二重敬語、「見れる」のようなら抜き言葉、一文が長すぎる箇所もハイライトします。',
        ],
      },
    ],
    steps: ['設問の字数（例: 400 字以内）を目標に設定する', '下書きを入力する（複数の設問は下書きを分けて保存）', 'バーが緑（9 割以上・上限以内）になるまで調整する', 'チェックで文体の混在やら抜き言葉を直してコピーする'],
    faq: [
      { q: 'ES の文字数に句読点やかっこは含まれますか？', a: '含まれます。句読点・かぎかっこ・記号も 1 文字として数えるのが一般的です。空白や改行を含めるかは企業の指示に従い、指示がなければ含めない数え方で確認すると安心です。' },
      { q: '「400 字以内」なら何字書けばいいですか？', a: '9 割の 360 字以上が目安です。このツールは 360 字に届かないと黄色、360〜400 字で緑、400 字を超えると赤で表示します。' },
      { q: 'Web の ES で改行は 1 文字になりますか？', a: 'フォームによって異なります。改行も 1 文字として数えるフォームが多いので、「空白・改行を含む」の数え方でも上限を超えていないか確認しましょう。' },
      { q: '複数の設問をまとめて管理できますか？', a: '下書きを最大 5 つまで保存して切り替えられます（Pro 版では無制限を予定）。設問ごとに下書きを分けると便利です。' },
    ],
    priority: '0.8',
  },
  {
    id: 'report',
    path: 'report-moji-count/',
    name: 'レポート・小論文の文字数カウント',
    title: 'レポート・小論文の文字数カウント｜文体の混在や長い文もチェック',
    description:
      '大学のレポート・小論文・読書感想文の文字数を数えて、「2,000 字程度」「1,600〜2,000 字」などの指定に合っているかを表示。だ・である調とです・ます調の混在、長すぎる文、重複表現、読点の多い文をチェックできます。',
    h1: 'レポート・小論文の文字数カウント',
    lead: '指定字数に収まっているかを確かめながら、「だ・である」と「です・ます」の混在や、一文が長すぎる箇所をチェック。原稿用紙の枚数も同時にわかります。',
    sections: [
      {
        h: 'レポートでよくある指定と目安',
        body: [
          '「2,000 字程度」は前後 1 割（1,800〜2,200 字）、「2,000 字以内」は 9 割以上（1,800〜2,000 字）、「1,600〜2,000 字」は範囲内が目安です。目標の設定でそれぞれの書き方を選べます。',
          'このページでは 1,600〜2,000 字を初期設定にしています。',
        ],
      },
      {
        h: '読みやすいレポートにするためのチェック',
        body: [
          'レポート・小論文は「だ・である」調にそろえるのが基本です。一文はおおむね 60〜80 字以内にすると読みやすくなります。チェックの「長すぎる文」の上限は 60・80・100・120 字から選べます。',
          '「まず最初に」「約 10 分程度」のような重複表現や、同じ文末の連続も指摘します。',
        ],
      },
    ],
    steps: ['課題の指定字数を目標に設定する', '本文を書く・貼り付ける', '「チェック」で文体の混在や長い文を確認する', '「分析」で同じ言葉を使いすぎていないか確かめる'],
    faq: [
      { q: 'レポートの文字数にタイトルや参考文献は含まれますか？', a: '多くの場合、本文だけを数えます。指示がはっきりしないときは担当の先生に確認しましょう。このツールではタイトルや参考文献を別の下書きに分けて数えると便利です。' },
      { q: '「2,000 字程度」とは何字から何字までですか？', a: '一般的には前後 1 割、1,800〜2,200 字が目安とされます。このツールの「程度（±10%）」はこの範囲で判定します。' },
      { q: 'だ・である調とです・ます調はどちらで書くべきですか？', a: 'レポートや論文は「だ・である」調が一般的です。どちらにしても、1 つの文章の中で混ぜないことが大切です。' },
      { q: '一文は何文字くらいが読みやすいですか？', a: 'おおむね 40〜60 字、長くても 80 字程度までが読みやすいとされます。チェックで上限を超える文をハイライトできます。' },
    ],
    priority: '0.8',
  },
  {
    id: 'instagram',
    path: 'instagram-moji-count/',
    name: 'Instagram の文字数カウント',
    title: 'Instagram 文字数カウント｜キャプション2,200字・プロフィール150字',
    description:
      'Instagram のキャプション（2,200 字）・プロフィール文（150 字）の残り文字数と、ハッシュタグの数（30 個まで）を表示。フィードで最初に見える冒頭の長さも確認できます。入力内容は外部に送信しません。',
    h1: 'Instagram の文字数カウント',
    lead: 'キャプションは 2,200 字、プロフィールは 150 字、ハッシュタグは 30 個まで。投稿前に残りの文字数とハッシュタグの数を確認できます。',
    sections: [
      {
        h: 'Instagram の上限',
        body: [
          'キャプション（投稿の本文）は 2,200 文字まで、ハッシュタグは 30 個までです。プロフィールの自己紹介文は 150 文字までです。',
          'フィードでは、キャプションの冒頭 2 行ほど（約 125 字）だけが表示され、続きは「続きを読む」で開きます。伝えたいことは冒頭に書くのがおすすめです。',
        ],
      },
    ],
    steps: ['キャプションを入力する', '「媒体」で Instagram キャプション／プロフィール文を選ぶ', '残り文字数とハッシュタグの数を確認する', '「コピー」して Instagram に貼り付ける'],
    faq: [
      { q: 'Instagram のキャプションは何文字までですか？', a: '2,200 文字までです。絵文字も 1 文字、改行も 1 文字として数えます（このツールの「媒体」で Instagram キャプションを選ぶと同じ数え方で表示します）。' },
      { q: 'ハッシュタグは何個まで付けられますか？', a: '1 つの投稿に 30 個までです。このツールは「#」または「＃」で始まる語をハッシュタグとして数えます。' },
      { q: 'プロフィール文は何文字までですか？', a: '150 文字までです。改行も 1 文字として数えます。' },
    ],
    priority: '0.7',
  },
  {
    id: 'youtube',
    path: 'youtube-moji-count/',
    name: 'YouTube タイトル・説明欄の文字数',
    title: 'YouTube タイトル・説明欄の文字数カウント｜100字・5,000字の上限',
    description:
      'YouTube の動画タイトル（100 字）と説明欄（5,000 字）の残り文字数をリアルタイムで表示。検索結果やおすすめで見えやすい長さの目安もわかります。',
    h1: 'YouTube タイトル・説明欄の文字数カウント',
    lead: 'タイトルは 100 字、説明欄は 5,000 字まで。検索結果で省略されにくい長さの目安とあわせて確認できます。',
    sections: [
      {
        h: 'YouTube の上限と見え方',
        body: [
          '動画のタイトルは 100 文字まで、説明欄は 5,000 文字までです。ただし検索結果やおすすめ欄では、タイトルの前半 30〜40 字ほどしか表示されないことがあります。大事な言葉はタイトルの前半に入れましょう。',
          '説明欄は「もっと見る」を押す前に冒頭の 100 字ほどが表示されます。動画の内容が伝わる 1〜2 文を最初に置くのがおすすめです。',
        ],
      },
    ],
    steps: ['タイトルや説明文を入力する', '「媒体」で YouTube タイトル／説明欄を選ぶ', '残り文字数を確認する', '「コピー」して YouTube Studio に貼り付ける'],
    faq: [
      { q: 'YouTube のタイトルは何文字までですか？', a: '100 文字までです。ただし表示される場所によっては 30〜40 字ほどで省略されます。' },
      { q: '説明欄は何文字までですか？', a: '5,000 文字までです。タイムスタンプやリンクも文字数に含まれます。' },
      { q: '絵文字は使えますか？', a: '使えます。このツールでは絵文字も 1 文字として数えます。' },
    ],
    priority: '0.7',
  },
  {
    id: 'meta',
    path: 'meta-description/',
    name: 'SEO タイトル・メタディスクリプションの文字数',
    title: 'メタディスクリプション文字数チェック｜SEOタイトルの長さの目安も',
    description:
      'ブログや Web ページのメタディスクリプション（目安 80〜120 字）と SEO タイトル（目安 30〜35 字）の文字数をチェック。検索結果で省略されにくい長さかどうかを色で表示します。',
    h1: 'SEO タイトル・メタディスクリプションの文字数チェック',
    lead: '検索結果に表示されるタイトルと説明文（メタディスクリプション）が長すぎないか、短すぎないかを確認できます。',
    sections: [
      {
        h: '長さの目安',
        body: [
          'メタディスクリプションは、PC の検索結果で 120 字前後まで、スマホでは 50〜70 字ほどで省略されることがあります。重要な内容は前半に入れ、全体は 80〜120 字を目安にするとよいでしょう。',
          'SEO タイトルは全角 30〜35 字ほどが省略されにくい長さの目安です。検索エンジンの表示は画面の幅で決まるため、文字数はあくまで目安です。',
        ],
      },
    ],
    steps: ['タイトルや説明文を入力する', '「媒体」でメタディスクリプション／SEO タイトルを選ぶ', '目安の範囲に入っているか確認する'],
    faq: [
      { q: 'メタディスクリプションは何文字がいいですか？', a: '80〜120 字ほどが目安です。スマホでは前半の 50〜70 字ほどしか表示されないことがあるため、要点を前半に書きましょう。' },
      { q: '文字数をオーバーするとどうなりますか？', a: '検索結果で「…」と省略されます。順位が下がるわけではありませんが、伝えたいことが表示されない可能性があります。' },
      { q: 'メタディスクリプションは必ず表示されますか？', a: '検索エンジンが検索語に合わせて本文から抜き出した文を表示することもあり、必ず表示されるとは限りません。' },
    ],
    priority: '0.7',
  },
  {
    id: 'check',
    path: 'bunsho-check/',
    name: '文章チェック（ら抜き・重複表現）',
    title: '文章チェックツール｜ら抜き言葉・重複表現・文末の連続を無料で校正',
    description:
      '文章を貼り付けるだけで、ら抜き言葉・重複表現（まず最初に など）・同じ文末の連続・「の」の連続・長すぎる文・文体の混在・全角半角の混在・括弧の閉じ忘れをハイライト。理由と直し方も表示する無料の校正ツールです。',
    h1: '文章チェック（ら抜き言葉・重複表現・文末の連続）',
    lead: '気になる箇所を本文の上でハイライトし、なぜ直したほうがいいのか、どう直せばいいのかを短く説明します。',
    sections: [
      {
        h: 'チェックできる項目',
        body: [
          '長すぎる文／同じ文末の連続（〜です。〜です。〜です。）／「の」の連続／重複表現（まず最初に・頭痛が痛い・違和感を感じる など）／ら抜き言葉（見れる・来れる・食べれる など）／二重敬語（拝見させていただく など）／文体の混在（です・ます と だ・である）／全角・半角英数字の混在／半角カタカナ／句読点の混在／読点が多い文／連続した空白・行末の空白／括弧の閉じ忘れ。',
          'それぞれの項目はオン・オフでき、一文の長さの上限も変えられます。指摘をクリックすると、本文の該当箇所が選択されます。',
        ],
      },
      {
        h: '注意',
        body: ['機械的に見つけやすいものに絞った簡易チェックです。文脈によっては問題のない表現も指摘することがあります。最終的な判断はご自身で行ってください。'],
      },
    ],
    steps: ['文章を入力するか貼り付ける', '「チェック」タブで指摘の一覧を見る', '指摘をクリックして本文の該当箇所に移動し、直す', '直すと指摘は自動で消える'],
    faq: [
      { q: 'ら抜き言葉とは何ですか？', a: '「見られる」「来られる」のような可能の言い方から「ら」が抜けた「見れる」「来れる」などのことです。話し言葉では広く使われますが、レポートや ES などの改まった文章では避けるのが無難です。' },
      { q: '重複表現とは何ですか？', a: '「まず最初に」「頭痛が痛い」「違和感を感じる」のように、同じ意味の言葉を重ねた言い方です。どちらか一方にすると、すっきりした文章になります。' },
      { q: 'チェックした文章は保存されますか？', a: 'チェックはブラウザの中だけで行い、外部には送信しません。下書きとして保存する場合も、お使いの端末のブラウザにだけ保存されます。' },
      { q: 'どのくらいの長さの文章までチェックできますか？', a: '数万字程度まではそのままチェックできます。とても長い文章では、表示の更新が少し遅れることがあります。' },
    ],
    priority: '0.8',
  },
  {
    id: 'byte',
    path: 'byte-count/',
    name: 'バイト数カウント',
    title: 'バイト数カウント｜UTF-8・Shift_JIS のバイト数と全角半角の換算',
    description:
      '文章のバイト数を UTF-8 と Shift_JIS（全角 2・半角 1）で同時に表示。半角換算・全角換算の文字数もわかるので、システムの入力欄やデータベースの桁数の確認に使えます。',
    h1: 'バイト数カウント（UTF-8・Shift_JIS）',
    lead: '「全角 2 バイト・半角 1 バイト」の数え方（Shift_JIS 換算）と UTF-8 のバイト数を同時に表示します。',
    sections: [
      {
        h: 'バイト数の数え方',
        body: [
          'UTF-8 では、半角英数字は 1 バイト、ひらがな・カタカナ・漢字の多くは 3 バイト、絵文字は 4 バイトです。',
          'Shift_JIS では、半角英数字と半角カタカナは 1 バイト、全角文字は 2 バイトです。「全角 1 文字＝2 バイト」と指定されている入力欄は、この数え方が使われていることが多いです。このツールの Shift_JIS 換算は、Shift_JIS で表せない文字（絵文字など）も 2 バイトとして近似します。',
        ],
      },
    ],
    steps: ['文章を入力する', '「数える」タブでバイト数を確認する', '必要なら「整形」で全角・半角をそろえる'],
    faq: [
      { q: '全角は何バイトですか？', a: 'Shift_JIS では 2 バイト、UTF-8 では多くの日本語の文字が 3 バイトです。入力欄の仕様がどちらかを確認しましょう。' },
      { q: '改行は何バイトですか？', a: 'このツールでは改行を LF の 1 バイトとして数えます。Windows の改行（CRLF）は 2 バイトになります。' },
      { q: '半角換算とは何ですか？', a: '全角を 2、半角を 1 として数えた値です。「半角 60 文字（全角 30 文字）まで」のような入力欄の確認に使えます。' },
    ],
    priority: '0.6',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した文章は外部に送信されず、端末のブラウザ内にのみ保存されます。`, priority: '0.3' },
];

export function normalizeSiteUrl(url: string | undefined): string {
  const u = (url || DEFAULT_SITE_URL).trim();
  return u.endsWith('/') ? u : `${u}/`;
}

export function normalizeBase(base: string): string {
  if (base === '') return '/';
  let b = base.startsWith('/') ? base : `/${base}`;
  if (!b.endsWith('/')) b += '/';
  return b;
}

export function mailtoHref(email: string, subject: string): string {
  return email ? `mailto:${email}?subject=${encodeURIComponent(subject)}` : '';
}

export function sitemapXml(siteUrl: string, lastmod: string): string {
  const all = [...ALL_PAGES.map((p) => ({ path: p.path, priority: p.priority })), ...LEGAL_PAGES];
  const urls = all.map((p) => `  <url>\n    <loc>${siteUrl}${p.path}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${p.priority}</priority>\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(siteUrl: string, noindex: boolean): string {
  return noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n`;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** JSON を <script> に安全に埋めこむ */
const jsonLd = (obj: unknown) => JSON.stringify(obj).replace(/</g, '\\u003c');

/** <head> に入れるタグ（title・description・canonical・OGP・構造化データ） */
export function headHtml(o: { siteUrl: string; path: string; title: string; description: string; noindex: boolean; page?: Page }): string {
  const url = o.siteUrl + o.path;
  const og = `${o.siteUrl}og.png`;
  const tags = [
    `<title>${esc(o.title)}</title>`,
    `<meta name="description" content="${esc(o.description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    o.noindex ? '<meta name="robots" content="noindex,nofollow">' : '<meta name="robots" content="index,follow,max-image-preview:large">',
    `<meta property="og:type" content="${o.path ? 'article' : 'website'}">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:locale" content="ja_JP">`,
    `<meta property="og:title" content="${esc(o.title)}">`,
    `<meta property="og:description" content="${esc(o.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(og)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${SITE_NAME} 文字数カウント＆文章チェック">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ];
  const p = o.page;
  if (p) {
    const ld: unknown[] = [];
    if (p.id === 'top') {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: SITE_NAME,
        url: o.siteUrl,
        description: p.description,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Web ブラウザ（iOS・Android・PC）',
        inLanguage: 'ja',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
      });
    } else {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: o.siteUrl },
          { '@type': 'ListItem', position: 2, name: p.name, item: url },
        ],
      });
    }
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
    for (const x of ld) tags.push(`<script type="application/ld+json">${jsonLd(x)}</script>`);
  }
  return tags.join('\n    ');
}

/** ページ上部の見出し（静的 HTML） */
export function heroHtml(p: Page, base: string): string {
  const crumb =
    p.id === 'top'
      ? ''
      : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>`;
  return `${crumb}<h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p>`;
}

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
function seoBodyCore(p: Page, base: string): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '文字数カウント＆文章チェック（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力した文章は外部に送信しません</h2>
  <p>文字数のカウント・文章チェック・整形は、すべてお使いのブラウザの中で計算しています。入力した文章や読み込んだファイルが運営者のサーバーや第三者に送られることはありません。下書きはお使いの端末のブラウザ（localStorage）にだけ保存されます。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別のページ</h2>
  <ul>${links}</ul>
</nav>`;
}

/** 全ページ共通のフッター */
function footerCore(base: string, email: string, year: number): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return `<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`;
}

/** 法務ページの連絡先表記 */
export function contactHtml(email: string): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  return mail ? `<a href="${esc(mail)}">${esc(email)}</a>（件名「${MAIL_SUBJECT}」）` : CONTACT_PLACEHOLDER;
}

/** ページの HTML（テンプレートのプレースホルダーを埋める） */
export function renderPage(template: string, p: Page, o: { siteUrl: string; base: string; noindex: boolean; appsRoot?: string }): string {
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, `data-page="${p.id}"`);
}

/** 説明セクション＋ページ下部の「ほかの無料ツール」 */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  return `${seoBodyCore(p, base)}\n${otherToolsSectionHtml(appsRoot)}`;
}

/** 全ページ共通のフッター（先頭に「ほかの無料ツール」） */
export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  return withOtherTools(footerCore(base, email, year), appsRoot);
}
