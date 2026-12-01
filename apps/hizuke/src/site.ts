/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。
 * DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import type { ToolId } from './meta.ts';
export type { ToolId } from './meta.ts';
export { TOOLS } from './meta.ts';
import { ageTableRows, eto, gradeTable } from './lib/age.ts';
import { formatJa, fromSerial, toSerial, WEEKDAYS, weekday } from './lib/date.ts';
import { holidaysOfYear, isForecastYear, OFFICIAL_UNTIL } from './lib/holidays.ts';
import { yearWarekiLabel, ERAS } from './lib/wareki.ts';
import { DEFAULT_BIZ, countBusinessDays } from './lib/business.ts';
import { longWeekends } from './lib/calendar.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Hizuke';
export const APP_NAME_JA = 'ひづけ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/hizuke/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Hizuke';


export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  tool: ToolId;
  /** ツールの初期値（URL に状態が無いとき） */
  init?: Record<string, string>;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
  /** 静的な表など（JS なしで読める本文） */
  extra?: (base: string) => string;
  /** パンくずの親（無ければトップの直下） */
  parent?: string;
};


const COMMON_FAQ: Faq[] = [
  {
    q: '入力した日付や内容はどこかに送信されますか？',
    a: '送信されません。計算はすべてお使いのブラウザの中で行っています。計算履歴と設定はブラウザ（localStorage）にだけ保存され、運営者のサーバーには届きません。',
  },
  {
    q: '無料で使えますか？ 登録は必要ですか？',
    a: '無料で、登録やログインも不要です。スマホ・タブレット・パソコンのブラウザで開くだけで使えます。',
  },
  {
    q: '計算結果を人に送るには？',
    a: '「URL をコピー」を押すと、入力した日付や条件が入った URL がコピーされます。その URL を開くと同じ計算結果が表示されます。',
  },
  {
    q: '祝日はいつの分まで対応していますか？',
    a: `1948 年（祝日法の施行）から 2099 年までの祝日・振替休日・国民の休日を計算しています。春分の日・秋分の日は毎年 2 月の官報で翌年分が決まるため、${OFFICIAL_UNTIL + 1} 年以降は天文計算による予測です。`,
  },
];

