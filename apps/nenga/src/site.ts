/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）とアプリの両方から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import { NEEDS_CHECK, SOURCES } from './data/sources.ts';
import { makeProposals, proposalText } from './lib/bunrei.ts';
import { RECIPIENTS, HITOKOTO, type Recipient, type Tone } from './data/phrases.ts';
import { JIMAI, KANCHU, MOCHU_REPLY, SPECIAL_GUIDE, mochuSamples } from './data/special.ts';
import { OTOSHIDAMA, OTOSHIDAMA_TIPS } from './data/otoshidama.ts';
import { postalFor } from './data/postal.ts';
import { etoOf, toshiotoko } from './lib/eto.ts';
import { jpDate, shougatsu } from './lib/dates.ts';

export const APP_NAME = 'Nenga';
export const APP_NAME_JA = 'ねんが';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/nenga/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Nenga';
/** ページの文言で扱う年賀状の年（シーズンごとに更新する。画面のツールは端末の日付から自動で決める） */
export const SEASON_YEAR = 2027;

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type Sample = { h: string; text: string };
import type { Tab } from './tabs.ts';
export { TABS, type Tab } from './tabs.ts';

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  tab: Tab;
  /** タブの中の最初のモード（special: jimai/mochu/kanchu、info: schedule/eto/otoshidama/shougatsu） */
  mode?: string;
  /** 文例メーカーの最初の相手 */
  preset?: Recipient;
  sections: Section[];
  samples: Sample[];
  manners: string[];
  sources: string[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const Y = SEASON_YEAR;
const ETO = etoOf(Y);
const POST = postalFor(Y);
const d = (s: string | null) => (s ? jpDate(s) : '要確認');

const PRIVACY_FAQ: Faq = {
  q: '入力した名前・住所・文面はどこかに送信されますか？',
  a: '送信されません。文例の作成・宛名の変換・チェックはすべてお使いの端末の中で行い、お気に入りや保存した文面は端末のブラウザ（localStorage）にだけ保存します。保存した内容は「設定」からいつでも消せます。',
};
const FREE_FAQ: Faq = { q: '無料で使えますか？ 文例はそのまま使ってもいいですか？', a: '無料で、登録も不要です。文例はこのサイトのオリジナルで、年賀状やメールにそのまま、または書きかえて自由にお使いいただけます。' };
const KUTOUTEN_FAQ: Faq = {
  q: '年賀状に句読点（、。）を使ってはいけないのですか？',
  a: '決まりではありませんが、年賀状や挨拶状では句読点を使わないのが慣習です。「区切りをつけない（縁が切れない）」「もともと毛筆の書状に句読点がなかった」などの理由がいわれます。このサイトの文例は句読点を使わず、空白や改行で区切っています。',
};
const KYONEN_FAQ: Faq = { q: '「去年」と書いてはいけないのはなぜですか？', a: '「去」が「去る」「離れる」を連想させる忌み言葉とされるためです。年賀状では「昨年」「旧年」を使います。文例メーカーのチェックでは「去年」を見つけると言いかえを案内します。' };

const sample = (recipient: Recipient, tone: Tone = 'polite', n = 3, news: 'none' | 'kekkon' = 'none'): Sample[] => {
  const r = RECIPIENTS.find((x) => x.id === recipient)!;
  return makeProposals({ recipient, relation: r.relation, news, tone, year: Y, dateStyle: 'reiwa-gantan' }, n).map((p, i) => ({
    h: `${r.label}への文例 ${i + 1}${news === 'kekkon' ? '（結婚の報告）' : ''}`,
    text: proposalText(p),
  }));
};
const lines = (h: string, l: string[]): Sample => ({ h, text: l.join('\n') });

const MAKER_STEPS = ['相手（上司・取引先・友人・親戚・先生・久しぶりの人）を選ぶ', '関係・近況（結婚・出産・転職・引っ越し）・トーンを選ぶ', '提案された文例から選び、必要なら書きかえる（「去年」や句読点をその場でチェック）', 'コピーして年賀状ソフトやメールに貼る。☆ でお気に入りに保存'];
const BASE_MANNERS = [
  '賀詞は 1 つだけにします（「謹賀新年」と「あけましておめでとうございます」を重ねない）。',
  '目上の方には「賀正」「迎春」など 1〜2 文字の略式の賀詞を避けます。',
  '「去年」ではなく「昨年」「旧年」と書きます。',
  '句読点（、。）は使わず、空白や改行で区切ります。',
  '「元旦」は 1 月 1 日の朝のこと。「一月元旦」「元旦の朝」とは書きません。',
];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  tab: 'maker',
  title: `年賀状の文例メーカー ${Y}（無料）｜一言・ビジネス・喪中・宛名｜Nenga`,
  description: `年賀状の文例を相手（上司・取引先・友人・親戚・先生）と近況から無料で提案。「去年」や句読点のチェック、一言・添え書き、年賀状じまい・喪中はがき・寒中見舞いの文例、宛名の縦書きプレビュー、${Y} 年の干支（${ETO.shi}）や元日に届く投函の目安も。`,
  h1: '年賀状の文面を、相手に合わせてすぐ作る。',
  lead: `相手と近況を選ぶだけで、賀詞・本文・添え書きを提案。マナーのチェックつきで、入力内容は外部に送りません。`,
  sections: [
    {
      h: '年賀状づくりに必要なものを、ひとつの場所で',
      body: [
        'Nenga（ねんが）は、年賀状の文例を相手・関係・近況・トーンに合わせて提案する無料のツールです。提案はすべてこのサイトのオリジナルの文で、賀詞の使い分けや「去年」「句読点」などのマナーを自動でチェックします。',
        '一言・添え書きの例、年賀状じまい・喪中はがき・寒中見舞いの文例、宛名の書き方と縦書きの印刷プレビュー、元日に届く投函の目安、干支、お年玉の目安、松の内・鏡開きの日付もまとめています。',
      ],
    },
  ],
  samples: [...sample('joushi', 'polite', 1), ...sample('yuujin', 'casual', 1)],
  manners: BASE_MANNERS,
  sources: ['custom', 'japanpost'],
  steps: MAKER_STEPS,
  faq: [FREE_FAQ, PRIVACY_FAQ, KUTOUTEN_FAQ, KYONEN_FAQ],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'bunrei',
    path: 'bunrei/',
    name: '年賀状の文例',
    tab: 'maker',
    title: `年賀状の文例 ${Y}｜相手別・近況別にすぐ使える例文（無料）｜Nenga`,
    description: `${Y} 年の年賀状にそのまま使える文例を、上司・取引先・友人・親戚・先生・久しぶりの人の相手別に提案。結婚・出産・転職・引っ越しの近況入り、丁寧・カジュアルの切り替え、マナーのチェックつき。`,
    h1: `年賀状の文例 ${Y}（相手別・近況別）`,
    lead: '賀詞・本文・添え書きの組み合わせを、相手と近況に合わせて何通りも提案します。',
    sections: [
      {
        h: '年賀状の文面の組み立て',
        body: [
          '年賀状の文面は「賀詞（新年を祝う言葉）」「本文（昨年のお礼・今年のお願い・相手の健康や幸せを祈る言葉）」「日付」「添え書き（手書きの一言）」で組み立てるのが基本です。',
          '文例メーカーでは、この 4 つを相手に合った言葉の中から組み合わせて提案します。気に入った案を選んで書きかえると、その場でマナーをチェックします。',
        ],
      },
    ],
    samples: [...sample('shinseki', 'polite', 1), ...sample('hisashiburi', 'polite', 1), ...sample('yuujin', 'casual', 1, 'kekkon')],
    manners: BASE_MANNERS,
    sources: ['custom'],
    steps: MAKER_STEPS,
    faq: [
      FREE_FAQ,
      KUTOUTEN_FAQ,
      KYONEN_FAQ,
      { q: '近況報告は書いたほうがいいですか？', a: '結婚・出産・転職・引っ越しなどは、年賀状で報告するとよい近況です。ただし相手の状況（喪中の方・子どもを望んでいる方など）によっては、写真や報告を控える心づかいも大切です。' },
    ],
    priority: '0.9',
  },
  {
    id: 'hitokoto',
    path: 'hitokoto/',
    name: '年賀状の一言・添え書き',
    tab: 'hitokoto',
    title: '年賀状の一言・添え書き例文集｜上司・友人・親戚・先生に添える言葉｜Nenga',
    description: '印刷した年賀状に手書きで添える一言（添え書き）の例文を、上司・取引先・友人・親戚・先生・久しぶりの人・近況報告・健康を気づかう言葉に分けて紹介。コピーとお気に入り保存ができます。',
    h1: '年賀状に添える一言・添え書き',
    lead: '印刷の年賀状も、手書きの一言があるだけで気持ちが伝わります。相手別にすぐ使える一言を集めました。',
    sections: [
      {
        h: '添え書きは「相手のことを一つ」',
        body: ['添え書きは長く書く必要はありません。相手との思い出や近況への気づかいを 1〜2 行で書くと、印刷の文面だけよりもぐっと温かくなります。', '目上の方には敬語で、友人にはふだんの言葉で。年賀状なので句読点は使わず、「去年」ではなく「昨年」を使います。'],
      },
    ],
    samples: HITOKOTO.slice(0, 5).map((h) => lines(h.label, h.items.slice(0, 3))),
    manners: ['添え書きは 1〜2 行が目安。小さく詰めて書くより、読みやすさを優先します。', '印刷の文面と同じ内容を繰り返さず、相手に向けた言葉にします。', '目上の方への添え書きも敬語で書きます。', ...BASE_MANNERS.slice(2, 4)],
    sources: ['custom'],
    steps: ['「一言・添え書き」タブで相手のカテゴリを選ぶ', '使いたい一言の「コピー」を押す', '☆ でお気に入りに入れておくと、来年も使える'],
    faq: [
      { q: '添え書きは手書きでないといけませんか？', a: '決まりはありませんが、印刷の年賀状に手書きの一言を添えると気持ちが伝わりやすいといわれます。ビジネスでも、担当者が一言添える会社は少なくありません。' },
      { q: '添え書きは何文字くらいがいいですか？', a: 'はがきの余白に収まる 1〜2 行（20〜40 文字ほど）が目安です。文例メーカーの文字数の確認で、行数の目安も出せます。' },
      KUTOUTEN_FAQ,
      FREE_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'business',
    path: 'business/',
    name: 'ビジネスの年賀状の文例',
    tab: 'maker',
    preset: 'torihiki',
    title: `ビジネスの年賀状 文例 ${Y}｜取引先・お客様向けの例文とマナー｜Nenga`,
    description: '取引先・お客様に送るビジネスの年賀状の文例を無料で提案。「謹賀新年」など目上に使える賀詞、旧年中のお礼と本年のお願い、貴社の発展を祈る結び、添え書きの例、宛名の「御中」と「様」の使い分けも。',
    h1: 'ビジネスの年賀状の文例（取引先・お客様向け）',
    lead: '取引先には、改まった賀詞と「旧年中のお礼」「本年のお願い」「貴社の発展を祈る言葉」で組み立てます。',
    sections: [
      {
        h: 'ビジネスの年賀状の基本',
        body: [
          '取引先への年賀状は、「謹賀新年」「恭賀新年」または「謹んで新春のお慶びを申し上げます」などの改まった賀詞を使い、昨年のお取り引きへのお礼と、本年も変わらぬお付き合いのお願いを書きます。',
          '結びは「貴社のますますのご発展をお祈り申し上げます」のように、相手の会社の発展を祈る言葉にします。担当者が手書きで一言添えると、印象がよくなります。',
        ],
      },
    ],
    samples: sample('torihiki', 'polite', 3),
    manners: ['「賀正」「迎春」など略式の賀詞や、くだけた言葉は使いません。', '宛名は会社名を略さず（㈱ ではなく「株式会社」）、担当者がいれば役職＋氏名＋「様」、いなければ部署に「御中」。', ...BASE_MANNERS.slice(2)],
    sources: ['custom', 'japanpost'],
    steps: ['相手で「取引先」を選ぶ（このページでは選択済み）', '近況があれば選ぶ（転職・引っ越しなど）', '提案から選んで社名・担当者名などを書きかえ、コピーする'],
    faq: [
      { q: 'ビジネスの年賀状に「あけましておめでとうございます」は使えますか？', a: '失礼ではありませんが、取引先には「謹賀新年」や「謹んで新春のお慶びを申し上げます」などの改まった賀詞のほうが向いています。' },
      { q: '会社あての宛名は「御中」と「様」のどちらですか？', a: '担当者の名前がわかるときは「株式会社〇〇　営業部　部長　山田太郎様」のように個人名に「様」、わからないときは「株式会社〇〇　営業部　御中」とします。「御中」と「様」は一緒に使いません。' },
      { q: '取引先に年賀状を送るのをやめるときはどうしますか？', a: '最後の年賀状や寒中見舞いで、「本年をもちまして年賀状によるご挨拶を控えさせていただきます」と伝えるのが一般的です。年賀状じまいのページに会社向けの文例があります。' },
      KUTOUTEN_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'joushi',
    path: 'joushi/',
    name: '上司への年賀状の文例',
    tab: 'maker',
    preset: 'joushi',
    title: `上司への年賀状 文例 ${Y}｜失礼にならない例文と一言｜Nenga`,
    description: '上司・先輩に送る年賀状の文例を無料で提案。目上に使える賀詞（「賀正」は避ける）、昨年のお礼と今年の抱負、ご家族を気づかう添え書き、結婚・出産・転職の近況入りの例文も。',
    h1: '上司への年賀状の文例',
    lead: '上司には、改まった賀詞・昨年のご指導へのお礼・今年の抱負とお願いを、丁寧な言葉で。',
    sections: [
      {
        h: '上司への年賀状で気をつけること',
        body: ['上司には「謹賀新年」や「謹んで新春のお慶びを申し上げます」などの賀詞を使い、「賀正」「迎春」など 1〜2 文字の略式の賀詞は避けます。', '本文は昨年のご指導へのお礼と、今年の抱負・お願いを。添え書きで「ご家族の皆様にもよろしくお伝えください」と添えるのもよいでしょう。'],
      },
    ],
    samples: sample('joushi', 'polite', 3),
    manners: BASE_MANNERS,
    sources: ['custom'],
    steps: ['相手で「上司」を選ぶ（このページでは選択済み）', '近況があれば選ぶ', '提案から選び、添え書きを自分の言葉に書きかえてコピーする'],
    faq: [
      { q: '上司への年賀状に「賀正」は失礼ですか？', a: '「賀正」「迎春」など 1〜2 文字の賀詞は略式で、目上の方には敬意が足りないとされることがあります。「謹賀新年」「恭賀新年」や文章の賀詞を使うと安心です。' },
      { q: '上司にカジュアルな年賀状を送ってもいいですか？', a: '親しい間柄でも、上司には丁寧な文面が無難です。このツールでは、上司を選んでカジュアルを選んでも丁寧な文例を表示し、その旨を案内します。' },
      KYONEN_FAQ,
      FREE_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'tomodachi',
    path: 'tomodachi/',
    name: '友人への年賀状の文例',
    tab: 'maker',
    preset: 'yuujin',
    title: `友達への年賀状 文例 ${Y}｜カジュアルな例文と一言｜Nenga`,
    description: '友人・友達に送る年賀状の文例を無料で提案。カジュアルにも丁寧にも切り替えられ、結婚・出産・転職・引っ越しの報告入りの例文や、「今年こそ会おうね」などの一言も。',
    h1: '友人への年賀状の文例',
    lead: '友人には、ふだんの言葉でも大丈夫。近況報告や「今年こそ会おうね」の一言を添えて。',
    sections: [
      {
        h: '友人への年賀状は、自分らしい言葉で',
        body: ['友人には「あけましておめでとう」「Happy New Year」などのくだけた賀詞や、「賀正」「迎春」などの短い賀詞も使えます。', '近況報告や、相手との思い出・次に会う約束を添えると、もらった人もうれしい年賀状になります。'],
      },
    ],
    samples: [...sample('yuujin', 'casual', 2), ...sample('yuujin', 'polite', 1)],
    manners: ['友人あてでも「去年」は「昨年」と書くのが無難です。', '結婚・出産の報告は、相手の状況によっては控えめにする心づかいも。', ...BASE_MANNERS.slice(3)],
    sources: ['custom'],
    steps: ['相手で「友人」を選ぶ（このページでは選択済み）', 'トーン（丁寧・カジュアル）と近況を選ぶ', '提案から選んで、思い出や約束を書き足してコピーする'],
    faq: [
      { q: '友達への年賀状に句読点を使ってもいいですか？', a: '親しい友人あてなら気にしない人も多いですが、年賀状では句読点を使わないのが慣習です。気になる場合は空白や改行で区切りましょう。' },
      { q: '結婚した友人への年賀状はどう書きますか？', a: '「ご結婚おめでとう　新しい生活はいかがですか」などお祝いの一言を添えると喜ばれます。夫婦の連名で送る場合は、宛名も連名にします。' },
      KUTOUTEN_FAQ,
      FREE_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'shinseki',
    path: 'shinseki/',
    name: '親戚への年賀状の文例',
    tab: 'maker',
    preset: 'shinseki',
    title: `親戚への年賀状 文例 ${Y}｜義両親・おじ・おばへの例文｜Nenga`,
    description: '親戚・義理の両親・おじ・おばに送る年賀状の文例を無料で提案。昨年のお礼と健康を気づかう言葉、子どもの成長や近況の報告、「またみんなで集まりましょう」などの添え書きも。',
    h1: '親戚への年賀状の文例',
    lead: '親戚には、昨年のお礼と家族の近況、相手の健康を気づかう言葉を。',
    sections: [{ h: '親戚への年賀状のポイント', body: ['義理の両親やおじ・おばなど目上の親戚には丁寧な言葉で、年の近いいとこなどにはくだけた言葉で書きます。', '子どもの成長や引っ越しなどの家族の近況、「またみんなで集まれるのを楽しみに」などの一言があると喜ばれます。'] }],
    samples: sample('shinseki', 'polite', 3),
    manners: BASE_MANNERS,
    sources: ['custom'],
    steps: ['相手で「親戚」を選ぶ（このページでは選択済み）', '関係（目上・同年代）と近況を選ぶ', '提案から選んで家族の近況を書き足し、コピーする'],
    faq: [
      { q: '義理の両親への年賀状は夫婦連名ですか？', a: '夫婦連名で出すのが一般的です。差出人は夫婦の名前を並べ、子どもの名前を添えることもあります。' },
      { q: '毎年会う親戚にも年賀状は必要ですか？', a: '決まりはありません。お正月に会う場合は年賀状を省く家庭もあります。続けるかどうか迷ったら、家族で相談して決めましょう。' },
      KYONEN_FAQ,
      FREE_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'sensei',
    path: 'sensei/',
    name: '先生・恩師への年賀状の文例',
    tab: 'maker',
    preset: 'sensei',
    title: `先生・恩師への年賀状 文例 ${Y}｜感謝が伝わる例文｜Nenga`,
    description: '学校の先生・恩師・習い事の先生に送る年賀状の文例を無料で提案。教えていただいたことへの感謝、近況の報告、先生の健康を祈る言葉を丁寧に。宛名は「〇〇先生」（「先生様」とは書かない）。',
    h1: '先生・恩師への年賀状の文例',
    lead: '恩師には、教えていただいたことへの感謝と近況を、丁寧な言葉で伝えます。',
    sections: [{ h: '恩師への年賀状', body: ['卒業してからも年賀状で近況を伝えると、先生にとってうれしい便りになります。在学中の思い出や、教えを今も大切にしていることを書くと気持ちが伝わります。', '宛名は「山田花子先生」とし、「先生様」とは書きません（敬称が重なるため）。'] }],
    samples: sample('sensei', 'polite', 3),
    manners: ['宛名の敬称は「先生」だけ（「先生様」は重ね言葉）。', '「ご自愛ください」に「お体」はつけません（「ご自愛」に体を大切にする意味があるため）。', ...BASE_MANNERS.slice(0, 4)],
    sources: ['custom'],
    steps: ['相手で「先生・恩師」を選ぶ（このページでは選択済み）', '近況（就職・結婚など）を選ぶ', '思い出を一言書き足してコピーする'],
    faq: [
      { q: '先生への宛名は「様」と「先生」のどちらですか？', a: '「先生」だけにします。「〇〇先生様」は敬称が重なるため使いません。' },
      { q: '何年も会っていない先生に年賀状を出してもいいですか？', a: 'もちろん大丈夫です。卒業年や当時の学級などを書き添えると、先生も思い出しやすくなります。' },
      KUTOUTEN_FAQ,
      FREE_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'nengajou-jimai',
    path: 'nengajou-jimai/',
    name: '年賀状じまいの文例',
    tab: 'special',
    mode: 'jimai',
    title: '年賀状じまいの文例｜失礼にならない伝え方・時期・ビジネス向け例文｜Nenga',
    description: '年賀状じまい（年賀状をやめる挨拶）の文例を、一般向け・高齢を理由に・メールや SNS に切り替え・会社として・寒中見舞いで伝える場合に分けて紹介。伝える時期と、関係を絶つ意味にならない書き方も。',
    h1: '年賀状じまいの文例と伝え方',
    lead: '「年賀状はやめても、お付き合いは続けたい」が伝わる文例を、場面別に用意しました。',
    sections: [{ h: '年賀状じまいとは', body: ['年賀状じまいは、年賀状のやりとりを終える挨拶を、最後の年賀状などで伝えることです。高齢になって書くのが難しくなった、メールや SNS で十分になった、会社として見直した、などの理由で増えています。', '大切なのは、年賀状をやめても関係はこれまでどおりであることを伝えることです。'] }],
    samples: JIMAI.map((s) => lines(s.title, s.lines)),
    manners: [...SPECIAL_GUIDE.jimai.timing, ...SPECIAL_GUIDE.jimai.manners],
    sources: ['custom', 'japanpost'],
    steps: ['「じまい・喪中・寒中」タブで「年賀状じまい」を選ぶ', '場面に合う文例を選んで書きかえる', 'コピーして最後の年賀状や寒中見舞いに使う'],
    faq: [
      { q: '年賀状じまいは失礼ではありませんか？', a: '近年は一般的になっています。「今後も変わらぬお付き合いを」と添え、関係を絶つ意味ではないことが伝われば、失礼と受け取られることは少ないでしょう。' },
      { q: '年賀状じまいはいつ伝えますか？', a: '最後に出す年賀状に添えるのが一般的です。年明けに伝える場合は、松の内を過ぎてから寒中見舞いで伝えます。' },
      { q: '年賀状じまいの後に年賀状が届いたら？', a: '返事は必須ではありませんが、気になる場合は寒中見舞いでお礼を伝えるとよいでしょう。' },
      KUTOUTEN_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'mochu',
    path: 'mochu/',
    name: '喪中はがきの文例',
    tab: 'special',
    mode: 'mochu',
    title: '喪中はがきの文例｜続柄・年齢を入れて作成・出す時期と喪中見舞い｜Nenga',
    description: '喪中はがき（年賀欠礼状）の文例を、続柄・名前・亡くなった月・年齢を入れて作成。漢数字に自動変換。出す時期（11 月中旬〜12 月上旬）とマナー、喪中はがきを受け取ったときの喪中見舞い・年始状の文例も。',
    h1: '喪中はがきの文例（作成と出す時期）',
    lead: '続柄・名前・月・年齢を入れると、漢数字で喪中はがきの文例を作ります。受け取った側の返事の文例も。',
    sections: [{ h: '喪中はがき（年賀欠礼状）とは', body: ['喪中はがきは、身内に不幸があった年に「新年のご挨拶を控えます」と前もって知らせる挨拶状です。相手が年賀状を準備する前の 11 月中旬〜12 月上旬に届くように出します。', '喪中はがきを受け取ったら、年賀状は出さずに、年内に喪中見舞いを出すか、松の内を過ぎてから寒中見舞いを出します。'] }],
    samples: [...mochuSamples({ relative: '父', name: '', month: 9, age: 88, ageStyle: 'man', sendYear: Y - 1, sendMonth: 11 }).map((s) => lines(s.title, s.lines)), ...MOCHU_REPLY.slice(0, 2).map((s) => lines(s.title, s.lines))],
    manners: [...SPECIAL_GUIDE.mochu.timing, ...SPECIAL_GUIDE.mochu.manners, ...SPECIAL_GUIDE['mochu-reply'].manners.slice(0, 1)],
    sources: ['custom'],
    steps: ['「じまい・喪中・寒中」タブで「喪中はがき」を選ぶ', '続柄・名前・亡くなった月・年齢を入れる', '文例を選んでコピーする（年齢・月は漢数字に変換済み）'],
    faq: [
      { q: '喪中はがきはいつまでに出せばいいですか？', a: '相手が年賀状を書き始める前の 11 月中旬〜12 月上旬に届くように出すのが一般的です。12 月に入ってから亡くなった場合は、年明けに寒中見舞いでお知らせします。' },
      { q: '喪中はどこまでの親族が対象ですか？', a: '一般に二親等まで（父母・配偶者・子・兄弟姉妹・祖父母・孫、配偶者の父母など）とされますが、決まりはありません。同居していたかどうかや気持ちで決めてかまいません。' },
      { q: '「享年」と「歳」はどう違いますか？', a: '享年は数え年（生まれた年を 1 歳とし、元日ごとに 1 歳加える）で書くことが多く、「享年九十」のように「歳」をつけないこともあります。満年齢で「九十歳で」と書いてもかまいません。' },
      { q: '喪中の人に年賀状を出してしまったら？', a: '松の内を過ぎてから寒中見舞いで「ご服喪中とは存じ上げず失礼いたしました」とおわびを伝えます。文例は「喪中の方への便り」にあります。' },
    ],
    priority: '0.9',
  },
  {
    id: 'kanchu-mimai',
    path: 'kanchu-mimai/',
    name: '寒中見舞いの文例',
    tab: 'special',
    mode: 'kanchu',
    title: `寒中見舞いの文例 ${Y}｜出す時期・喪中の方へ・年賀状の返事が遅れたとき｜Nenga`,
    description: `寒中見舞いの文例を、一般・喪中の方へ・喪中の自分が年賀状をいただいた返事・年賀状の返事が遅れたとき・喪中と知らず年賀状を出したときに分けて紹介。出す時期（松の内明け〜立春の前日）も。`,
    h1: '寒中見舞いの文例と出す時期',
    lead: '寒中見舞いは、喪中のときや年賀状の返事が遅れたときにも使える冬の便りです。',
    sections: [{ h: '寒中見舞いを出す時期', body: [`松の内が明けてから（1 月 8 日以降、松の内が 15 日までの地域では 16 日以降）、立春の前日（${Y} 年は 2 月 3 日ごろ・要確認）までに届くように出します。立春を過ぎたら「余寒見舞い」にします。`, '年賀はがきではなく、普通のはがきや寒中見舞い用のはがきを使います。'] }],
    samples: [...KANCHU, ...MOCHU_REPLY.slice(2)].map((s) => lines(s.title, s.lines)),
    manners: [...SPECIAL_GUIDE.kanchu.timing, ...SPECIAL_GUIDE.kanchu.manners],
    sources: ['custom', 'koyomi'],
    steps: ['「じまい・喪中・寒中」タブで「寒中見舞い」を選ぶ', '場面に合う文例を選んで書きかえる', 'コピーして普通のはがきに使う'],
    faq: [
      { q: '寒中見舞いはいつからいつまでですか？', a: '松の内が明けてから立春の前日までが目安です。松の内は関東などでは 1 月 7 日まで、関西などでは 15 日までとすることが多く、地域によって異なります。' },
      { q: '寒中見舞いに年賀はがきを使ってもいいですか？', a: '使いません。年賀はがきは新年のお祝いのためのはがきなので、普通のはがきや寒中見舞い用のデザインのはがきを使います。' },
      { q: '喪中の人に寒中見舞いを出してもいいですか？', a: '出せます。お祝いの言葉は使わず、相手を気づかう言葉を書きます。' },
      KUTOUTEN_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'atena',
    path: 'atena/',
    name: '年賀状の宛名の書き方',
    tab: 'atena',
    title: '年賀状の宛名の書き方｜連名・敬称（様・御中・殿）・縦書きの漢数字｜Nenga',
    description: '年賀状の宛名の書き方を、連名・敬称（様・御中・殿・先生）の使い分け・会社あて・住所の漢数字（縦書き）に分けて解説。入力するとはがきサイズの縦書きプレビューで確かめて、そのまま印刷できます。',
    h1: '年賀状の宛名の書き方（縦書きプレビューつき）',
    lead: '住所の数字を漢数字に変換し、はがきサイズの縦書きで確かめて印刷できます。',
    sections: [
      { h: '縦書きの宛名の基本', body: ['住所は右側に、宛名は中央に大きく書きます。縦書きでは住所の数字を漢数字（一・二・三）にし、ハイフンは「ー」や「の」、または「丁目・番・号」にします。', '名前は住所より大きく、敬称は名前と同じ大きさで書きます。'] },
      { h: '連名の書き方', body: ['夫婦や家族に送るときは、名字を最初の人だけに書き、ほかの人は名前だけを頭をそろえて並べます。敬称は一人ずつつけます。子どもは「くん」「ちゃん」でもかまいません。'] },
    ],
    samples: [lines('個人あて（連名）', ['〒100-0001', '東京都千代田区千代田一ー一', '山田　太郎　様', '　　　花子　様']), lines('会社あて（担当者あり）', ['株式会社サンプル', '営業部', '部長　佐藤　一郎　様']), lines('会社あて（担当者なし）', ['株式会社サンプル', '営業部　御中'])],
    manners: ['個人には「様」。会社・部署には「御中」。「御中」と「様」は一緒に使わない。', '役職は名前の上に小さく書き、「部長様」とは書かない。', '「先生」に「様」はつけない。「殿」は個人あての年賀状では避けるのが無難。', '会社名は「㈱」と略さず「株式会社」と書く。', '連名は 4 人程度まで。多いときは「ご家族様」「御一同様」と添える書き方も。'],
    sources: ['custom'],
    steps: ['「宛名」タブで個人あて・会社あてを選ぶ', '郵便番号・住所・名前（連名）を入れる', '漢数字の書き方を選び、縦書きのプレビューで確かめる', '「印刷する」ではがきサイズで印刷する'],
    faq: [
      { q: '住所の数字は漢数字にしないといけませんか？', a: '縦書きの場合は漢数字にするのが一般的で読みやすくなります。郵便番号を正しく書けば、算用数字でも配達されます。' },
      { q: '「様」「御中」「殿」の違いは？', a: '「様」は個人あて、「御中」は会社・部署などの団体あてで、担当者の名前がわからないときに使います。「殿」は公用文や目上から目下へ使われることが多く、個人あての年賀状では「様」が無難です。' },
      { q: '印刷はどうすればいいですか？', a: 'プレビューの「印刷する」を押し、用紙サイズで「はがき（100×148 mm）」を選び、余白をなし（または最小）にして印刷します。プリンターによって位置がずれる場合は、普通紙で試し刷りしてください。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'itsumade',
    path: 'itsumade/',
    name: '年賀状はいつまでに出す',
    tab: 'info',
    mode: 'schedule',
    title: `年賀状はいつまでに出す？${Y}｜元日に届く投函日・受付期間・返事はいつまで｜Nenga`,
    description: `${Y} 年用の年賀状は ${d(POST.acceptStart)} から受付、元日に届けるには ${d(POST.ganjitsuBy)} までに投函（日本郵便の発表）。年賀はがきの販売期間、返事は松の内までに、過ぎたら寒中見舞い。今日から投函の目安までの日数も表示。`,
    h1: `年賀状はいつまでに出す？（${Y} 年用）`,
    lead: `元日に届けるには ${d(POST.ganjitsuBy)} までに投函。今日からの日数と、返事の出し方もまとめました。`,
    sections: [
      {
        h: `${Y} 年用の年賀状の日程`,
        body: [
          `日本郵便の発表では、${Y} 年用の年賀はがきは ${d(POST.saleStart)} から ${d(POST.saleEnd)} まで販売され、年賀状の引受（受付）は ${d(POST.acceptStart)} から始まります。元日に届けるための差し出しの目安は ${d(POST.ganjitsuBy)} までです。`,
          `年賀はがきの料金は 1 枚 ${POST.price ?? '要確認'} 円（${POST.priceNote}）です。受付開始より前に投函すると、年賀状として扱われず年内に届いてしまうことがあるので注意しましょう。`,
        ],
      },
      { h: '年賀状の返事はいつまで？', body: ['いただいた年賀状の返事は、松の内（関東などは 1 月 7 日、関西などは 15 日まで）に届くように出すのが目安です。松の内を過ぎたら、寒中見舞いとして出します。'] },
    ],
    samples: [],
    manners: ['年賀状は元日〜三が日に届くのが理想。遅くとも松の内のうちに。', '松の内を過ぎたら「寒中見舞い」に切り替えます。', '受付開始より前に「年賀」と書いて投函すると年内に配達されることがあります。'],
    sources: ['japanpost', 'custom'],
    steps: ['「年末年始の便利情報」タブを開く', '今日から元日に届く投函の目安までの日数を確かめる', '受付期間・販売期間・松の内の日付を確かめる'],
    faq: [
      { q: `${Y} 年の年賀状は何日までに出せば元日に届きますか？`, a: `日本郵便の発表では ${d(POST.ganjitsuBy)} までに差し出せば元日に届けられる目安です。それ以降でもできるだけ早く投函すれば、三が日や松の内のうちに届けられます。` },
      { q: '年賀状の受付はいつからですか？', a: `${Y} 年用は ${d(POST.acceptStart)} からです。例年より遅い日程なので注意してください。` },
      { q: '年賀状の返事はいつまでに出せばいいですか？', a: '松の内（1 月 7 日、地域によっては 15 日）までに届くように出します。過ぎてしまったら寒中見舞いにします。' },
      { q: '1 月 2 日は年賀状が配達されますか？', a: '近年は 1 月 2 日の配達を休む扱いが続いていますが、地域や年によって異なるため要確認です。日本郵便の案内を確認してください。' },
    ],
    priority: '0.9',
  },
  {
    id: 'otoshidama',
    path: 'otoshidama/',
    name: 'お年玉の相場',
    tab: 'info',
    mode: 'otoshidama',
    title: 'お年玉の相場はいくら？年齢別の目安一覧とマナー｜Nenga',
    description: 'お年玉の金額の目安を、未就学児・小学生（低学年・高学年）・中学生・高校生・大学生の年齢別に一覧で紹介（公的な基準はないため一般的な目安）。ポチ袋へのお札の入れ方、目上の人の子への渡し方、喪中のときも。',
    h1: 'お年玉の相場（年齢別の目安）',
    lead: '年齢を入れると目安の金額がわかります。公的な基準はないため「一般的な目安」です。',
    sections: [{ h: 'お年玉の金額の決め方', body: ['お年玉の金額に決まりはありません。一般には年齢が上がるにつれて金額を増やし、親族の間で金額をそろえておくと気まずくなりにくいといわれます。', '「学年 × 500 円〜1,000 円」のように決めている家庭もあります。'] }],
    samples: [lines('年齢別の目安（一般的な目安）', OTOSHIDAMA.map((r) => `${r.label}　${r.min === r.max ? `${r.min.toLocaleString('ja-JP')} 円` : `${r.min.toLocaleString('ja-JP')}〜${r.max.toLocaleString('ja-JP')} 円`}`))],
    manners: OTOSHIDAMA_TIPS,
    sources: ['otoshidama'],
    steps: ['「年末年始の便利情報」タブで「お年玉」を選ぶ', '渡す子どもの年齢を入れる', '目安の金額と、渡すときのマナーを確かめる'],
    faq: [
      { q: '小学生のお年玉の相場はいくらですか？', a: '一般的な目安として、低学年は 1,000〜3,000 円、高学年は 3,000〜5,000 円ほどといわれます。公的な基準はないので、親族の間で相談して決めましょう。' },
      { q: '何歳までお年玉をあげますか？', a: '高校卒業まで、または大学卒業（就職）までとする家庭が多いようです。決まりはありません。' },
      { q: '上司の子どもにお年玉をあげてもいいですか？', a: '目上の人の子どもに渡すのは問題ありません。ただし目上の人本人（両親など）に渡すときは「お年賀」と書きます。' },
      { q: '喪中でもお年玉はあげていいですか？', a: 'お年玉はお祝いというより子どもへの贈り物なので、喪中でも渡すことがあります。気になる場合は「お小遣い」「文具代」などと書いたぽち袋を使います。' },
    ],
    priority: '0.8',
  },
  {
    id: 'eto',
    path: 'eto/',
    name: `${Y} 年の干支`,
    tab: 'info',
    mode: 'eto',
    title: `${Y} 年の干支は${ETO.animal.replace(/（.*）/, '')}（${ETO.kanshi}・${ETO.yomi}）｜年齢から干支・年男年女｜Nenga`,
    description: `${Y} 年（令和 ${Y - 2018} 年）の干支は「${ETO.kanshi}（${ETO.yomi}）」、${ETO.animal}年です。生まれ年・年齢から干支を調べる計算と、${Y} 年の年男・年女（${toshiotoko(Y, 84).map((x) => x.birthYear).slice(0, 4).join('・')}年生まれなど）の一覧。`,
    h1: `${Y} 年の干支は「${ETO.shi}（${ETO.shiYomi}）」`,
    lead: `${Y} 年は ${ETO.kanshi}（${ETO.yomi}）。年齢や生まれ年から干支を調べられます。`,
    sections: [
      { h: '干支（えと）とは', body: ['干支は、十干（甲・乙・丙…の 10 種類）と十二支（子・丑・寅…の 12 種類）を組み合わせた 60 通りの暦の数え方です。ふだん「えと」というときは十二支を指すことが多く、年賀状のデザインにも使われます。', `${Y} 年は十干が「${ETO.kan}」、十二支が「${ETO.shi}」で、「${ETO.kanshi}（${ETO.yomi}）」の年です。`] },
      { h: `${Y} 年の年男・年女`, body: [`${Y} 年に年男・年女になるのは、${ETO.shi}年生まれの ${toshiotoko(Y, 96).map((x) => `${x.birthYear} 年（${x.age} 歳）`).join('・')} の人です（その年に迎える満年齢）。`] },
    ],
    samples: [],
    manners: ['年賀状のイラストやスタンプには、その年の干支がよく使われます。', '干支は 1 月 1 日で切り替わるものとして扱うのが一般的です（立春で切り替える考え方もあります）。'],
    sources: ['custom'],
    steps: ['「年末年始の便利情報」タブで「干支」を選ぶ', '生まれ年、または年齢と誕生日を迎えたかを入れる', '干支と、その干支の年男・年女の年を確かめる'],
    faq: [
      { q: `${Y} 年の干支は何ですか？`, a: `${ETO.kanshi}（${ETO.yomi}）で、十二支は「${ETO.shi}（${ETO.animal}）」です。` },
      { q: '年齢から干支を調べるには？', a: '今年の誕生日を迎えていれば「今年 − 年齢」、まだなら「今年 − 年齢 − 1」が生まれ年です。生まれ年の十二支がその人の干支です。このページの計算で調べられます。' },
      { q: '早生まれ（1〜3 月生まれ）の干支は？', a: '干支は生まれた年（1 月 1 日区切り）で決まるので、学年ではなく生まれた年の干支になります。立春を区切りにする考え方では、1 月 1 日〜立春の前日生まれは前の年の干支になります。' },
      FREE_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'matsunouchi',
    path: 'matsunouchi/',
    name: '松の内・鏡開きはいつ',
    tab: 'info',
    mode: 'shougatsu',
    title: `松の内はいつまで？${Y}｜鏡開き・七草・小正月の日付と地域差｜Nenga`,
    description: `${Y} 年の正月の行事の日付一覧。松の内は関東など 1 月 7 日・関西など 15 日まで、鏡開きは 11 日（地域により 15 日・20 日）、七草、成人の日（1 月 ${shougatsu(Y).find((x) => x.name === '成人の日')!.date.slice(-2).replace(/^0/, '')} 日）、仕事始め。年賀状・寒中見舞いの切り替えの目安も。`,
    h1: `松の内・鏡開きはいつ？（${Y} 年の正月の日付）`,
    lead: '地域によって違う正月の日付を一覧に。年賀状から寒中見舞いに切り替える目安もわかります。',
    sections: [{ h: '松の内と地域の違い', body: ['松の内は門松などの正月飾りを飾っておく期間で、関東などでは 1 月 7 日まで、関西などでは 1 月 15 日（小正月）までとすることが多いといわれます。', '鏡開きは松の内が明けてから行うことが多く、関東などでは 1 月 11 日、関西の一部では 15 日や 20 日に行います。地域や家庭によって異なります。'] }],
    samples: [lines(`${Y} 年の正月の日付`, shougatsu(Y).map((x) => `${jpDate(x.date)}　${x.name}`))],
    manners: ['年賀状は松の内までに届くように出し、過ぎたら寒中見舞いにします。', '正月飾りは松の内が明けたら外し、どんど焼きなどで納めます。', '鏡餅は刃物で「切る」のを避け、木づちなどで「開く」といいます。'],
    sources: ['holiday', 'gyosei', 'custom', 'koyomi'],
    steps: ['「年末年始の便利情報」タブで「正月の日付」を選ぶ', `${Y} 年の正月の行事の日付と曜日を確かめる`, '住んでいる地域の習慣に合わせて読みかえる'],
    faq: [
      { q: '松の内はいつまでですか？', a: '関東など多くの地域では 1 月 7 日まで、関西などでは 1 月 15 日までとすることが多いです。地域や家庭によって異なります。' },
      { q: `${Y} 年の鏡開きはいつですか？`, a: `関東など松の内が 7 日までの地域では ${jpDate(`${Y}-01-11`)} が多く、関西の一部では 15 日や 20 日に行います。` },
      { q: '松の内を過ぎてから年賀状を出してもいいですか？', a: '松の内を過ぎたら、年賀状ではなく寒中見舞いとして出すのが一般的です。' },
      FREE_FAQ,
    ],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。文例や情報は一般的な目安で、正確性を保証するものではありません。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力内容と保存した文面はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 年賀状の文例メーカー">`,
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
      name: `${p.id === 'top' ? '年賀状の文例メーカー' : p.name}の使い方`,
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

/** 説明・文例・マナー・出典・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const samples = p.samples.length
    ? `<section class="seo-block" aria-labelledby="samples-h">
  <h2 id="samples-h">文例</h2>
  <div class="samples${p.tab === 'special' && p.mode !== 'jimai' ? ' is-mochu' : ''}">${p.samples.map((s) => `<figure class="sample"><figcaption>${esc(s.h)}</figcaption><p class="sample-text">${esc(s.text).replace(/\n/g, '<br>')}</p></figure>`).join('')}</div>
</section>`
    : '';
  const manners = p.manners.map((m) => `<li>${esc(m)}</li>`).join('');
  const sources = p.sources
    .map((id) => SOURCES[id])
    .filter(Boolean)
    .map((s) => `<li><cite>${esc(s.title)}</cite><span class="src-detail">${esc(s.detail)}</span></li>`)
    .join('');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '年賀状の文例メーカー（トップ）' : x.name)}</a></li>`)
    .join('');
  const check = NEEDS_CHECK.map((c) => `<li>${esc(c)}</li>`).join('');
  return `${sections}
${samples}
<section class="seo-block" aria-labelledby="manner-h">
  <h2 id="manner-h">マナーの要点と出典</h2>
  <ul class="manners">${manners}</ul>
  <ul class="sources">${sources}</ul>
  <details class="needs-check"><summary>「要確認」としている値</summary><ul>${check}</ul></details>
</section>
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力内容の扱い</h2>
  <p>文例の作成・宛名の変換・チェックはすべてお使いの端末の中で行います。入力した名前・住所・文面と、お気に入り・保存した文面は端末のブラウザ（localStorage）にだけ保存し、運営者を含む第三者には送信しません。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">年賀状と年末年始のページ</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(`<footer class="site-footer">
  <p class="foot-disclaimer">文例・マナー・日程は一般的な目安です。日本郵便の日程などは公式の発表もご確認ください。</p>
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tab="${p.tab}"${p.mode ? ` data-mode="${p.mode}"` : ''}${p.preset ? ` data-preset="${p.preset}"` : ''}`);
}
