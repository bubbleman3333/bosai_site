/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 各ランディングの「早見表」は、アプリと同じ計算（src/core）でビルド時に作る。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { COOKING_SOURCE, INGREDIENTS, OVEN } from './core/cooking.ts';
import { formatQ, type Digits } from './core/format.ts';
import { type Q, q } from './core/rational.ts';
import { LANDMARKS, jouToM2, m2ToTsuboPrice, tsuboToM2Price } from './core/realestate.ts';
import { CLOTHES, RING_NOTE, SHOES, ringConvert } from './core/sizes.ts';
import { TATAMI, categoryById, convert, unitById } from './core/units.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Hakaru';
export const APP_NAME_JA = 'はかる';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/hakaru/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Hakaru';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type QuickTable = { caption: string; head: string[]; rows: string[][]; note?: string };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初の画面の状態（共有 URL と同じ形。# なし） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  priority: string;
};

// ---- 早見表を作る道具 ----

const fmt = (x: Q, digits: Digits = 'p2') => formatQ(x, { digits, group: true }).text;
const auto = (x: Q) => formatQ(x, { digits: 'auto', group: true });
/** 厳密なら「=」、丸めたら「≈」をつけない数字だけ（表では列見出しに注記する） */
const cv = (c: string, f: string, t: string, x: string, digits: Digits = 'p2') => {
  const cat = categoryById(c)!;
  return fmt(convert(q(x), unitById(cat, f)!, unitById(cat, t)!), digits);
};
const exactOr = (c: string, f: string, t: string, x: string, digits: Digits) => {
  const cat = categoryById(c)!;
  const v = convert(q(x), unitById(cat, f)!, unitById(cat, t)!);
  const a = auto(v);
  return a.exact && a.plain.replace(/^-/, '').length <= 12 ? a.text : fmt(v, digits);
};

const COMMON_FAQ: Faq[] = [
  { q: '無料で使えますか？ 登録は必要ですか？', a: '無料で、会員登録・ログイン・アプリのインストールなしで使えます。スマホでもパソコンでも、ブラウザで開くだけです。' },
  {
    q: '入力した数値はどこかに送信されますか？',
    a: '送信されません。換算はすべてお使いのブラウザの中で行い、履歴・お気に入り・設定は端末のブラウザ（localStorage）にだけ保存します。共有 URL も入力内容を「#」より後ろに入れているので、開いたときにサーバーへ送られません。',
  },
  {
    q: '計算の誤差はありますか？',
    a: '定義値（1 インチ = 2.54 cm、1 ポンド = 0.45359237 kg、1 坪 = 400/121 m² など）をすべて分数のまま厳密に計算し、表示するときだけ丸めます。割り切れる結果は厳密な値を、割り切れない結果は「≈」付きで表示し、桁数は「設定」で選べます。',
  },
];

const SIZE_FAQ: Faq = { q: 'サイズの換算は正確ですか？', a: 'サイズ表は一般的な目安です。同じ表記でもメーカー・ブランド・型によって大きさが違うので、購入前に各ショップのサイズ表と実寸（足の長さ・胸囲・指の内周など）を確かめてください。' };

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  init: 'v=convert&c=length&f=in&t=cm&x=1',
  title: '単位換算ツール｜坪・畳・インチ・ポンド・華氏・靴サイズ・大さじ｜Hakaru',
  description:
    '坪⇔平米、畳、インチ⇔cm、フィート、ポンド⇔kg、華氏⇔摂氏、オンス、靴・服・指輪のサイズ、大さじ・カップの重さまで、入力しながら即換算できる無料ツール。どちらの欄に入れても反対が出る双方向換算、換算表の印刷・CSV、お気に入り、履歴。誤差の出ない計算・登録不要・入力内容は送信しません。',
  h1: '単位もサイズも、入れた瞬間に換算。',
  lead: '長さ・面積・重さ・温度から、不動産の坪と畳、海外通販の靴と服のサイズ、料理の大さじとカップまで。どちらの欄に入れても、反対の欄にすぐ答えが出ます。',
  sections: [
    {
      h: '探す人の「いま知りたい」をひとつの画面で',
      body: [
        'Hakaru（はかる）は、暮らしの中で出会う単位とサイズをまとめて換算するツールです。長さ・面積・体積・重さ・温度・速さ・データ量・時間・圧力・燃費の 10 分類、110 を超える単位に対応し、坪・畳・尺・合・匁などの日本の単位も入っています。',
        '物件探しの「坪と平米」「6 畳は何平米？」、海外通販の「US 8 の靴は何センチ？」「EU 38 の服は日本の何号？」、海外レシピの「1 cup は何 mL？」「華氏 350 度は？」など、検索しがちな換算をタブひとつで。',
      ],
    },
    {
      h: '誤差の出ない計算と、使いやすさ',
      body: [
        '定義値は国際協定や計量法の値を分数のまま使い、厳密に計算します。割り切れる値は「＝」、丸めた値は「≈」で区別し、表示桁（整数・小数第 n 位・有効数字）を選べます。往復して換算しても元の値に完全に戻ります。',
        '入力欄では「3*12+5」のような電卓の式や「7 1/8」のような分数も使えます。よく使う換算はお気に入りに、換算した内容は履歴に残り、範囲を指定した換算表は印刷・CSV で保存できます。',
      ],
    },
  ],
  steps: ['上のタブで「単位換算」「料理」「サイズ」「不動産」などを選びます。', '分類（長さ・面積など）と、左右の単位を選びます。', 'どちらかの欄に数値を入れると、反対の欄にすぐ換算結果が出ます。', '☆ でお気に入りに、「URL をコピー」で共有、「換算表」で一覧を印刷・CSV に。'],
  faq: [
    { q: 'どんな単位に対応していますか？', a: '長さ（mm・cm・m・km・インチ・フィート・ヤード・マイル・尺・間など）、面積（平米・坪・畳 4 種・帖・アール・ヘクタール・エーカーなど）、体積、重さ、温度、速さ、データ量、時間、圧力、燃費の 10 分類です。料理（大さじ・カップの重さ、オーブン温度）、サイズ（靴・服・指輪・帽子）、不動産（坪単価・畳数・広さの例え）は専用のタブがあります。' },
    { q: '電卓のように式を入れられますか？', a: 'はい。「12*3」「(5+3)/2」「7 1/8」「50%」のように入れると、計算してから換算します。全角の数字やカンマ区切りもそのまま使えます。' },
    ...COMMON_FAQ,
  ],
  tables: [
    {
      caption: 'よく使う換算（早見表）',
      head: ['換算', '値'],
      rows: [
        ['1 坪', `${cv('area', 'tsubo', 'm2', '1', 's6')} m²`],
        ['1 畳（江戸間）', '1.5488 m²'],
        ['1 インチ', '2.54 cm'],
        ['1 フィート', '30.48 cm'],
        ['1 ポンド', '453.59237 g'],
        ['1 オンス', '28.349523125 g'],
        ['華氏 0 度', `${cv('temp', 'f', 'c', '0')} °C`],
        ['1 マイル', '1.609344 km'],
        ['1 カップ（米国）', '236.5882365 mL'],
        ['大さじ 1', '15 mL（小さじ 3 杯）'],
      ],
    },
  ],
  priority: '1.0',
};

