/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
export const APP_NAME = 'Hiroba';
export const APP_NAME_JA = 'ひろば';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/hiroba/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Hiroba';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  path: string;
  /** パンくず・関連リンクでの名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 「作る」を押したときのテンプレート */
  tpl?: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const COMMON_FAQ: Faq[] = [
  {
    q: '無料で使えますか？ 登録やログインは必要ですか？',
    a: '無料で使えます。幹事も参加者も会員登録・ログイン・アプリのインストールは不要で、ブラウザでページを開くだけです。',
  },
  {
    q: '入力した内容はサーバーに送信されますか？',
    a: '送信されません。Hiroba はサーバーを持たない仕組みで、イベントの内容は共有 URL の「#」より後ろに圧縮して入れています。「#」より後ろはブラウザからサーバーへ送られない部分なので、運営者を含めて第三者に届きません。作ったイベントや回答の履歴は、お使いの端末のブラウザ（localStorage）にだけ保存されます。',
  },
  {
    q: 'サーバーが無いのに、どうやって回答を集めるのですか？',
    a: '参加者が回答すると「回答コード（HB1. で始まる短い文字列）」と回答 URL ができます。それを LINE などで幹事に送り、幹事は受け取ったメッセージを「回答の取り込み」に貼り付けるだけで集計表ができます。何人分をまとめて貼っても大丈夫で、同じ人が回答し直したときは新しい回答で上書きされます。',
  },
  {
    q: '参加者もアプリを入れる必要がありますか？',
    a: 'いりません。幹事から届いた URL をスマホで開き、名前と ○△× を入れて「回答する」を押すだけです。回答コードは「LINE で幹事に送る」ボタンでそのまま送れます。',
  },
];

