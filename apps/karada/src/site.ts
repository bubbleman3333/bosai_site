/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import { NEEDS_CHECK, SOURCES } from './data/sources.ts';

export const APP_NAME = 'Karada';
export const APP_NAME_JA = 'からだ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/karada/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Karada';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type Tab = 'bmi' | 'kodomo' | 'energy' | 'exercise' | 'fat' | 'preg' | 'water' | 'sleep' | 'log';

export const TABS: { id: Tab; label: string; short: string }[] = [
  { id: 'bmi', label: 'BMI・適正体重', short: 'BMI' },
  { id: 'kodomo', label: '子どもの体格', short: '子ども' },
  { id: 'energy', label: '基礎代謝・必要カロリー', short: 'カロリー' },
  { id: 'exercise', label: '運動・歩数', short: '運動' },
  { id: 'fat', label: '体脂肪率・腹囲', short: '体脂肪' },
  { id: 'preg', label: '妊娠週数・予定日', short: '妊娠' },
  { id: 'water', label: '水分', short: '水分' },
  { id: 'sleep', label: '睡眠', short: '睡眠' },
  { id: 'log', label: '体重の記録', short: '記録' },
];

export type Page = {
  id: string;
  path: string;
  /** パンくず・関連リンクでの名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  tab: Tab;
  /** タブの中の最初のモード */
  mode?: string;
  sections: Section[];
  /** 計算式（画面に明記） */
  formulas: string[];
  /** 出典（SOURCES の id） */
  sources: string[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

export const DISCLAIMER = '計算結果は目安であり、診断ではありません。治療中の方、妊娠中・授乳中の方、持病のある方は、食事・運動・体重の管理について医師に相談してください。';

const PRIVACY_FAQ: Faq = {
  q: '入力した身長・体重や記録はどこかに送信されますか？',
  a: '送信されません。計算はすべてお使いの端末の中で行い、入力内容と体重の記録は端末のブラウザ（localStorage）にだけ保存します。健康にかかわる情報のため、URL に入力内容を含める共有機能もありません。保存した内容は「設定」からいつでも消せます。',
};
const FREE_FAQ: Faq = { q: '無料で使えますか？ 登録は必要ですか？', a: '無料で使えます。会員登録・ログイン・アプリのインストールは不要で、スマホやパソコンのブラウザで開くだけで使えます。' };
const DIAG_FAQ: Faq = {
  q: '結果で病気かどうかがわかりますか？',
  a: 'わかりません。このサイトの計算は統計的な式による目安で、診断ではありません。体重や体調で気になることがある場合、治療中の場合、妊娠中・授乳中の場合は、医師や管理栄養士などの専門家に相談してください。',
};

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  tab: 'bmi',
  title: 'BMI・カロリー・健康の計算（無料）｜適正体重・基礎代謝・妊娠週数｜Karada',
  description:
    'BMI と適正体重、基礎代謝と 1 日の必要カロリー、運動・歩数の消費カロリー、体脂肪率、妊娠週数と出産予定日、水分、睡眠時間を無料で計算。計算式と出典（日本肥満学会・厚生労働省の食事摂取基準など）を明記。体重の記録とグラフも端末だけに保存します。',
  h1: 'からだの数字を、やさしく計算。',
  lead: 'BMI・カロリー・妊娠週数・水分・睡眠まで。計算式と出典つきで、入力内容は外部に送りません。',
  sections: [
    {
      h: '健康の計算を、ひとつの場所で',
      body: [
        'Karada（からだ）は、身長・体重・年齢などから、BMI と肥満度の区分、適正体重、基礎代謝量、1 日の推定エネルギー必要量、運動や歩数で使うエネルギー、体脂肪率の推定、妊娠週数と出産予定日、水分の目安、睡眠の時刻を計算できる無料のツールです。一度入れた身長・体重・年齢・性別は、すべての計算で使い回せます。',
        '体重の記録はグラフで変化を見られ、CSV で書き出せます。データはお使いの端末にだけ保存され、外部には送信しません。',
      ],
    },
    {
      h: '計算式と出典を明記しています',
      body: [
        'BMI の区分は日本肥満学会の基準、目標とする BMI・基礎代謝基準値・身体活動レベルは厚生労働省「日本人の食事摂取基準」、運動の強さは国立健康・栄養研究所のメッツ表など、各計算の下に使った式と出典を書いています。出典で確認しきれない値には「要確認」と書いています。',
      ],
    },
  ],
  formulas: ['BMI = 体重(kg) ÷ 身長(m)²', '標準体重 = 身長(m)² × 22'],
  sources: ['jasso', 'who', 'dri'],
  steps: ['上のタブで計算したい項目（BMI・カロリー・運動・妊娠など）を選ぶ', '身長・体重・年齢・性別など必要な値を入れる（± ボタンでも調整できる）', '結果と区分、計算式と出典を確かめる', '体重は「記録」タブに保存してグラフで変化を見る'],
  faq: [FREE_FAQ, PRIVACY_FAQ, DIAG_FAQ, { q: 'スマホでも使えますか？', a: 'はい。スマホの片手操作を考えて、入力欄を大きくし、± ボタンで数値を少しずつ変えられるようにしています。ホーム画面に追加すると、アプリのように開けます。' }],
  priority: '1.0',
};

const BMI_FORMULAS = ['BMI = 体重(kg) ÷ 身長(m)²（例: 170 cm・65 kg → 65 ÷ 1.7² = 22.5）', '標準体重（適正体重）= 身長(m)² × 22', '肥満度(%) =（体重 − 標準体重）÷ 標準体重 × 100'];

export const LANDINGS: Page[] = [
  {
    id: 'bmi',
    path: 'bmi/',
    name: 'BMI 計算',
    tab: 'bmi',
    title: 'BMI 計算（無料）｜肥満度の区分・日本と WHO の違い・適正体重｜Karada',
    description: 'BMI を身長と体重から計算し、日本肥満学会の肥満度分類（低体重・普通体重・肥満 1〜4 度）と WHO の分類を並べて表示。年齢別の目標とする BMI、適正体重、結果の画像保存にも対応。',
    h1: 'BMI 計算',
    lead: '身長と体重を入れるだけ。日本の基準と WHO の基準を並べて表示します。',
    sections: [
      {
        h: 'BMI とは',
        body: [
          'BMI（Body Mass Index、体格指数）は、体重(kg) を身長(m) の 2 乗で割った値で、身長に対して体重が重いか軽いかを表す国際的な指標です。体脂肪や筋肉の量を直接はかるものではないため、筋肉の多い人は高めに出るなど、体の状態を正しく表さない場合があります。',
        ],
      },
      {
        h: '日本の基準と WHO の基準の違い',
        body: [
          '日本肥満学会は BMI 25 以上を「肥満」とし、25〜30 未満を肥満 1 度、30〜35 未満を 2 度、35〜40 未満を 3 度、40 以上を 4 度としています。WHO は 25〜30 未満を「過体重（Pre-obesity）」、30 以上を「肥満（Obesity）」としています。',
          '日本人はアジア人として、欧米人より低い BMI でも糖尿病などの健康障害が起こりやすいことが知られており、日本では 25 から肥満としています。',
        ],
      },
      {
        h: '年齢によって目標とする BMI は違う',
        body: ['厚生労働省「日本人の食事摂取基準」では、目標とする BMI の範囲を 18〜49 歳 18.5〜24.9、50〜64 歳 20.0〜24.9、65 歳以上 21.5〜24.9 としています。高齢になると、やせによるフレイル（虚弱）の予防も大切になるためです。年齢を入れると、あなたの年代の範囲を表示します。'],
      },
    ],
    formulas: BMI_FORMULAS,
    sources: ['jasso', 'who', 'dri'],
    steps: ['身長（cm）と体重（kg）を入れる', '年齢を入れると目標とする BMI の範囲も出る', 'BMI・区分・適正体重を確かめる', '「画像を保存」で結果を残せる'],
    faq: [
      { q: 'BMI はいくつが標準ですか？', a: '日本肥満学会の基準では 18.5 以上 25 未満が「普通体重」です。統計的にもっとも病気になりにくいとされる BMI 22 になる体重を「標準体重（適正体重）」としています。' },
      { q: '子どもも BMI で判定できますか？', a: '子どもは成長の途中で体格が大きく変わるため、成人の BMI 区分はあてはまりません。乳幼児はカウプ指数、学童はローレル指数や肥満度で見るのが一般的です。「子どもの体格」タブ（子どもの BMI のページ）を使ってください。' },
      { q: '筋肉質でも BMI が高いと肥満ですか？', a: 'BMI は体重だけで計算するため、筋肉の多いスポーツ選手などは BMI が高くても体脂肪は多くないことがあります。腹囲や体脂肪率もあわせて見ると、体の状態をつかみやすくなります。' },
      DIAG_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'tekisei-taiju',
    path: 'tekisei-taiju/',
    name: '適正体重・美容体重の計算',
    tab: 'bmi',
    mode: 'ideal',
    title: '適正体重の計算（無料）｜標準体重・美容体重・身長別の早見表｜Karada',
    description: '身長から適正体重（標準体重 = BMI 22）、普通体重の範囲（BMI 18.5〜25 未満）、いわゆる美容体重（BMI 20）を計算。いまの体重との差や肥満度、身長別の早見表も。美容体重は医学的な基準ではないことも説明します。',
    h1: '適正体重の計算',
    lead: '身長から、標準体重と普通体重の範囲を計算します。',
    sections: [
      { h: '適正体重（標準体重）は BMI 22', body: ['日本肥満学会は、BMI 22 になる体重を「標準体重」としています。BMI 22 前後で病気にかかる率がもっとも低かったという調査にもとづく値です。ただし、BMI 18.5 以上 25 未満は「普通体重」で、標準体重ぴったりでなければいけないわけではありません。'] },
      {
        h: '美容体重・モデル体重について',
        body: [
          'BMI 20 の体重を「美容体重」と呼ぶことがありますが、医学的な基準ではありません。BMI 18 前後の「シンデレラ体重」などは、日本肥満学会の基準では「低体重」にあたり、健康を損なうおそれがあります。このサイトでは、やせすぎを目標にする計算は行いません。',
        ],
      },
    ],
    formulas: BMI_FORMULAS.concat(['普通体重の範囲 = 身長(m)² × 18.5 〜 身長(m)² × 25 未満', 'いわゆる美容体重 = 身長(m)² × 20（医学的な基準ではない）']),
    sources: ['jasso', 'dri'],
    steps: ['身長を入れる', '体重も入れると標準体重との差と肥満度が出る', '身長別の早見表で近い身長の値を見る'],
    faq: [
      { q: '身長 160 cm の適正体重は？', a: '1.6 × 1.6 × 22 = 56.3 kg です。普通体重の範囲は 47.4 kg 以上 64.0 kg 未満です。' },
      { q: '身長 170 cm の適正体重は？', a: '1.7 × 1.7 × 22 = 63.6 kg です。普通体重の範囲は 53.5 kg 以上 72.3 kg 未満です。' },
      { q: '適正体重を目指してダイエットすべきですか？', a: '普通体重の範囲内なら、無理に標準体重に合わせる必要はありません。減量が必要かどうかは、体重だけでなく腹囲や血圧・血糖などの状態によります。気になる場合は医師に相談してください。' },
      DIAG_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'kodomo-bmi',
    path: 'kodomo-bmi/',
    name: '子どもの BMI（カウプ指数・ローレル指数）',
    tab: 'kodomo',
    title: '子どもの BMI 計算（無料）｜カウプ指数・ローレル指数・肥満度｜Karada',
    description: '子どもの体格を年齢に合わせて計算。乳幼児（3 か月〜5 歳）はカウプ指数、小学生・中学生・高校生はローレル指数と学校保健の肥満度（性別・年齢別・身長別標準体重）に自動で切り替えます。判定基準の注意点も。',
    h1: '子どもの BMI（カウプ指数・ローレル指数）',
    lead: '年齢を入れると、その年齢で使われる指標に自動で切り替えます。',
    sections: [
      {
        h: '年齢で使う指標が違う',
        body: [
          '子どもは成長とともに体型が大きく変わるため、成人の BMI の区分（25 以上で肥満など）はあてはまりません。乳幼児（生後 3 か月〜5 歳ごろ）はカウプ指数、学童（小学生・中学生）はローレル指数が使われてきました。学校の健康診断では、性別・年齢別・身長別の標準体重から求める「肥満度」で判定します。',
          'このページでは、6 歳未満はカウプ指数、6〜17 歳はローレル指数と学校保健の肥満度（5〜17 歳）、18 歳以上は成人の BMI に切り替えます。',
        ],
      },
      {
        h: '判定の基準は目安です',
        body: ['カウプ指数・ローレル指数の判定の区切りは、文献や年齢によって異なります（このサイトの区切りは一般的に引用される値で、要確認としています）。乳幼児は母子健康手帳の身長・体重の発育曲線、学童は成長曲線にそって伸びているかを見ることが大切です。気になることがあれば、かかりつけの小児科や学校医に相談してください。'],
      },
    ],
    formulas: ['カウプ指数 = 体重(g) ÷ 身長(cm)² × 10（成人の BMI と同じ値）', 'ローレル指数 = 体重(kg) ÷ 身長(cm)³ × 10⁷', '学校保健の標準体重 = a × 身長(cm) − b（a・b は性別・年齢ごとの係数）', '肥満度(%) =（体重 − 標準体重）÷ 標準体重 × 100（+20% 以上で肥満傾向、−20% 以下でやせ傾向）'],
    sources: ['child', 'school'],
    steps: ['年齢（歳と月）と性別を入れる', '身長と体重を入れる', '年齢に合った指数と判定を確かめる'],
    faq: [
      { q: 'カウプ指数の「ふつう」はいくつですか？', a: '一般的には 15〜18 くらいを「ふつう」とする判定がよく使われますが、年齢によって基準が違うとする文献もあり、統一された基準ではありません。母子健康手帳の発育曲線とあわせて見てください。' },
      { q: 'ローレル指数の「ふつう」はいくつですか？', a: '一般的には 115〜145 を「ふつう」、160 以上を「太りすぎ」、100 未満を「やせすぎ」とする判定がよく使われます。ローレル指数は身長が高いと低めに出る傾向があるため、学校では肥満度による判定が使われています。' },
      { q: '学校の健康診断の肥満度とは？', a: '性別・年齢・身長ごとの標準体重と比べて、実際の体重が何 % 多いか（少ないか）を表す値です。+20% 以上で肥満傾向（軽度肥満）、+30% 以上で中等度、+50% 以上で高度肥満、−20% 以下でやせ傾向とされます。' },
      DIAG_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'kiso-taisha',
    path: 'kiso-taisha/',
    name: '基礎代謝の計算',
    tab: 'energy',
    mode: 'bmr',
    title: '基礎代謝の計算（無料）｜国立健康・栄養研究所の式ほか 4 つの式を比較｜Karada',
    description: '基礎代謝量を性別・年齢・身長・体重から計算。国立健康・栄養研究所の式、基礎代謝基準値（日本人の食事摂取基準）、ハリス・ベネディクトの式、ミフリン・セントジョーの式を並べて比較できます。',
    h1: '基礎代謝の計算',
    lead: '4 つの式で計算して並べます。式による違いも一目でわかります。',
    sections: [
      { h: '基礎代謝とは', body: ['基礎代謝量は、目が覚めた状態で安静にしているときに、生きるために最低限使われるエネルギーの量です。1 日に使うエネルギーのうち、多くの人で半分以上を占めます。筋肉量や年齢、性別によって変わり、一般に年齢とともに少なくなります。'] },
      {
        h: '式によって結果が違う理由',
        body: [
          '基礎代謝量は実際には呼気を分析する機械で測りますが、日常では推定式で計算します。国立健康・栄養研究所の式は日本人のデータから作られた式です。基礎代謝基準値（体重 1 kg あたりの値）に体重をかける方法は、食事摂取基準で使われる方法ですが、標準的な体格から外れると誤差が大きくなります。ハリス・ベネディクトの式は欧米人のデータによる古い式で、日本人では高めに出やすいといわれます。',
          'どの式も推定値なので、数十〜数百 kcal の差が出ることがあります。1 つの値にこだわらず、幅をもった目安として見てください。',
        ],
      },
    ],
    formulas: [
      '国立健康・栄養研究所の式: (0.0481 × 体重 + 0.0234 × 身長 − 0.0138 × 年齢 − 定数) × 1000 ÷ 4.186（定数 男性 0.4235・女性 0.9708）',
      '基礎代謝基準値 × 体重（例: 30〜49 歳 男性 22.5・女性 21.9 kcal/kg/日）',
      'ハリス・ベネディクト: 男性 66.47 + 13.75W + 5.0H − 6.76A／女性 655.1 + 9.56W + 1.85H − 4.68A',
      'ミフリン・セントジョー: 10W + 6.25H − 5A + 5（男性）／ − 161（女性）　※ W = 体重(kg)・H = 身長(cm)・A = 年齢',
    ],
    sources: ['nihn', 'dri', 'hb', 'mifflin'],
    steps: ['性別・年齢・身長・体重を入れる', '4 つの式の結果を比べる', '身体活動レベルを選ぶと 1 日の必要カロリーも出る'],
    faq: [
      { q: '基礎代謝はどれくらいが平均ですか？', a: '食事摂取基準（2020 年版）の参照体位では、30〜49 歳の男性で約 1,530 kcal、女性で約 1,160 kcal です（基礎代謝基準値 × 参照体重）。体格によって大きく変わります。' },
      { q: '基礎代謝を上げる方法は？', a: '一般に、筋肉量が多いほど基礎代謝量は多くなるといわれます。ただし、運動で基礎代謝がどれだけ増えるかは個人差が大きく、このサイトでは効果を約束することはできません。' },
      { q: '基礎代謝より少ない食事でやせられますか？', a: '基礎代謝を下回るような極端な食事制限は、体調を崩したり筋肉が落ちたりするおそれがあり、おすすめできません。減量が必要な場合は、医師や管理栄養士に相談してください。' },
      DIAG_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'hitsuyou-calorie',
    path: 'hitsuyou-calorie/',
    name: '1 日の必要カロリーの計算',
    tab: 'energy',
    mode: 'eer',
    title: '1 日の必要カロリー計算（無料）｜推定エネルギー必要量・身体活動レベル別｜Karada',
    description: '1 日に必要なカロリー（推定エネルギー必要量）を、基礎代謝量 × 身体活動レベル（低い・ふつう・高い）で計算。厚生労働省「日本人の食事摂取基準」の方法にもとづき、妊娠中・授乳中の付加量にも対応。',
    h1: '1 日の必要カロリーの計算',
    lead: '基礎代謝量に、ふだんの活動量（身体活動レベル）をかけて計算します。',
    sections: [
      { h: '推定エネルギー必要量とは', body: ['推定エネルギー必要量は、体重を保つのに必要な 1 日のエネルギー量の推定値です。食事摂取基準では「基礎代謝量 × 身体活動レベル」で求めます。身体活動レベルは、1 日の活動量を基礎代謝量の何倍かで表したもので、成人では「低い（I）1.50」「ふつう（II）1.75」「高い（III）2.00」の 3 段階です（2020 年版、18〜64 歳）。'] },
      { h: '身体活動レベルの選び方', body: ['低い（I）: 生活の大部分が座った姿勢で、静的な活動が中心。ふつう（II）: 座り仕事が中心だが、職場内での移動や立った作業・接客、通勤・買い物・家事、軽いスポーツなどを含む。高い（III）: 移動や立った作業が多い仕事、またはスポーツなど余暇に活発な運動習慣がある。迷ったら「ふつう」を選んでください。'] },
      { h: '妊娠中・授乳中の付加量', body: ['食事摂取基準では、妊娠初期 +50 kcal、中期 +250 kcal、後期 +450 kcal、授乳中 +350 kcal を付加量としています。妊娠中の体重管理は人によって大きく違うため、必ず医師・助産師の指導に従ってください。'] },
    ],
    formulas: ['推定エネルギー必要量(kcal/日) = 基礎代謝量 × 身体活動レベル（+ 妊娠・授乳の付加量）', '身体活動レベル（18〜64 歳）: 低い 1.50・ふつう 1.75・高い 2.00、65〜74 歳: 1.45・1.70・1.95、75 歳以上: 1.40・1.65'],
    sources: ['dri', 'nihn'],
    steps: ['性別・年齢・身長・体重を入れる', '身体活動レベルを選ぶ', '必要に応じて妊娠・授乳の付加量を選ぶ', '1 日の推定エネルギー必要量を確かめる'],
    faq: [
      { q: '基礎代謝はどの式で計算していますか？', a: '必要カロリーの計算では「基礎代謝基準値 × 体重」（食事摂取基準の方法）と「国立健康・栄養研究所の式」を切り替えられます。BMI が 25 以上の人は、基礎代謝基準値の方法では多めに出やすいため、国立健康・栄養研究所の式を選ぶとよいでしょう。' },
      { q: '18 歳未満でも計算できますか？', a: '子どもの推定エネルギー必要量は、成長に使うエネルギー（エネルギー蓄積量）を加えて計算するため、このサイトでは 18 歳以上を対象にしています。子どもの必要量は食事摂取基準の表を参照してください。' },
      { q: '2025 年版の食事摂取基準には対応していますか？', a: 'このサイトの身体活動レベルと基礎代謝基準値は 2020 年版の値です。2025 年版で見直された値があるかは確認中（要確認）としています。' },
      DIAG_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'genryou-kikan',
    path: 'genryou-kikan/',
    name: '目標体重までの期間の計算',
    tab: 'energy',
    mode: 'plan',
    title: '目標体重までの期間の計算（無料）｜1 日に減らすカロリーと日数の目安｜Karada',
    description: '目標体重までの期間を、体脂肪 1 kg ≒ 7,200 kcal として計算。1 日に減らすカロリーから日数を、目標日から 1 日に必要な差を逆算します。低体重になる目標や急すぎるペース、基礎代謝を下回る計画には警告を出します。',
    h1: '目標体重までの期間の計算',
    lead: '計算上の目安です。無理な計画には警告を出します。',
    sections: [
      { h: '計算のしくみ', body: ['体脂肪 1 kg はおよそ 7,200 kcal とされます。たとえば 3 kg 減らしたいなら 21,600 kcal、1 日 240 kcal ずつ減らすと 90 日が計算上の目安です。実際には、体重の変化には水分や筋肉の増減も含まれ、体の適応もあるため、計算どおりに進むとは限りません。'] },
      { h: 'このサイトが警告する計画', body: ['目標体重の BMI が 18.5 未満（低体重）になる場合、1 週間に体重の 1% を超えるペースの場合、食べる量が基礎代謝量を下回る場合は、健康を損なうおそれがあるため警告を表示します。日本肥満学会のガイドラインでは、肥満症の人の減量目標として「3〜6 か月で現在の体重の 3% 以上」が示されています。'] },
    ],
    formulas: ['必要なエネルギー差(kcal) =（いまの体重 − 目標体重）× 7,200', '日数 = 必要なエネルギー差 ÷ 1 日に減らすカロリー', '1 週間のペース(kg) = 1 日に減らすカロリー × 7 ÷ 7,200'],
    sources: ['jasso', 'dri'],
    steps: ['身長・いまの体重・目標体重を入れる', '1 日に減らすカロリーか、目標の日付を入れる', '日数・ペース・警告を確かめる'],
    faq: [
      { q: '1 か月に何 kg までなら減らしてよいですか？', a: '人によって違うため一概にはいえませんが、急な減量は筋肉の減少や体調不良、リバウンドの原因になりやすいとされます。このサイトでは 1 週間に体重の 1% を超えるペースに警告を出しています。治療中の人や持病のある人は、必ず医師に相談してください。' },
      { q: '7,200 kcal という数字の根拠は？', a: '脂肪組織 1 kg のエネルギー（脂肪 1 g ≒ 9 kcal、脂肪組織の約 8 割が脂肪）から慣用的に使われている値です。体の中で起こる変化は単純ではないため、あくまで計算上の目安です。' },
      { q: '必ずこの期間で目標体重になりますか？', a: 'なりません。計算上の目安で、実際の体重の変化には個人差が大きく、体重の減り方は時期によっても変わります。' },
      DIAG_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'shohi-calorie',
    path: 'shohi-calorie/',
    name: '運動の消費カロリーの計算',
    tab: 'exercise',
    mode: 'mets',
    title: '消費カロリー計算（無料）｜運動・家事のメッツ（METs）表から選ぶ｜Karada',
    description: 'ウォーキング・ランニング・自転車・水泳・筋トレ・ヨガ・家事など 50 種類以上の運動から選んで、消費カロリーを METs（メッツ）で計算。食べた量（ごはん・おにぎりなど）と比べたり、必要な運動時間を逆算したりできます。',
    h1: '運動の消費カロリーの計算',
    lead: '運動と時間を選ぶだけ。食べたものと比べられます。',
    sections: [
      { h: 'METs（メッツ）とは', body: ['METs は、その活動が安静に座っているときの何倍のエネルギーを使うかを表す運動の強さの単位です。座って安静にしている状態が 1 メッツ、ふつうの歩行が約 3 メッツです。国立健康・栄養研究所の「身体活動のメッツ表」などで、さまざまな運動や生活活動の値が示されています。'] },
      { h: '総消費と正味の消費', body: ['「1.05 × メッツ × 時間 × 体重」で出る値には、その時間に安静にしていても使うエネルギーも含まれます。運動によって増えた分だけを知りたいときは、メッツから 1 を引いた「正味」の値を見てください。'] },
    ],
    formulas: ['消費カロリー(kcal) ≒ 1.05 × METs × 時間(h) × 体重(kg)', '正味の消費カロリー ≒ 1.05 ×（METs − 1）× 時間(h) × 体重(kg)', '必要な時間(分) = 食べた kcal ÷（1.05 × METs × 体重）× 60'],
    sources: ['mets', 'exguide', 'foods'],
    steps: ['体重を入れる', '運動の種類を選び、時間（分）を入れる', '消費カロリーと、食べたものの何個分かを確かめる'],
    faq: [
      { q: 'ウォーキング 30 分の消費カロリーは？', a: '体重 60 kg の人が時速 4 km（3.0 メッツ）で 30 分歩くと、1.05 × 3.0 × 0.5 × 60 ≒ 95 kcal です。安静時の分を除いた正味の消費は約 63 kcal です。' },
      { q: 'メッツの値はどこまで正確ですか？', a: 'メッツは多くの人の平均的な値で、同じ運動でも強さや体格、慣れによって変わります。表の値は版によって違うこともあり、個々の値は要確認としています。' },
      { q: '運動すれば食べた分は帳消しになりますか？', a: '計算上のエネルギーの比較で、体重や健康への影響が同じになるとは限りません。食事と運動のバランスについては、必要に応じて専門家に相談してください。' },
      DIAG_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'hosu-calorie',
    path: 'hosu-calorie/',
    name: '歩数のカロリー計算',
    tab: 'exercise',
    mode: 'steps',
    title: '歩数のカロリー計算（無料）｜1 万歩で何 kcal・何 km？ 歩幅も自動計算｜Karada',
    description: '歩数から歩いた距離・時間・消費カロリーを計算。歩幅は身長 × 0.45 で自動計算（自分の歩幅も入力可）、歩く速さ（ゆっくり〜速歩き）のメッツで計算します。1 万歩・8,000 歩の目安や、距離から歩数への換算も。',
    h1: '歩数のカロリー計算',
    lead: '歩数と歩く速さから、距離・時間・消費カロリーを出します。',
    sections: [
      { h: '歩幅の目安', body: ['歩幅は「身長 × 0.45」がふつうの歩き方の目安とされます（速歩きでは × 0.5 程度）。身長 170 cm なら約 76 cm、1 万歩で約 7.7 km です。自分の歩幅がわかっている場合は、入れると計算に使います。'] },
      { h: '1 日の歩数の目安', body: ['厚生労働省「健康づくりのための身体活動・運動ガイド 2023」では、成人は歩行またはそれと同等以上の身体活動を 1 日 60 分以上（1 日約 8,000 歩以上が目安）、高齢者は 1 日 40 分以上（約 6,000 歩以上）としています。体調に合わせて、できる範囲で取り組みましょう。'] },
    ],
    formulas: ['歩幅(cm) ≒ 身長(cm) × 0.45（速歩きは × 0.5）', '距離(km) = 歩数 × 歩幅(cm) ÷ 100,000', '時間 = 距離 ÷ 歩く速さ（km/時）', '消費カロリー ≒ 1.05 × METs × 時間(h) × 体重(kg)'],
    sources: ['mets', 'exguide', 'activeguide'],
    steps: ['身長と体重を入れる', '歩数と歩く速さを選ぶ', '距離・時間・消費カロリーを確かめる'],
    faq: [
      { q: '1 万歩で何 kcal 消費しますか？', a: '身長 170 cm・体重 60 kg の人が時速 4 km で歩くと、距離約 7.7 km・約 1 時間 55 分で、約 360 kcal（正味は約 240 kcal）です。体格と速さで変わります。' },
      { q: '歩数計やスマホの値と違うのはなぜ？', a: '歩数計やスマホは、それぞれ独自の方法（加速度や心拍数など）で計算しています。このサイトは歩幅とメッツによる簡易計算なので、値が違うことがあります。' },
      DIAG_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'taishibou',
    path: 'taishibou/',
    name: '体脂肪率の計算',
    tab: 'fat',
    title: '体脂肪率の計算（無料）｜BMI・腹囲・首まわりから推定｜Karada',
    description: '体脂肪率を、BMI と年齢から推定する式（Deurenberg）と、身長・腹囲・首まわり（女性は腰まわりも）から推定する式（アメリカ海軍の方法）で計算。体脂肪量・除脂肪量、メタボの腹囲基準（男性 85 cm・女性 90 cm）も確認できます。',
    h1: '体脂肪率の計算',
    lead: 'メジャーで測れる値から、体脂肪率を推定します。',
    sections: [
      { h: '推定式なので幅をもって見る', body: ['体脂肪率は、体重のうち脂肪が占める割合です。正確には医療機関の DXA 法などで測りますが、このサイトでは BMI や体の周囲の長さから推定します。体組成計の値とも一致しないことがあるため、同じ方法で続けて測り、変化を見るのに使うのがおすすめです。'] },
      {
        h: '腹囲（ウエスト）とメタボの基準',
        body: [
          'メタボリックシンドロームの診断基準では、へその高さで測った腹囲が男性 85 cm 以上、女性 90 cm 以上を、内臓脂肪がたまっている目安としています（このうえで血圧・血糖・脂質の項目を見て診断します）。',
          '体脂肪率については、日本肥満学会の肥満の判定基準には含まれておらず、医学的に統一された基準はありません。一般に男性 25% 以上、女性 30% 以上を「多め」とする目安がよく使われます（要確認）。',
        ],
      },
    ],
    formulas: [
      'Deurenberg の式: 体脂肪率(%) ≒ 1.2 × BMI + 0.23 × 年齢 − 10.8 × 性別（男性 1・女性 0）− 5.4',
      '海軍式（男性）: 495 ÷ (1.0324 − 0.19077 × log₁₀(腹囲 − 首) + 0.15456 × log₁₀(身長)) − 450',
      '海軍式（女性）: 495 ÷ (1.29579 − 0.35004 × log₁₀(腹囲 + 腰 − 首) + 0.22100 × log₁₀(身長)) − 450',
      '体脂肪量(kg) = 体重 × 体脂肪率 ÷ 100',
    ],
    sources: ['deurenberg', 'navy', 'metabo', 'jasso'],
    steps: ['性別・年齢・身長・体重を入れる', 'メジャーで腹囲・首まわり（女性は腰まわりも）を測って入れる', '2 つの推定値と、腹囲の基準を確かめる'],
    faq: [
      { q: '腹囲はどこで測りますか？', a: '立った姿勢で軽く息を吐いたときに、へその高さで水平に測ります。首まわりはのどぼとけのすぐ下、腰まわりはお尻のいちばん出ているところで測ります。' },
      { q: '体組成計の値とどちらが正しいですか？', a: 'どちらも推定値です。体組成計は体内の電気の流れやすさ（インピーダンス）から推定しており、水分の状態などで変わります。値を比べるより、同じ方法で続けて変化を見るのがおすすめです。' },
      DIAG_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'ninshin-shusu',
    path: 'ninshin-shusu/',
    name: '妊娠週数の計算',
    tab: 'preg',
    mode: 'lmp',
    title: '妊娠週数の計算（無料）｜今日は何週何日・何か月？ 最終月経日から｜Karada',
    description: '最終月経開始日（または出産予定日）から、今日の妊娠週数（〇週〇日）・妊娠月数・妊娠初期/中期/後期、予定日までの日数を計算。指定した日の週数や、主な週数になる日付の一覧も。日付の計算に限っています。',
    h1: '妊娠週数の計算',
    lead: '最終月経が始まった日から、今日が妊娠何週何日かを計算します。',
    sections: [
      { h: '妊娠週数の数え方', body: ['妊娠週数は、最終月経が始まった日を「妊娠 0 週 0 日」として数えます。40 週 0 日が出産予定日です。妊娠月数は 4 週ごとに数え、0〜3 週が妊娠 1 か月、4〜7 週が 2 か月です。妊娠初期は 13 週 6 日まで、中期は 14 週 0 日から 27 週 6 日、後期は 28 週 0 日からです。'] },
      { h: '医療機関の週数と違うとき', body: ['月経周期が 28 日でない場合や排卵の時期がずれた場合、妊娠初期の超音波検査で赤ちゃんの大きさから予定日が修正されることがあります。医療機関から伝えられた予定日がある場合は、「出産予定日から」に切り替えて入れてください。このサイトは日付の計算だけを行い、赤ちゃんの成長の目安は扱いません。'] },
    ],
    formulas: ['妊娠週数 =（今日 − 最終月経開始日）÷ 7（商が週・余りが日）', '出産予定日 = 最終月経開始日 + 280 日（40 週 0 日）', '月経周期の補正: 周期が 28 日より長い（短い）日数だけ予定日を後ろ（前）にずらす（目安）', '妊娠月数 = 週数 ÷ 4 の商 + 1'],
    sources: ['jsog', 'naegele'],
    steps: ['最終月経が始まった日（または出産予定日）を入れる', '月経周期が 28 日でなければ周期を入れる', '今日の週数・月数・予定日までの日数を確かめる', '主な週数になる日付の一覧を見る'],
    faq: [
      { q: '妊娠 0 週はいつですか？', a: '最終月経が始まった日から 6 日目までが妊娠 0 週です。実際に受精するのは一般に妊娠 2 週ごろのため、妊娠に気づくのは 4〜5 週以降になることが多いです。' },
      { q: '妊娠何か月の数え方は？', a: '4 週を 1 か月として数えます。0〜3 週が 1 か月、4〜7 週が 2 か月、8〜11 週が 3 か月 … 36〜39 週が 10 か月です。' },
      { q: '妊娠中の体調について相談できますか？', a: 'このサイトは日付の計算だけを行うツールです。体調や赤ちゃんのことで気になることがあれば、かかりつけの産婦人科・助産師に相談してください。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'shussan-yoteibi',
    path: 'shussan-yoteibi/',
    name: '出産予定日の計算',
    tab: 'preg',
    mode: 'lmp',
    title: '出産予定日の計算（無料）｜最終月経日から・ネーゲレ概算法・産休の目安｜Karada',
    description: '出産予定日を最終月経開始日 + 280 日で計算し、ネーゲレ概算法（月 −3・日 +7）の結果も並べて表示。月経周期の補正、正期産の期間、産前休業を請求できる日の目安（予定日の 6 週間前）もわかります。',
    h1: '出産予定日の計算',
    lead: '最終月経開始日から 280 日。ネーゲレ概算法の結果も並べて表示します。',
    sections: [
      { h: '出産予定日は「最終月経開始日 + 280 日」', body: ['出産予定日は、最終月経開始日に 280 日（40 週）を足した日です。月経周期が 28 日で、周期の 14 日目ごろに排卵したと仮定した計算です。周期が長い（短い）人は、その差だけ予定日がずれると考えて補正できます。'] },
      { h: 'ネーゲレ概算法', body: ['暗算で予定日を出す方法として、最終月経開始日の「月から 3 を引き（引けなければ 9 を足す）、日に 7 を足す」ネーゲレ概算法が知られています。月の日数の違いがあるため、280 日で数えた日と数日ずれることがあります。このサイトでは両方を表示します。'] },
      { h: '正期産と産休の目安', body: ['37 週 0 日から 41 週 6 日までに生まれることを正期産といい、予定日ちょうどに生まれる人は多くありません。産前休業は出産予定日の 6 週間前（多胎は 14 週間前）から請求できます（労働基準法）。実際の手続きや日数の数え方は、勤務先や健康保険の窓口で確認してください（要確認）。'] },
    ],
    formulas: ['出産予定日 = 最終月経開始日 + 280 日', 'ネーゲレ概算法: 月 − 3（または + 9）、日 + 7', '産前休業を請求できる日の目安 = 出産予定日を含めて 42 日前（多胎は 98 日前）'],
    sources: ['jsog', 'naegele', 'lsa'],
    steps: ['最終月経が始まった日を入れる', '月経周期が 28 日でなければ周期を入れる', '予定日・ネーゲレ概算法の日付・主な週数の日付を確かめる'],
    faq: [
      { q: '予定日はいつ確定しますか？', a: '妊娠初期（多くは 8〜11 週ごろ）に超音波検査で赤ちゃんの大きさを測り、予定日が修正されることがあります。医療機関から伝えられた予定日を優先してください。' },
      { q: '産休はいつから取れますか？', a: '労働基準法では、出産予定日の 6 週間前（多胎妊娠は 14 週間前）から、請求すれば産前休業を取れます。産後は出産の翌日から 8 週間が産後休業です。具体的な日付や手当の扱いは、勤務先や健康保険の窓口で確認してください。' },
      { q: 'ネーゲレ概算法と結果が違うのはなぜ？', a: 'ネーゲレ概算法は月の日数（28〜31 日）の違いを考えない暗算の方法のため、280 日で正確に数えた日と数日ずれることがあります。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'suibun',
    path: 'suibun/',
    name: '1 日の水分摂取量の計算',
    tab: 'water',
    title: '水分摂取量の計算（無料）｜1 日に飲む水の目安とコップの数・記録｜Karada',
    description: '1 日に必要な水分の目安を体重から計算し、飲み物でとる量とコップの杯数、汗をかいた日の追加分を表示。厚生労働省「健康のため水を飲もう」推進運動の 1.2 L も紹介。今日飲んだ量を記録するチェッカーつき。',
    h1: '1 日の水分摂取量の計算',
    lead: '体重から、飲み物でとる水分の目安を計算します。今日飲んだ量も記録できます。',
    sections: [
      { h: '水分の出入りの目安', body: ['厚生労働省の「健康のため水を飲もう」推進運動では、人が 1 日に出入りする水は約 2.5 L で、そのうち飲み水でとる量は約 1.2 L とされています（残りは食事に含まれる水と、体の中で作られる水）。このサイトでは、体重 1 kg あたり 35 mL（要確認）を 1 日の水分の目安とし、同じ割合で飲み物の量を計算します。'] },
      { h: '飲み方のポイント', body: ['のどが渇く前に、起床時・食事のとき・入浴の前後・寝る前など、こまめに分けて飲むのがよいとされます。汗をかく運動や暑い場所での作業のあとは、その分を補ってください。腎臓や心臓の病気などで水分を制限されている人は、必ず医師の指示に従ってください。'] },
    ],
    formulas: ['1 日の水分の目安(mL) ≒ 体重(kg) × 35（食事の水分を含む。要確認）', '飲み物でとる量 ≒ 上の値 × 1.2 ÷ 2.5 + 汗をかいた時間 × 500 mL（要確認）'],
    sources: ['water'],
    steps: ['体重を入れる', '汗をかく運動・作業の時間があれば入れる', '飲み物の目安とコップの杯数を確かめる', '飲んだらボタンを押して今日の量を記録する'],
    faq: [
      { q: '1 日 2 L の水を飲む必要がありますか？', a: '必要な水分は体格・気温・活動量で変わり、食事からもとっています。飲み水の目安として、厚生労働省は約 1.2 L を紹介しています。病気で水分を制限されている人は医師の指示に従ってください。' },
      { q: 'お茶やコーヒーも水分に入りますか？', a: '水分の補給にはなりますが、カフェインやアルコールを含む飲み物は利尿作用があるため、水や麦茶なども組み合わせるのがよいとされます。' },
      DIAG_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'suimin',
    path: 'suimin/',
    name: '睡眠時間の計算',
    tab: 'sleep',
    title: '睡眠時間の計算（無料）｜起きる時刻から寝る時刻を逆算・90 分周期｜Karada',
    description: '起きたい時刻から、寝床に入る時刻の候補を 90 分周期で逆算。いまから寝たときの起きる時刻、寝た時刻と起きた時刻からの睡眠時間も計算します。年代別の睡眠時間の目安（厚生労働省 睡眠ガイド 2023）も。',
    h1: '睡眠時間の計算',
    lead: '起きる時刻を入れると、寝床に入る時刻の候補を逆算します。',
    sections: [
      { h: '90 分周期は目安です', body: ['眠りは、浅い眠り（レム睡眠）と深い眠り（ノンレム睡眠）をおよそ 90 分前後で繰り返すといわれ、その区切りで起きるとすっきりしやすいという考え方があります。ただし、周期の長さには個人差があり、一晩の中でも変わります。時刻の候補は目安として使い、まずは必要な睡眠時間をとることを大切にしてください。'] },
      { h: '年代別の睡眠時間の目安', body: ['厚生労働省「健康づくりのための睡眠ガイド 2023」では、成人は 6 時間以上を目安に必要な睡眠時間を確保すること、小学生は 9〜12 時間、中学・高校生は 8〜10 時間、高齢者は床で過ごす時間が 8 時間以上にならないようにすることが示されています。眠れない状態が続く場合は医師に相談してください。'] },
    ],
    formulas: ['寝床に入る時刻 = 起きる時刻 − 90 分 × 周期の数 − 寝つくまでの時間', '起きる時刻 = 寝床に入る時刻 + 寝つくまでの時間 + 90 分 × 周期の数', '睡眠時間 = 起きた時刻 − 寝た時刻（日をまたいでもよい）'],
    sources: ['sleep'],
    steps: ['起きたい時刻を入れる', '寝つくまでの時間（ふだん何分くらいか）を選ぶ', '寝床に入る時刻の候補（6・5・4 周期）を確かめる'],
    faq: [
      { q: '7 時に起きるには何時に寝ればいい？', a: '寝つくまで 15 分として、9 時間（6 周期）なら 21 時 45 分、7 時間 30 分（5 周期）なら 23 時 15 分、6 時間（4 周期）なら 0 時 45 分に寝床に入るのが計算上の目安です。' },
      { q: '寝る前のスマホはよくないですか？', a: '睡眠ガイドでは、寝床に入ってからのスマホやタブレットの使用を控えることなどが、よい睡眠のための工夫として挙げられています。' },
      { q: '眠れない日が続くときは？', a: '眠れない、日中の眠気が強い、いびきや呼吸が止まるといわれる、などが続く場合は、睡眠の病気のこともあるため医師に相談してください。' },
    ],
    priority: '0.8',
  },
  {
    id: 'taiju-kiroku',
    path: 'taiju-kiroku/',
    name: '体重の記録・グラフ',
    tab: 'log',
    title: '体重記録・グラフ（無料・登録なし）｜BMI・体脂肪率も・CSV 書き出し｜Karada',
    description: '体重・体脂肪率・腹囲を日付ごとに記録して、グラフ（移動平均・目標線つき）で変化を見られる無料の体重記録。前回比・30 日前との差・BMI も表示。データは端末にだけ保存し、CSV で書き出し・読み込みできます。',
    h1: '体重の記録・グラフ',
    lead: '毎日の体重を記録して、グラフで変化を見ます。データは端末にだけ保存します。',
    sections: [
      { h: '登録なしで、端末にだけ記録', body: ['記録はお使いのブラウザ（localStorage）に保存され、外部には送信されません。ブラウザのデータを消すと記録も消えるため、ときどき CSV で書き出して保存しておくと安心です。書き出した CSV は、表計算ソフトで開いたり、別の端末で読み込んだりできます。'] },
      { h: '体重は日によって上下する', body: ['体重は食事や水分、時間帯によって 1 日の中でも 1〜2 kg 変わることがあります。毎日同じ時間（たとえば朝起きてトイレのあと）に量り、1 日ごとの増減より、移動平均（直近 7 回の平均）の線で流れを見るのがおすすめです。'] },
    ],
    formulas: ['移動平均 = 直近 7 回の記録の平均', 'BMI = 体重 ÷ 身長(m)²（基本情報の身長を使う）'],
    sources: ['jasso'],
    steps: ['日付と体重（体脂肪率・腹囲・メモは任意）を入れて記録する', 'グラフの期間（30 日・90 日・1 年・すべて）を選ぶ', '目標体重を決めるとグラフに線が出る', 'CSV で書き出して保存する'],
    faq: [
      PRIVACY_FAQ,
      { q: '機種変更したら記録はどうなりますか？', a: '記録は端末のブラウザに保存されているため、新しい端末には自動では移りません。古い端末で CSV を書き出し、新しい端末で読み込んでください。' },
      { q: 'アプリをインストールする必要はありますか？', a: '不要です。ブラウザのメニューから「ホーム画面に追加」すると、アプリのようにすぐ開けます。' },
    ],
    priority: '0.8',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。計算結果は目安であり、診断ではありません。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力内容と記録はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} BMI・カロリー・健康の計算">`,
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
        applicationCategory: 'HealthApplication',
        operatingSystem: 'Web ブラウザ（スマートフォン・パソコン）',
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
      name: `${p.id === 'top' ? '健康の計算' : p.name}の使い方`,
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
        <p class="lead">${esc(p.lead)}</p>
        <p class="disclaimer" role="note"><strong>ご注意:</strong> ${esc(DISCLAIMER)}</p>`;
}

/** 説明・計算式・出典・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const formulas = p.formulas.map((f) => `<li>${esc(f)}</li>`).join('');
  const sources = p.sources
    .map((id) => SOURCES[id])
    .filter(Boolean)
    .map((s) => `<li><cite>${esc(s.title)}</cite><span class="src-detail">${esc(s.detail)}</span></li>`)
    .join('');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '健康の計算（トップ）' : x.name)}</a></li>`)
    .join('');
  const check = NEEDS_CHECK.map((c) => `<li>${esc(c)}</li>`).join('');
  return `${sections}
<section class="seo-block" aria-labelledby="formula-h">
  <h2 id="formula-h">計算式と出典</h2>
  <ul class="formulas">${formulas}</ul>
  <ul class="sources">${sources}</ul>
  <details class="needs-check"><summary>「要確認」としている値</summary><ul>${check}</ul></details>
</section>
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="caution-h">
  <h2 id="caution-h">医療上の注意と、入力内容の扱い</h2>
  <p>${esc(DISCLAIMER)} このサイトの計算は統計的な式にもとづく推定値で、健康上の効果や減量の結果を約束するものではありません。</p>
  <p>計算はすべてお使いの端末の中で行い、入力した身長・体重などと体重の記録は端末のブラウザ（localStorage）にだけ保存します。運営者を含む第三者には送信せず、入力内容を URL に含める共有機能もありません。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">目的別の健康の計算</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(`<footer class="site-footer">
  <p class="foot-disclaimer"><strong>免責:</strong> ${esc(DISCLAIMER)} 計算結果の利用により生じた損害について、運営者は責任を負いません。</p>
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tab="${p.tab}"${p.mode ? ` data-mode="${p.mode}"` : ''}`);
}