const ESTATE_NOTE = '1 坪は 1 間（6 尺 = 20/11 m）四方の広さで、400/121 m²（約 3.30579 m²）です。不動産の登記・広告は平米（m²）で表すのが決まりで、坪は目安として併記されます。';

export const LANDINGS: Page[] = [
  {
    id: 'tsubo-heibei',
    path: 'tsubo-heibei/',
    name: '坪と平米の換算',
    init: 'v=convert&c=area&f=tsubo&t=m2&x=30',
    title: '坪 平米 換算｜1 坪は何平米？ 平米から坪も即計算｜Hakaru',
    description: '坪⇔平米（m²）を入力しながら即換算。1 坪 = 3.30579 m²（400/121 m²）で誤差なく計算し、30 坪・50 坪・100 m² などの早見表も。土地・マンション探しに。無料・登録不要。',
    h1: '坪 ⇔ 平米（m²）の換算',
    lead: '坪を入れれば平米、平米を入れれば坪。土地や家の広さを、どちらの単位でもすぐに。',
    sections: [
      { h: '1 坪 = 約 3.30579 m²（400/121 m²）', body: [ESTATE_NOTE, '平米から坪にするときは「平米 × 0.3025」、坪から平米は「坪 × 3.30579」が早覚えです（0.3025 は 121/400 そのもので、こちらは厳密な値です）。'] },
      { h: '坪と畳の関係', body: ['1 坪はおよそ畳 2 枚分（江戸間なら 2 畳 = 3.0976 m²、京間なら 2 畳 = 3.6481 m²）です。部屋の広さを畳で考えたいときは「畳と平米の換算」をどうぞ。'] },
    ],
    steps: ['左の欄に坪数を入れる（右の欄に平米が出る）', '平米から知りたいときは右の欄に入れる', '桁数は「設定」で選べる', '必要なら「換算表」で範囲の一覧を印刷'],
    faq: [
      { q: '30 坪は何平米ですか？', a: `30 坪は約 ${cv('area', 'tsubo', 'm2', '30')} m² です（30 × 400/121）。` },
      { q: '100 平米は何坪ですか？', a: '100 m² は 30.25 坪です（100 × 0.3025）。割り切れるので誤差はありません。' },
      { q: '坪単価を平米単価にしたい', a: '「坪単価と平米単価の換算」ページ、または「不動産」タブで、坪単価 ⇔ 平米単価を双方向に換算できます。' },
      ...COMMON_FAQ,
    ],
    tables: [
      { caption: '坪 → 平米（m²）', head: ['坪', '平米（m²）'], rows: ['1', '5', '10', '15', '20', '25', '30', '35', '40', '50', '60', '80', '100'].map((x) => [x, cv('area', 'tsubo', 'm2', x)]), note: '小数第 3 位を四捨五入' },
      { caption: '平米（m²）→ 坪', head: ['平米（m²）', '坪'], rows: ['10', '20', '30', '50', '60', '70', '80', '100', '120', '150', '200'].map((x) => [x, exactOr('area', 'm2', 'tsubo', x, 'p2')]) },
    ],
    priority: '0.9',
  },
  {
    id: 'jo-heibei',
    path: 'jo-heibei/',
    name: '畳と平米の換算',
    init: 'v=estate&jo=6&jt=edo&la=100&lu=m2',
    title: '畳 平米 換算｜6 畳は何平米？ 江戸間・京間・団地間の違いも｜Hakaru',
    description: '畳数⇔平米（m²）を換算。江戸間・中京間・京間・団地間で 1 畳の大きさが違うことと、不動産広告の 1 帖 = 1.62 m² も明記。6 畳・8 畳・LDK 12 畳の早見表つき。',
    h1: '畳 ⇔ 平米（m²）の換算',
    lead: '同じ 6 畳でも、江戸間と京間では 1.6 m² 以上違います。畳の種類を選んで換算できます。',
    sections: [
      {
        h: '畳の大きさは 4 種類（＋不動産の「帖」）',
        body: TATAMI.map((t) => `${t.name}: ${t.size}、1 畳 = ${auto(t.area).text} m²。${t.note}。`),
      },
      { h: '不動産広告の「帖」', body: ['不動産の広告では、不動産の表示に関する公正競争規約により「1 畳（帖）= 1.62 m² 以上」の広さとして表示されます。間取り図の「洋室 6 帖」は 9.72 m² 以上という意味です。'] },
    ],
    steps: ['「不動産」タブの「畳数 ⇔ 平米」で畳の種類を選ぶ', '畳数を入れると平米と坪が出る', '平米から何畳かを知りたいときは平米の欄に入れる'],
    faq: [
      { q: '6 畳は何平米ですか？', a: `江戸間で ${fmt(jouToM2(q(6n), 'edo'))} m²、中京間で ${fmt(jouToM2(q(6n), 'chukyo'))} m²、京間で ${fmt(jouToM2(q(6n), 'kyo'))} m²、団地間で ${fmt(jouToM2(q(6n), 'danchi'))} m²、不動産広告の 6 帖は 9.72 m² 以上です。` },
      { q: 'いちばん広い畳は？', a: '京間（本間、955 × 1910 mm）がいちばん大きく、団地間（850 × 1700 mm）がいちばん小さい畳です。' },
      ...COMMON_FAQ,
    ],
    tables: [
      {
        caption: '畳数 → 平米（m²）',
        head: ['畳数', ...TATAMI.map((t) => t.name.replace(/（.*$/, ''))],
        rows: ['1', '2', '3', '4.5', '6', '8', '10', '12', '14', '16', '18', '20'].map((n) => [n, ...TATAMI.map((t) => fmt(jouToM2(q(n), t.id)))]),
        note: '小数第 3 位を四捨五入。「不動産広告の 1 帖」は 1.62 m² 以上の最小値',
      },
    ],
    priority: '0.9',
  },
  {
    id: 'tsubo-tanka',
    path: 'tsubo-tanka/',
    name: '坪単価と平米単価の換算',
    init: 'v=estate&tp=1000000&jo=6&jt=edo&la=100&lu=m2',
    title: '坪単価 平米単価 換算｜坪単価 100 万円は平米いくら？｜Hakaru',
    description: '坪単価⇔平米単価（円/m²）を双方向に換算。坪単価 100 万円 = 平米単価 302,500 円。路線価・公示地価（円/m²）を坪単価にするときにも。土地の広さをテニスコート何面分かで例える機能つき。',
    h1: '坪単価 ⇔ 平米単価の換算',
    lead: '路線価や公示地価は「円/m²」、土地の広告は「坪単価」。どちらからでも、もう一方がすぐ出ます。',
    sections: [
      { h: '坪単価 = 平米単価 × 3.30579…', body: ['1 坪は 400/121 m² なので、平米単価に 400/121（約 3.30579）を掛けると坪単価、坪単価に 121/400（= 0.3025）を掛けると平米単価です。', ESTATE_NOTE] },
      { h: '広さを例えで', body: [`「不動産」タブでは、土地の広さを ${LANDMARKS.map((l) => l.name).join('・')} の何個分かで表示します（大きさは一般的な規格の値）。`] },
    ],
    steps: ['「不動産」タブの「坪単価 ⇔ 平米単価」を開く', '坪単価か平米単価のどちらかに金額を入れる', 'もう一方の単価が出る（1 円未満は四捨五入して表示）'],
    faq: [
      { q: '坪単価 100 万円は平米単価いくら？', a: '302,500 円/m² です（100 万 × 0.3025）。割り切れるので誤差はありません。' },
      { q: '路線価 20 万円/m² は坪単価いくら？', a: `約 ${fmt(m2ToTsuboPrice(q('200000')), 'p0')} 円/坪です（20 万 × 400/121）。` },
      ...COMMON_FAQ,
    ],
    tables: [
      { caption: '坪単価 → 平米単価', head: ['坪単価（円/坪）', '平米単価（円/m²）'], rows: ['100000', '300000', '500000', '1000000', '1500000', '2000000', '3000000', '5000000'].map((x) => [fmt(q(x), 'p0'), fmt(tsuboToM2Price(q(x)), 'p0')]) },
    ],
    priority: '0.8',
  },
  {
    id: 'inch-cm',
    path: 'inch-cm/',
    name: 'インチと cm の換算',
    init: 'v=convert&c=length&f=in&t=cm&x=1',
    title: 'インチ cm 換算｜1 インチは 2.54 cm、テレビ・モニター・タイヤのサイズにも｜Hakaru',
    description: 'インチ⇔センチを入力しながら即換算（1 in = 2.54 cm ちょうど）。テレビ・モニターの画面サイズ、ジーンズのウエスト、タイヤ・自転車のインチなどの早見表つき。分数（7 1/8）も入力可。',
    h1: 'インチ ⇔ cm の換算',
    lead: '1 インチ = 2.54 cm（国際協定で決まった厳密な値）。分数インチも、そのまま入れられます。',
    sections: [
      { h: '1 インチ = 2.54 cm ちょうど', body: ['1959 年の国際ヤード・ポンド協定で 1 インチ = 25.4 mm と決められているので、インチ ⇔ cm の換算に誤差はありません。cm からインチは「÷ 2.54」です。', 'テレビやモニターの「○○インチ」は画面の対角線の長さです。32 インチなら対角線が 81.28 cm で、縦横の長さは画面の比率（16:9 など）で決まります。'] },
    ],
    steps: ['左の欄にインチを入れる（7 1/8 のような分数や 7½ も可）', '右の欄に cm が出る', 'cm から知りたいときは右の欄に入れる'],
    faq: [
      { q: '32 インチは何 cm？', a: '81.28 cm です（対角線の長さ）。' },
      { q: 'ジーンズの W30 は何 cm？', a: '76.2 cm です。「サイズ」タブの「服 → パンツ（ウエスト）」に一覧があります。' },
      ...COMMON_FAQ,
    ],
    tables: [{ caption: 'インチ → cm', head: ['インチ', 'cm'], rows: ['0.5', '1', '2', '3', '5', '6', '7', '10', '12', '13.3', '15.6', '24', '27', '32', '40', '43', '50', '55', '65', '75'].map((x) => [x, exactOr('length', 'in', 'cm', x, 'p2')]) }],
    priority: '0.9',
  },
  {
    id: 'feet-cm',
    path: 'feet-cm/',
    name: 'フィートと cm の換算',
    init: 'v=convert&c=length&f=ft&t=cm&x=6',
    title: 'フィート cm 換算｜身長 5 フィート 10 インチは何 cm？｜Hakaru',
    description: 'フィート⇔センチを即換算（1 ft = 30.48 cm）。身長の「5′10″」のようなフィート・インチ表記から cm、cm からフィート・インチへの変換と早見表つき。',
    h1: 'フィート ⇔ cm の換算（身長のフィート・インチも）',
    lead: '1 フィート = 12 インチ = 30.48 cm。身長の 5′10″ のような書き方も換算できます。',
    sections: [{ h: '1 ft = 30.48 cm ちょうど', body: ['フィートは 12 インチで、1 フィート = 30.48 cm（厳密）です。米国・英国では身長を「5 フィート 10 インチ（5′10″）」のように書きます。', '「単位換算」タブで長さを選ぶと、フィートとインチを分けて入れる欄が出ます（cm からフィート・インチへの分け方も表示）。'] }],
    steps: ['「単位換算」で長さ・フィート → cm を選ぶ', 'フィートを入れる。身長はフィート・インチの欄に分けて入れる', 'cm からはフィート・インチの内訳も表示'],
    faq: [
      { q: '5′10″（5 フィート 10 インチ）は何 cm？', a: '177.8 cm です（70 インチ × 2.54）。' },
      { q: '170 cm はフィートで？', a: `約 5 フィート 6.93 インチ（約 ${cv('length', 'cm', 'ft', '170')} ft）です。` },
      ...COMMON_FAQ,
    ],
    tables: [
      {
        caption: '身長（フィート・インチ → cm）',
        head: ['フィート・インチ', 'cm'],
        rows: [[4, 10], [5, 0], [5, 2], [5, 4], [5, 6], [5, 8], [5, 10], [6, 0], [6, 2], [6, 4], [6, 6]].map(([f, i]) => [`${f}′${i}″`, cv('length', 'in', 'cm', String(f * 12 + i), 'p2')]),
      },
      { caption: 'フィート → cm', head: ['フィート', 'cm'], rows: ['1', '2', '3', '5', '10', '20', '50', '100'].map((x) => [x, exactOr('length', 'ft', 'cm', x, 'p2')]) },
    ],
    priority: '0.8',
  },
  {
    id: 'mile-km',
    path: 'mile-km/',
    name: 'マイルと km の換算',
    init: 'v=convert&c=length&f=mi&t=km&x=1',
    title: 'マイル km 換算｜1 マイルは 1.609344 km、mph と時速も｜Hakaru',
    description: 'マイル⇔キロメートルを即換算（1 mi = 1.609344 km）。マラソン（26.2 マイル）、海外の道路標識、mph ⇔ km/h の速さの換算と早見表つき。',
    h1: 'マイル ⇔ km の換算',
    lead: '1 マイル = 1.609344 km（厳密）。速さの mph ⇔ km/h は「速さ」で。',
    sections: [{ h: '1 マイル = 1760 ヤード = 1.609344 km', body: ['米国・英国の道路の距離や制限速度はマイルで表示されます。60 mph は約 96.56 km/h です。', '海や空の「海里（ノット）」は 1852 m で、マイルとは別の単位です。'] }],
    steps: ['左の欄にマイルを入れる', '右の欄に km が出る', '速さは分類「速さ」で mph ⇔ km/h'],
    faq: [
      { q: 'フルマラソンは何マイル？', a: '42.195 km は約 26.22 マイルです。' },
      { q: '60 mph は時速何 km？', a: '96.56064 km/h です（厳密）。' },
      ...COMMON_FAQ,
    ],
    tables: [
      { caption: 'マイル → km', head: ['マイル', 'km'], rows: ['1', '3.1', '5', '10', '13.1', '26.2', '50', '100'].map((x) => [x, exactOr('length', 'mi', 'km', x, 'p3')]) },
      { caption: 'mph → km/h', head: ['mph', 'km/h'], rows: ['20', '30', '40', '55', '60', '65', '70', '80'].map((x) => [x, cv('speed', 'mph', 'kmh', x, 'p1')]) },
    ],
    priority: '0.7',
  },
  {
    id: 'pound-kg',
    path: 'pound-kg/',
    name: 'ポンドと kg の換算',
    init: 'v=convert&c=mass&f=lb&t=kg&x=1',
    title: 'ポンド kg 換算｜1 ポンドは 0.45359237 kg、体重・荷物の重さに｜Hakaru',
    description: 'ポンド（lb）⇔キログラムを即換算（1 lb = 0.45359237 kg 厳密）。体重・ダンベル・スーツケースの重量制限（50 lb）・ボウリングの球の早見表つき。',
    h1: 'ポンド（lb）⇔ kg の換算',
    lead: '1 ポンド = 0.45359237 kg（厳密）。kg からポンドは「÷ 0.45359237」。',
    sections: [{ h: '1 lb = 0.45359237 kg = 16 oz', body: ['ポンドは米国の体重・荷物の重さの単位で、1 ポンド = 16 オンス = 453.59237 g です。航空会社の預け荷物の 50 lb は約 22.68 kg です。', '英国の体重は「ストーン（1 st = 14 lb ≈ 6.35 kg）」で表すことがあり、Hakaru ではストーンも選べます。'] }],
    steps: ['左の欄にポンドを入れる', '右の欄に kg が出る', 'オンスやストーンは単位を選び直す'],
    faq: [
      { q: '150 ポンドは何 kg？', a: '68.0388555 kg（約 68.04 kg）です。' },
      { q: '1 kg は何ポンド？', a: '約 2.2046 ポンドです。' },
      ...COMMON_FAQ,
    ],
    tables: [{ caption: 'ポンド → kg', head: ['ポンド（lb）', 'kg'], rows: ['1', '2', '5', '10', '15', '20', '25', '50', '100', '120', '150', '180', '200', '250'].map((x) => [x, cv('mass', 'lb', 'kg', x, 'p3')]), note: '小数第 4 位を四捨五入' }],
    priority: '0.9',
  },
  {
    id: 'ounce-gram',
    path: 'ounce-gram/',
    name: 'オンスとグラムの換算',
    init: 'v=convert&c=mass&f=oz&t=g&x=1',
    title: 'オンス グラム 換算｜1 オンスは 28.35 g、液量オンス（fl oz）との違いも｜Hakaru',
    description: 'オンス（oz）⇔グラムを即換算（1 oz = 28.349523125 g）。重さのオンスと液量オンス（fl oz ≈ 29.57 mL）の違い、ステーキ・コーヒー豆・香水の早見表つき。',
    h1: 'オンス（oz）⇔ グラムの換算',
    lead: '重さの 1 oz = 28.349523125 g。飲み物・香水の「fl oz」は容量の単位で別物です。',
    sections: [{ h: 'オンスは 2 種類ある', body: ['重さのオンス（oz）は 1/16 ポンド = 28.349523125 g。容量の液量オンス（fl oz）は米国 29.5735295625 mL、英国 28.4130625 mL です。', 'ステーキの 8 oz は約 227 g、香水の 1.7 fl oz は約 50 mL。容量は分類「体積」で換算できます。'] }],
    steps: ['左の欄にオンスを入れる', '右の欄にグラムが出る', '液量オンスは分類「体積」の US fl oz を選ぶ'],
    faq: [
      { q: '8 オンスは何グラム？', a: '226.796185 g（約 227 g）です。' },
      { q: '1 fl oz は何 mL？', a: '米国の液量オンスで 29.5735295625 mL、英国で 28.4130625 mL です。' },
      ...COMMON_FAQ,
    ],
    tables: [{ caption: 'オンス → グラム', head: ['オンス（oz）', 'グラム（g）'], rows: ['0.5', '1', '2', '3', '4', '5', '6', '8', '10', '12', '16', '20', '32'].map((x) => [x, cv('mass', 'oz', 'g', x, 'p2')]) }],
    priority: '0.8',
  },
  {
    id: 'kashi-sesshi',
    path: 'kashi-sesshi/',
    name: '華氏と摂氏の換算',
    init: 'v=convert&c=temp&f=f&t=c&x=350',
    title: '華氏 摂氏 換算｜°F ⇔ °C、オーブン 350 度・体温 98.6 度は？｜Hakaru',
    description: '華氏（°F）⇔摂氏（°C）を即換算。°C = (°F − 32) × 5/9 を分数で厳密に計算。体温・気温・オーブン温度（ガスマーク）の早見表つき。',
    h1: '華氏（°F）⇔ 摂氏（°C）の換算',
    lead: '°C = (°F − 32) × 5 ÷ 9、°F = °C × 9 ÷ 5 + 32。マイナスの温度もそのまま入れられます。',
    sections: [
      { h: '華氏は 0 が 0 にならない', body: ['華氏と摂氏は比例ではありません。水が凍る温度が 32 °F（0 °C）、沸く温度が 212 °F（100 °C）で、その間を 180 等分したのが華氏です。−40 度だけはどちらも同じ値になります。', '米国の天気予報やオーブンのレシピは華氏で書かれています。'] },
      { h: 'オーブンの温度', body: [`よく使う温度: ${OVEN.filter((o) => [160, 180, 200, 220].includes(o.c)).map((o) => `${o.f} °F ≈ ${o.c} °C（ガスマーク ${o.gas}）`).join('、')}。レシピの温度はきりのいい値に丸めた目安です。`] },
    ],
    steps: ['左の欄に華氏を入れる', '右の欄に摂氏が出る', '摂氏から華氏は右の欄に入れる'],
    faq: [
      { q: '体温 98.6 °F は何度？', a: '37 °C です。' },
      { q: 'オーブン 350 °F は何度？', a: '約 176.67 °C です。日本のオーブンでは 180 °C に合わせるのが一般的です。' },
      ...COMMON_FAQ,
    ],
    tables: [
      { caption: '華氏 → 摂氏', head: ['華氏（°F）', '摂氏（°C）'], rows: ['-40', '0', '32', '50', '68', '77', '86', '95', '98.6', '100', '104', '212', '300', '350', '400', '450'].map((x) => [x, exactOr('temp', 'f', 'c', x, 'p1')]) },
      { caption: 'オーブンの温度（目安）', head: ['摂氏（°C）', '華氏（°F）', 'ガスマーク'], rows: OVEN.map((o) => [String(o.c), String(o.f), o.gas]) },
    ],
    priority: '0.9',
  },
  {
    id: 'oosaji-gram',
    path: 'oosaji-gram/',
    name: '大さじ・小さじの重さ（グラム）',
    init: 'v=cook&ing=sugar&m=tbsp&a=1',
    title: '大さじ 何グラム｜砂糖・塩・小麦粉・油の大さじ 1・小さじ 1 の重さ｜Hakaru',
    description: '大さじ 1・小さじ 1・カップ 1 は何グラム？ 砂糖・塩・小麦粉・しょうゆ・油・バターなど 30 以上の食材の重さを目安表から換算。グラムから大さじ何杯かも。出典つき。',
    h1: '大さじ・小さじは何グラム？（食材別）',
    lead: '大さじ 1 は 15 mL ですが、重さは食材で違います。砂糖は 9 g、塩は 18 g、油は 12 g（目安）。',
    sections: [
      { h: '容量と重さは別', body: ['大さじ 1 = 15 mL、小さじ 1 = 5 mL、カップ 1 = 200 mL（日本の計量器）は容量です。重さは食材の比重と詰まり方で変わるので、食材ごとの目安表を使って換算します。', `出典: ${COOKING_SOURCE}。すり切りで量ったときの目安で、量り方・湿気・銘柄で変わります。`] },
    ],
    steps: ['「料理」タブで食材を選ぶ', '量（大さじ 2 など）を入れる', 'グラム・小さじ・カップ・mL での量が出る', 'グラムから大さじ何杯かを知りたいときは単位を g にする'],
    faq: [
      { q: '砂糖大さじ 1 は何グラム？', a: '上白糖で 9 g、グラニュー糖で 12 g が目安です。' },
      { q: '小麦粉 100 g は大さじ何杯？', a: '薄力粉は大さじ 1 = 9 g なので、約 11.1 杯（カップ約 0.91 杯）です。' },
      { q: 'この重さは正確ですか？', a: `${COOKING_SOURCE}です。量り方で 1 割ほど変わることがあるので、お菓子作りなど正確さが必要なときは、はかりで量ってください。` },
      ...COMMON_FAQ.slice(0, 2),
    ],
    tables: [
      {
        caption: '食材別の重さ（g・目安）',
        head: ['食材', '小さじ 1（5 mL）', '大さじ 1（15 mL）', 'カップ 1（200 mL）'],
        rows: INGREDIENTS.filter((i) => i.tbsp).map((i) => [i.name, String(i.tsp), String(i.tbsp), i.cup === null ? '—' : String(i.cup)]),
        note: `出典: ${COOKING_SOURCE}`,
      },
    ],
    priority: '0.9',
  },
  {
    id: 'cup-ml',
    path: 'cup-ml/',
    name: 'カップと mL の換算',
    init: 'v=convert&c=volume&f=cup_us&t=ml&x=1',
    title: 'カップ 何 ml｜日本 200 mL・米国 236.6 mL・メートル法 250 mL の違い｜Hakaru',
    description: '1 カップは何 mL？ 日本の計量カップ 200 mL、米国の cup 236.5882365 mL、英豪加の 250 mL を換算。海外レシピの 1/2 cup・3/4 cup、合（180 mL）も。',
    h1: 'カップ ⇔ mL の換算（日本・米国・メートル法）',
    lead: '海外レシピの 1 cup は約 236.6 mL。日本のカップ（200 mL）より 2 割ほど多めです。',
    sections: [
      { h: '「1 カップ」は国で違う', body: ['日本の計量カップは 200 mL、米国の 1 cup は 8 液量オンス = 236.5882365 mL、英国・オーストラリア・カナダのメートル法カップは 250 mL です。お米の「1 合」は 180 mL（炊飯器のカップ）です。', '小麦粉や砂糖を cup で量るレシピは、「料理」タブで食材を選ぶとグラムにできます。'] },
    ],
    steps: ['左の単位で「カップ（米国）」などを選ぶ', '量を入れる（1/2、3/4 のような分数も可）', '右の欄に mL が出る'],
    faq: [
      { q: '1/2 cup は何 mL？', a: '米国のカップで約 118.29 mL です。' },
      { q: '1 合は何 mL？', a: '炊飯器の計量カップでは 180 mL です。計量法の 1 合（1/10 升）は約 180.39 mL で、Hakaru の「合」はこちらです。' },
      ...COMMON_FAQ,
    ],
    tables: [
      {
        caption: 'カップ → mL',
        head: ['カップ', '日本（200 mL）', '米国（cup）', 'メートル法（250 mL）'],
        rows: ['1/4', '1/3', '1/2', '2/3', '3/4', '1', '1.5', '2', '3', '4'].map((x) => {
          const v = x.includes('/') ? q(BigInt(x.split('/')[0]), BigInt(x.split('/')[1])) : q(x);
          const cat = categoryById('volume')!;
          const ml = unitById(cat, 'ml')!;
          return [x, ...['cup_jp', 'cup_us', 'cup_metric'].map((u) => fmt(convert(v, unitById(cat, u)!, ml), 'p1'))];
        }),
      },
    ],
    priority: '0.8',
  },
  {
    id: 'kutsu-size',
    path: 'kutsu-size/',
    name: '靴のサイズ換算',
    init: 'v=size&k=shoe&g=men&s=us&z=9',
    title: '靴 サイズ 換算｜US・UK・EU ⇔ 日本（cm）メンズ・レディース・キッズ｜Hakaru',
    description: '海外の靴のサイズ（US・UK・EU）と日本の cm を換算。メンズ・レディース・キッズの早見表。US 9 は 27 cm、EU 38 は 24 cm など。メーカー差がある目安です。',
    h1: '靴のサイズ換算（日本・US・UK・EU）',
    lead: '海外通販・海外旅行で。US・UK・EU のサイズから日本の cm、cm から海外のサイズへ。',
    sections: [
      { h: '男女で US サイズの数え方が違う', body: ['US のサイズはメンズとレディースで 1.5 ずれます（同じ 24 cm でメンズ US 6・レディース US 7）。キッズは C（幼児）と Y（子ども）で数え直します。EU は男女共通の数え方です。', SHOES[0].note] },
    ],
    steps: ['「サイズ」タブで「靴」と、メンズ・レディース・キッズを選ぶ', 'もとの表記（US など）を選び、サイズを入れる', '日本・UK・EU のサイズと表の行が出る', '表にないサイズはいちばん近い行を表示'],
    faq: [
      { q: 'US 9（メンズ）は何 cm？', a: '27 cm が目安です（UK 8・EU 42.5）。' },
      { q: 'EU 38（レディース）は何 cm？', a: '24 cm が目安です（US 7・UK 4.5）。' },
      SIZE_FAQ,
      ...COMMON_FAQ.slice(0, 2),
    ],
    tables: SHOES.map((t) => ({ caption: `靴のサイズ（${t.name}・目安）`, head: t.columns.map((c) => c.name), rows: t.rows })),
    priority: '0.9',
  },
  {
    id: 'fuku-size',
    path: 'fuku-size/',
    name: '服のサイズ換算（海外）',
    init: 'v=size&k=cloth&g=women&s=jp&z=9号',
    title: '服 サイズ 海外 換算｜US・EU・UK・国際表記 ⇔ 日本（号・S/M/L）｜Hakaru',
    description: '海外の服のサイズ（US・EU・UK・国際表記 XS〜XXL）と日本の号数・S/M/L を換算。レディース・メンズ・パンツのウエスト（W インチ ⇔ cm）の早見表つき。',
    h1: '服のサイズ換算（日本・US・EU・UK）',
    lead: '日本の 9 号は US 4・EU 38。メンズは海外のほうが 1 サイズ大きめ。目安として使ってください。',
    sections: [{ h: '海外の服は大きめ', body: ['メンズは海外ブランドの S が日本の M くらいです。レディースは日本の号数（5・7・9・11 号…）と US（0・2・4・6…）、EU（34・36・38…）が対応します。イタリアの表記は EU より 2 大きい数になります。', CLOTHES[0].note] }],
    steps: ['「サイズ」タブで「服」と種類を選ぶ', 'もとの表記（EU など）を選び、サイズを入れる', '日本の号数・S/M/L、ほかの国の表記が出る', '胸囲・バスト（cm）からも探せる'],
    faq: [
      { q: '日本の 9 号は海外で何サイズ？', a: 'US 4・UK 8・EU 38・国際表記 M が目安です。' },
      { q: 'メンズの US M は日本の何サイズ？', a: '日本の L が目安です。' },
      SIZE_FAQ,
      ...COMMON_FAQ.slice(0, 2),
    ],
    tables: CLOTHES.map((t) => ({ caption: `${t.name}（目安）`, head: t.columns.map((c) => c.name), rows: t.rows })),
    priority: '0.8',
  },
  {
    id: 'ring-size',
    path: 'ring-size/',
    name: '指輪のサイズ換算',
    init: 'v=size&k=ring&s=jp&z=9',
    title: '指輪 サイズ 換算｜日本の号数 ⇔ US・UK・EU、内周・内径（mm）｜Hakaru',
    description: '指輪のサイズを日本の号数・US・UK・EU（ISO）・内周・内径（mm）で相互に換算。9 号は US 5 くらい。1〜30 号の早見表と、自分の指のはかり方つき。',
    h1: '指輪のサイズ換算（号数・US・UK・EU・mm）',
    lead: '海外ブランドの指輪や、プレゼントのサイズ選びに。内周や内径（mm）からも探せます。',
    sections: [
      { h: 'サイズは内周（mm）が基準', body: [RING_NOTE, '指の太さは、細い紙を巻いて重なった位置に印をつけ、ほどいて長さを測ると内周（mm）がわかります。朝と夜、季節でも変わるので、関節が通るかも確かめてください。'] },
    ],
    steps: ['「サイズ」タブで「指輪」を選ぶ', 'もとの表記（日本・US・UK・EU・内周・内径）を選び、サイズを入れる', 'ほかの表記と mm が出る'],
    faq: [
      { q: '日本の 9 号は US で？', a: 'US 5 くらいです（内周 49 mm）。' },
      { q: 'US 7 は日本の何号？', a: '14 号くらいです（内径約 17.3 mm・内周約 54.4 mm）。' },
      SIZE_FAQ,
      ...COMMON_FAQ.slice(0, 2),
    ],
    tables: [
      {
        caption: '指輪のサイズ（目安）',
        head: ['日本（号）', '内周（mm）', '内径（mm）', 'US', 'UK', 'EU'],
        rows: Array.from({ length: 30 }, (_, i) => {
          const r = ringConvert('jp', String(i + 1));
          return r.status === 'ok' ? [r.jp, String(r.circ), r.dia.toFixed(2), r.us, r.uk, r.eu] : [];
        }),
      },
    ],
    priority: '0.8',
  },
  {
    id: 'gb-mb',
    path: 'gb-mb/',
    name: 'GB・MB・KB の換算',
    init: 'v=convert&c=data&f=gb&t=mb&x=1',
    title: 'GB MB 換算｜1 GB は何 MB？ 1000 と 1024 の違い（GiB）も｜Hakaru',
    description: 'データ量（KB・MB・GB・TB）とビット（Mbps の Mbit）を換算。1 GB = 1000 MB と 1 GiB = 1024 MiB の違い、スマホのギガ・通信速度の計算に。',
    h1: 'データ量の換算（KB・MB・GB・TB）',
    lead: '1 GB = 1000 MB（SI）、1 GiB = 1024 MiB（2 進）。Windows の「GB」表示は実は GiB です。',
    sections: [{ h: '1000 倍と 1024 倍', body: ['ストレージの容量や通信量は 1000 倍ごと（KB・MB・GB）で数えるのが国際単位系（SI）の決まりです。パソコンのメモリや Windows の表示は 1024 倍ごと（KiB・MiB・GiB）で、500 GB の SSD が約 465 「GB」と表示されるのはこのためです。', '通信速度の Mbps はビット毎秒で、8 ビット = 1 バイトです。100 Mbps は 1 秒に 12.5 MB です。'] }],
    steps: ['左の単位（GB など）を選んで数を入れる', '右の単位を選ぶと換算結果が出る', '「すべての単位」で KB〜TB・GiB をまとめて確認'],
    faq: [
      { q: '1 GB は何 MB？', a: '1000 MB です（SI）。1 GiB は 1024 MiB です。' },
      { q: '500 GB は何 GiB？', a: `約 ${cv('data', 'gb', 'gib', '500')} GiB です。` },
      ...COMMON_FAQ,
    ],
    tables: [{ caption: 'GB → ほかの単位', head: ['GB', 'MB', 'GiB', 'Mbit'], rows: ['1', '2', '5', '10', '20', '50', '64', '128', '256', '500', '1000'].map((x) => [x, cv('data', 'gb', 'mb', x, 'p0'), cv('data', 'gb', 'gib', x, 'p2'), cv('data', 'gb', 'mbit', x, 'p0')]) }],
    priority: '0.7',
  },
  {
    id: 'nenpi',
    path: 'nenpi/',
    name: '燃費の換算（km/L ⇔ mpg）',
    init: 'v=convert&c=fuel&f=mpg_us&t=kml&x=30',
    title: '燃費 換算｜mpg ⇔ km/L ⇔ L/100km（米国・英国ガロン）｜Hakaru',
    description: '米国・英国の燃費 mpg（マイル毎ガロン）、欧州の L/100km、日本の km/L を相互に換算。30 mpg は何 km/L？ 早見表つき。',
    h1: '燃費の換算（km/L・mpg・L/100km）',
    lead: '米国の 30 mpg は約 12.75 km/L。英国のガロンは米国より大きいので、同じ mpg でも別の値です。',
    sections: [{ h: '燃費の表し方は 3 通り', body: ['日本は km/L（1 リットルで走れる距離）、米国・英国は mpg（1 ガロンで走れるマイル）、欧州は L/100km（100 km 走るのに使う燃料）で表します。L/100km は小さいほど燃費がよい、逆向きの表し方です。', '米国の 1 ガロンは 3.785411784 L、英国は 4.54609 L なので、mpg は国によって換算が違います。'] }],
    steps: ['左の単位で mpg（米国 or 英国）などを選ぶ', '燃費の数値を入れる', '右の欄に km/L が出る'],
    faq: [
      { q: '30 mpg（米国）は何 km/L？', a: '約 12.75 km/L です。' },
      { q: '5 L/100km は何 km/L？', a: '20 km/L です。' },
      ...COMMON_FAQ,
    ],
    tables: [{ caption: 'mpg → km/L', head: ['mpg', 'km/L（米国ガロン）', 'km/L（英国ガロン）', 'L/100km（米国）'], rows: ['15', '20', '25', '30', '35', '40', '50', '60'].map((x) => [x, cv('fuel', 'mpg_us', 'kml', x), cv('fuel', 'mpg_uk', 'kml', x), cv('fuel', 'mpg_us', 'l100', x)]) }],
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
    `<meta property="og:image" content="${esc(o.siteUrl)}og.png">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${SITE_NAME} 単位・サイズの換算">`,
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
      '@type': 'HowTo',
      name: `${p.id === 'top' ? '単位・サイズの換算' : p.name}の使い方`,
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
    p.id === 'top' ? '' : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>`;
  return `${crumb}<h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p>`;
}

function tableHtml(t: QuickTable, i: number): string {
  const head = t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('');
  const rows = t.rows
    .filter((r) => r.length)
    .map((r) => `<tr>${r.map((c, j) => (j === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`)
    .join('');
  return `<div class="quick-wrap" role="region" aria-labelledby="qt-${i}" tabindex="0"><table class="quick"><caption id="qt-${i}">${esc(t.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>${t.note ? `<p class="quick-note">${esc(t.note)}</p>` : ''}`;
}

/** 説明・早見表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const tables = p.tables.length
    ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表</h2>${p.tables.map(tableHtml).join('')}</section>`
    : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '単位換算（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（目安の値・入力内容は送信しません）</h2>
  <p>単位の換算は定義値で厳密に計算していますが、靴・服・指輪・帽子のサイズと、料理の大さじ・カップの重さは一般的な目安です。メーカー・食材・量り方で変わるので、大切な場面では実物やお店のサイズ表で確かめてください。</p>
  <p>換算はブラウザの中だけで行い、入力した数値は外部に送信しません。履歴・お気に入り・設定は端末のブラウザ（localStorage）にだけ保存されます。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別の換算</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

/** 全ページ共通のフッター */
export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(
    `<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li><a href="${base}tsubo-heibei/">坪と平米</a></li>
      <li><a href="${base}kutsu-size/">靴のサイズ</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">サイズ表・料理の重さは目安です。入力した数値は外部に送信しません。</p>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`,
    appsRoot,
  );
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-init="${esc(p.init)}"`);
}