const thisYearPlaceholder = '{{YEAR}}';

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  tool: 'nissu',
  title: '日付計算・日数計算・年齢計算・和暦変換｜Hizuke（ひづけ）無料',
  description:
    '日数計算、何日後・何日前、土日祝を除く営業日、締め切り（○日以内・○か月後の月末）、年齢・学年（早生まれ）、和暦⇔西暦、時間計算をひとつに。入力しながら結果が出て、URL で共有、カレンダー（.ics）にも追加できます。',
  h1: '日付の計算、まとめてひとつで',
  lead: '日数・何日後・営業日・締め切り・年齢・和暦・時間。入力したそばから答えが出ます。祝日（振替休日・国民の休日）にも対応。',
  sections: [
    {
      h: 'Hizuke でできること',
      body: [
        '2 つの日付の間の日数（当日を含む・含まない）と、○週○日・○か月○日・○年○か月での表し方。',
        '○日後・○週間後・○か月後（月末の扱いつき）、土日・祝日・会社の休みを除く営業日の計算。',
        '「申請から 14 日以内」「3 か月後の月末」などの期限の計算と、残り日数のカウントダウン。カレンダーアプリに追加できる .ics ファイルも作れます。',
        '満年齢・数え年・学年（早生まれ）・干支・星座、和暦と西暦の変換（元年・改元日の扱いつき）、勤務時間や時給の計算。',
      ],
    },
  ],
  steps: ['上のタブで計算したいものを選びます。', '日付を入力します（2026/12/1・R8.12.1・12/1・「明日」なども OK。◀ ▶ で 1 日ずつ動かせます）。', '結果は入力と同時に表示されます。「コピー」で結果を、「URL をコピー」で条件ごと共有できます。'],
  faq: COMMON_FAQ,
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'nissu',
    path: 'nissu/',
    name: '日数計算',
    tool: 'nissu',
    title: '日数計算（日付から日付まで何日？）当日を含む・含まない｜Hizuke',
    description: '2 つの日付の間が何日かを計算。当日を含む／含まないの切り替え、○週○日・○か月○日・○年○か月○日、営業日数、曜日ごとの日数も表示します。',
    h1: '日数計算 — 日付から日付まで何日？',
    lead: '開始日と終了日を入れるだけ。「当日を含む」「両端を含む」も切り替えられます。',
    sections: [
      {
        h: '「当日を含む」と「含まない」の違い',
        body: [
          '12 月 1 日から 12 月 3 日までは、差は 2 日ですが、両方の日を数えると 3 日間です。宿泊なら「2 泊 3 日」の関係です。',
          '期間の日数（○日間）を数えるときは「両端を含む」、日付の差（○日後）を知りたいときは「含まない」を選びます。法律の期間は原則として初日を数えません（初日不算入）。',
        ],
      },
      {
        h: '○か月○日の数え方',
        body: ['開始日の「応当日」（同じ日付）までを 1 か月と数えます。1 月 31 日のように翌月に同じ日が無いときは、その月の末日を応当日とみなします。'],
      },
    ],
    steps: ['開始日と終了日を入力します。', '必要なら「当日を含む（両端を含む）」に切り替えます。', '日数・週・月・年での表し方と、営業日数・曜日ごとの日数が表示されます。'],
    faq: [
      { q: '今日から○月○日まであと何日か知りたい', a: '開始日を「今日」のままにして、終了日に目的の日付を入れてください。「あと○日」と表示されます。' },
      { q: '終了日が開始日より前でも計算できますか？', a: 'できます。「○日前」として表示します。' },
      { q: 'うるう年は考慮されますか？', a: '考慮しています。2 月 29 日がある年は 1 年を 366 日として数えます。' },
      ...COMMON_FAQ.slice(0, 1),
    ],
    priority: '0.9',
  },
  {
    id: 'nanichigo',
    path: 'nanichigo/',
    name: '何日後・何日前',
    tool: 'nanichigo',
    title: '何日後・何日前の計算（○週間後・○か月後も）｜Hizuke',
    description: '基準日から 100 日後・30 日前・2 週間後・3 か月後・1 年後が何月何日（何曜日）かを計算。月末の扱い、営業日での計算、よく使う日数の一覧つき。',
    h1: '何日後・何日前の計算',
    lead: '「100 日後は何曜日？」「3 か月後は？」がすぐわかります。月末の扱いも明示します。',
    sections: [
      {
        h: '○か月後の月末の扱い',
        body: [
          '1 月 31 日の 1 か月後のように、その月に同じ日が無いときは月末（2 月 28 日、うるう年は 29 日）にします。',
          '「3 か月後の月末」のような締め切りは、期限・締め切りの計算をお使いください。',
        ],
      },
      { h: 'よく使う日数', body: ['お食い初め（生後 100 日）、出産予定日の計算、試験までのカウントダウン、契約の 30 日前の通知など、よく使う日数をワンタップで入れられます。'] },
    ],
    steps: ['基準日を入力します（最初は今日）。', '日数と単位（日・週・か月・年）、「後」か「前」を選びます。', '結果の日付と曜日・和暦が表示されます。よく使う日数の一覧もあります。'],
    faq: [
      { q: '基準日は 1 日目に数えますか？', a: '数えません。「1 日後」は翌日です。基準日を 1 日目として数えたいときは「基準日を 1 日目に数える」をオンにしてください（100 日目 = 99 日後）。' },
      { q: '営業日で数えたい', a: '「営業日で数える」をオンにすると、土日・祝日を除いて数えます。会社の休みは営業日計算のページで設定できます。' },
      { q: '生後 100 日（お食い初め）はいつ？', a: '生まれた日を 1 日目として数えるのが一般的です。基準日に誕生日を入れ、「基準日を 1 日目に数える」をオンにして 100 日後を見てください。' },
      ...COMMON_FAQ.slice(0, 1),
    ],
    priority: '0.9',
  },
  {
    id: 'eigyoubi',
    path: 'eigyoubi/',
    name: '営業日計算',
    tool: 'eigyoubi',
    title: '営業日計算（土日祝を除く・年末年始も）○営業日後と営業日数｜Hizuke',
    description: '土日・祝日（振替休日・国民の休日を含む）を除いた営業日数と、○営業日後・○営業日前を計算。年末年始・お盆・独自の休業日、定休日の曜日も設定できます。',
    h1: '営業日計算 — 土日祝を除いて数える',
    lead: '○営業日後の日付と、期間の営業日数。年末年始などの会社の休みや、定休日の曜日も追加できます。',
    sections: [
      {
        h: '営業日の数え方',
        body: [
          '「5 営業日後」は、基準日の翌営業日を 1 営業日目として数えます。基準日を 1 日目に数える会社もあるので、社内のルールを確かめてください。',
          '祝日は、国民の祝日に加えて振替休日・国民の休日も休みとして扱います。',
        ],
      },
      { h: '会社の休みを追加する', body: ['年末年始（12/29〜1/3）・お盆（8/13〜8/16）をワンタップで追加できます。創立記念日などの特定の日や、水曜定休などの曜日も設定できます。'] },
    ],
    steps: ['「○営業日後を求める」か「営業日数を数える」を選びます。', '日付と営業日数を入れます。', '休みにする曜日・祝日・会社の休みを設定します（設定は URL にも入ります）。'],
    faq: [
      { q: '銀行の営業日と同じですか？', a: '銀行は土日・祝日と 12/31〜1/3 が休みです。「年末年始」を追加し、期間を 12/31〜1/3 に変えると近くなります。' },
      { q: '振替休日は休みに入りますか？', a: '入ります。国民の休日（祝日に挟まれた平日）も休みとして数えます。' },
      { q: '月の最終営業日を知りたい', a: '営業日数を数えるモードで、結果の下に「月の第 1 営業日・最終営業日」を表示しています。' },
      ...COMMON_FAQ.slice(3, 4),
    ],
    priority: '0.9',
  },
  {
    id: 'kigen',
    path: 'kigen/',
    name: '期限・締め切りの計算',
    tool: 'kigen',
    title: '期限・締め切りの計算（○日以内・○か月後の月末）カウントダウン・カレンダー登録｜Hizuke',
    description: '「申請から 14 日以内」「3 か月以内」「翌月末」「5 営業日以内」などの期限を、民法の期間の計算（初日不算入・応当日の前日）に沿って計算。休日なら翌営業日、残り日数のカウントダウン、.ics でカレンダーに追加。',
    h1: '期限・締め切りの計算',
    lead: '「○日以内」「○か月後の月末」をまちがえずに。休日に当たったときの扱い、残り日数、カレンダー登録まで。',
    sections: [
      {
        h: '法律の期間の数え方（民法 140〜143 条）',
        body: [
          '日・週・月・年で決められた期間は、原則として初日を数えず、翌日から数えます（初日不算入）。12 月 1 日に届いた通知の「14 日以内」は 12 月 15 日までです。',
          '週・月・年の期間は、起算日の応当日の前日で終わります。応当日が無いとき（1 月 30 日から 1 か月など）は、その月の末日で終わります。',
          '期間の末日が日曜・祝日などの休日に当たり、その日に取引をしない慣習があるときは、翌日に満了します。手続きの窓口によって扱いが違うことがあるので、提出先の案内も確かめてください。',
        ],
      },
    ],
    steps: ['起算日（通知を受けた日・申請日など）を入れます。', '「○日以内」「○か月以内」「○か月後の月末」などのルールと数を選びます。', '休日に当たったときの扱いを選ぶと、期限と残り日数が出ます。「カレンダーに追加」で .ics を保存できます。'],
    faq: [
      { q: '「14 日以内」に初日は含まれますか？', a: '法律上の期間は原則として初日を含みません（午前 0 時から始まる場合を除く）。会社の規程などで初日を含むときは「初日を含む」をオンにしてください。' },
      { q: 'カレンダーに追加するには？', a: '「カレンダーに追加（.ics）」を押すとファイルが保存されます。iPhone はファイルを開くと「カレンダーに追加」、Google カレンダーはパソコンの「設定 → インポート」から読み込めます。通知（前日・3 日前など）も付けられます。' },
      { q: '期限の計算結果は正式なものですか？', a: '一般的な数え方による目安です。役所の手続き・契約・裁判などの期限は、提出先や専門家の案内を必ず確かめてください。' },
      ...COMMON_FAQ.slice(0, 1),
    ],
    priority: '0.9',
  },
  {
    id: 'nenrei',
    path: 'nenrei/',
    name: '年齢計算',
    tool: 'nenrei',
    title: '年齢計算（満年齢・数え年・学年・干支・星座）生年月日から｜Hizuke',
    description: '生年月日から満年齢・数え年・学年（早生まれ対応）・干支・星座・次の誕生日まであと何日・生まれてからの日数を計算。基準日を変えて「○年○月時点の年齢」も。',
    h1: '年齢計算 — 生年月日から',
    lead: '満年齢・数え年・学年（早生まれ）・干支・星座・次の誕生日。基準日を変えれば、過去や未来の年齢もわかります。',
    sections: [
      {
        h: '満年齢と数え年',
        body: [
          '満年齢は生まれたときを 0 歳とし、誕生日ごとに 1 歳増えます。数え年は生まれたときを 1 歳とし、元日ごとに 1 歳増えます。長寿のお祝いや厄年は数え年で数えるのが伝統です（還暦は満 60 歳）。',
          '2 月 29 日生まれの人は、うるう年でない年は 3 月 1 日に 1 歳増えるものとして計算しています（法律上は 2 月 28 日の終わりに年をとります）。',
        ],
      },
    ],
    steps: ['生年月日を入れます（和暦 S60.5.3 なども可）。', '基準日は最初は今日です。過去・未来の日付にも変えられます。', '年齢・学年・干支・星座などがまとめて表示されます。'],
    faq: [
      { q: '早生まれとは？', a: '1 月 1 日〜4 月 1 日生まれのことです。法律上、年齢は誕生日の前日に 1 つ増えるため、4 月 1 日生まれは前の学年に入ります。' },
      { q: '学年はどう決まりますか？', a: '4 月 2 日〜翌年 4 月 1 日生まれが同じ学年です。満 6 歳になった後の最初の 4 月に小学校に入学します。' },
      { q: '干支は生まれた年で決まりますか？', a: 'はい、一般的には生まれた年（1 月 1 日〜12 月 31 日）の干支です。立春（2 月 4 日ごろ）で区切る考え方もあります。' },
      ...COMMON_FAQ.slice(0, 1),
    ],
    priority: '0.9',
  },
  {
    id: 'gakunen',
    path: 'gakunen/',
    name: '学年早見表・早生まれ',
    tool: 'nenrei',
    title: '学年早見表（早生まれ対応）入学・卒業年の計算｜Hizuke',
    description: '生年月日から今の学年と、小学校・中学校・高校・大学の入学・卒業の年を計算。4 月 1 日生まれ・4 月 2 日生まれの違い（早生まれ）にも対応。年度ごとの学年早見表つき。',
    h1: '学年早見表と入学・卒業年の計算',
    lead: '生年月日から、いまの学年と入学・卒業の年がわかります。4 月 1 日生まれは早生まれで、前の学年に入ります。',
    init: { focus: 'school' },
    sections: [
      { h: '同じ学年になる生年月日', body: ['4 月 2 日から翌年 4 月 1 日までに生まれた子が同じ学年です。1 月 1 日〜4 月 1 日生まれを「早生まれ」といいます。'] },
      { h: '履歴書の入学・卒業年', body: ['浪人・留年・飛び級が無い場合（ストレート）の年を表示します。和暦も併記するので、履歴書の学歴欄にそのまま使えます。'] },
    ],
    steps: ['生年月日を入れます。', '今の学年と、入学・卒業の年の一覧が表示されます。', '下の早見表で年度ごとの学年と生年月日の範囲を確かめられます。'],
    faq: [
      { q: '4 月 1 日生まれは早生まれですか？', a: 'はい。法律上、4 月 1 日生まれの人は 3 月 31 日の終わりに年をとるため、早生まれとして前の学年に入ります。' },
      { q: '幼稚園の年少・年中・年長は？', a: '年少は 3 歳になる年度、年中は 4 歳、年長は 5 歳になる年度です（3 年保育）。' },
      { q: '大学卒業の年は？', a: '4 年制大学にストレートで進学した場合の年を表示しています。6 年制や短大・専門学校は年数を調整してください。' },
    ],
    priority: '0.8',
    parent: 'nenrei',
  },
  {
    id: 'wareki',
    path: 'wareki/',
    name: '和暦⇔西暦変換',
    tool: 'wareki',
    title: '和暦⇔西暦 変換（令和・平成・昭和・大正・明治）元年・改元日に対応｜Hizuke',
    description: '和暦（令和・平成・昭和・大正・明治）と西暦を相互に変換。「R6.4.1」「平成元年」「S64」なども入力でき、平成31年5月1日のような改元後の日付も正しい和暦を案内します。',
    h1: '和暦⇔西暦の変換',
    lead: '令和○年は西暦何年？ 1989 年は昭和 64 年？ 平成元年？ 改元日まで考えて変換します。',
    sections: [
      {
        h: '改元日と元年',
        body: [
          '令和は 2019 年 5 月 1 日から、平成は 1989 年 1 月 8 日から、昭和は 1926 年 12 月 25 日から、大正は 1912 年 7 月 30 日からです。改元の年は 1 つの西暦年に 2 つの和暦があります（2019 年は平成 31 年 4 月 30 日まで、令和元年 5 月 1 日から）。',
          '各元号の最初の年は「元年」と書きます。書類によっては「1 年」と書いてもかまいません。',
        ],
      },
      { h: '計算のしかた', body: ['令和 = 西暦 − 2018、平成 = 西暦 − 1988、昭和 = 西暦 − 1925、大正 = 西暦 − 1911、明治 = 西暦 − 1867 です。'] },
    ],
    steps: ['和暦または西暦を入力します（「令和6年」「R6.4.1」「2024」など）。', '変換結果と、改元の年なら両方の和暦が表示されます。', '存在しない年（平成 32 年など）は、正しい和暦を案内します。'],
    faq: [
      { q: '平成 31 年 5 月 1 日は正しいですか？', a: '2019 年 5 月 1 日は令和元年 5 月 1 日です。平成は 2019 年 4 月 30 日までです。ただし改元前に作られた書類などで平成 31 年 5 月以降の表記が使われていることがあり、その場合も同じ日を指します。' },
      { q: '明治より前（江戸時代）は変換できますか？', a: '明治から令和までに対応しています。明治 5 年までは旧暦が使われていたため、それ以前の月日は新暦に置きかえた参考値です。' },
      { q: 'アルファベットの略号は？', a: '明治 M・大正 T・昭和 S・平成 H・令和 R です。「H31.4.30」のように入力できます。' },
    ],
    priority: '0.9',
  },
  {
    id: 'jikan',
    path: 'jikan/',
    name: '時間計算',
    tool: 'jikan',
    title: '時間計算（時刻の差・勤務時間の合計・時給計算）深夜・残業も｜Hizuke',
    description: '開始と終了の時刻から経過時間を計算。複数日の勤務時間の合計（休憩を引く・日付またぎ）、時給×時間の給与の目安（深夜・時間外の割増）、時間の足し算、10 進数（7.5 時間）との変換も。',
    h1: '時間計算 — 時刻の差・勤務時間・時給',
    lead: '9:00〜18:00 で休憩 1 時間なら？ 夜勤の深夜時間は？ 時給 1,200 円で今月いくら？ をまとめて。',
    sections: [
      {
        h: '勤務時間の計算',
        body: [
          '終了時刻が開始時刻より前なら、日付をまたいだ勤務として計算します（22:00〜6:00 は 8 時間）。休憩時間は分で入れます（60 または 1:00）。',
          '深夜（22 時〜翌 5 時）と、1 日 8 時間を超えた時間外の時間も表示します。割増（各 25%）を含めた給与の目安も出せます。実際の給与は会社の規程に従います。',
        ],
      },
    ],
    steps: ['「時刻の差」「勤務時間の合計」「時間の足し算」から選びます。', '時刻を入れます（9:00・900・9時 なども可）。', '時給を入れると給与の目安が出ます。'],
    faq: [
      { q: '7 時間 30 分は 10 進数で何時間？', a: '7.5 時間です。結果には「7:30」「7.5 時間」の両方を表示します。' },
      { q: '休憩は自動で引かれますか？', a: '入力した休憩時間だけを引きます。労働基準法では、6 時間を超える勤務で 45 分以上、8 時間を超える勤務で 1 時間以上の休憩が必要です。' },
      ...COMMON_FAQ.slice(0, 1),
    ],
    priority: '0.8',
  },
  {
    id: 'shukujitsu',
    path: 'shukujitsu/',
    name: '祝日カレンダー',
    tool: 'shukujitsu',
    title: `祝日一覧・連休カレンダー（振替休日・国民の休日つき）｜Hizuke`,
    description: '日本の祝日・振替休日・国民の休日の一覧と、3 連休以上の連休、年間の営業日数。年ごとのページと、カレンダーアプリに入れられる .ics の書き出しつき。',
    h1: '祝日一覧と連休カレンダー',
    lead: '今年と来年の祝日・振替休日・国民の休日、3 連休以上の連休がひと目でわかります。',
    sections: [
      {
        h: '振替休日と国民の休日',
        body: [
          '祝日が日曜日に当たったときは、その後の最初の平日が振替休日になります。前日と翌日が祝日の平日は「国民の休日」として休みになります（9 月のシルバーウィークなど）。',
          `春分の日・秋分の日は、前の年の 2 月に官報で公表されます。${OFFICIAL_UNTIL + 1} 年以降の日付は予測です。`,
        ],
      },
    ],
    steps: ['年を選びます。', '祝日の一覧とカレンダー、連休が表示されます。', '「カレンダーに追加（.ics）」でその年の祝日をまとめて取り込めます。'],
    faq: [
      { q: '祝日はいつ決まりますか？', a: '祝日は「国民の祝日に関する法律」で決まっています。春分の日・秋分の日だけは、毎年 2 月 1 日に国立天文台が翌年の日付を官報で公表します。' },
      { q: '年末年始（12/29〜1/3）は祝日ですか？', a: '祝日は元日（1 月 1 日）だけです。12/29〜1/3 は官公庁や多くの会社の休みですが、祝日ではありません。' },
      ...COMMON_FAQ.slice(3, 4),
    ],
    priority: '0.8',
  },
  {
    id: 'nenrei-hayamihyou',
    path: 'nenrei-hayamihyou/',
    name: '年齢早見表',
    tool: 'nenrei',
    title: `年齢早見表 ${thisYearPlaceholder}年（{{WAREKI}}）生まれ年・和暦・干支・数え年｜Hizuke`,
    description: `${thisYearPlaceholder}年の年齢早見表。生まれ年（西暦・和暦）ごとの満年齢（誕生日前・誕生日後）・数え年・干支と、還暦・古希などの長寿祝いを一覧にしました。年ごとの早見表もあります。`,
    h1: `年齢早見表（${thisYearPlaceholder}年）`,
    lead: '生まれ年ごとの満年齢（誕生日前・後）・数え年・干支の一覧です。上の計算機で生年月日から正確な年齢も出せます。',
    sections: [{ h: '早見表の見方', body: ['「誕生日後」はその年の誕生日を迎えた後の満年齢、「誕生日前」は迎える前の満年齢です。数え年は誕生日に関係なく、その年の間は同じです。'] }],
    steps: ['表から自分の生まれ年の行を探します。', '正確な年齢は、上の計算機に生年月日を入れて確かめます。'],
    faq: [
      { q: '和暦の元年が 2 つある年は？', a: '1989 年（昭和 64 年／平成元年）と 2019 年（平成 31 年／令和元年）は改元の年です。昭和 64 年は 1 月 7 日まで、平成 31 年は 4 月 30 日までです。' },
      { q: '別の年の早見表は？', a: 'ページの下の「年ごとの年齢早見表」から選べます。' },
    ],
    priority: '0.8',
    parent: 'nenrei',
  },
  {
    id: 'wareki-hayamihyou',
    path: 'wareki-hayamihyou/',
    name: '和暦早見表',
    tool: 'wareki',
    title: '和暦早見表（明治〜令和）西暦・和暦・干支・年齢の一覧｜Hizuke',
    description: '明治元年（1868 年）から令和までの西暦と和暦の対応表。改元の年（昭和 64 年／平成元年など）、干支、今年の満年齢も一覧に。',
    h1: '和暦早見表（明治〜令和）',
    lead: '西暦と和暦の対応を一覧にしました。改元の年は両方の元号を載せています。',
    sections: [{ h: '元号の期間', body: ERAS.map((e, i) => `${e.name}: ${formatJa(e.start, { weekday: false })}〜${ERAS[i + 1] ? formatJa(ERAS[i + 1].start - 1, { weekday: false }) : ''}`) }],
    steps: ['表から西暦または和暦の行を探します。', '月日まで変換したいときは、上の変換ツールに入力します。'],
    faq: [
      { q: '昭和 100 年は何年？', a: '昭和が続いていれば 2025 年が昭和 100 年に当たります。実際には 1989 年 1 月 8 日から平成です。' },
      { q: '令和の次の元号は？', a: '決まっていません。新しい元号が決まったら対応します。' },
    ],
    priority: '0.8',
    parent: 'wareki',
  },
];

