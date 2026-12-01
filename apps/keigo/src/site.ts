/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）とアプリの両方から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import { CHECK_NOTICE, SOURCES } from './data/sources.ts';
import { DICT, byCat, type Entry } from './data/dict.ts';
import { PURPOSES, purposeById, type Audience, type Politeness, type Purpose } from './data/mail.ts';
import { ZERO, bodyText, buildMail, subjectText, type Values } from './lib/mail.ts';
import { CLOSINGS, CUSHION, JIKOU, OPENINGS } from './data/kotoba.ts';
import { SAMPLE_TEXT } from './lib/check.ts';
import type { Tab } from './tabs.ts';
export { TABS, type Tab } from './tabs.ts';

export const APP_NAME = 'Keigo';
export const APP_NAME_JA = 'けいご';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/keigo/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Keigo';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type Sample = { h: string; text: string };
export type Table = { caption: string; head: string[]; rows: string[][] };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  tab: Tab;
  /** タブの中の最初のモード（jisho: 分類、mail: 目的、kotoba: cushion/opening/closing/jikou） */
  mode?: string;
  /** 辞書の最初の検索語 */
  q?: string;
  sections: Section[];
  table?: Table;
  samples: Sample[];
  points: string[];
  sources: string[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

// ---- 共通の FAQ・手順 ----
const PRIVACY_FAQ: Faq = {
  q: '入力した文章やメールの内容は送信されますか？',
  a: '送信されません。辞書の検索・文章チェック・メールの組み立てはすべてお使いの端末の中で行います。お気に入りや保存した文、差し込み欄の入力は端末のブラウザ（localStorage）にだけ保存されます。',
};
const FREE_FAQ: Faq = { q: '無料で使えますか？ 例文はそのまま使ってもいいですか？', a: '無料で、登録も不要です。例文はこのサイトのオリジナルで、メールや書類にそのまま、または書きかえて自由にお使いいただけます。' };
const CHECK_FAQ: Faq = { q: '文章チェックの結果は正しいですか？', a: CHECK_NOTICE };

const JISHO_STEPS = ['検索欄に言葉を入れる（ひらがなでも、言い換えたあとの言葉でも探せます）', '分類（尊敬語・謙譲語・言い換え・間違い・呼び方）で絞り込む', '言い換えの候補と説明・例文を読んで、使う言い方を選ぶ', 'コピーボタンで貼りつける。よく使うものは ☆ でお気に入りに'];
const CHECK_STEPS = ['「文章チェック」タブに文章を貼りつける', '色のついた部分と、下の一覧の説明を読む', '候補のボタンを押して置き換える（まとめて置き換えもできます）', '仕上がった文をコピーする。文字数もその場で確かめられます'];
const MAIL_STEPS = ['目的（お礼・お詫び・依頼・催促など）を選ぶ', '相手（社外・上司・同僚）と丁寧さを選ぶ', '差し込み欄に相手の名前・自分の名前・用件・日付を入れる', '「別の言い方」で文を入れかえ、件名と本文をコピーする。編集して保存もできます'];
const KOTOBA_STEPS = ['「クッション言葉・挨拶」タブで種類（クッション言葉・書き出し・結び・時候の挨拶）を選ぶ', '場面や月で絞り込む', '使いたい言葉の例文を確かめる', 'コピーしてメールに貼る。☆ でお気に入りに'];

// ---- メールの例（静的な HTML 用） ----
const mailSample = (purpose: Purpose, audience: Audience, level: Politeness, body = 0): Sample => {
  const p = purposeById(purpose)!;
  const v: Values = {
    aiteKaisha: audience === 'gai' ? '株式会社〇〇' : '',
    aiteName: '〇〇',
    keishou: audience === 'gai' ? '様' : 'さん',
    jibunKaisha: '株式会社△△',
    jibunName: '△△',
    youken: p.youken.example,
    nichiji: p.nichiji.example,
  };
  const b = buildMail({ purpose, audience, level, variants: { ...ZERO, body } }, v);
  const who = { gai: '社外の人へ', joushi: '社内の上司へ', douryou: '社内の同僚へ' }[audience];
  const lv = { saijou: 'とても丁寧', teinei: '丁寧', kantan: '簡潔' }[level];
  return { h: `${p.label}（${who}・${lv}）`, text: `件名: ${subjectText(b)}\n\n${bodyText(b, false)}` };
};
const mailSamples = (p: Purpose) => [mailSample(p, 'gai', 'teinei'), mailSample(p, 'gai', 'saijou', 1), mailSample(p, 'joushi', 'teinei')];

// ---- 辞書の表 ----
const doushiRow = (e: Entry) => [e.word, e.sonkei ?? '―', e.kenjou ?? '―', e.teinei ?? '―'];
const businessRow = (e: Entry) => [e.word, (e.better ?? []).join('／'), e.ex ?? ''];
const machigaiRow = (e: Entry) => [e.word, (e.better ?? []).join('／'), e.kind ?? ''];
const DOUSHI_TABLE: Table = { caption: '主な動詞の尊敬語・謙譲語・丁寧語', head: ['普通の言い方', '尊敬語（相手の動作）', '謙譲語（自分の動作）', '丁寧語'], rows: byCat('doushi').map(doushiRow) };
const BUSINESS_TABLE: Table = { caption: 'ビジネスでの言い換え', head: ['普通の言い方', '言い換え', '例文'], rows: byCat('business').map(businessRow) };
const MACHIGAI_TABLE: Table = { caption: '間違いやすい敬語と正しい形', head: ['間違いやすい形', '正しい形', '種類'], rows: byCat('machigai').map(machigaiRow) };
const lines = (h: string, l: string[]): Sample => ({ h, text: l.join('\n') });

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  title: `敬語の言い換えとビジネスメールの文例｜無料のチェックつき | ${SITE_NAME}`,
  description: '敬語の言い換え辞書（尊敬語・謙譲語・丁寧語・二重敬語）、貼りつけた文の敬語チェック、お礼・お詫び・依頼・催促などのビジネスメール文例メーカー、クッション言葉と時候の挨拶。無料・登録不要、入力は外部に送信しません。',
  h1: '敬語の言い換えと、ビジネスメールの文例を、すぐに。',
  lead: '言い換え辞書・文章チェック・メール文例メーカー・クッション言葉と時候の挨拶をひとつに。新社会人・就活生・事務のお仕事に。入力した文章は外部に送信しません。',
  tab: 'jisho',
  sections: [
    {
      h: 'Keigo でできること',
      body: [
        '「言い換え辞書」では、普通の言い方から尊敬語・謙譲語・丁寧語、ビジネスでの言い換え、間違いやすい敬語の正しい形を探せます。すべての項目に、使い分けのポイントと例文をつけています。',
        '「文章チェック」は、貼りつけた文から二重敬語・ら抜き言葉・バイト敬語・失礼になりやすい言い方を見つけて色をつけ、言い換えの候補を出します。ボタン一つで置き換えられます。',
        '「メール文例」では、目的（お礼・お詫び・依頼・催促・日程調整・お断り・挨拶・退職・異動・年末・年始）と相手、丁寧さを選ぶだけで、件名から署名までを組み立てます。名前や日付を入れればそのまま送れる形になります。',
      ],
    },
    {
      h: '敬語の基本（3 つの種類）',
      body: [
        '尊敬語は相手や話題の人の動作を高める言い方（例: おっしゃる、いらっしゃる、ご覧になる）、謙譲語は自分の動作をへりくだって相手を立てる言い方（例: 申す、伺う、拝見する）、丁寧語は「です・ます」で聞き手に丁寧に伝える言い方です。',
        '文化庁の「敬語の指針」では、謙譲語を相手に向かう動作の謙譲語Ⅰ（伺う・申し上げる）と、聞き手に丁重に述べる謙譲語Ⅱ（参る・申す）に分け、美化語（お茶・ご飯）を加えた 5 つに整理しています。迷ったときは「誰の動作か」を考えると選びやすくなります。',
      ],
    },
  ],
  table: { caption: 'よく使う敬語（抜粋）', head: ['普通の言い方', '尊敬語', '謙譲語', '丁寧語'], rows: byCat('doushi').slice(0, 10).map(doushiRow) },
  samples: [mailSample('orei', 'gai', 'teinei'), mailSample('irai', 'joushi', 'teinei')],
  points: [
    '相手の動作には尊敬語、自分の動作には謙譲語。主語を確かめると間違いが減ります。',
    '一つの言葉に敬語を二重に重ねない（おっしゃられる → おっしゃる）。',
    '社外の人に対しては、自分の会社の人には敬称をつけない（部長の田中）。',
    'メールは「宛名 → 挨拶と名乗り → 用件 → 結び → 署名」の順で書くと読みやすくなります。',
  ],
  sources: ['shishin'],
  steps: ['使いたい機能のタブ（辞書・チェック・メール・言葉）を選ぶ', '言葉を探す、文を貼る、メールの条件を選ぶ', '候補や文例を確かめて、必要なら書きかえる', 'コピーして使う。よく使うものは ☆ でお気に入りに'],
  faq: [
    { q: '尊敬語と謙譲語はどう使い分けますか？', a: '相手や目上の人の動作を言うときは尊敬語（例: 部長がおっしゃる）、自分や自分の側の人の動作を言うときは謙譲語（例: 私が申し上げる）を使います。動作をするのが誰かを確かめるのがいちばんの近道です。' },
    { q: '「了解しました」は失礼ですか？', a: '誤りではありませんが、目上の人や社外の人には「承知しました」「かしこまりました」が無難です。同僚や部下には「了解です」でもかまいません。' },
    { q: 'メール文例はどんな目的に対応していますか？', a: 'お礼・お詫び・依頼・催促・日程調整・お断り・挨拶（初めての連絡・担当）・退職・異動・年末・年始の 11 種類です。相手（社外・社内の上司・同僚）と丁寧さ（とても丁寧・丁寧・簡潔）を選べます。' },
    CHECK_FAQ,
    PRIVACY_FAQ,
    FREE_FAQ,
  ],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'iikae',
    path: 'iikae/',
    name: '敬語の言い換え一覧',
    title: `敬語の言い換え一覧｜ビジネスで使える丁寧な言い方 | ${SITE_NAME}`,
    description: '「了解しました」「すみません」「できません」などの普通の言い方を、ビジネスで使える丁寧な言い方に言い換える一覧。使い分けの説明と例文つき。検索してコピーできます。',
    h1: '敬語の言い換え一覧（ビジネス編）',
    lead: '普段の言い方を、仕事で使える丁寧な言い方に。検索して、例文ごとコピーできます。',
    tab: 'jisho',
    mode: 'business',
    sections: [
      {
        h: '言い換えのコツ',
        body: [
          '話し言葉（ちょっと・さっき・あとで）は、書き言葉（少々・先ほど・後ほど）にするだけで、メールがぐっと落ち着いた印象になります。',
          'お願いやお断りの前には「恐れ入りますが」「あいにくですが」などのクッション言葉を置くと、同じ内容でも柔らかく伝わります。命令の形（〜してください）より、尋ねる形（〜していただけますか）のほうが丁寧です。',
        ],
      },
    ],
    table: BUSINESS_TABLE,
    samples: [lines('言い換えの例', ['× ちょっと待ってください → ○ 少々お待ちください', '× さっき送りました → ○ 先ほどお送りしました', '× できません → ○ いたしかねます', '× 了解しました → ○ 承知しました'])],
    points: ['話し言葉は書き言葉に（さっき → 先ほど）。', 'お願いは尋ねる形にすると柔らかくなる。', 'お断りには理由と代わりの案を添える。'],
    sources: ['shishin'],
    steps: JISHO_STEPS,
    faq: [
      { q: '「すみません」はビジネスで使ってはいけませんか？', a: '使ってもかまいませんが、お詫びなら「申し訳ございません」、お願いの前置きなら「恐れ入りますが」にすると改まった印象になります。' },
      { q: '「大丈夫です」の言い換えは？', a: '問題がないと伝えるときは「問題ございません」「差し支えございません」、相手の都合を尋ねるときは「ご都合はいかがでしょうか」「よろしいでしょうか」が使えます。' },
      { q: '「できません」を柔らかく言うには？', a: '「いたしかねます」「難しい状況です」に言い換え、「あいにく」「申し訳ございませんが」などのクッション言葉を前に置くと柔らかく伝わります。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'sonkei-kenjou',
    path: 'sonkei-kenjou/',
    name: '尊敬語・謙譲語・丁寧語の一覧',
    title: `尊敬語・謙譲語・丁寧語の一覧表（言う・行く・見る…） | ${SITE_NAME}`,
    description: '言う・行く・来る・いる・見る・聞く・知る・食べるなど 40 以上の動詞を、尊敬語・謙譲語・丁寧語の一覧表に。使い分けの説明と例文つきで、検索・コピーできます。',
    h1: '尊敬語・謙譲語・丁寧語の一覧表',
    lead: 'よく使う動詞の敬語を一覧に。誰の動作かで尊敬語と謙譲語を選びます。',
    tab: 'jisho',
    mode: 'doushi',
    sections: [
      {
        h: '3 つの敬語の違い',
        body: [
          '尊敬語は、相手や話題の人の動作・状態を高める言い方です（例: 先生がおっしゃる）。謙譲語は、自分の側の動作をへりくだることで相手を立てる言い方です（例: 私が申し上げる）。丁寧語は「です・ます・ございます」で、聞き手に丁寧に話す言い方です。',
          '特別な言葉がない動詞は、尊敬語なら「お（ご）〜になる」「〜れる・られる」、謙譲語なら「お（ご）〜する」の形で作れます（例: お待ちになる／お待ちする）。',
        ],
      },
      {
        h: '間違えやすいところ',
        body: ['謙譲語を相手の動作に使ってしまう誤り（拝見してください、受付で伺ってください）がよくあります。相手の動作なら尊敬語（ご覧ください、お尋ねください）です。', '「おる」「参る」「申す」は自分の側に使う言葉です。社外の人に「〇〇様はおりますか」と尋ねるのは誤りで、「いらっしゃいますか」が正しい形です。'],
      },
    ],
    table: DOUSHI_TABLE,
    samples: [lines('使い分けの例', ['部長がおっしゃったとおりです。（尊敬語）', '私から申し上げます。（謙譲語）', '明日、御社へ伺います。（謙譲語）', '資料をご覧ください。（尊敬語）'])],
    points: ['相手の動作 → 尊敬語、自分の動作 → 謙譲語。', '特別な言葉がなければ「お〜になる」「お〜する」で作れる。', '尊敬語と謙譲語を混ぜない（申される、拝見される は誤り）。'],
    sources: ['shishin'],
    steps: JISHO_STEPS,
    faq: [
      { q: '「言う」の尊敬語と謙譲語は？', a: '尊敬語は「おっしゃる」、謙譲語は「申す」「申し上げる」、丁寧語は「言います」です。「申される」は謙譲語に尊敬の「れる」を足した誤りです。' },
      { q: '「行く」と「来る」の敬語は？', a: '尊敬語はどちらも「いらっしゃる」（来るは「お見えになる」「お越しになる」も）。謙譲語は「行く」が「伺う・参る」、「来る」が「参る」です。' },
      { q: '「知っている」の謙譲語は？', a: '物事を知っているときは「存じております」、人を知っているときは「存じ上げております」です。相手が知っているか尋ねるときは尊敬語の「ご存じですか」を使います。' },
      { q: '謙譲語Ⅰと謙譲語Ⅱの違いは？', a: '謙譲語Ⅰは相手に向かう動作をへりくだる言い方（伺う・申し上げる）、謙譲語Ⅱ（丁重語）は聞き手に対して自分の動作を丁重に述べる言い方（参る・申す・いたす）です。文化庁の「敬語の指針」でこのように分けられています。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'nijuu-keigo',
    path: 'nijuu-keigo/',
    name: '二重敬語・間違いやすい敬語の一覧',
    title: `二重敬語の一覧と正しい言い方（バイト敬語・ら抜きも） | ${SITE_NAME}`,
    description: '「おっしゃられる」「拝見させていただく」「ご覧になられる」などの二重敬語、「よろしかったでしょうか」などのバイト敬語、ら抜き言葉、意味を間違えやすい言葉を、正しい形と説明つきで一覧に。',
    h1: '二重敬語・間違いやすい敬語の一覧',
    lead: '丁寧にしたつもりで誤りになりやすい言い方と、その正しい形。文章チェックでまとめて探すこともできます。',
    tab: 'jisho',
    mode: 'machigai',
    sections: [
      {
        h: '二重敬語とは',
        body: [
          '一つの言葉に、同じ種類の敬語を二つ重ねた言い方です。たとえば「おっしゃる」はそれだけで尊敬語なので、尊敬の「れる・られる」をつけた「おっしゃられる」は二重敬語になります。',
          'ただし「お召し上がりになる」「お伺いする」のように、二重敬語でも習慣として定着していて使ってよいとされるものもあります。このサイトでは、定着しているものは説明にそのことを書いています。',
        ],
      },
      {
        h: 'バイト敬語・ら抜き言葉',
        body: ['「こちらコーヒーになります」「1,000 円からお預かりします」「よろしかったでしょうか」のように、接客の場で広まった言い方をバイト敬語と呼ぶことがあります。仕事のメールでは避けたほうが無難です。', '「見れる」「来れる」のように可能の形から「ら」が抜けた言い方（ら抜き言葉）は、話し言葉では広く使われていますが、文章では「見られる」「来られる」と書くのが無難です。'],
      },
    ],
    table: MACHIGAI_TABLE,
    samples: [lines('直し方の例', ['× 社長がおっしゃられました → ○ 社長がおっしゃいました', '× 資料を拝見させていただきました → ○ 資料を拝見しました', '× ご注文は以上でよろしかったでしょうか → ○ ご注文は以上でよろしいでしょうか', '× 明日は来れますか → ○ 明日は来られますか'])],
    points: ['尊敬語に「れる・られる」を重ねない。', '「拝見」「拝読」に「させていただく」を重ねない。', '役職名に「様」をつけない（社長様 → 社長）。'],
    sources: ['shishin'],
    steps: JISHO_STEPS,
    faq: [
      { q: '「おっしゃられる」はなぜ間違いですか？', a: '「おっしゃる」はそれだけで「言う」の尊敬語です。さらに尊敬の「られる」を重ねると二重敬語になります。「おっしゃる」「おっしゃいました」で十分に丁寧です。' },
      { q: '「拝見させていただきます」は間違いですか？', a: '「拝見」はそれだけで謙譲語なので、「させていただく」を重ねると回りくどくなります。「拝見します」「拝見いたします」がすっきりした言い方です。' },
      { q: '「お伺いします」は二重敬語ですか？', a: '「伺う」と「お〜する」が重なった二重敬語ですが、習慣として定着しており、使ってよいとされています。ただし「お伺いさせていただきます」まで重ねるのは避けましょう。' },
      CHECK_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'keigo-check',
    path: 'keigo-check/',
    name: '敬語チェック（二重敬語・ら抜きを見つける）',
    title: `敬語チェックツール｜二重敬語・ら抜き・バイト敬語を自動で発見 | ${SITE_NAME}`,
    description: '貼りつけた文章から二重敬語・敬語の誤用・バイト敬語・ら抜き言葉・失礼になりやすい言い方を見つけて色をつけ、言い換えの候補を出す無料の敬語チェック。文字数も数えます。入力は送信しません。',
    h1: '敬語チェック（文章を貼るだけ）',
    lead: 'メールや報告書を貼りつけると、気になる言い方に色をつけて言い換えを提案します。',
    tab: 'check',
    sections: [
      {
        h: '見つけられるもの',
        body: [
          '二重敬語（おっしゃられる・拝見させていただく）、敬語の誤用（ご確認してください・拝見してください）、バイト敬語（よろしかったでしょうか・〜のほう）、ら抜き言葉（見れる・来れる）、意味の誤用（役不足ですが・的を得る）、重ね言葉（まず最初に・お体ご自愛ください）、失礼になりやすい言い方（了解しました・ご苦労様です）、くだけた言い方（ちょっと・さっき・〜してます）を探します。',
          '赤い印は誤りとされることが多いもの、青い印は相手や場面によって言い換えたほうがよいものです。候補のボタンを押すと、その場で置き換えます。',
        ],
      },
      { h: 'チェックの限界', body: [CHECK_NOTICE] },
    ],
    samples: [{ h: '例文（チェックで見つかる言い方を含む文）', text: SAMPLE_TEXT }],
    points: ['赤: 誤りとされることが多い／青: 場面によって言い換えたい。', '置き換えは 1 か所ずつ、またはまとめて。', '最後は必ず自分で読み直す。'],
    sources: ['shishin'],
    steps: CHECK_STEPS,
    faq: [
      CHECK_FAQ,
      { q: '貼りつけた文章はどこかに送られますか？', a: '送られません。チェックはお使いの端末の中だけで行います。保存ボタンを押したときだけ、端末のブラウザに保存します。' },
      { q: '何文字まで調べられますか？', a: '決まった上限はありません。メールや報告書くらいの長さなら、入力するたびにすぐ結果が変わります。' },
      { q: '「させていただく」を使いすぎていないか確かめられますか？', a: '「させていただく」が 3 回以上あると、3 回目から「多用」として知らせます。「いたします」「します」に言い換えられるところを探してみてください。' },
    ],
    priority: '0.9',
  },
  {
    id: 'ryoukai-shoushi',
    path: 'ryoukai-shoushi/',
    name: '「了解しました」の敬語',
    title: `「了解しました」は失礼？ 承知しました・かしこまりましたとの違い | ${SITE_NAME}`,
    description: '「了解しました」「了解です」は目上の人に失礼なのか。「承知しました」「かしこまりました」「承りました」との違いと使い分け、返信メールの例文。',
    h1: '「了解しました」の敬語は？ 承知しました・かしこまりましたとの違い',
    lead: '返事の言葉は、相手との関係で選びます。迷ったら「承知しました」。',
    tab: 'jisho',
    q: '了解',
    sections: [
      {
        h: '「了解」は失礼なのか',
        body: [
          '「了解」は「内容を理解して認めること」という意味で、言葉そのものに誤りはありません。ただ、目上の人に使うと軽く聞こえる、と感じる人が一定数いるため、仕事では「承知しました」を使うのが無難とされています。',
          '同僚や部下とのやり取り、社内のチャットでは「了解です」「了解しました」でも問題ないことが多いです。職場の習慣に合わせましょう。',
        ],
      },
      {
        h: '使い分け',
        body: ['「承知しました」は「事情を理解して引き受けました」という意味で、社内外どちらにも使えます。「かしこまりました」はさらに改まった言い方で、お客様への対応や電話でよく使われます。「承りました」は注文・伝言・依頼を受けたときに使います。'],
      },
    ],
    samples: [
      lines('上司への返信', ['〇〇さん', '', 'お疲れ様です。△△です。', '会議の日程変更の件、承知しました。', '資料は木曜日までに修正してお送りします。', '', 'よろしくお願いいたします。']),
      lines('取引先への返信', ['株式会社〇〇', '〇〇様', '', 'いつもお世話になっております。', '株式会社△△の△△です。', '', 'ご依頼の件、かしこまりました。', '本日中に手配し、改めてご連絡いたします。', '', '引き続きよろしくお願いいたします。']),
    ],
    points: ['目上・社外には「承知しました」「かしこまりました」。', '注文や伝言を受けたら「承りました」。', '同僚や部下には「了解です」でもよい。'],
    sources: ['shishin'],
    steps: JISHO_STEPS,
    faq: [
      { q: '「了解しました」と「承知しました」の違いは？', a: 'どちらも「わかった」という意味ですが、「承知しました」には「引き受けました」というへりくだった気持ちが含まれます。目上の人や社外の人には「承知しました」が無難です。' },
      { q: '「了解いたしました」なら丁寧ですか？', a: '「いたす」で丁寧にはなりますが、「了解」という言葉を目上に使うのを気にする人もいるため、「承知いたしました」にするほうが確実です。' },
      { q: '「承知いたしました」と「かしこまりました」はどちらが丁寧？', a: 'どちらも十分に丁寧です。「かしこまりました」のほうがやや改まった印象で、お客様への対応でよく使われます。' },
      { q: '「了解です」と返されたら失礼だと思うべき？', a: '言葉そのものは誤りではないので、気にしすぎる必要はありません。自分が使うときは相手に合わせて選ぶ、くらいの考え方で十分です。' },
    ],
    priority: '0.8',
  },
  {
    id: 'shinshakaijin',
    path: 'shinshakaijin/',
    name: '新社会人の敬語・言葉づかい',
    title: `新社会人の敬語・言葉づかい｜まず覚えたい言い換えとマナー | ${SITE_NAME}`,
    description: '新社会人・就活生がまず覚えたい敬語。社内と社外での言い方の違い、電話と受付の言葉、自分の会社と相手の会社の呼び方、メールの基本の形を、例文つきでまとめました。',
    h1: '新社会人がまず覚えたい敬語と言葉づかい',
    lead: '全部覚えなくても大丈夫。よく使う言い換えと、間違えやすいところから押さえましょう。',
    tab: 'jisho',
    mode: 'yobikata',
    sections: [
      {
        h: 'まず覚えたい 10 の言い換え',
        body: ['わかりました → 承知しました、すみません → 申し訳ございません／恐れ入ります、さっき → 先ほど、あとで → 後ほど、今日 → 本日、誰 → どちら様、いいですか → よろしいでしょうか、どうですか → いかがでしょうか、言っておきます → 申し伝えます、ご苦労様です → お疲れ様です。この 10 個を使えるだけで、印象は大きく変わります。'],
      },
      {
        h: '社内と社外で変わる言い方',
        body: [
          '社外の人と話すときは、自分の会社の人は上司であっても「身内」として扱います。「田中部長はいらっしゃいません」ではなく「部長の田中は席を外しております」と言います。',
          '相手の会社は、話すときは「御社」、書くときは「貴社」。自分の会社は「弊社」または「当社」です。就職活動の面接では「御社」、エントリーシートでは「貴社」と覚えておきましょう。',
        ],
      },
    ],
    table: { caption: '呼び方（相手側・自分側）', head: ['普通の言い方', '相手側の言い方', '自分側の言い方'], rows: byCat('yobikata').map((e) => [e.word, e.sonkei ?? '―', e.kenjou ?? '―']) },
    samples: [lines('電話の受け答えの例', ['お電話ありがとうございます。株式会社△△でございます。', '恐れ入りますが、どちら様でしょうか。', 'あいにく田中は席を外しております。戻りましたら折り返しお電話いたしましょうか。', '承知しました。戻りましたら、そのように申し伝えます。'])],
    points: ['社外の人には、自分の会社の人に敬称をつけない。', '話すときは「御社」、書くときは「貴社」。', '「お疲れ様です」は社内向け。社外には「お世話になっております」。'],
    sources: ['shishin'],
    steps: JISHO_STEPS,
    faq: [
      { q: '「御社」と「貴社」の違いは？', a: 'どちらも相手の会社を指す言葉で、話すときは「御社」、書くとき（メール・手紙・エントリーシート）は「貴社」を使うのが一般的です。' },
      { q: '社外の人に自分の上司のことを言うときは？', a: '「部長の田中」「田中」のように、敬称や「さん」をつけずに言います。社外の人から見ると、自分の会社の人は身内だからです。' },
      { q: '「お疲れ様です」は社外の人にも使えますか？', a: '社内の挨拶として使うのが一般的です。社外の人には「お世話になっております」、会ったあとなら「本日はありがとうございました」が自然です。' },
      { q: '敬語に自信がないとき、どうすればいいですか？', a: '丁寧語（です・ます）で正しく話すことがまず大切です。尊敬語と謙譲語は、よく使う動詞（言う・行く・見る・いる）から少しずつ覚えましょう。このサイトの文章チェックで、メールを送る前に確かめるのも一つの方法です。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'business-mail',
    path: 'business-mail/',
    name: 'ビジネスメールの例文・書き方',
    title: `ビジネスメールの例文と書き方｜目的と相手を選んで自動で作成 | ${SITE_NAME}`,
    description: 'ビジネスメールの基本の形（件名・宛名・挨拶・本文・結び・署名）と、お礼・お詫び・依頼・催促・日程調整・断り・挨拶・退職・異動・年末年始の例文。相手と丁寧さを選んで、名前を入れてコピー。',
    h1: 'ビジネスメールの例文と書き方',
    lead: '目的・相手・丁寧さを選ぶと、件名から署名までを組み立てます。名前と日付を入れてそのままコピー。',
    tab: 'mail',
    mode: 'irai',
    sections: [
      {
        h: 'ビジネスメールの基本の形',
        body: [
          '1. 件名（用件がひと目でわかるように）、2. 宛名（会社名・部署・名前と敬称）、3. 挨拶と名乗り（いつもお世話になっております。〇〇の△△です。）、4. 本文（結論から先に）、5. 結び（よろしくお願いいたします）、6. 署名、の順で書きます。',
          '社内のメールは「お疲れ様です。〇〇です。」から始め、宛名は名前だけでかまいません。相手によって書き出しと結びが変わるので、文例メーカーでは相手を選ぶと自動で切り替わります。',
        ],
      },
      {
        h: '読みやすくするコツ',
        body: ['1 文を短くし、2〜3 行ごとに空行を入れると読みやすくなります。日付や金額などの大切な情報は、箇条書きにして目立たせましょう。依頼のメールは「何を・いつまでに・どうしてほしいか」を必ず書きます。'],
      },
    ],
    samples: [mailSample('irai', 'gai', 'teinei'), mailSample('nittei', 'gai', 'teinei'), mailSample('irai', 'joushi', 'teinei', 1)],
    points: ['件名で用件がわかるようにする。', '本文は結論から。1 文は短く。', '社外は「お世話になっております」、社内は「お疲れ様です」。'],
    sources: ['shishin'],
    steps: MAIL_STEPS,
    faq: [
      { q: 'ビジネスメールの書き出しは何がいいですか？', a: '社外なら「いつもお世話になっております。〇〇株式会社の△△です。」、初めての相手なら「突然のご連絡失礼いたします。」、社内なら「お疲れ様です。〇〇です。」が定番です。' },
      { q: '宛名の書き方は？', a: '社外なら 1 行目に会社名、2 行目に部署、3 行目に名前と「様」を書きます。会社や部署あてなら「御中」を使い、名前を書くときは「御中」をつけません。' },
      { q: '例文はどれくらいの種類がありますか？', a: '11 の目的 × 3 つの相手 × 3 つの丁寧さに、件名・書き出し・本文・結びの「別の言い方」を組み合わせて、1,000 通り以上の文を作れます。' },
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'orei-mail',
    path: 'orei-mail/',
    name: 'お礼メールの例文',
    title: `お礼メールの例文｜打ち合わせ・訪問・協力へのお礼（社外・上司） | ${SITE_NAME}`,
    description: '打ち合わせや訪問、仕事への協力に対するお礼メールの例文。社外・社内の上司・同僚あてに、とても丁寧・丁寧・簡潔から選べます。件名・宛名・署名まで組み立てて、名前を入れてコピー。',
    h1: 'お礼メールの例文',
    lead: '打ち合わせ・訪問・協力へのお礼は、できるだけ当日か翌日に。相手と丁寧さを選んで作れます。',
    tab: 'mail',
    mode: 'orei',
    sections: [
      {
        h: 'お礼メールのポイント',
        body: [
          '早く送ることがいちばんの礼儀です。当日中、遅くとも翌日の午前中に送りましょう。',
          '「ありがとうございました」だけでなく、何が役に立ったか、どう生かすかを一言添えると、形だけのお礼ではない気持ちが伝わります。',
        ],
      },
    ],
    samples: mailSamples('orei'),
    points: ['当日か翌日に送る。', '具体的に何がよかったかを一言添える。', '結びに今後へのお願いを入れる。'],
    sources: ['shishin'],
    steps: MAIL_STEPS,
    faq: [
      { q: 'お礼メールの件名はどう書きますか？', a: '「〇〇のお礼」「【御礼】〇〇について」のように、何のお礼かがひと目でわかるようにします。' },
      { q: '「参考になりました」はお礼で使えますか？', a: '目上の人には「大変勉強になりました」のほうが敬意が伝わります。「参考」は自分の判断の材料の一つ、という意味合いがあるためです。' },
      { q: 'お礼メールに返信は必要ですか？', a: 'お礼のメールへの返信は必須ではありませんが、短くても「ご丁寧にありがとうございます」と返すと印象がよくなります。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'owabi-mail',
    path: 'owabi-mail/',
    name: 'お詫びメール（謝罪メール）の例文',
    title: `お詫びメール・謝罪メールの例文｜社外・上司への書き方 | ${SITE_NAME}`,
    description: 'ミスや納期の遅れなどのお詫びメール（謝罪メール）の例文。謝罪・原因・対策の順に、社外・社内の上司・同僚あてで作れます。件名から署名まで組み立てて、名前を入れてコピー。',
    h1: 'お詫びメール（謝罪メール）の例文',
    lead: '言い訳より先に謝罪。原因と今後の対策を短く、はっきり書きます。',
    tab: 'mail',
    mode: 'owabi',
    sections: [
      {
        h: 'お詫びメールの組み立て',
        body: ['1. 何についてのお詫びかを書いて謝る、2. 原因を簡潔に説明する、3. 今後の対策を書く、4. 改めてお詫びする、の順にします。原因の説明が長くなると言い訳に聞こえるので、事実だけを短く書きましょう。', '大きなミスのときは、メールだけで済ませず、電話や訪問でもお詫びするのが基本です。メールは記録として残すために送ります。'],
      },
    ],
    samples: mailSamples('owabi'),
    points: ['最初に謝る。言い訳は書かない。', '原因は事実を短く。対策を具体的に。', '大きなミスは電話や訪問でもお詫びする。'],
    sources: ['shishin'],
    steps: MAIL_STEPS,
    faq: [
      { q: '「申し訳ございません」と「申し訳ありません」はどちらが丁寧？', a: '「申し訳ございません」のほうが丁寧です。社外の人やお客様には「申し訳ございません」を使いましょう。' },
      { q: 'お詫びメールの件名は？', a: '「〇〇についてのお詫び」「【お詫び】〇〇の件」のように、お詫びであることと何の件かがわかるようにします。' },
      { q: '「すみませんでした」でもいいですか？', a: '社内の同僚には使えますが、上司や社外の人には「申し訳ございませんでした」が適切です。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'irai-mail',
    path: 'irai-mail/',
    name: '依頼メールの例文',
    title: `依頼メールの例文｜お願いを丁寧に伝える書き方（社外・上司） | ${SITE_NAME}`,
    description: '資料の送付・確認・協力などを頼む依頼メールの例文。何を・いつまでに・どうしてほしいかが伝わる形で、社外・上司・同僚あてに作れます。クッション言葉の使い方も。',
    h1: '依頼メールの例文',
    lead: '何を・いつまでに・どうしてほしいか。クッション言葉で柔らかく、内容ははっきり。',
    tab: 'mail',
    mode: 'irai',
    sections: [
      { h: '依頼メールのポイント', body: ['依頼の内容・期限・理由を具体的に書くと、相手が動きやすくなります。お願いの前には「お忙しいところ恐れ入りますが」「お手数ですが」などのクッション言葉を置きましょう。', '「〜してください」より「〜していただけますでしょうか」「〜いただけますと幸いです」のように尋ねる形・願う形にすると、押しつけない印象になります。'] },
    ],
    samples: mailSamples('irai'),
    points: ['期限を必ず書く。', 'クッション言葉を前に置く。', '命令の形より、尋ねる形で。'],
    sources: ['shishin'],
    steps: MAIL_STEPS,
    faq: [
      { q: '「ご確認ください」と「ご確認いただけますか」はどちらが丁寧？', a: '尋ねる形の「ご確認いただけますでしょうか」のほうが柔らかく丁寧です。「ご確認ください」も失礼ではありません。「ご確認してください」は誤りです。' },
      { q: '依頼の期限はどう書けばいいですか？', a: '「〇月〇日（〇）までに」のように日付と曜日で書くと誤解がありません。理由（社内の手配のため、など）を添えると、相手も優先度がわかります。' },
      { q: '目上の人に依頼するときの注意は？', a: 'クッション言葉を置き、尋ねる形で依頼します。「お力添えをいただけますと幸いです」のように、助けてもらうという姿勢を示すと丁寧です。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'saisoku-mail',
    path: 'saisoku-mail/',
    name: '催促メールの例文',
    title: `催促メールの例文｜返信・提出を失礼なく促す書き方 | ${SITE_NAME}`,
    description: '返信や書類の提出、入金などを促す催促メールの例文。相手を責めず、行き違いへの気づかいを添えた書き方を、社外・上司・同僚あてに作れます。件名の書き方も。',
    h1: '催促メールの例文',
    lead: '責めずに、確認のお願いとして。行き違いへの一言が角を立てないコツです。',
    tab: 'mail',
    mode: 'saisoku',
    sections: [
      { h: '催促メールのポイント', body: ['「まだですか」と責めるのではなく、「その後いかがでしょうか」と確認のお願いとして書きます。先方が忘れているだけのこともあれば、すでに送ってくれているのに届いていないこともあります。', '「行き違いでしたらご容赦ください」のように、行き違いへの気づかいを一言添えると角が立ちません。いつまでに必要かと、その理由も書きましょう。'] },
    ],
    samples: mailSamples('saisoku'),
    points: ['件名に【ご確認のお願い】と入れる。', '行き違いへの一言を添える。', '新しい期限と理由を書く。'],
    sources: ['shishin'],
    steps: MAIL_STEPS,
    faq: [
      { q: '催促メールの件名は？', a: '「【ご確認のお願い】〇〇について」のように、確認のお願いであることがわかる件名にします。「催促」という言葉は件名に入れないほうが柔らかくなります。' },
      { q: '何日くらい待ってから催促すればいいですか？', a: '期限を過ぎたら、その日か翌営業日に連絡するのが一般的です。期限を決めていなかった場合は、3〜4 営業日ほど待ってから確認するとよいでしょう。' },
      { q: '「ご放念ください」とはどういう意味ですか？', a: '「気にしないでください」「忘れてください」という意味です。「行き違いでしたらご放念ください」は、すでに対応済みならこのメールは気にしなくてよい、と伝える言い方です。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'kotowari-mail',
    path: 'kotowari-mail/',
    name: '断りメールの例文',
    title: `断りメールの例文｜提案・依頼・お誘いを角を立てずに断る | ${SITE_NAME}`,
    description: '提案や依頼、会食などのお誘いを断るメールの例文。感謝・断りの結論・お詫び・今後へのつなぎの順で、角を立てずに伝える書き方を、社外・上司・同僚あてに作れます。',
    h1: '断りメールの例文',
    lead: '感謝 → 結論 → お詫び → 今後へのつなぎ。はっきり、でも柔らかく。',
    tab: 'mail',
    mode: 'kotowari',
    sections: [
      { h: '断りメールのポイント', body: ['まず提案やお誘いへの感謝を伝え、そのうえで断りの結論をはっきり書きます。あいまいにすると、相手がまた連絡しなければならず、かえって負担をかけてしまいます。', '「せっかくですが」「あいにくですが」などのクッション言葉を使い、「またの機会に」と今後へのつなぎで結ぶと、関係を保ったまま断れます。'] },
    ],
    samples: mailSamples('kotowari'),
    points: ['最初に感謝を伝える。', '断りの結論はあいまいにしない。', '今後へのつなぎで結ぶ。'],
    sources: ['shishin'],
    steps: MAIL_STEPS,
    faq: [
      { q: '断る理由はどこまで書くべきですか？', a: '「社内で検討した結果」「先約があり」程度で十分です。詳しい理由を書きすぎると、かえって交渉の余地があるように受け取られることがあります。' },
      { q: '「見送らせていただきます」は失礼ですか？', a: '提案を断るときの一般的な言い方で、失礼ではありません。「今回は見送ることとなりました」とすると、さらにすっきりします。' },
      { q: '「できません」を柔らかく言うには？', a: '「いたしかねます」「お引き受けするのが難しい状況です」に言い換えると柔らかくなります。代わりの案（〇日以降なら対応できます）を添えるとより親切です。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'nittei-mail',
    path: 'nittei-mail/',
    name: '日程調整メールの例文',
    title: `日程調整メールの例文｜候補日の出し方と返信の書き方 | ${SITE_NAME}`,
    description: '打ち合わせや面談の日程調整メールの例文。候補日の出し方、所要時間やオンライン可否の書き方、合わないときの返し方まで。社外・上司・同僚あてに作れます。',
    h1: '日程調整メールの例文',
    lead: '候補を 2〜3 つ、日付と曜日と時間で。合わないときの返し方も書いておくと往復が減ります。',
    tab: 'mail',
    mode: 'nittei',
    sections: [
      { h: '日程調整のポイント', body: ['候補は 2〜3 つ、「12 月 10 日（木）14 時〜15 時」のように日付・曜日・時間で書きます。所要時間と場所（オンラインか対面か）も書いておくと、相手が予定を決めやすくなります。', '候補が合わない場合の返し方（ご都合のよい日時をお知らせください）まで書いておくと、メールの往復が少なくて済みます。'] },
    ],
    samples: mailSamples('nittei'),
    points: ['候補は日付・曜日・時間で 2〜3 つ。', '所要時間と場所を書く。', '合わないときの返し方も書く。'],
    sources: ['shishin'],
    steps: MAIL_STEPS,
    faq: [
      { q: '候補日はいくつ出せばいいですか？', a: '2〜3 つが目安です。多すぎると相手が選びにくく、1 つだけだと押しつけに感じられることがあります。' },
      { q: '目上の人に日程を決めてもらうときは？', a: '「ご都合のよい日時をいくつかお知らせいただけますでしょうか」と相手の都合を優先して尋ね、参考にこちらの空いている日を添えると丁寧です。' },
      { q: '決まった日程の確認メールは必要ですか？', a: '送るのがおすすめです。「〇月〇日（〇）〇時から、〇〇にて承知しました」と日時と場所を書いて返すと、行き違いを防げます。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'cushion-kotoba',
    path: 'cushion-kotoba/',
    name: 'クッション言葉の一覧',
    title: `クッション言葉の一覧と例文｜依頼・断り・質問・意見 | ${SITE_NAME}`,
    description: '「恐れ入りますが」「お手数ですが」「あいにくですが」などのクッション言葉を、依頼・断り・質問・意見・催促・お詫びの場面別に一覧に。すべて例文つきで、コピーできます。',
    h1: 'クッション言葉の一覧（場面別・例文つき）',
    lead: 'お願いやお断りの前に一言。同じ内容でも、ぐっと柔らかく伝わります。',
    tab: 'kotoba',
    mode: 'cushion',
    sections: [
      { h: 'クッション言葉とは', body: ['お願い・お断り・反対意見など、相手に負担をかけたり言いにくかったりすることを伝える前に置く言葉です。「お手数ですが」「あいにくですが」を前に置くだけで、相手への気づかいが伝わります。', '同じクッション言葉を何度も続けると形だけに見えるので、場面に合わせて言い換えましょう。'] },
    ],
    table: { caption: 'クッション言葉の一覧', head: ['場面', 'クッション言葉', '例文'], rows: CUSHION.map((c) => [c.scene, c.text, c.ex ?? '']) },
    samples: [lines('使い方の例', ['× この書類に記入してください。', '○ お手数ですが、この書類にご記入いただけますでしょうか。', '× その日は無理です。', '○ あいにくですが、その日は先約がございます。'])],
    points: ['依頼の前に「恐れ入りますが」「お手数ですが」。', '断りの前に「あいにくですが」「せっかくですが」。', '同じ言葉を続けて使わない。'],
    sources: ['shishin'],
    steps: KOTOBA_STEPS,
    faq: [
      { q: 'いちばんよく使うクッション言葉は？', a: '「恐れ入りますが」です。依頼・質問・確認など、ほとんどの場面に使えます。' },
      { q: '「お手数ですが」と「恐れ入りますが」の違いは？', a: '「お手数ですが」は相手に作業をしてもらうときに、「恐れ入りますが」は相手に負担をかけること全般に使えます。' },
      { q: 'クッション言葉を使いすぎるとどうなりますか？', a: '1 通のメールに何度も続くと、回りくどく形式的な印象になります。お願いや断りの大事な一文の前だけに使いましょう。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'musubi',
    path: 'musubi/',
    name: 'メールの締めの言葉（結び）',
    title: `メールの締めの言葉・結びの挨拶の一覧｜書き出しの例も | ${SITE_NAME}`,
    description: 'ビジネスメールの締めの言葉（結びの挨拶）を、返事がほしいとき・返事がいらないとき・取り急ぎ・気づかい・お詫びなどの場面別に一覧に。書き出しの言葉の例もあわせて。',
    h1: 'メールの締めの言葉（結びの挨拶）と書き出しの一覧',
    lead: '最後の一文で印象が決まります。場面に合う結びを選びましょう。',
    tab: 'kotoba',
    mode: 'closing',
    sections: [
      { h: '結びの選び方', body: ['定番は「よろしくお願いいたします」。返事がほしいなら「ご返信いただけますと幸いです」、返事が不要なら「ご返信には及びません」と書くと、相手が迷いません。', '「取り急ぎご報告まで」は便利ですが、目上の人には略しすぎと感じられることがあります。「まずは取り急ぎご報告申し上げます」と言い切るとより丁寧です。'] },
    ],
    table: { caption: '締めの言葉の一覧', head: ['場面', '締めの言葉'], rows: CLOSINGS.map((c) => [c.scene, c.text]) },
    samples: [lines('書き出しの言葉（抜粋）', OPENINGS.slice(0, 8).map((o) => `${o.scene}: ${o.text}`))],
    points: ['返事がほしいか、いらないかをはっきり。', '「取り急ぎ〜まで」は目上には言い切る形に。', '季節の気づかいを添えると印象がよくなる。'],
    sources: ['shishin'],
    steps: KOTOBA_STEPS,
    faq: [
      { q: '「よろしくお願いいたします」と「よろしくお願い申し上げます」の違いは？', a: '「申し上げます」のほうがより改まった言い方です。社外の目上の人や、改まった依頼のときに使います。' },
      { q: '返事が不要なことを伝えるには？', a: '「ご確認いただけましたら、ご返信には及びません」「本メールへのご返信は不要です」と書くと、相手の手間を減らせます。' },
      { q: '「取り急ぎ」は失礼ですか？', a: '失礼ではありませんが、「取り急ぎご報告まで」と途中で止める形は、目上の人には略しすぎと感じられることがあります。「まずは取り急ぎご報告申し上げます」とすると丁寧です。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'jikou-aisatsu',
    path: 'jikou-aisatsu/',
    name: '時候の挨拶（月別）',
    title: `時候の挨拶の一覧（1月〜12月）｜ビジネスで使える例文 | ${SITE_NAME}`,
    description: '1 月から 12 月までの時候の挨拶を月別に一覧に。「〇〇の候」の改まった書き出し、やわらかい書き出し、季節の結びの言葉まで、ビジネス文書やメールにそのまま使える例文つき。',
    h1: '時候の挨拶（1 月〜12 月）',
    lead: '改まった「〇〇の候」から、やわらかい書き出し、結びの言葉まで。月を選んでコピーできます。',
    tab: 'kotoba',
    mode: 'jikou',
    sections: [
      { h: '時候の挨拶の使い方', body: ['時候の挨拶は、手紙や改まった案内文の最初に季節を感じさせる一文を置く習慣です。「〇〇の候、貴社ますますご清栄のこととお慶び申し上げます。」のように、「〇〇の候」のあとに相手の繁栄を喜ぶ言葉を続けます。', '日々のビジネスメールでは省くことが多く、案内状・お礼状・年末年始の挨拶など、改まった文書で使います。やわらかい書き出し（〜の季節となりました）は、親しい取引先へのメールにも使えます。'] },
    ],
    table: { caption: '月別の時候の挨拶', head: ['月', '改まった書き出し（〇〇の候）', 'やわらかい書き出し', '結びの言葉'], rows: JIKOU.map((j) => [`${j.month} 月`, j.formal.join('・'), j.casual[0], j.closing[0]]) },
    samples: [lines('改まった書き出しの例（12 月）', ['師走の候、貴社ますますご清栄のこととお慶び申し上げます。', '平素は格別のお引き立てを賜り、厚く御礼申し上げます。']), lines('やわらかい書き出しの例（4 月）', ['桜が見頃を迎えております。皆様いかがお過ごしでしょうか。'])],
    points: ['「〇〇の候」のあとに相手の繁栄を喜ぶ言葉を続ける。', '日々のメールでは省いてよい。', '月の上旬・下旬で季節感が変わるので、送る日に合わせて選ぶ。'],
    sources: ['shishin'],
    steps: KOTOBA_STEPS,
    faq: [
      { q: '時候の挨拶はメールにも必要ですか？', a: '日々のビジネスメールでは不要です。案内状・お礼状・年末年始の挨拶など、改まった文書や手紙で使います。' },
      { q: '「〇〇の候」の読み方は？', a: '「こう」と読みます。たとえば「師走の候」は「しわすのこう」です。' },
      { q: '月の途中で季節が変わる場合は？', a: '暦の上の季節（立春・立秋など）と実際の気候が違うことがあります。送る日の時期と気候に合うものを選びましょう。迷ったら「〜の季節となりました」のようなやわらかい書き出しが使いやすいです。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。言い換え・チェック結果・文例は一般的な目安で、正確性を保証するものではありません。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した文章と保存した文はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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

/** <head> に入れる title・description・canonical・OGP・構造化データ */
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
    `<meta property="og:image:alt" content="${SITE_NAME} 敬語の言い換えとビジネスメールの文例">`,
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
      name: `${p.id === 'top' ? 'Keigo（敬語の言い換えとメール文例）' : p.name}の使い方`,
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

function tableHtml(t: Table): string {
  const head = t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('');
  const rows = t.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('');
  return `<section class="seo-block" aria-labelledby="table-h">
  <h2 id="table-h">${esc(t.caption)}</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="table-h"><table class="table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>
</section>`;
}

/** 説明・表・例文・ポイント・出典・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const samples = p.samples.length
    ? `<section class="seo-block" aria-labelledby="samples-h">
  <h2 id="samples-h">例文</h2>
  <div class="samples">${p.samples.map((s) => `<figure class="sample"><figcaption>${esc(s.h)}</figcaption><p class="sample-text">${esc(s.text).replace(/\n/g, '<br>')}</p></figure>`).join('')}</div>
</section>`
    : '';
  const points = p.points.map((m) => `<li>${esc(m)}</li>`).join('');
  const sources = p.sources
    .map((id) => SOURCES[id])
    .filter(Boolean)
    .map((s) => `<li><cite>${esc(s.title)}</cite><span class="src-detail">${esc(s.detail)}</span></li>`)
    .join('');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '敬語の言い換えとメール文例（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${p.table ? tableHtml(p.table) : ''}
${samples}
<section class="seo-block" aria-labelledby="point-h">
  <h2 id="point-h">ポイントと出典</h2>
  <ul class="points">${points}</ul>
  <ul class="sources">${sources}</ul>
</section>
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力内容の扱い</h2>
  <p>辞書の検索・文章チェック・メールの組み立てはすべてお使いの端末の中で行います。入力した文章・名前と、お気に入り・保存した文は端末のブラウザ（localStorage）にだけ保存し、運営者を含む第三者には送信しません。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">敬語とビジネスメールのページ</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(`<footer class="site-footer">
  <p class="foot-disclaimer">言い換え・チェック結果・文例は一般的な目安です。職場や業界の慣習もあわせてご確認ください。</p>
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
  const attrs = [`data-page="${p.id}"`, `data-tab="${p.tab}"`, p.mode ? `data-mode="${esc(p.mode)}"` : '', p.q ? `data-q="${esc(p.q)}"` : ''].filter(Boolean).join(' ');
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, attrs);
}

/** 全目的の一覧（ページ下部の文言用） */
export const PURPOSE_LABELS = PURPOSES.map((p) => p.label);
export const DICT_COUNT = DICT.length;