const TOP_FAQ: Faq[] = [
  ...COMMON_FAQ,
  {
    q: '日程調整と出欠確認の違いは？',
    a: '日程調整は、いくつかの候補日に ○△× をつけてもらい、いちばん集まる日を決めるためのものです。出欠確認は、日時が決まっているイベントに参加・不参加・未定と人数を答えてもらうものです。日程調整で日が決まったら、そのまま出欠確認を作ることもできます。',
  },
  {
    q: '集計はどう見ればいいですか？',
    a: '候補ごとに ○ の数と、△ を 1 点・○ を 2 点とした点数を出し、おすすめ順に並べます。参加者 × 候補の表は ○ が緑・△ が黄・× が灰色で色分けされ、全員 ○ の日には印がつきます。',
  },
  {
    q: '決まった日をカレンダーに入れられますか？',
    a: '決定した日を選ぶと、LINE に貼れる告知文と、iPhone・Android・Google カレンダー・Outlook に取り込める .ics ファイルを作れます。参加者側の画面にもカレンダー登録ボタンがあります。',
  },
  {
    q: '何件までイベントを作れますか？',
    a: `無料版では、幹事として ${10} 件までイベントを保存できます（不要になったものを削除すれば何件でも作れます）。保存数の上限がない Pro 版を準備中です。`,
  },
];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  title: '日程調整・出欠確認ツール｜無料・登録なし｜Hiroba（ひろば）',
  description:
    '飲み会・会議・PTA・オフ会の日程調整と出欠確認が、登録なし・無料でできるツール。候補日をカレンダーで選んで URL を LINE で送るだけ。○△× の集計、おすすめ順、未回答者のリマインド、会費チェック、.ics・CSV 出力まで。入力内容はサーバーに送信しません。',
  h1: '日程調整と出欠、登録なしでまとめて。',
  lead: '候補日を選んで URL を LINE で送るだけ。○△× の集計、未回答者のリマインド、決定のお知らせまで、幹事の仕事をひとつの画面で。',
  sections: [
    {
      h: 'サーバーを使わない、新しい日程調整',
      body: [
        'Hiroba（ひろば）は、幹事が候補日を選んで作った URL を送り、参加者がスマホで ○△× をつけるだけの日程調整・出欠確認ツールです。イベントの内容は URL の中に圧縮して入っているので、会員登録もサーバーへのデータ保存もありません。',
        '参加者が回答すると「回答コード」ができます。LINE で幹事に送ってもらい、幹事は届いたメッセージをまとめて貼り付けるだけ。参加者 × 候補日の集計表が自動でできあがり、いちばん集まる日がひと目でわかります。',
      ],
    },
    {
      h: '幹事の「めんどう」をまとめて引き受けます',
      body: [
        '飲み会・会議・PTA・オフ会のテンプレート、連続した日の一括追加、締め切りとリマインド文、参加予定者リストとの突き合わせ（未回答者の一覧）、決定日の告知文とカレンダー登録（.ics）、会費の集金チェック、CSV 出力と印刷用の一覧。幹事がふだん手作業でやっていることを、ボタンひとつにしました。',
      ],
    },
  ],
  steps: [
    '「イベントを作る」を押し、テンプレートを選んでタイトルと候補日（カレンダーで複数選択）を入れます。',
    '「LINE で送る」または QR コードで、参加者に URL を届けます。',
    '参加者は URL を開いて名前と ○△× を入れ、表示された回答コードを LINE で幹事に返します。',
    '幹事は届いたメッセージを「回答の取り込み」に貼り付けます。集計表とおすすめ順ができます。',
    '日を決めたら、告知文を LINE に送り、カレンダー（.ics）に登録します。',
  ],
  faq: TOP_FAQ,
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'nittei-chousei',
    path: 'nittei-chousei/',
    name: '日程調整ツール',
    tpl: 'nomikai',
    title: '日程調整ツール｜無料・登録なし・URL を送るだけ｜Hiroba',
    description:
      '登録なし・無料の日程調整ツール。候補日をカレンダーから複数選んで URL を送るだけ。○△× の回答を集計して、いちばん集まる日をおすすめ順に表示。LINE で送れる案内文・リマインド文・決定のお知らせも自動で作れます。',
    h1: '日程調整ツール（無料・登録なし）',
    lead: '候補日を選んで URL を送るだけ。○△× の集計からおすすめ順、決定のお知らせまで。',
    sections: [
      {
        h: '登録なしで、いますぐ日程調整',
        body: [
          '日程調整サービスの多くは、イベントを作るたびにサーバーへデータを保存します。Hiroba はイベントの内容を URL に入れて配る仕組みなので、幹事も参加者も登録やログインが不要で、入力した名前や予定が第三者のサーバーに残りません。',
          '候補日はカレンダーをタップして複数選べます。「来週の平日すべて」「12 月の金曜と土曜」のような連続した日も一括で追加でき、時間帯（19:00〜21:00 など）もまとめて設定できます。',
        ],
      },
      {
        h: 'いちばん集まる日がひと目でわかる集計',
        body: [
          '集計表は参加者 × 候補日の表で、○ は緑・△ は黄・× は灰色で色分けされます。○ の数でのおすすめ順と、△ を 1 点・○ を 2 点にした点数でのおすすめ順を切り替えられ、全員 ○ の日には印がつきます。',
        ],
      },
    ],
    steps: ['候補日をカレンダーで選ぶ', 'URL を LINE や QR コードで送る', '回答コードを貼り付けて取り込む', 'おすすめ順を見て決定し、お知らせを送る'],
    faq: [
      { q: '候補日はいくつまで入れられますか？', a: '1 つのイベントに 60 件まで入れられます。同じ日に「昼」「夜」のように時間帯を変えて複数入れることもできます。' },
      { q: '△（どちらとも言えない）をなくせますか？', a: 'イベントの設定で「△ を使う」をオフにすると、○ と × の 2 択になります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'nomikai',
    path: 'nomikai/',
    name: '飲み会の日程調整・出欠',
    tpl: 'nomikai',
    title: '飲み会の日程調整・出欠確認｜幹事の集計が一瞬｜Hiroba',
    description:
      '飲み会の幹事向け、無料・登録なしの日程調整と出欠確認。候補日の ○△× を集めて決定、参加人数とアレルギー・苦手な食べ物の集計、会費の集金チェック、精算は Tatekae と連携。LINE で URL を送るだけです。',
    h1: '飲み会の日程調整と出欠を、LINE だけで',
    lead: '候補日の ○△×、参加人数、アレルギー、会費の集金まで。お店の予約に必要な情報がそろいます。',
    sections: [
      {
        h: 'お店の予約に必要な情報が、そのまま集まる',
        body: [
          '飲み会のテンプレートは、19:00〜21:00 の時間帯と「食事の希望・アレルギー」の質問が最初から入っています。日が決まれば、参加人数（同伴込み）とアレルギーの一覧がそろうので、お店への連絡がすぐにできます。',
          '会費を入れておくと、参加者ごとに「集金済み」をチェックできます。立て替えた飲み代を割り勘で精算したいときは、姉妹ツールの Tatekae（たてかえ）で最少の送金回数を計算できます。',
        ],
      },
    ],
    steps: ['テンプレート「飲み会」で作る', 'LINE グループに URL を送る', '回答コードを貼り付けて集計', '決定のお知らせを送り、会費をチェック'],
    faq: [
      { q: 'アレルギーや苦手な食べ物も聞けますか？', a: '「食事の希望・アレルギー」の欄を出すと、参加者が自由に書けます。集計画面と CSV に一覧で出るので、お店に伝えるときに便利です。' },
      { q: '会費の集金を管理できますか？', a: '1 人あたりの会費を設定すると、出欠のタブで参加者ごとに「集金済み」をチェックでき、集まった金額と残りがわかります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'bounenkai',
    path: 'bounenkai/',
    name: '忘年会・新年会の日程調整',
    tpl: 'bounenkai',
    title: '忘年会・新年会の日程調整と出欠確認｜無料・登録なし｜Hiroba',
    description:
      '忘年会・新年会の幹事に。12 月・1 月の金曜や土曜をまとめて候補にして、○△× で日程調整。決まったら出欠と人数、アレルギー、会費の集金までまとめて管理できます。登録不要・無料。',
    h1: '忘年会・新年会の日程調整',
    lead: '12 月の金曜・土曜をまとめて候補に。決まったら出欠・人数・会費までそのまま管理。',
    sections: [
      {
        h: '年末の「みんな忙しい」をうまくまとめる',
        body: [
          '忘年会シーズンは予定が埋まりやすく、早めの日程調整が大切です。Hiroba なら「12 月の金曜と土曜」のような候補を一括で追加でき、締め切りを決めてリマインド文も作れます。',
          '日が決まったら「この日で出欠確認を作る」を押すと、参加・不参加・人数・アレルギーを聞く出欠確認にそのまま切り替えられます。',
        ],
      },
    ],
    steps: ['テンプレート「忘年会・新年会」で作る', '候補日を一括追加（金・土だけなど）', '締め切り前にリマインド', '決定したら出欠確認と会費の集金へ'],
    faq: [
      { q: '会社の忘年会でも使えますか？', a: '使えます。部署の名簿を「参加予定者」に貼っておくと、まだ回答していない人の一覧とリマインド文がすぐに作れます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'shukketsu',
    path: 'shukketsu/',
    name: '出欠確認ツール',
    tpl: 'shukketsu',
    title: '出欠確認ツール｜参加・不参加・人数を無料で集計｜Hiroba',
    description:
      '登録なし・無料の出欠確認ツール。参加・不参加・未定、同伴人数、食事の希望を URL で集めて自動集計。未回答者の一覧とリマインド文、会費の集金チェック、CSV 出力と印刷にも対応します。',
    h1: '出欠確認を、URL ひとつで',
    lead: '参加・不参加・未定と人数を集めて自動で集計。未回答の人へのリマインドもワンタップ。',
    sections: [
      {
        h: '出欠の「誰がまだ？」がすぐわかる',
        body: [
          '出欠確認で手間がかかるのは、回答していない人を探すことです。Hiroba では参加予定者の名前を貼っておくと、回答済みの人と突き合わせて「まだの人」を一覧にします。名前の「さん」「くん」や全角・半角の違いは自動で吸収します。',
          '集計は参加・未定・不参加の人数と、同伴者を含めた合計人数。CSV で書き出したり、印刷用の一覧にしたりして、受付名簿としても使えます。',
        ],
      },
    ],
    steps: ['テンプレート「出欠確認」で日時と会費を入れる', 'URL を送る', '回答コードを貼り付けて集計', '未回答者にリマインド、当日は印刷して受付に'],
    faq: [
      { q: '同伴者（家族や友人）の人数も聞けますか？', a: '「同伴の人数を聞く」をオンにすると、本人以外に何人来るかを答えてもらえます。合計人数は同伴込みで計算されます。' },
      { q: '回答を変更したい人がいたら？', a: '同じ URL から回答し直して、新しい回答コードを送ってもらってください。取り込むと同じ人の回答が新しいものに上書きされます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'kouhobi',
    path: 'kouhobi/',
    name: '候補日アンケート',
    tpl: 'nomikai',
    title: '候補日アンケートを無料で作成｜○△× で回答・自動集計｜Hiroba',
    description:
      '候補日アンケートを登録なしで作成。カレンダーから候補日と時間帯を選び、URL を送るだけで ○△× のアンケートに。回答は自動で集計し、○ の数・点数でおすすめ順に並べます。',
    h1: '候補日アンケートを、1 分で作成',
    lead: 'カレンダーで候補日と時間帯を選ぶだけ。○△× の回答は自動で集計されます。',
    sections: [
      {
        h: 'フォームを作るより速い、候補日アンケート',
        body: [
          '汎用のアンケートフォームで候補日を聞くと、選択肢を 1 つずつ入力し、集計もスプレッドシートで手作業になりがちです。Hiroba は候補日の選択と ○△× の集計に特化しているので、作成も集計も短時間で終わります。',
          '時間帯は「午前」「午後」「夜」のようなプリセットのほか、開始・終了時刻を自由に入れられます。同じ日に複数の時間帯を候補にすることもできます。',
        ],
      },
    ],
    steps: ['カレンダーで候補日を選ぶ', '時間帯を選ぶ（任意）', 'URL を送る', '集計を見て決める'],
    faq: [{ q: 'Google フォームとの違いは？', a: '候補日を選ぶだけでアンケートができ、○△× の集計とおすすめ順、未回答者のリマインド、決定日の .ics まで自動でできる点です。回答データはサーバーに保存されません。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'pta',
    path: 'pta/',
    name: 'PTA・保護者会の日程調整',
    tpl: 'pta',
    title: 'PTA・保護者会の日程調整と出欠確認｜登録なし・無料｜Hiroba',
    description:
      'PTA の役員会・保護者会・子ども会の日程調整と出欠確認に。アプリのインストールや登録が不要なので、LINE の保護者グループに URL を送るだけ。未回答の方の一覧とリマインド文も作れます。',
    h1: 'PTA・保護者会の日程調整と出欠',
    lead: '保護者の LINE グループに URL を送るだけ。アプリのインストールも登録もいりません。',
    sections: [
      {
        h: 'いろいろなスマホの保護者でも迷わない',
        body: [
          'PTA の連絡は、使っているスマホも IT への慣れも人それぞれ。Hiroba は URL を開いて名前と ○△× を入れるだけなので、アプリを入れてもらう必要がありません。文字は大きめ、ボタンは片手で押しやすい位置にしています。',
          '役員の名簿を貼り付けておけば、まだ回答していない方の一覧と、角の立たないリマインド文がすぐに作れます。名簿はお使いの端末の中にだけ保存されます。',
        ],
      },
    ],
    steps: ['テンプレート「PTA・保護者会」で作る', '保護者の LINE グループに送る', '名簿を貼って未回答の方を確認', '決まったらお知らせ文を送る'],
    faq: [
      { q: '個人情報が心配です。', a: '名前や回答はサーバーに送られず、URL と各自の端末の中だけでやりとりします。名簿も幹事の端末にしか保存されません。ただし URL を知っている人はイベントの内容を見られるので、送る相手には注意してください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'kaigi',
    path: 'kaigi/',
    name: '会議・打ち合わせの日程調整',
    tpl: 'kaigi',
    title: '会議・打ち合わせの日程調整｜時間帯つき候補・.ics 対応｜Hiroba',
    description:
      '社内会議・打ち合わせ・面談の日程調整に。時間帯つきの候補を複数作り、○△× で回答を集めて決定。決まった日時は .ics でカレンダーに登録できます。登録不要・無料、データはサーバーに送信しません。',
    h1: '会議・打ち合わせの日程調整',
    lead: '10:00〜11:00 のような時間帯つきの候補を並べて、空いている枠をすばやく決定。',
    sections: [
      {
        h: '時間帯ごとの候補で、会議の枠をすぐ決める',
        body: [
          '会議の日程調整では「同じ日の 10 時と 14 時」のように、時間帯ごとに候補を出すことがよくあります。Hiroba では同じ日に複数の時間帯を候補にでき、決定した枠は Outlook・Google カレンダー・iPhone のカレンダーに .ics で取り込めます。',
          '社外の人との調整でも、相手にアカウントを作ってもらう必要がありません。回答データは URL と各自の端末の中だけでやりとりされます。',
        ],
      },
    ],
    steps: ['テンプレート「会議」で時間帯を決める', '候補の枠を追加', 'URL をメールやチャットで送る', '決まった枠を .ics で登録'],
    faq: [{ q: 'Outlook や Google カレンダーに入れられますか？', a: '決定した日時の .ics ファイルを保存して開くと、各カレンダーアプリに予定として追加できます。日本時間で正しく登録されます。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'offkai',
    path: 'offkai/',
    name: 'オフ会・イベントの日程調整',
    tpl: 'offkai',
    title: 'オフ会・イベントの日程調整と参加者集計｜無料｜Hiroba',
    description:
      'オフ会・サークル・同窓会・趣味のイベントの日程調整と参加者集計に。SNS や LINE で URL を送るだけで ○△× と同伴人数を集計。QR コードも作れます。登録不要・無料。',
    h1: 'オフ会・イベントの日程調整',
    lead: 'SNS・LINE・QR コードで URL を配って、○△× と同伴人数をまとめて集計。',
    sections: [
      {
        h: 'はじめて会うメンバーにも送りやすい',
        body: [
          'オフ会やサークルのイベントでは、連絡先を交換していない人にも案内を送ることがあります。Hiroba の URL はログイン不要で開けるので、SNS の DM や QR コードでも配れます。友だちを連れてくる人のために、同伴人数を聞くこともできます。',
          '同窓会のように参加者が多いときは、名簿を貼っておけば未回答者の一覧がすぐに出ます。',
        ],
      },
    ],
    steps: ['テンプレート「オフ会」で作る', 'URL や QR コードを配る', '回答コードを集めて取り込み', '決定日と参加人数をお知らせ'],
    faq: [{ q: 'QR コードで配れますか？', a: '共有画面で QR コードを表示・保存できます。印刷したチラシや会場の掲示に使えます。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'kanji-tool',
    path: 'kanji-tool/',
    name: '幹事の便利ツール',
    tpl: 'nomikai',
    title: '幹事の便利ツール｜日程調整・出欠・リマインド・会費チェック｜Hiroba',
    description:
      '幹事の仕事をまとめて楽にする無料ツール。日程調整、出欠確認、未回答者のリマインド文、決定のお知らせ文、会費の集金チェック、CSV・印刷用の一覧、イベントの複製まで。登録不要です。',
    h1: '幹事の仕事を、まとめて楽に',
    lead: '日程調整・出欠・リマインド・お知らせ・会費チェック。幹事がやることを順番にこなせます。',
    sections: [
      {
        h: '幹事がやることを、順番どおりに',
        body: [
          '幹事の仕事は「候補日を聞く → 回答を集める → 未回答の人に声をかける → 日を決めて知らせる → 人数を確定して会費を集める」の繰り返しです。Hiroba はこの流れに沿って画面を並べ、それぞれの文面をボタンひとつで作ります。',
          '毎月の定例会のように同じ会をくり返すときは「複製」で中身と参加予定者を引き継げます。作ったイベントは端末に保存され、あとから開き直せます。',
        ],
      },
      {
        h: '精算は Tatekae、日付計算は Hizuke と連携',
        body: ['立て替えた代金を割り勘で精算するときは Tatekae（たてかえ）、締め切りまでの日数や営業日の計算は Hizuke（ひづけ）が便利です。どちらも登録不要・無料で使えます。'],
      },
    ],
    steps: ['テンプレートを選んで作る', '案内を送る', '回答を取り込み、未回答者にリマインド', '決定のお知らせと会費チェック', '次回は複製して使い回し'],
    faq: [{ q: '同じメンバーで毎月やる会に使えますか？', a: 'イベントの「複製」で、タイトル・説明・参加予定者を引き継いだ新しいイベントを作れます。候補日を変えて送るだけです。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'tsukaikata',
    path: 'tsukaikata/',
    name: '使い方（回答の集め方）',
    tpl: 'nomikai',
    title: '使い方：サーバーなしで回答を集める仕組み｜Hiroba（ひろば）',
    description:
      'Hiroba の使い方。イベントの作り方、URL の送り方、参加者の回答方法、回答コードの取り込み方、集計と決定、リマインドまでを順番に説明します。',
    h1: '使い方：回答コードで集める仕組み',
    lead: '幹事が作った URL を送り、参加者が「回答コード」を返し、幹事が貼り付けて集計。その流れを説明します。',
    sections: [
      {
        h: '1. 幹事：イベントを作って URL を送る',
        body: [
          'テンプレートを選び、タイトルと候補日を入れて「作成」を押すと、共有 URL ができます。URL の「#」より後ろにイベントの内容が圧縮して入っていて、サーバーには何も保存されません。「LINE で送る」「URL をコピー」「QR コード」から送り方を選べます。',
        ],
      },
      {
        h: '2. 参加者：URL を開いて回答し、回答コードを返す',
        body: [
          '参加者は URL を開き、名前と ○△×（出欠確認なら参加・不参加）を入れて「回答する」を押します。すると「HB1.」で始まる回答コードと回答 URL が表示されるので、「LINE で幹事に送る」を押して幹事に返します。回答を変えたいときは、同じ URL から回答し直して新しいコードを送ります。',
        ],
      },
      {
        h: '3. 幹事：届いたメッセージを貼り付けて取り込む',
        body: [
          '幹事はイベントの「取り込み」を開き、届いたメッセージを貼り付けます。何人分をまとめて貼っても、文章が混ざっていても、回答コードだけを自動で拾います。同じ人の回答は新しいもので上書きされ、古い回答や別のイベントの回答は取り込みません。回答 URL を幹事のスマホで開いても取り込めます。',
        ],
      },
      {
        h: '4. 幹事：集計を見て決定し、お知らせする',
        body: ['集計タブで、おすすめ順と参加者 × 候補の表を確認し、日を決めます。告知文を LINE に送り、.ics でカレンダーに登録しましょう。出欠タブでは参加人数・アレルギー・会費の集金を管理できます。'],
      },
    ],
    steps: ['幹事がイベントを作り URL を送る', '参加者が回答し、回答コードを返す', '幹事が貼り付けて取り込む', '集計を見て決定・お知らせ'],
    faq: COMMON_FAQ,
    priority: '0.6',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力内容はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
];

export function normalizeSiteUrl(url: string | undefined): string {
  const u = (url || DEFAULT_SITE_URL).trim();
  return u.endsWith('/') ? u : `${u}/`;
}

export function normalizeBase(base: string): string {
  if (base === './' || base === '') return '/';
  let b = base.startsWith('/') ? base : `/${base}`;
  if (!b.endsWith('/')) b += '/';
  return b;
}

/** 同じサイトのほかのツールへの基準パス（/bosai_site/hiroba/ → /bosai_site/） */
export function parentBase(base: string): string {
  return base.replace(/[^/]+\/$/, '') || '/';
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
    `<meta property="og:image:alt" content="${SITE_NAME} 日程調整と出欠のまとめ">`,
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
        applicationCategory: 'BusinessApplication',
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
      '@type': 'HowTo',
      name: `${p.name === 'トップ' ? '日程調整' : p.name}の使い方`,
      step: p.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })),
    });
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
    for (const x of ld) tags.push(`<script type="application/ld+json">${jsonLd(x)}</script>`);
  }
  return tags.join('\n    ');
}

export function heroHtml(p: Page, base: string): string {
  const crumb =
    p.id === 'top'
      ? ''
      : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>`;
  return `${crumb}<h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p>`;
}

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '日程調整・出欠（トップ）' : x.name)}</a></li>`)
    .join('');
  return `<section class="seo-block flow" aria-labelledby="flow-h">
  <h2 id="flow-h">回答の集め方（サーバーなし）</h2>
  <ol class="flow-steps">
    <li><strong>幹事</strong>イベントを作り、URL を LINE で送る</li>
    <li><strong>参加者</strong>URL を開いて回答し、回答コードを LINE で返す</li>
    <li><strong>幹事</strong>届いたメッセージを貼り付けて取り込む → 集計表</li>
  </ol>
</section>
${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力した内容は外部に送信しません</h2>
  <p>イベントの内容と回答は URL の「#」より後ろに圧縮して入れてやりとりします。この部分はサーバーへ送られないため、運営者を含む第三者には届きません。作ったイベントと回答の履歴は、お使いの端末のブラウザ（localStorage）にだけ保存されます。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別の使い方</h2>
  <ul>${links}</ul>
</nav>`;
}

/** 全ページ共通のフッター */
export function footerHtml(base: string, email: string, year: number): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  const parent = parentBase(base);
  return `<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li><a href="${base}tsukaikata/">使い方</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <nav class="other-tools" aria-label="ほかの無料ツール">
    <p class="ot-h">ほかの無料ツール</p>
    <ul>
      <li><a href="${parent}tools/">ツール一覧</a></li>
      <li><a href="${parent}tatekae/">Tatekae（割り勘・立替の精算）</a></li>
      <li><a href="${parent}hizuke/">Hizuke（日付・日数の計算）</a></li>
    </ul>
  </nav>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`;
}

export function contactHtml(email: string): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  return mail ? `<a href="${esc(mail)}">${esc(email)}</a>（件名「${MAIL_SUBJECT}」）` : CONTACT_PLACEHOLDER;
}

/** ページの HTML（テンプレートのプレースホルダーを埋める） */
export function renderPage(template: string, p: Page, o: { siteUrl: string; base: string; noindex: boolean }): string {
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base))
    .replace(/data-page="[^"]*"/, `data-page="${p.id}"${p.tpl ? ` data-tpl="${p.tpl}"` : ''}`);
}