/** 年ごとのページ（年齢早見表・祝日） */
export const AGE_TABLE_YEARS = Array.from({ length: 16 }, (_, i) => 2020 + i);
export const HOLIDAY_YEARS = Array.from({ length: 8 }, (_, i) => 2024 + i);

function ageYearPage(y: number): Page {
  const w = yearWarekiLabel(y);
  return {
    id: `nenrei-hayamihyou-${y}`,
    path: `nenrei-hayamihyou/${y}/`,
    name: `${y}年（${w}）の年齢早見表`,
    tool: 'nenrei',
    init: { on: `${y}-12-31` },
    title: `${y}年（${w}）の年齢早見表 生まれ年・干支・数え年｜Hizuke`,
    description: `${y}年（${w}）の年齢早見表。生まれ年（西暦・和暦）ごとの満年齢（誕生日前・後）、数え年、干支、${y}年に還暦・古希・喜寿・米寿などを迎える生まれ年の一覧。`,
    h1: `${y}年（${w}）の年齢早見表`,
    lead: `${y}年の誕生日前・誕生日後の満年齢と数え年です。${y}年の干支は${eto(y).kanshi}（${eto(y).kanshiReading}）です。`,
    sections: [{ h: `${y}年に長寿のお祝いを迎える人`, body: [longevityLine(y)] }],
    steps: ['表から生まれ年の行を探します。', '上の計算機に生年月日を入れると、基準日を変えて正確な年齢を出せます。'],
    faq: [
      { q: `${y}年に成人（18 歳）になるのは？`, a: `${y - 18}年（${yearWarekiLabel(y - 18)}）生まれの人です。` },
      { q: `${y}年に還暦を迎えるのは？`, a: `満 60 歳になる${y - 60}年（${yearWarekiLabel(y - 60)}）生まれの人です。` },
    ],
    priority: '0.6',
    parent: 'nenrei-hayamihyou',
    extra: (base) => ageTableHtml(y) + yearLinksHtml(base, 'nenrei-hayamihyou', AGE_TABLE_YEARS, y, '年ごとの年齢早見表'),
  };
}

