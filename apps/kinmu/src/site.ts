/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import { HOLIDAY_SOURCE, HOLIDAY_SOURCE_URL } from './lib/holidays.ts';

export const APP_NAME = 'Kinmu';
export const APP_NAME_JA = 'きんむ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/kinmu/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Kinmu';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type PageTab = 'grid' | 'members' | 'patterns' | 'auto' | 'summary' | 'kibou' | 'output';

export type Page = {
  id: string;
  path: string;
  /** パンくず・関連リンクでの名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初に開くタブ */
  tab: PageTab;
  /** はじめての人に用意するテンプレート */
  template: string;
  view: 'month' | 'week';
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const LEGAL_NOTE =
  '労働時間・休憩・休日・深夜の割増などの決まりは、労働基準法などの法令や就業規則、労使の取り決めによります。このツールの条件や集計は一般的な目安で、法令に合っていることを判断するものではありません。実際の運用は、就業規則や社会保険労務士などの専門家に確認してください。';

const COMMON_FAQ: Faq[] = [
  {
    q: '無料で使えますか？ 登録は必要ですか？',
    a: '無料で使えます。会員登録・ログイン・アプリのインストールは不要で、パソコン・タブレット・スマホのブラウザで開くだけです。',
  },
  {
    q: '入力したメンバーの名前やシフトはサーバーに送られますか？',
    a: '送られません。自動作成や集計はすべてお使いの端末の中で計算し、シフト表は端末のブラウザ（localStorage）にだけ保存されます。希望休の受付 URL も、月とメンバー名を「#」より後ろに入れているので、ページを開いてもサーバーには届きません。',
  },
  {
    q: '別のパソコンやスマホで続きを作れますか？',
    a: '「印刷・出力」の「バックアップを保存（JSON）」で全部のシフト表を 1 つのファイルにし、別の端末で「バックアップから読み込む」と続きから使えます。ブラウザのデータを消すと保存した表も消えるので、ときどきバックアップしておくと安心です。',
  },
  {
    q: '印刷や PDF にできますか？',
    a: 'A4 横・A3 横に 1 か月分を 1 枚で印刷できます（カラー・白黒）。印刷の画面で「PDF に保存」を選べば PDF になります。Excel で開ける CSV、画像（PNG）、個人のシフトのカレンダー用ファイル（iCal）にも保存できます。',
  },
];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  tab: 'grid',
  template: 'simple',
  view: 'month',
  title: 'シフト表・勤務表の作成（無料）｜自動作成・印刷・集計｜Kinmu',
  description:
    'シフト表・勤務表を無料で作成。必要人数・希望休・連勤上限・夜勤明け・相性を守って自動作成し、クリックやキーボードで手直し。勤務時間・人件費の集計、A4/A3 横の印刷と PDF、Excel で開ける CSV、iCal に対応。登録不要、入力内容は外部に送信しません。',
  h1: 'シフト表・勤務表を、自動で作って、すぐ印刷。',
  lead: 'メンバーと勤務パターンを入れて「自動作成」。希望休・連勤・夜勤明けを守った公平なシフトを作り、手直しして A4 で印刷できます。登録なし・無料。',
  sections: [
    {
      h: '自動作成と手直しを、ひとつの表で',
      body: [
        'Kinmu（きんむ）は、店長・リーダー・小さな事業所の方のための、無料のシフト表・勤務表の作成ツールです。曜日ごと・勤務パターンごとの必要人数、希望休、連続勤務の上限、夜勤の翌日の「明け」、同じ日に入れない組み合わせを条件に、勤務日数・土日祝・夜勤が公平になるようにシフトを割り当てます。',
        'できた表はクリックやドラッグ、キーボード（矢印キーと数字キー）で手直しでき、手で入れたセルは固定されて、作り直しても残ります。元に戻す・やり直し、コピーと貼り付け（Excel のセルからも）に対応しています。',
      ],
    },
    {
      h: '集計・印刷・共有まで',
      body: [
        '人ごとの勤務日数・勤務時間・夜勤回数・土日祝の出勤・人件費の目安と、日ごとの人数の過不足を色で表示します。印刷は A4 横・A3 横（カラー・白黒）、PDF 保存、Excel で開ける CSV、画像（PNG）、個人のシフトをスマホのカレンダーに入れる iCal に対応しています。',
        '希望休は、受付用の URL をメンバーに送り、返ってきた文字列を貼り付けるだけで取り込めます。サーバーを使わないので、メンバーの名前や希望が外部に送られることはありません。',
      ],
    },
  ],
  steps: ['「メンバー」でシフトに入る人を登録する', '「勤務パターン」で早番・遅番・夜勤・休みなどを決める（テンプレートあり）', '「自動作成」で必要人数と条件を入れて「シフトを自動作成」', '表で手直しして、「印刷・出力」で印刷・PDF・CSV に保存'],
  faq: [
    ...COMMON_FAQ,
    { q: '何人まで作れますか？', a: '人数の上限は決めていませんが、印刷で 1 枚に見やすく入るのは A4 横で 20 人前後、A3 横で 30 人前後です。それより多いときは 2 ページ目に続けて印刷されます。' },
    { q: 'どんな職場で使えますか？', a: '飲食店・コンビニ・小売店のアルバイトのシフト、介護施設や病棟の夜勤を含む勤務表、クリニックの受付・看護、コールセンターや事務所の当番表などに使えます。業種別のテンプレートも用意しています。' },
  ],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'jidou',
    path: 'jidou/',
    name: 'シフトの自動作成',
    tab: 'auto',
    template: 'simple',
    view: 'month',
    title: 'シフト自動作成（無料）｜希望休・連勤上限・必要人数を守って公平に｜Kinmu',
    description:
      'シフトを無料で自動作成。曜日別・勤務パターン別の必要人数、希望休、連勤上限、月の勤務日数と時間の上限下限、夜勤明け、同じ日に入れない組み合わせを条件に、公平な割り当てを作ります。手直しした所は固定して再作成でき、守れない条件は一覧で表示します。',
    h1: 'シフトの自動作成（条件を守って公平に）',
    lead: '必要人数と条件を入れてボタンを押すだけ。手で直したセルは固定したまま、何度でも作り直せます。',
    sections: [
      {
        h: '条件を守りながら、勤務日数を公平に',
        body: [
          '自動作成は、固定したセルと希望休を先に置き、1 日ずつ必要人数を「条件を満たす人のうち、勤務日数・土日祝・夜勤がいちばん偏らない人」で埋めます。そのあと入れ替えをくり返して、人数の不足や勤務日数の下限未満、偏りを減らします。',
          '守る条件は、曜日別・勤務パターン別の必要人数、日付ごとの人数の上書き、希望休、連続勤務の上限、夜勤の翌日の「明け」、明けの翌日の休み、月の勤務日数・勤務時間の上限と下限、人ごとの入れる勤務パターン、同じ日に入れない組み合わせです。',
        ],
      },
      {
        h: '同じ条件なら同じ結果。気に入らなければ「別の案」',
        body: [
          '結果はシード番号で決まるので、同じ条件とシード番号なら何度作っても同じシフトになります。「別の案を作る」を押すとシード番号を変えて、別の組み合わせを作ります。',
          'どうしても守れない条件（たとえば、その日に入れる人が必要人数より少ない）は、勝手に無視せず「守れていない条件」として一覧に出します。人数を見直すか、固定や希望を調整してください。',
        ],
      },
    ],
    steps: ['メンバーと勤務パターンを登録', '「自動作成」タブで曜日別の必要人数と条件を入れる', '「シフトを自動作成」を押す', '表で手直し（手で入れたセルは固定）して、もう一度作成'],
    faq: [
      { q: '手で直した部分は、作り直すと消えますか？', a: '「手で入れたセルを固定」がオン（はじめからオン）なら、手で入れたセルは固定され、作り直しても変わりません。固定は L キーや「固定・解除」ボタンで切り替えられます。' },
      { q: '条件を全部は守れないときは？', a: '守れなかった条件を「人数不足」「連勤の上限超え」などの種類ごとに一覧で表示します。希望休や連勤上限などメンバーの条件を優先して守り、そのうえで足りない人数を「不足」として出します。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'template',
    path: 'template/',
    name: 'シフト表テンプレート',
    tab: 'patterns',
    template: 'simple',
    view: 'month',
    title: 'シフト表テンプレート（無料）｜飲食・介護・コンビニ・クリニック・小売｜Kinmu',
    description:
      '業種別のシフト表テンプレートを無料で。飲食店（ランチ・ディナー）、介護施設（早番・日勤・遅番・夜勤・明け）、コンビニ（朝・昼・夕・深夜）、クリニック（全日・午前・午後）、病棟（2 交代）、小売（A・B・C 番）。時刻・休憩・色・必要人数は自由に変えられます。',
    h1: 'シフト表テンプレート（業種別）',
    lead: '勤務パターンと必要人数の例を選ぶだけ。Excel で一から作るより早く、自動作成と印刷までそのまま使えます。',
    sections: [
      {
        h: '業種ごとの勤務パターンの例',
        body: [
          '飲食店（ランチ・ディナー・通し）、介護施設（早番・日勤・遅番・夜勤・明け）、コンビニ（朝・昼・夕・深夜）、クリニック（全日・午前・午後）、病棟（日勤・夜勤・明け）、小売・アパレル（A 番・B 番・C 番）、シンプル（早番・遅番）のテンプレートがあります。',
          'テンプレートは出発点です。勤務パターンの名前・記号・開始と終了の時刻・休憩・色は自由に変えられ、新しいパターンも足せます。終了が開始より前の勤務は、翌日にまたぐ勤務として時間を計算します。',
        ],
      },
    ],
    steps: ['「勤務パターン」タブでテンプレートを選ぶ', '時刻・休憩・色を自分の職場に合わせる', '「自動作成」タブで必要人数を調整', '自動作成して印刷'],
    faq: [
      { q: 'Excel のテンプレートとの違いは？', a: '入力した勤務から勤務日数・時間・人数の過不足が自動で集計され、条件を守ったシフトの自動作成もできます。Excel で開ける CSV にも保存できるので、Excel のファイルとして残すこともできます。' },
      { q: 'テンプレートを変えると、入れたシフトはどうなりますか？', a: '勤務パターンが入れ替わるので、シフト表に入っている勤務は消えます（メンバーはそのまま）。途中で変えるときは、先にバックアップを保存しておくと安心です。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'kaigo',
    path: 'kaigo/',
    name: '介護のシフト表',
    tab: 'grid',
    template: 'kaigo',
    view: 'month',
    title: '介護のシフト表・勤務表の作成（無料）｜夜勤・明け・希望休に対応｜Kinmu',
    description:
      '介護施設・グループホーム・デイサービスのシフト表（勤務表）を無料で作成。早番・日勤・遅番・夜勤・明け・休みのテンプレート、夜勤の翌日を明けにする自動作成、連勤上限、希望休の受付、夜勤回数と勤務時間の集計、A4/A3 印刷に対応。',
    h1: '介護のシフト表・勤務表（夜勤・明け対応）',
    lead: '早番・日勤・遅番・夜勤・明けのテンプレートで、夜勤の回数をそろえた勤務表を自動作成。',
    sections: [
      {
        h: '夜勤と明けを含む勤務表を、公平に',
        body: [
          '介護のテンプレートは、早番（7:00〜16:00）・日勤（9:00〜18:00）・遅番（11:00〜20:00）・夜勤（16:00〜翌 9:00）・明け・休み・有休の 7 つです。時刻は施設に合わせて変えられます。',
          '自動作成では、夜勤の翌日を「明け」にし、明けの翌日も休みにする設定もできます。夜勤の回数・土日祝の出勤・勤務日数がスタッフの間で偏らないように割り当て、集計タブで 1 人ずつの夜勤回数と勤務時間を確かめられます。',
        ],
      },
      {
        h: '希望休の受付も、紙を回さずに',
        body: ['受付用の URL をスタッフに送ると、スマホで自分の名前と休み希望の日を選び、出てきた文字列を返信するだけで希望を出せます。返ってきた文字列はまとめて貼り付けて取り込めます。', LEGAL_NOTE],
      },
    ],
    steps: ['「メンバー」でスタッフを登録（夜勤に入れない人は「入れる勤務」で指定）', '「自動作成」で曜日別の必要人数と連勤上限を設定', '希望休を取り込んで「シフトを自動作成」', '手直しして A3 横などで印刷'],
    faq: [
      { q: '夜勤に入れない職員がいます', a: '「メンバー」でその人の「入れる勤務」に夜勤以外だけをチェックすると、自動作成で夜勤が割り当てられなくなります。' },
      { q: '夜勤の 16 時間勤務の時間はどう数えますか？', a: '夜勤は開始日の勤務として、終了−開始−休憩で実働時間を数えます（例: 16:00〜翌 9:00、休憩 120 分なら 15 時間）。明けは勤務日数・時間に入れません。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'inshoku',
    path: 'inshoku/',
    name: '飲食店のシフト表',
    tab: 'grid',
    template: 'inshoku',
    view: 'month',
    title: '飲食店のシフト表の作成（無料）｜ランチ・ディナー・アルバイトの希望休｜Kinmu',
    description:
      '飲食店・カフェ・居酒屋のシフト表を無料で作成。ランチ・ディナー・通しのテンプレート、週末を厚くする曜日別の必要人数、アルバイトの希望休の受付、勤務時間と人件費の目安の集計、印刷と Excel 用 CSV に対応。',
    h1: '飲食店のシフト表（ランチ・ディナー）',
    lead: 'ランチ・ディナー・通しを曜日ごとの人数で自動作成。人件費の目安もその場でわかります。',
    sections: [
      {
        h: '週末のディナーを厚く、平日は少なめに',
        body: [
          '必要人数は勤務パターンと曜日ごとに決められるので、「金・土のディナーは 4 人、平日は 2 人」のような配置をそのまま入れられます。宴会や繁忙日は、日付ごとに人数を上書きできます。',
          'アルバイト・パートの「月に 10 日まで」「月 80 時間まで」といった上限や、「ランチだけ入れる」などの指定も、自動作成の条件になります。',
        ],
      },
      {
        h: '人件費の目安を見ながら調整',
        body: ['時給を入れると、人ごとと月合計の人件費の目安（時給 × 実働時間＋深夜の割増の目安）を表示します。日ごとの合計時間も出るので、売上の見込みと合わせた調整に使えます。'],
      },
    ],
    steps: ['テンプレート「飲食店」で始める（このページから開くと自動で用意）', 'スタッフと時給、日数・時間の上限を登録', '希望休を取り込んで自動作成', '人件費の目安を見て手直し、印刷・共有'],
    faq: [
      { q: '学生アルバイトのテスト期間など、まとめて休みにできますか？', a: 'シフト表で範囲をドラッグして選び、K キー（または「希望休」ボタン）でまとめて希望休にできます。自動作成でその日は勤務になりません。' },
      { q: '人件費は正確ですか？', a: '時給 × 実働時間に、22 時〜翌 5 時の時間の割増（25%）を目安として足したものです。交通費・各種手当・社会保険料などは入っていません。実際の支払いは給与規程に合わせて計算してください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'convenience',
    path: 'convenience/',
    name: 'コンビニのシフト表',
    tab: 'grid',
    template: 'convenience',
    view: 'month',
    title: 'コンビニのシフト表の作成（無料）｜朝・昼・夕・深夜の 24 時間シフト｜Kinmu',
    description:
      'コンビニの 24 時間シフト表を無料で作成。朝・昼・夕・深夜のテンプレート、深夜勤務の翌日の休み、アルバイトの勤務日数・時間の上限、希望休の受付、深夜時間と人件費の目安の集計、印刷に対応。',
    h1: 'コンビニのシフト表（24 時間・深夜あり）',
    lead: '朝・昼・夕・深夜の 4 枠を、必要人数どおりに自動で埋めます。オーナーの入る日も固定できます。',
    sections: [
      {
        h: '24 時間の枠を、抜けなく',
        body: [
          'テンプレートは朝（6〜10 時）・昼（10〜17 時）・夕（17〜22 時）・深夜（22 時〜翌 6 時）・休みです。日ごとの表の下に、枠ごとの人数と必要人数が色つきで出るので、抜けている枠がひと目でわかります。',
          'オーナーや店長が入る日を先に手で入れておくと、そのセルは固定され、残りを自動作成で埋められます。',
        ],
      },
    ],
    steps: ['テンプレート「コンビニ」で始める', 'スタッフを登録し、深夜に入れる人を指定', 'オーナーの勤務を先に入れて固定', '自動作成して印刷・Excel 用 CSV で保存'],
    faq: [
      { q: '深夜勤務の翌日を休みにできますか？', a: '深夜は「夜勤（翌日にまたぐ）」の種類なので、「夜勤の翌日は明けか休みにする」をオンにすると、深夜の翌日には勤務が入りません。' },
      { q: '高校生は深夜に入れないようにしたい', a: '「メンバー」でその人の「入れる勤務」から深夜を外してください。自動作成で深夜が割り当てられなくなります。年齢などによる勤務の制限は、法令や本部の決まりを確認してください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'clinic',
    path: 'clinic/',
    name: 'クリニックの勤務表',
    tab: 'grid',
    template: 'clinic',
    view: 'month',
    title: 'クリニック・歯科の勤務表の作成（無料）｜全日・午前・午後・休診日｜Kinmu',
    description:
      'クリニック・歯科医院・薬局の勤務表を無料で作成。全日・午前・午後・休みのテンプレート、休診日（日曜・祝日）を 0 人に、受付・看護・事務の入れる勤務の指定、有休、勤務時間の集計、A4 横の印刷に対応。',
    h1: 'クリニックの勤務表（午前・午後の診療）',
    lead: '全日・午前・午後と休診日に合わせて、受付・看護・事務のシフトを作ります。',
    sections: [
      {
        h: '午前だけ・午後だけの勤務も',
        body: [
          'テンプレートは全日（8:30〜18:30）・午前（8:30〜12:30）・午後（14:30〜18:30）・休み・有休です。木曜・土曜の午後休診のように、曜日ごとの必要人数で診療時間に合わせられます。日曜・祝日ははじめから 0 人です。',
          '祝日は内閣府の「国民の祝日」をもとに 2026 年・2027 年分を内蔵しているので、休診日の確認もしやすくなります。',
        ],
      },
    ],
    steps: ['テンプレート「クリニック」で始める', '受付・看護・事務のスタッフを登録', '曜日ごとの必要人数を診療時間に合わせる', '自動作成して印刷・院内に掲示'],
    faq: [
      { q: '有休はどう入れますか？', a: '「有休」のパターン（記号「有」）を選んで入れます。有休は休みの扱いで、勤務日数・時間には入りません。自動作成の前に入れて固定しておけば、その日は勤務になりません。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'kango',
    path: 'kango/',
    name: '看護師の勤務表',
    tab: 'grid',
    template: 'kango',
    view: 'month',
    title: '看護師の勤務表の作成（無料）｜2 交代の日勤・夜勤・明け・希望休｜Kinmu',
    description:
      '病棟・看護師の 2 交代の勤務表を無料で作成。日勤・夜勤・明け・休み・有休のテンプレート、夜勤の翌日の明けと明けの翌日の休み、連勤上限、夜勤回数をそろえる自動作成、希望休の受付、印刷に対応。',
    h1: '看護師の勤務表（2 交代）',
    lead: '日勤・夜勤・明けの 2 交代を、夜勤回数と土日祝の出勤をそろえて自動作成。',
    sections: [
      {
        h: '夜勤の回数と、明けの翌日の休み',
        body: [
          'テンプレートは日勤（8:30〜17:00）・夜勤（16:30〜翌 9:00）・明け・休み・有休です。「明けの翌日も休みにする」をオンにすると、夜勤・明け・休みの並びになります。',
          '集計タブで、1 人ずつの夜勤回数・土日祝の出勤・最大連勤を確かめられます。新人とベテランの組み合わせなど、細かな配置は手で入れて固定してから自動作成すると、残りを埋められます。',
        ],
      },
    ],
    steps: ['テンプレート「病棟（2 交代）」で始める', 'スタッフと勤務日数の上限・下限を登録', '希望休を取り込み、条件を設定して自動作成', '夜勤回数を集計で確かめて印刷'],
    faq: [
      { q: '3 交代にもできますか？', a: '勤務パターンに「準夜」「深夜」を足せばできます。深夜のように日をまたぐ勤務は、種類を「夜勤（翌日にまたぐ）」にしてください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'arubaito',
    path: 'arubaito/',
    name: 'アルバイトのシフト表',
    tab: 'members',
    template: 'simple',
    view: 'month',
    title: 'アルバイト・パートのシフト表の作成（無料）｜日数・時間の上限と希望休｜Kinmu',
    description:
      'アルバイト・パートのシフト表を無料で作成。人ごとの月の勤務日数・勤務時間の上限と下限、入れる時間帯、希望休の受付、勤務時間と人件費の目安の集計、スマホで見られる画像やカレンダー（iCal）での共有に対応。',
    h1: 'アルバイト・パートのシフト表',
    lead: '「月 80 時間まで」「週末だけ」などの条件と希望休を入れて、公平なシフトを自動作成。',
    sections: [
      {
        h: '一人ひとりの条件を、そのまま入れる',
        body: [
          'メンバーごとに、月の勤務日数と勤務時間の上限・下限、入れる勤務パターン（「遅番だけ」など）、時給を入れられます。自動作成はその範囲の中で、勤務日数がなるべく公平になるように割り当てます。',
          '扶養の範囲などで働く時間を調整したい人は、勤務時間の上限を目安として設定できます（年収の扱いは、各制度の決まりを確認してください）。',
        ],
      },
      {
        h: 'できたシフトはスマホで共有',
        body: ['表を画像（PNG）で保存してグループに送ったり、1 人分のシフトを iCal ファイルにしてスマホのカレンダーに入れたりできます。'],
      },
    ],
    steps: ['「メンバー」でアルバイト・パートを登録し、日数・時間の上限と時給を入れる', '受付 URL で希望休を集める', '自動作成して手直し', '画像や iCal で共有、印刷して掲示'],
    faq: [
      { q: '週に 2 日だけの人はどう設定しますか？', a: '月の勤務日数の上限を 8〜9 日のように入れてください。曜日を決めたい場合は、その曜日のセルに勤務を入れて固定するか、ほかの日を希望休にします。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'kibou-kyuu',
    path: 'kibou-kyuu/',
    name: '希望休の集計',
    tab: 'kibou',
    template: 'simple',
    view: 'month',
    title: '希望休の受付と集計（無料）｜URL を送って返信を貼るだけ・サーバー不要｜Kinmu',
    description:
      '希望休を無料で集計。受付用の URL をメンバーに送ると、スマホで名前と希望日を選んで返信用の文字列をコピーするだけ。返ってきた文字列をまとめて貼り付けると、シフト表の希望休に取り込まれ、自動作成で勤務にならないようにします。',
    h1: '希望休の受付と集計',
    lead: 'URL を送って、返ってきた文字列を貼るだけ。紙やチャットの希望を手で写す手間がなくなります。',
    sections: [
      {
        h: 'サーバーを使わない希望休の受付',
        body: [
          '「希望休」タブで受付用の URL を作り、LINE やメールでメンバーに送ります。URL を開いた人は、自分の名前を選び、カレンダーで休み希望の日（や「早番の希望」など）をタップするだけです。',
          '最後に出てくる返信用の文字列をコピーして送ってもらい、作る人はそれをまとめて貼り付けて「取り込む」を押します。URL には月とメンバー名だけが入り、「#」より後ろに入れているので、サーバーには届きません。',
        ],
      },
      {
        h: '手書きの希望もそのまま読み取り',
        body: ['「山田 3,7,15」「佐藤: 10-12」のように、名前と日付だけの短いメッセージも読み取れます。取り込んだ希望はシフト表のマスに印で表示され、自動作成で希望休の日は勤務になりません。'],
      },
    ],
    steps: ['「希望休」タブで受付 URL を作ってメンバーに送る', 'メンバーは名前と希望日を選んで、返信用の文字列を送る', '返ってきた文字列をまとめて貼り付けて取り込む', '自動作成で希望休を守ったシフトを作る'],
    faq: [
      { q: 'メンバーもこのツールを使う必要がありますか？', a: '受付 URL をスマホのブラウザで開くだけで、登録やアプリは不要です。返信は普段使っている LINE やメールで送れます。' },
      { q: '希望休が多すぎて人が足りない日は？', a: '自動作成は希望休を優先して守り、足りない人数を「人数不足」として一覧に出します。希望の多い日はメンバーと相談して調整してください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'shukei',
    path: 'shukei/',
    name: '勤務時間・人件費の集計',
    tab: 'summary',
    template: 'simple',
    view: 'month',
    title: 'シフトの勤務時間・人件費の集計（無料）｜日数・夜勤・土日祝・過不足｜Kinmu',
    description:
      'シフト表から勤務日数・勤務時間・夜勤回数・土日祝の出勤・最大連勤・人件費の目安を人ごとに自動集計。日ごとの人数の過不足を色で表示し、勤務パターンごとの回数もわかります。無料・登録不要。',
    h1: '勤務時間・人件費の集計',
    lead: 'シフトを入れるだけで、人ごとの日数・時間・夜勤と、日ごとの人数の過不足を自動で集計。',
    sections: [
      {
        h: '人ごと・日ごとの集計',
        body: [
          '人ごとに、勤務日数・休みの日数・勤務時間（実働）・夜勤回数・土日祝の出勤・最大連勤・勤務パターンごとの回数・人件費の目安を表にします。上限・下限を超えた所は色で知らせます。',
          '日ごとには、勤務パターンごとの「入っている人数 ／ 必要人数」を、不足は赤・超過は青・ちょうどは緑で表示します。合計人数と合計時間も日ごとに出ます。',
        ],
      },
      { h: '集計の考え方', body: ['勤務時間は「終了−開始−休憩」です。夜勤のように日をまたぐ勤務は、開始日の勤務として数えます。人件費の目安は、時給 × 実働時間に、22 時〜翌 5 時の時間の 25% の割増を目安として足したものです。', LEGAL_NOTE] },
    ],
    steps: ['シフト表に勤務を入れる（自動作成でも手入力でも）', '「メンバー」で時給を入れる', '「集計」タブを開く', '過不足を見てシフト表を手直し'],
    faq: [
      { q: '集計を Excel に持っていけますか？', a: '「印刷・出力」の CSV には、シフトと一緒に人ごとの勤務日数・勤務時間・夜勤・土日祝の回数と、日ごとの人数が入ります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'insatsu',
    path: 'insatsu/',
    name: '月間シフト表の印刷',
    tab: 'output',
    template: 'simple',
    view: 'month',
    title: '月間シフト表の印刷・PDF（無料）｜A4 横・A3 横に 1 か月を 1 枚で｜Kinmu',
    description:
      '月間シフト表を A4 横・A3 横に 1 枚で印刷。カラー・白黒の切り替え、勤務日数と時間の列、勤務パターンの凡例、祝日の表示、連絡事項のメモに対応。印刷の画面から PDF で保存できます。画面のボタンや広告は印刷されません。',
    h1: '月間シフト表の印刷（A4・A3 横）',
    lead: '1 か月分を 1 枚に。カラーでも白黒でも見やすく、PDF にしてそのまま共有できます。',
    sections: [
      {
        h: '用紙に合わせて、mm 単位でレイアウト',
        body: [
          '印刷は用紙（A4 横・A3 横）から、氏名の列・日付の列・集計の列の幅と行の高さを mm 単位で計算して、1 か月分が 1 枚に収まるようにしています。土日祝は見出しに色がつき、表の下に勤務パターンの凡例と日ごとの人数が入ります。',
          '白黒にすると、セルの色を消して記号だけで見やすくします。コピー機で配る掲示用に向いています。',
        ],
      },
    ],
    steps: ['「印刷・出力」タブを開く', '用紙（A4 横・A3 横）と色を選び、プレビューで確かめる', '「印刷する・PDF で保存」を押す', 'PDF にするときは送信先を「PDF に保存」に'],
    faq: [
      { q: '印刷すると小さくなります', a: 'ブラウザの印刷の設定で「倍率」を「既定」または 100% に、「余白」を「既定」にしてください。メンバーが多いときは A3 横にすると大きく印刷できます。' },
      { q: 'スマホからも印刷できますか？', a: 'スマホのブラウザの共有メニューから「プリント」を選ぶと印刷・PDF 保存ができます。レイアウトはパソコンと同じです。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'excel',
    path: 'excel/',
    name: 'Excel で開けるシフト表',
    tab: 'output',
    template: 'simple',
    view: 'month',
    title: 'シフト表を Excel で開ける CSV に（無料）｜文字化けしない・貼り付けにも対応｜Kinmu',
    description:
      'シフト表を Excel で開ける CSV（文字化けしない BOM 付き UTF-8）に保存。勤務日数・時間の集計と日ごとの人数つき。Excel やスプレッドシートのセルをコピーしてシフト表に貼り付けることもできます。無料・登録不要。',
    h1: 'Excel で開けるシフト表（CSV）',
    lead: '作ったシフトを Excel 用の CSV に。Excel のセルをコピーして貼り付けることもできます。',
    sections: [
      {
        h: 'Excel で文字化けしない CSV',
        body: [
          '「Excel 用 CSV」は、先頭に BOM を付けた UTF-8 で保存するので、ダブルクリックで開いても日本語が文字化けしません。1 行目に日付と曜日、2 行目からメンバーごとのシフト、右に勤務日数・勤務時間・夜勤・土日祝、下に日ごとの人数が入ります。',
          'Google スプレッドシートや Numbers には「CSV（UTF-8）」が便利です。記号（早・遅）の代わりに勤務名（早番・遅番）で書き出すこともできます。',
        ],
      },
      {
        h: 'Excel から貼り付けて続きを作る',
        body: ['Excel やスプレッドシートで記号（早・遅・休 など）が入ったセルをコピーし、シフト表のマスを選んで Ctrl + V で貼り付けると、勤務パターンとして入ります。今までの Excel のシフト表から移るときに便利です。'],
      },
    ],
    steps: ['シフト表を作る（自動作成・手入力・Excel からの貼り付け）', '「印刷・出力」タブを開く', '「Excel 用 CSV」を押して保存', 'Excel で開いて、必要なら書式を整える'],
    faq: [
      { q: 'Excel のファイル（.xlsx）では保存できますか？', a: 'CSV で保存します。Excel で開いたあと「名前を付けて保存」で Excel ブック（.xlsx）にできます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'yakin',
    path: 'yakin/',
    name: '夜勤のある勤務表',
    tab: 'auto',
    template: 'kaigo',
    view: 'month',
    title: '夜勤のある勤務表の自動作成（無料）｜夜勤明け・回数をそろえる｜Kinmu',
    description:
      '夜勤を含む勤務表を無料で自動作成。夜勤の翌日を明けに、明けの翌日を休みにする設定、連勤上限（明けも連勤に数える）、夜勤に入れる人の指定、夜勤回数の公平化、深夜時間と割増の目安の集計に対応。',
    h1: '夜勤のある勤務表（夜勤明けに対応）',
    lead: '夜勤の翌日は明け、明けの翌日は休み。夜勤の回数を人ごとにそろえて自動作成します。',
    sections: [
      {
        h: '夜勤・明け・休みの並びを守る',
        body: [
          '勤務パターンの種類を「夜勤（翌日にまたぐ）」にすると、自動作成で夜勤の翌日に「明け」（明けのパターンが無ければ休み）が入ります。「明けの翌日も休みにする」もオンにできます。翌日が希望休の人には、その前日の夜勤を入れません。',
          '連続勤務の数え方では、明けも夜勤の続きとして数えます。夜勤の回数は人ごとに偏らないように割り当て、集計タブで回数と深夜（22 時〜翌 5 時）の時間を確かめられます。',
        ],
      },
      { h: '夜勤の扱いについて', body: [LEGAL_NOTE] },
    ],
    steps: ['勤務パターンで夜勤の種類を「夜勤（翌日にまたぐ）」にする', '夜勤に入れる人を「メンバー」で指定', '「自動作成」で夜勤の必要人数と条件を設定', '自動作成して、集計で夜勤回数を確認'],
    faq: [
      { q: '夜勤明けの日は勤務日数に入りますか？', a: '入れません。明けは勤務時間 0 で、勤務日数・時間の集計には入りませんが、連続勤務の数には入ります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'shuukan',
    path: 'shuukan/',
    name: '週間シフト表',
    tab: 'grid',
    template: 'simple',
    view: 'week',
    title: '週間シフト表の作成（無料）｜1 週間ずつ見やすく・スマホでも編集｜Kinmu',
    description:
      '週間シフト表を無料で作成。1 週間（月曜はじまり）ずつ大きく表示して、スマホでも見やすく編集できます。月間の表と同じデータなので、自動作成・集計・印刷・CSV もそのまま。登録不要。',
    h1: '週間シフト表（1 週間ずつ表示）',
    lead: '1 週間ずつ大きく表示。スマホでの確認や、週ごとの手直しに。',
    sections: [
      {
        h: '月間と週間を切り替えて',
        body: [
          'シフト表の「週間」を押すと、月曜はじまりで 1 週間ずつ表示します。「前の週」「次の週」で移動でき、マスが大きくなるのでスマホでもタップしやすくなります。',
          '週間と月間は同じシフト表なので、週間で直した所は月間の表・集計・印刷にもそのまま反映されます。',
        ],
      },
    ],
    steps: ['シフト表の「週間」を押す', '「前の週」「次の週」で移動', 'タップやキーボードで手直し', '月間に戻して印刷'],
    faq: [{ q: '週の始まりを日曜にできますか？', a: '週間の表示は月曜はじまりです。印刷や CSV は 1 か月分をまとめて出力します。' }, ...COMMON_FAQ],
    priority: '0.6',
  },
  {
    id: 'getsukan',
    path: 'getsukan/',
    name: '月間シフト表',
    tab: 'grid',
    template: 'simple',
    view: 'month',
    title: '月間シフト表の作成（無料）｜1 か月を一覧で・祝日表示・人数の過不足｜Kinmu',
    description:
      '月間シフト表を無料で作成。1 か月を一覧で表示し、土日・祝日（内閣府「国民の祝日」2026〜2027 年を内蔵）を色分け、日ごとの人数の過不足を表の下に表示。翌月の表も、メンバーと条件を引き継いでワンタップで作れます。',
    h1: '月間シフト表（1 か月を一覧で）',
    lead: '1 か月を 1 枚の表で。祝日の表示と、日ごとの人数の過不足つき。',
    sections: [
      {
        h: '1 か月を見渡して、足りない日をすぐ見つける',
        body: [
          '表の下に、勤務パターンごとの「入っている人数 ／ 必要人数」が日ごとに出て、不足は赤、超過は青、ちょうどは緑で表示されます。土日は見出しの色で、祝日は「祝」で表示します。',
          '祝日は内閣府の「国民の祝日について」をもとに、2026 年と 2027 年分を内蔵しています（振替休日・国民の休日を含む）。',
        ],
      },
      {
        h: '翌月の表はワンタップで',
        body: ['「翌月の表を作る」を押すと、メンバー・勤務パターン・必要人数・条件を引き継いだ翌月の表ができます。シフト表はいくつでも端末に保存でき、上の一覧から切り替えられます。'],
      },
    ],
    steps: ['シフト表を作る（自動作成・手入力）', '表の下の人数の過不足を確かめる', '手直しして印刷', '「翌月の表を作る」で次の月へ'],
    faq: [{ q: '過去の月の表も残せますか？', a: '残せます。月ごとに別のシフト表として端末に保存され、上の「シフト表」の一覧から開けます。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'calendar',
    path: 'calendar/',
    name: 'シフトをカレンダーに',
    tab: 'output',
    template: 'simple',
    view: 'month',
    title: 'シフトをスマホのカレンダーに入れる（iCal・無料）｜Google・iPhone 対応｜Kinmu',
    description:
      '1 人分のシフトを iCal（.ics）ファイルにして、iPhone・Android・Google カレンダー・Outlook に読み込めます。勤務は開始・終了の時刻つき、夜勤は翌日の終了時刻まで。休みを終日の予定として入れることもできます。',
    h1: 'シフトをスマホのカレンダーに（iCal）',
    lead: '1 人分のシフトを .ics ファイルに。カレンダーに読み込めば、勤務が予定として入ります。',
    sections: [
      {
        h: '勤務を時刻つきの予定に',
        body: [
          '「印刷・出力」の「個人のシフトをカレンダーに」でメンバーを選び、「カレンダー用ファイル（.ics）」を押すと、その人のその月の勤務が予定になったファイルができます。勤務名と時刻（例: 早番 9:00〜17:00）が入り、夜勤は翌日の終了時刻までの予定になります。',
          'ファイルをメンバーに送り、スマホで開いてカレンダーに追加してもらいます。Google カレンダーはパソコンの「設定」→「インポート」から読み込めます。',
        ],
      },
    ],
    steps: ['シフト表を作る', '「印刷・出力」でメンバーを選ぶ', '「カレンダー用ファイル（.ics）」で保存', 'メンバーに送って、カレンダーに読み込んでもらう'],
    faq: [{ q: 'シフトを直したら、カレンダーも変わりますか？', a: '自動では変わりません。直したあとにもう一度ファイルを作って読み込むと、同じ日の予定は同じ ID なので、多くのカレンダーでは上書きされます。' }, ...COMMON_FAQ],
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
    `<meta property="og:image:alt" content="${SITE_NAME} シフト表・勤務表の自動作成・印刷・集計">`,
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
      name: `${p.id === 'top' ? 'シフト表' : p.name}の作り方`,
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
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'シフト表の作成（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="data-h">
  <h2 id="data-h">入力内容の扱いと祝日の出典</h2>
  <p>自動作成・集計・印刷はすべてお使いの端末の中で行い、メンバー・シフト・希望休は端末のブラウザ（localStorage）にだけ保存します。運営者を含む第三者には送信しません。</p>
  <p>祝日は${esc(HOLIDAY_SOURCE)}（<a href="${HOLIDAY_SOURCE_URL}" rel="noopener">${HOLIDAY_SOURCE_URL}</a>）をもとに、2026 年・2027 年分（振替休日・国民の休日を含む）を内蔵しています。</p>
  <p>${esc(LEGAL_NOTE)}</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別の使い方</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

/** 全ページ共通のフッター */
export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(`<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`, appsRoot);
}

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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tab="${p.tab}" data-template="${p.template}" data-view="${p.view}"`);
}