function longevityLine(y: number): string {
  const kazoe = (age: number) => y - age + 1;
  return [
    `還暦（満 60 歳）: ${y - 60}年生まれ`,
    `古希（数え 70 歳）: ${kazoe(70)}年生まれ`,
    `喜寿（数え 77 歳）: ${kazoe(77)}年生まれ`,
    `傘寿（数え 80 歳）: ${kazoe(80)}年生まれ`,
    `米寿（数え 88 歳）: ${kazoe(88)}年生まれ`,
    `卒寿（数え 90 歳）: ${kazoe(90)}年生まれ`,
    `白寿（数え 99 歳）: ${kazoe(99)}年生まれ`,
  ].join('、');
}

function holidayYearPage(y: number): Page {
  const list = holidaysOfYear(y);
  const biz = countBusinessDays(toSerial(y, 1, 1), toSerial(y, 12, 31), DEFAULT_BIZ).business;
  return {
    id: `shukujitsu-${y}`,
    path: `shukujitsu/${y}/`,
    name: `${y}年（${yearWarekiLabel(y)}）の祝日`,
    tool: 'shukujitsu',
    init: { y: String(y) },
    title: `${y}年（${yearWarekiLabel(y)}）の祝日一覧・連休カレンダー｜Hizuke`,
    description: `${y}年の祝日・振替休日・国民の休日は全${list.length}日。3 連休以上の連休と、土日祝を除く営業日数（${biz}日）も。カレンダーアプリ用の .ics つき。`,
    h1: `${y}年（${yearWarekiLabel(y)}）の祝日一覧`,
    lead: `${y}年の祝日・休日は${list.length}日、土日祝を除く営業日は${biz}日です。${isForecastYear(y) ? '春分の日・秋分の日は予測です。' : ''}`,
    sections: [],
    steps: ['一覧とカレンダーで祝日を確かめます。', '「カレンダーに追加（.ics）」でまとめて取り込めます。'],
    faq: [
      { q: `${y}年のゴールデンウィークは？`, a: gwText(y) },
      { q: `${y}年の祝日は何日？`, a: `振替休日・国民の休日を含めて${list.length}日です。そのうち土曜に当たる祝日は${list.filter((h) => weekday(h.serial) === 6).length}日です。` },
    ],
    priority: '0.6',
    parent: 'shukujitsu',
    extra: (base) => holidayTableHtml(y) + yearLinksHtml(base, 'shukujitsu', HOLIDAY_YEARS, y, '年ごとの祝日一覧'),
  };
}

function gwText(y: number): string {
  const lw = longWeekends(y, DEFAULT_BIZ).find((r) => fromSerial(r.from).m >= 4 && fromSerial(r.from).m <= 5 && fromSerial(r.to).m === 5);
  if (!lw) return '土日祝だけで 3 連休以上になる期間はありません。';
  return `${formatJa(lw.from)}〜${formatJa(lw.to)}の${lw.days}連休です（土日祝のみの場合）。`;
}

export const YEAR_PAGES: Page[] = [...AGE_TABLE_YEARS.map(ageYearPage), ...HOLIDAY_YEARS.map(holidayYearPage)];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS, ...YEAR_PAGES];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した内容は外部に送信されず、端末のブラウザ内にのみ保存されます。`, priority: '0.3' },
];

/** ビルドした年に依存する値（年齢早見表のトップなど）を埋める */
export function resolvePage(p: Page, year: number): Page {
  const fill = (s: string) => s.split(thisYearPlaceholder).join(`${year}`).split('{{WAREKI}}').join(yearWarekiLabel(year));
  const out: Page = { ...p, title: fill(p.title), description: fill(p.description), h1: fill(p.h1), lead: fill(p.lead) };
  if (p.id === 'nenrei-hayamihyou') out.extra = (base) => ageTableHtml(year) + yearLinksHtml(base, 'nenrei-hayamihyou', AGE_TABLE_YEARS, -1, '年ごとの年齢早見表');
  if (p.id === 'wareki-hayamihyou') out.extra = () => warekiTableHtml(year);
  if (p.id === 'shukujitsu') out.extra = (base) => holidayTableHtml(year) + holidayTableHtml(year + 1) + yearLinksHtml(base, 'shukujitsu', HOLIDAY_YEARS, -1, '年ごとの祝日一覧');
  if (p.id === 'gakunen') out.extra = () => gradeTableHtml(year);
  return out;
}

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

const jsonLd = (obj: unknown) => JSON.stringify(obj).replace(/</g, '\\u003c');

const findPage = (id: string) => ALL_PAGES.find((p) => p.id === id);

/** パンくず（トップ → 親 → このページ） */
export function crumbsOf(p: Page): Page[] {
  if (p.id === 'top') return [];
  const chain: Page[] = [p];
  let cur = p.parent ? findPage(p.parent) : undefined;
  while (cur) {
    chain.unshift(cur);
    cur = cur.parent ? findPage(cur.parent) : undefined;
  }
  return chain;
}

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
    `<meta property="og:image:alt" content="${SITE_NAME} 日付・日数・年齢・和暦の計算">`,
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
      const chain = crumbsOf(p);
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: o.siteUrl },
          ...chain.map((c, i) => ({ '@type': 'ListItem', position: i + 2, name: c.name, item: o.siteUrl + c.path })),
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

export function heroHtml(p: Page, base: string): string {
  const chain = crumbsOf(p);
  const crumb = chain.length
    ? `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li>${chain
        .map((c, i) => (i === chain.length - 1 ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${base}${c.path}">${esc(c.name)}</a></li>`))
        .join('')}</ol></nav>`
    : '';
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
  const links = [TOP, ...LANDINGS]
    .filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '日付計算（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${p.extra ? p.extra(base) : ''}
${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力した内容は外部に送信しません</h2>
  <p>日付や時間の計算は、すべてお使いのブラウザの中で行っています。入力した日付・生年月日・時刻が運営者のサーバーや第三者に送られることはありません。計算履歴と設定は端末のブラウザ（localStorage）にだけ保存されます。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">ほかの計算</h2>
  <ul>${links}</ul>
</nav>`;
}

function yearLinksHtml(base: string, dir: string, years: number[], current: number, title: string): string {
  const id = `${dir}-years-h`;
  return `<nav class="seo-block year-links" aria-labelledby="${id}"><h2 id="${id}">${esc(title)}</h2><ul>${years
    .map((y) => (y === current ? `<li><span aria-current="page">${y}年</span></li>` : `<li><a href="${base}${dir}/${y}/">${y}年</a></li>`))
    .join('')}</ul></nav>`;
}

export function ageTableHtml(year: number): string {
  const rows = ageTableRows(year, 105)
    .map(
      (r) =>
        `<tr${r.notes.length ? ' class="has-note"' : ''}><th scope="row">${r.birthYear}年</th><td>${esc(r.wareki)}</td><td>${esc(r.eto)}</td><td>${r.beforeValid ? `${r.before}歳` : '—'}</td><td><strong>${r.after}歳</strong></td><td>${r.kazoe}歳</td><td>${esc(r.notes.join('・'))}</td></tr>`,
    )
    .join('');
  return `<section class="seo-block table-block" aria-labelledby="age-table-${year}-h">
  <h2 id="age-table-${year}-h">${year}年（${esc(yearWarekiLabel(year))}）の年齢早見表</h2>
  <p class="table-note">満年齢は「${year}年の誕生日前／誕生日後」。数え年は${year}年の 1 年間の年齢です。</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="${year}年の年齢早見表"><table class="hayami">
    <thead><tr><th scope="col">生まれ年</th><th scope="col">和暦</th><th scope="col">干支</th><th scope="col">誕生日前</th><th scope="col">誕生日後</th><th scope="col">数え年</th><th scope="col">お祝いなど</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
</section>`;
}

export function warekiTableHtml(year: number): string {
  const rows: string[] = [];
  for (let y = year + 5; y >= 1868; y--) {
    const e = eto(y);
    const age = year - y;
    rows.push(`<tr${yearWarekiLabel(y).includes('／') ? ' class="has-note"' : ''}><th scope="row">${y}年</th><td>${esc(yearWarekiLabel(y))}</td><td>${e.kanshi}（${e.branch}）</td><td>${age >= 0 ? `${age}歳` : '—'}</td></tr>`);
  }
  return `<section class="seo-block table-block" aria-labelledby="wareki-table-h">
  <h2 id="wareki-table-h">西暦・和暦の対応表</h2>
  <p class="table-note">「${year}年の満年齢」は、その年に生まれた人の${year}年の誕生日後の年齢です。</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="和暦早見表"><table class="hayami">
    <thead><tr><th scope="col">西暦</th><th scope="col">和暦</th><th scope="col">干支</th><th scope="col">${year}年の満年齢</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table></div>
</section>`;
}

export function holidayTableHtml(y: number): string {
  const list = holidaysOfYear(y);
  const rows = list
    .map((h) => `<tr class="hk-${h.kind}"><th scope="row">${fromSerial(h.serial).m}月${fromSerial(h.serial).d}日</th><td>${WEEKDAYS[weekday(h.serial)]}</td><td>${esc(h.name)}</td></tr>`)
    .join('');
  const lw = longWeekends(y, DEFAULT_BIZ)
    .map((r) => `<li>${formatJa(r.from)}〜${formatJa(r.to)}（${r.days}連休）</li>`)
    .join('');
  return `<section class="seo-block table-block" aria-labelledby="holiday-${y}-h">
  <h2 id="holiday-${y}-h">${y}年（${esc(yearWarekiLabel(y))}）の祝日・休日</h2>
  ${isForecastYear(y) ? '<p class="table-note">春分の日・秋分の日は予測です（前年 2 月の官報で確定します）。</p>' : ''}
  <div class="table-wrap" tabindex="0" role="region" aria-label="${y}年の祝日・休日"><table class="hayami holidays">
    <thead><tr><th scope="col">日付</th><th scope="col">曜日</th><th scope="col">祝日・休日</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
  <h3>${y}年の 3 連休以上（土日祝）</h3>
  <ul class="lw-list">${lw || '<li>ありません</li>'}</ul>
</section>`;
}

export function gradeTableHtml(year = new Date().getFullYear()): string {
  const rows = gradeTable(year)
    .map((r) => `<tr><th scope="row">${esc(r.grade)}</th><td>${formatJa(r.from, { weekday: false })}〜${formatJa(r.to, { weekday: false })}</td></tr>`)
    .join('');
  return `<section class="seo-block table-block" aria-labelledby="grade-table-h">
  <h2 id="grade-table-h">${year}年度（${esc(yearWarekiLabel(year).split('／').pop()!)}度）の学年早見表</h2>
  <p class="table-note">${year}年 4 月 1 日〜${year + 1}年 3 月 31 日の学年と、その学年の生年月日の範囲です。</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="学年早見表"><table class="hayami">
    <thead><tr><th scope="col">学年</th><th scope="col">生年月日</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
</section>`;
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

export function contactHtml(email: string): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  return mail ? `<a href="${esc(mail)}">${esc(email)}</a>（件名「${MAIL_SUBJECT}」）` : CONTACT_PLACEHOLDER;
}

/** ページの HTML（テンプレートのプレースホルダーを埋める） */
export function renderPage(template: string, page: Page, o: { siteUrl: string; base: string; noindex: boolean; appsRoot?: string; year: number }): string {
  const p = resolvePage(page, o.year);
  const init = p.init ? ` data-init="${esc(JSON.stringify(p.init))}"` : '';
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tool="${p.tool}"${init}`);
}

/** 説明セクション＋ページ下部の「ほかの無料ツール」 */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  return `${seoBodyCore(p, base)}\n${otherToolsSectionHtml(appsRoot)}`;
}

/** 全ページ共通のフッター（先頭に「ほかの無料ツール」） */
export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  return withOtherTools(footerCore(base, email, year), appsRoot);
}
