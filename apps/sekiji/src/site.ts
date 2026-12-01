/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）とアプリの両方から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import { TITLE_EXAMPLES } from './lib/rank.ts';
import { TEMPLATES } from './lib/templates.ts';
import { CARD_SPECS } from './lib/paper.ts';
import type { PrintKind, Tab } from './tabs.ts';
export { TABS, type Tab } from './tabs.ts';

export const APP_NAME = 'Sekiji';
export const APP_NAME_JA = 'せきじ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/sekiji/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Sekiji';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type Sample = { h: string; text: string };
export type Table = { caption: string; head: string[]; rows: string[][]; note?: string };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  tab: Tab;
  /** 印刷タブで最初に選ぶもの */
  mode?: PrintKind;
  /** 保存が無いときに作るイベントの種類 */
  kind?: 'party' | 'meeting';
  sections: Section[];
  table?: Table;
  samples: Sample[];
  points: string[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

// ---- 共通 ----
export const DIFF_NOTE =
  '上座・下座の考え方、肩書きの書き方、席次表の形は、会場・地域・家や会社の慣習によって違います。このサイトの説明は一般的な一例で、正解を決めるものではありません。迷ったときは式場・会場の担当者や、両家・幹事と相談してください。';
const PRIVACY_FAQ: Faq = {
  q: '入力した名前や肩書きは送信されますか？',
  a: '送信されません。招待客リスト・席の配置・印刷物の作成はすべてお使いの端末の中で行い、内容は端末のブラウザ（localStorage）にだけ保存します。別の端末に移すときは JSON バックアップのファイルを使います。',
};
const FREE_FAQ: Faq = { q: '無料で使えますか？', a: '無料で、登録も不要です。席次表・座席表・席札・エスコートカード・受付名簿の印刷と PDF 保存、CSV の読み込み・書き出しもすべて無料です。' };
const PRINT_FAQ: Faq = {
  q: '家のプリンターで印刷できますか？',
  a: 'できます。印刷の画面で倍率を「100%（実際のサイズ）」にしてください。A3 が印刷できないときは、A4 二つ折りを選ぶか、PDF に保存してコンビニや印刷店で印刷できます。ずれるときは「印刷の位置を補正する」で mm 単位で動かせます。',
};
const DIFF_FAQ: Faq = { q: '上座・下座や肩書きの書き方に決まりはありますか？', a: DIFF_NOTE };

const STEPS_WEDDING = ['「招待客リスト」で名前・よみ・新郎側／新婦側・グループ・肩書きを入れる（CSV からまとめて読み込むこともできます）', '「席の配置」で会場の形とテーブルの数を選び、「自動で配置する」を押す', '名前をドラッグ（スマホは選んでから席を押す）して手直しし、気になる点がないか確かめる', '「印刷・デザイン」でテンプレートと紙（A3・A4 の二つ折り）を選び、印刷または PDF に保存する'];
const STEPS_SEAT = ['「招待客リスト」で参加者の名前・グループ・役職を入れる', '「席の配置」で会場の形（長テーブル・コの字・会議室など）と席の数を選ぶ', '「自動で配置する」で上座から役職の順に並べ、ドラッグで手直しする', '「印刷・デザイン」で座席表を選び、A4・A3 で印刷または PDF に保存する'];

const TEMPLATE_ROWS = TEMPLATES.map((t) => [t.name, t.style, t.font === 'mincho' ? '明朝' : t.font === 'maru' ? '丸ゴシック' : 'ゴシック', t.heading]);
const KATAGAKI_SAMPLES: Sample[] = TITLE_EXAMPLES.slice(0, 8).map((t) => ({ h: t.who, text: `${t.title}${t.note ? `\n（${t.note}）` : ''}` }));

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  title: `席次表・座席表の作成と印刷（無料・テンプレート） | ${SITE_NAME}`,
  description: '結婚式の席次表を無料で作成・印刷。招待客リスト（CSV 取り込み）、円卓・長テーブルの席の自動配置（グループ・新郎側新婦側・上座から肩書き順）、A3・A4 二つ折りの席次表、席札・エスコートカード・受付名簿、会議・宴会の座席表。登録不要。',
  h1: '席次表・座席表を作って印刷',
  lead: '招待客リストから席を自動で決めて、ドラッグで手直し。席次表・席札・エスコートカード・受付名簿までまとめて印刷できます。入力は外部に送信しません。',
  tab: 'guests',
  sections: [
    {
      h: 'Sekiji でできること',
      body: [
        '「招待客リスト」では、新郎側・新婦側、グループ（親族・職場・友人など）、肩書き、敬称、出欠、アレルギー、大人・子ども、引出物の区分を管理できます。Excel の CSV（Shift_JIS・UTF-8）の読み込み・書き出しにも対応し、人数は自動で集計します。',
        '「席の配置」では、円卓・長テーブル・くし形・コの字・教室型・会議室から会場の形を選び、テーブルの数と 1 卓の人数を決めます。「自動で配置する」を押すと、グループをまとめ、新郎側・新婦側を分け、上座から肩書きの順に座らせます。一緒にしない組み合わせや、動かしたくない人の固定もできます。',
        '「印刷・デザイン」では、A3・A4 の二つ折り（表紙・あいさつ文・プロフィール欄つき）の席次表、会議・宴会の座席表、席札（名刺サイズ・二つ折り）、エスコートカード、五十音順の受付名簿を、和・洋・シンプル・白黒の 11 種のテンプレートで印刷できます。縦書きにも対応しています。',
      ],
    },
    { h: '上座・下座と地域による違い', body: [DIFF_NOTE] },
  ],
  table: {
    caption: '印刷できるもの',
    head: ['種類', '紙・大きさ', '使いみち'],
    rows: [
      ['席次表', 'A3 二つ折り（仕上がり A4）・A4 二つ折り（仕上がり A5）・A3／A4 1 枚', '披露宴・食事会で各席に置く'],
      ['座席表', 'A4 横・A4 縦・A3 横', '会議・宴会・研修の席順の掲示'],
      ['席札', CARD_SPECS.tent4.label, '各席に立てる名札'],
      ['エスコートカード', CARD_SPECS.flat10.label, '受付でテーブルを案内'],
      ['受付名簿', 'A4 縦（五十音順・テーブル順）', '受付のチェック・ご祝儀の確認'],
    ],
  },
  samples: [],
  points: [
    '自動配置はシード付き。同じシードなら同じ配置になるので、気に入った案を控えておけます。',
    '長い肩書きは、印刷のときに枠に合わせて自動で小さく（必要なら 2 行に）します。',
    '複数のイベント（披露宴・二次会・会議など）を保存でき、元に戻す（Ctrl+Z）と JSON バックアップもあります。',
    '入力した名前・肩書き・アレルギーは外部に送信しません。',
  ],
  steps: STEPS_WEDDING,
  faq: [
    { q: '席次表はいつまでに作ればいいですか？', a: '式の 1 か月前ごろに招待状の返信がそろい、2〜3 週間前に席を決めて、1〜2 週間前に印刷することが多いです。式場に印刷を頼む場合は締め切りを確かめてください。' },
    { q: '招待客リストを Excel で作っています。読み込めますか？', a: 'Excel で「CSV」として保存したファイル（Shift_JIS・UTF-8 のどちらでも）を読み込めます。表をコピーして貼り付けることもできます。1 行目に「氏名」「よみ」「側」「グループ」「肩書き」などの見出しを入れてください。' },
    { q: '席を自動で決めると、どんな並びになりますか？', a: '高砂に近い卓・真ん中の卓を上座とし、格（主賓・上司・恩師・友人・親族・家族の順の目安）の高いグループから上座に座らせます。新郎側は向かって左、新婦側は右の卓にまとめます。最後は必ず人の目で確かめ、ドラッグで手直ししてください。' },
    PRINT_FAQ,
    DIFF_FAQ,
    PRIVACY_FAQ,
    FREE_FAQ,
  ],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'sekijihyou',
    path: 'sekijihyou/',
    name: '席次表の作成（無料）',
    title: `席次表を無料で作成・印刷（自動で席決め） | ${SITE_NAME}`,
    description: '結婚式・披露宴の席次表を無料で作成。招待客リストから席を自動で決め、ドラッグで手直しして A3・A4 二つ折りで印刷・PDF 保存。登録不要・入力は外部に送信しません。',
    h1: '席次表を無料で作成する',
    lead: '招待客リストを入れて「自動で配置」を押すだけ。手直ししたら、表紙・あいさつ文つきの席次表を家のプリンターで印刷できます。',
    tab: 'guests',
    sections: [
      {
        h: '席次表づくりの流れ',
        body: [
          '席次表は、披露宴で各ゲストの席を案内する紙で、表紙・あいさつ文・席の図（卓ごとの名前と肩書き）・プロフィールなどで構成するのが一般的です。',
          'まず招待客リストを作り、招待状の返信で出欠が決まったら、会場の卓の数と並びに合わせて席を決めます。最後に、名前の漢字・肩書き・敬称の誤りがないかを両家で確認してから印刷します。',
        ],
      },
      {
        h: '自動配置の考え方',
        body: [
          'Sekiji の自動配置は、職場・友人などのグループをまとめて同じ卓にし、新郎側を向かって左、新婦側を右の卓に分け、主賓や上司などの格の高いグループから高砂に近い上座の卓に座らせます。',
          '「一緒にしない」組み合わせを登録すると同じ卓にならないようにし、固定（📌）した人はそのままにして、ほかの人だけを配置し直せます。',
        ],
      },
    ],
    samples: [],
    points: ['名前は戸籍どおりの漢字（旧字体など）か、本人に確かめておくと安心です。', '肩書きは新郎新婦との関係が分かるように（例: 新郎大学友人）。', '印刷前に、出欠の変更が無いか最終確認を。', '席次表は人数より数部多めに印刷しておくと、差し替えに対応できます。'],
    steps: STEPS_WEDDING,
    faq: [
      { q: '席次表は手作りでも失礼になりませんか？', a: '手作りの席次表は一般的です。名前・肩書きの誤りがないこと、読みやすいことが大切です。ていねいに作れば失礼にはなりません。' },
      { q: '席次表に載せる名前の敬称は？', a: '一般には「様」を付けます。子どもは「くん」「ちゃん」にすることもあります。新郎新婦の家族には敬称を付けないこともあり、Sekiji では 1 人ずつ敬称を選べます。' },
      { q: '何人くらいまで作れますか？', a: '1 卓 12 人まで・30 卓まで（360 席）作れます。会議室・コの字は 1 つの机で 60 席まで作れます。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'sekijihyou-template',
    path: 'sekijihyou-template/',
    name: '席次表のテンプレート',
    title: `席次表のテンプレート 11 種（和・洋・シンプル・白黒）無料 | ${SITE_NAME}`,
    description: '席次表の無料テンプレート。和（水引・麻の葉・桜・亀甲）、洋（リーフ・ゴールド・ネイビー）、シンプル、白黒の 11 種。A3・A4 二つ折り、縦書き・横書き、差し色と文字の大きさを選んで印刷。',
    h1: '席次表のテンプレート（和・洋・シンプル・白黒）',
    lead: 'デザインを選ぶだけで、表紙・あいさつ文・席の図の色と飾りがそろいます。Word や Excel のテンプレートに名前を打ち込む手間はいりません。',
    tab: 'print',
    mode: 'sekiji',
    sections: [
      {
        h: 'テンプレートの選び方',
        body: [
          '和の式場・和装なら明朝体の「和」、チャペル・ガーデンなら「洋」、カジュアルな食事会なら「シンプル」が合わせやすいです。家庭用プリンターでたくさん刷るときや、色紙に印刷するときは「白黒」が向いています。',
          'どのテンプレートも差し色を変えられます。会場の装花やテーマカラーに合わせると統一感が出ます。',
        ],
      },
    ],
    table: { caption: 'テンプレートの一覧', head: ['名前', '系統', '書体', '表紙の見出し（変更できます）'], rows: TEMPLATE_ROWS },
    samples: [],
    points: ['縦書きにすると、表紙・あいさつ文・名前が縦に並ぶ和風の席次表になります。', '紙は上質紙やマット紙が書きやすく読みやすいです。', '色の濃い紙のときは白黒テンプレートで文字だけ印刷すると読みやすくなります。', 'プレビューは実際の紙と同じ割合で表示します。'],
    steps: ['「印刷・デザイン」で「席次表」を選ぶ', 'テンプレートと差し色・文字の大きさを選ぶ', '紙（A3 二つ折り・A4 二つ折りなど）と縦書き／横書きを選ぶ', '表紙の見出し・名前・日付・会場、あいさつ文を入れて印刷する'],
    faq: [
      { q: 'テンプレートは商用でも使えますか？', a: '作った席次表は、ご自身の結婚式や、幹事・プランナーとして担当する会で自由に印刷して使えます。テンプレートそのものを集めて再配布・販売することはご遠慮ください。' },
      { q: 'Word のテンプレートとの違いは？', a: '名前を 1 人ずつ枠に打ち込む必要がありません。招待客リストと席の配置から自動で名前が入り、長い肩書きも自動で縮小します。席を変えても印刷物にすぐ反映されます。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'tezukuri',
    path: 'tezukuri/',
    name: '席次表の手作りと印刷',
    title: `席次表を手作りして家で印刷する方法（A3・A4 二つ折り） | ${SITE_NAME}`,
    description: '席次表を手作りして家のプリンターで印刷する方法。A3 二つ折り・A4 二つ折りの紙の選び方、両面印刷（短辺とじ）、折り方、印刷のずれの直し方、PDF にしてコンビニで印刷する方法。',
    h1: '席次表を手作りして家で印刷する',
    lead: '席次表の外注は 1 部数百円かかることもあります。紙を選んで家で印刷すれば、費用を抑えて、直前の席替えにも対応できます。',
    tab: 'print',
    mode: 'sekiji',
    sections: [
      {
        h: '紙の大きさの選び方',
        body: [
          'A3 二つ折り（開いて 420×297mm、折ると A4）は、卓が多い披露宴でも名前が大きく読みやすい定番の大きさです。A3 に印刷できるプリンターが必要です。',
          'A4 二つ折り（開いて 297×210mm、折ると A5）は、家庭用の A4 プリンターで印刷できます。30〜50 人くらいまでの会に向いています。人数が多いときは「A4 横 1 枚」に席の図だけを大きく入れる方法もあります。',
        ],
      },
      {
        h: '両面印刷と折り方',
        body: [
          '二つ折りの席次表は「外側（裏表紙・表紙）」と「内側（あいさつ文・席の図）」の 2 ページです。両面印刷は「短辺とじ」を選びます。片面ずつ印刷するときは、1 枚目を刷ったあと紙を裏返して同じ向きで差しこみます。',
          '上下の端に小さな折り目の印が入ります。印どうしを合わせて、表紙が外側になるように折ってください。',
        ],
      },
    ],
    samples: [],
    points: ['まず普通紙で 1 部試し刷りし、ずれや文字の大きさを確かめる。', 'ずれるときは「印刷の位置を補正する」で mm 単位に直せる。', '印刷の倍率は「100%」または「実際のサイズ」。', 'PDF に保存すれば、コンビニや印刷店のプリントでも刷れる。'],
    steps: ['招待客リストと席を作る', '「印刷・デザイン」で紙を「A3 二つ折り」か「A4 二つ折り」にする', 'プレビューで確かめ、「印刷する・PDF に保存」を押す', '両面印刷（短辺とじ）で印刷し、折り目の印で折る'],
    faq: [
      { q: 'A3 が印刷できないプリンターでも作れますか？', a: 'A4 二つ折りか A4 横 1 枚を選んでください。A3 で作りたいときは PDF に保存して、A3 対応のコンビニのプリントや印刷店を使えます。' },
      { q: '紙はどこで買えますか？', a: '席次表用の紙（二つ折りの用紙）や上質紙は、文具店・ネット通販で手に入ります。普通紙でも、厚め（坪量 90〜130g/m² くらい）の上質紙を使うと見栄えがよくなります。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'katagaki',
    path: 'katagaki/',
    name: '席次表の肩書きの書き方',
    title: `席次表の肩書きの書き方と例（上司・友人・親族） | ${SITE_NAME}`,
    description: '席次表の肩書きの書き方の例。主賓・上司（会社名と役職）、先輩・同僚、恩師、友人（新郎大学友人など）、親族（伯父・叔父の違い）、家族。長い肩書きは自動で縮小して印刷。',
    h1: '席次表の肩書きの書き方',
    lead: '肩書きは、名前の上に小さく入れる「新郎新婦との関係」です。相手ごとの一般的な書き方の例をまとめました。',
    tab: 'guests',
    sections: [
      {
        h: '肩書きの基本',
        body: [
          '職場の方は「会社名＋部署＋役職」か「新郎勤務先上司」のように書きます。会社名を出すときは「（株）」と略さず「株式会社」と書くのが一般的です。',
          '友人は「新郎大学友人」「新婦高校友人」のように、どちらの、いつの友人かが分かるように書きます。親族は「新郎伯父」「新婦叔母」のように続柄を書きます。父母の兄・姉は「伯」、弟・妹は「叔」です。',
        ],
      },
      {
        h: '長い肩書きはどうする？',
        body: ['会社名と役職が長いときは、2 行に分けるか、文字を小さくします。Sekiji は枠の幅に合わせて自動で小さくし、それでも入らないときは空白の位置で 2 行に分けます。'],
      },
    ],
    samples: KATAGAKI_SAMPLES,
    points: ['役職は式の日の時点のものを書く（昇進・異動に注意）。', '肩書きは両家で書き方をそろえると見やすい。', '家族の肩書きは「新郎父」「新婦母」など。家族は末席にすることが多い。', '迷ったら本人や式場に確かめる。'],
    steps: ['「招待客リスト」で肩書きを入れる（入力候補から選べます）', '肩書きから「格」（上座の順の目安）が自動で入る', '「席の配置」で上座から格の順に自動配置する', '印刷のプレビューで、長い肩書きが読める大きさか確かめる'],
    faq: [
      { q: '「伯父」と「叔父」の違いは？', a: '父または母の兄が「伯父」、弟が「叔父」です。おばも同じで、父母の姉が「伯母」、妹が「叔母」です。' },
      { q: '退職した上司の肩書きは？', a: '「新郎元上司」「新婦前職上司」のように書くことが多いです。現在の勤務先を書くこともあります。' },
      { q: '友人の肩書きに学校名を入れますか？', a: '「新郎大学友人」のように学校名を入れない書き方が一般的です。同じ側に複数の学校の友人がいるときは「〇〇大学友人」と書き分けることもあります。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'kamiza',
    path: 'kamiza/',
    name: '結婚式の席次の決め方（上座・下座）',
    title: `結婚式の席次の決め方と上座・下座（図で説明） | ${SITE_NAME}`,
    description: '結婚式・披露宴の席次の決め方。高砂に近い卓が上座、入口に近い卓が下座、向かって左が新郎側。主賓・上司・恩師・友人・親族・家族の並べ方の一例を図で説明し、自動で席を決めます。',
    h1: '結婚式の席次の決め方（上座・下座）',
    lead: '「誰をどの卓に座らせるか」は席次表づくりでいちばん悩むところです。一般的な考え方を図で説明し、その考え方で自動配置します。',
    tab: 'seating',
    sections: [
      {
        h: '上座・下座の考え方（一例）',
        body: [
          '披露宴では、高砂（新郎新婦の席）に近い卓ほど上座、入口に近い卓ほど下座と考えることが多いです。高砂に向かって左が新郎側、右が新婦側の卓になります。',
          '主賓・職場の上司・恩師などの目上の方を上座に、友人をその次に、親族・家族を入口に近い末席にするのが一般的です。家族を末席にするのは「ゲストをもてなす側」だからです。',
        ],
      },
      {
        h: '卓の中の並び',
        body: ['同じ卓の中では、高砂に近い席を上座と考えることがあります。会話が弾むよう、同じグループ・年代の人を近くにし、初対面同士が多い卓には共通の話題がある人を入れると過ごしやすくなります。'],
      },
    ],
    table: {
      caption: '格の目安（Sekiji の自動配置で使う順番）',
      head: ['格', '主な相手', 'よく座る卓'],
      rows: [
        ['1', '主賓', '高砂に近い真ん中'],
        ['2〜3', '来賓・恩師・部長クラス', '前の卓'],
        ['4〜6', '上司・先輩・同僚', '前〜真ん中の卓'],
        ['7', '友人', '真ん中〜後ろの卓'],
        ['8〜9', '親族・家族', '入口に近い卓'],
      ],
      note: '一般的な目安です。家族の希望や会場の形で変えてください。',
    },
    samples: [],
    points: ['新郎側・新婦側の人数が違うときは、真ん中の列の卓で調整する。', '子ども連れは入口やお手洗いに近い卓だと出入りしやすい。', '仲の良くない人同士は「一緒にしない」に登録しておく。', '会場によっては上座の位置が違う（窓・景色側など）ので担当者に確かめる。'],
    steps: STEPS_WEDDING,
    faq: [
      { q: '新郎側・新婦側はどちらが左ですか？', a: '高砂に向かって左（ゲストから見て左）が新郎側、右が新婦側になることが多いです。会場によって逆のこともあります。' },
      { q: '親族の席はどこにしますか？', a: '入口に近い末席が一般的です。祖父母など高齢の方は、出入りしやすい席や、高砂が見やすい席に配慮することもあります。' },
      { q: '主賓は 1 人だけですか？', a: '新郎側・新婦側にそれぞれ主賓を立てることが多いです。どちらも高砂に近い、それぞれの側の前の卓に座ってもらいます。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'entaku',
    path: 'entaku/',
    name: '円卓の席次表',
    title: `円卓の席次表・座席表を作る（1 卓 6〜10 人） | ${SITE_NAME}`,
    description: '円卓（丸テーブル）の披露宴・パーティーの席次表を無料で作成。卓の数・1 卓の人数・横の並びを選んで、グループごとに自動で席決め。卓名は A・B・C、番号、花の名前（松・竹・梅）から。',
    h1: '円卓（丸テーブル）の席次表を作る',
    lead: '円卓は会話がしやすく、披露宴でいちばん多い形です。卓の数と 1 卓の人数を入れれば、会場の並びどおりの席次表になります。',
    tab: 'seating',
    sections: [
      {
        h: '円卓の人数と卓の数',
        body: [
          '直径 1.8m 前後の円卓には 8〜10 人、1.5m 前後なら 6〜8 人が座ることが多いです。出席者の人数を 1 卓の人数で割り、余りが出たら一部の卓の人数を減らして調整します。',
          'Sekiji では卓の数・1 卓の人数・横に並べる数を選ぶと、会場の図と席の数がすぐに変わり、席の余り・不足を表示します。',
        ],
      },
      { h: '卓名の付け方', body: ['卓名は A・B・C のアルファベット、1・2・3 の番号、松・竹・梅など花や木の名前、ふたりの思い出の地名など自由に付けられます。'] },
    ],
    samples: [],
    points: ['1 卓に同じグループの人をまとめると会話が弾みやすい。', '卓の人数がそろわないときは、親族の卓で調整することが多い。', '子どもの椅子（ハイチェア）も席の数に入れる。', '高砂の両側の卓から上座。'],
    steps: ['「席の配置」で会場の形を「円卓」にする', '卓の数と 1 卓の人数を入れる（不足があれば「〇 卓にする」）', '「自動で配置する」を押し、ドラッグで手直しする', '「印刷・デザイン」で席次表を印刷する'],
    faq: [
      { q: '卓ごとの人数をばらばらにできますか？', a: '1 卓の人数は全卓同じに設定し、空席を作ることで人数の少ない卓を表せます。印刷では空席は表示されません。' },
      { q: '円卓の席の順番は？', a: '高砂に近い（図の上の）席を上座とし、自動配置では格の高い人から座らせます。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'takasago',
    path: 'takasago/',
    name: '高砂と席の配置',
    title: `高砂とは？披露宴の高砂と席の配置 | ${SITE_NAME}`,
    description: '高砂（たかさご）は披露宴の新郎新婦の席。高砂に近い卓が上座、向かって左が新郎・新郎側。高砂を置く・置かない（ゲストと同じ卓）の席次表も無料で作成できます。',
    h1: '高砂（新郎新婦の席）と席の配置',
    lead: '高砂は、披露宴会場の正面に設ける新郎新婦の席です。高砂の位置が決まると、上座・下座と新郎側・新婦側も決まります。',
    tab: 'seating',
    sections: [
      {
        h: '高砂の向きと新郎・新婦の位置',
        body: [
          '一般に、ゲストから見て左に新郎、右に新婦が座ります。それに合わせて、向かって左の卓に新郎側のゲスト、右の卓に新婦側のゲストを案内することが多いです。',
          '高砂の名前は、謡曲「高砂」に由来するといわれ、夫婦円満を願う意味があります。',
        ],
      },
      {
        h: '高砂を置かない形',
        body: ['少人数の食事会や会費制のパーティーでは、高砂を置かず、新郎新婦もゲストと同じ卓に座る形（ソファ席・メインテーブルなし）も増えています。Sekiji では「高砂を置く」を外すと、会場の図と席次表から高砂がなくなります。'],
      },
    ],
    samples: [],
    points: ['高砂に近い卓・真ん中の卓が上座。', '高砂の後ろは写真に写るので、装花や背景の位置も確かめる。', '高砂の両脇に家族の席を置く会場もある。', '席次表の高砂の欄には新郎・新婦の名前が入る。'],
    steps: ['「席の配置」で「高砂（新郎新婦の席）を置く」を選ぶ', '「印刷・デザイン」の「表紙・あいさつ文」で新郎・新婦の名前を入れる', '自動配置で高砂に近い卓から格の順に座らせる', '席次表を印刷する（高砂の欄に名前が入ります）'],
    faq: [
      { q: '高砂の読み方は？', a: '「たかさご」と読みます。' },
      { q: '新郎は右と左のどちらに座りますか？', a: 'ゲストから見て左（高砂から見ると右）に新郎が座ることが多いです。会場の決まりがあれば合わせてください。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.6',
  },
  {
    id: 'sekifuda',
    path: 'sekifuda/',
    name: '席札の作成と印刷',
    title: `席札を無料で作成・印刷（名刺サイズ・二つ折り） | ${SITE_NAME}`,
    description: '結婚式の席札を無料で作成・印刷。立てられる二つ折り（91×55mm・A4 4 面、90×45mm・A4 6 面）と名刺サイズ 10 面。肩書き・敬称・裏面のひとこと、縦書き、和・洋のデザイン。',
    h1: '席札を作って印刷する',
    lead: '席次表と同じ名前・デザインで、各席に立てる席札をまとめて印刷できます。折り目の点線と切り取り線つきです。',
    tab: 'print',
    mode: 'card',
    sections: [
      {
        h: '席札の形',
        body: [
          '二つ折り（テント型）は、開いた紙の上半分に裏面のひとこと、下半分に名前を印刷し、真ん中の点線で山折りにして立てます。A4 に 4 面（仕上がり 91×55mm）または 6 面（90×45mm）を並べます。',
          '名刺サイズ 10 面は、市販の名刺用紙（91×55mm・10 面）の位置に合わせた平らなカードです。カードスタンドに立てたり、ナプキンに添えたりします。',
        ],
      },
      { h: '裏面のメッセージ', body: ['二つ折りの席札は、裏面（折った内側）に「本日はご出席いただき ありがとうございます」などのひとことを入れられます。1 人ずつ手書きのメッセージを添える方も多いです。'] },
    ],
    table: {
      caption: '面付けの寸法',
      head: ['形', '1 面の大きさ（開いた大きさ）', '並べ方'],
      rows: [
        ['二つ折り 4 面', '91×110mm（折って 91×55mm）', 'A4 縦に 2 列 × 2 段、左右 14mm・上下 38.5mm'],
        ['二つ折り 6 面', '90×90mm（折って 90×45mm）', 'A4 縦に 2 列 × 3 段、左右 15mm・上下 13.5mm'],
        ['名刺サイズ 10 面', '91×55mm', 'A4 縦に 2 列 × 5 段、左右 14mm・上下 11mm'],
      ],
    },
    samples: [],
    points: ['席札は卓の順（上座から）に並ぶので、配るときに分けやすい。', '厚めの紙（坪量 150g/m² 前後）だと立てやすい。', '名前の漢字の確認は席次表と一緒に。', '縦書きにすると和風の席札になる。'],
    steps: ['招待客リストと席を作る', '「印刷・デザイン」で「席札」を選ぶ', '形（二つ折り 4 面・6 面、名刺サイズ 10 面）とデザインを選ぶ', '印刷して、切り取り線で切り、点線で折る'],
    faq: [
      { q: '子どもの席札の敬称は？', a: '「くん」「ちゃん」にすることも多いです。招待客リストで 1 人ずつ敬称を選べます。' },
      { q: '印刷位置がずれます。', a: '「印刷の位置を補正する」で mm 単位で動かせます。まず普通紙に印刷し、用紙と重ねて確かめてください。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'escort-card',
    path: 'escort-card/',
    name: 'エスコートカードの作成',
    title: `エスコートカードを無料で作成・印刷（テーブル案内） | ${SITE_NAME}`,
    description: 'エスコートカード（ゲストに自分のテーブルを知らせるカード）を無料で作成・印刷。名前とテーブル名を五十音順に、名刺サイズ 10 面・二つ折りで。席次表と同じデザイン。',
    h1: 'エスコートカードを作る',
    lead: 'エスコートカードは、受付やウェルカムスペースに並べて、ゲストが自分のテーブルを見つけるためのカードです。',
    tab: 'print',
    mode: 'escort',
    sections: [
      {
        h: 'エスコートカードとは',
        body: [
          '欧米の結婚式で使われる、名前とテーブル名を書いたカードです。ゲストは受付で自分のカードを取り、テーブルへ向かいます。席次表を配らない会や、ウェルカムスペースの演出として使われます。',
          'Sekiji では、席の配置から名前とテーブル名を自動で入れ、探しやすいように五十音順に並べて印刷します。',
        ],
      },
    ],
    samples: [],
    points: ['五十音順に並べると、受付で探しやすい。', 'カードの裏にメッセージを書いて、席札として使うこともできる。', 'テーブル名を花の名前にすると、装花と合わせやすい。', '席が決まっていない人は「受付でご案内します」と入る。'],
    steps: ['席の配置まで済ませる', '「印刷・デザイン」で「エスコートカード」を選ぶ', '形とデザインを選ぶ', '印刷して切り分け、五十音順に並べる'],
    faq: [
      { q: '席札とエスコートカードの違いは？', a: '席札は各席に置いて「ここがあなたの席」と示すもの、エスコートカードは受付などに並べて「あなたのテーブルはここ」と案内するものです。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.6',
  },
  {
    id: 'shoutai-list',
    path: 'shoutai-list/',
    name: '招待客リストのテンプレート',
    title: `招待客リストのテンプレート（無料・CSV・人数の集計） | ${SITE_NAME}`,
    description: '結婚式の招待客リストを無料で作成。新郎側・新婦側、グループ、肩書き、敬称、出欠、アレルギー、大人・子ども、引出物の区分を管理し、人数を自動で集計。Excel の CSV の読み込み・書き出し。',
    h1: '招待客リストを作る（テンプレート）',
    lead: '招待客リストは、招待状・席次表・引出物・料理の手配のもとになる大事な表です。項目をそろえて作れば、そのまま席の配置と印刷に使えます。',
    tab: 'guests',
    sections: [
      {
        h: '招待客リストに入れる項目',
        body: [
          '氏名とよみ（受付名簿の五十音順に使う）、新郎側・新婦側、グループ（職場・友人・親族など）、肩書き、敬称、出欠、大人・子ども・幼児、アレルギー、引出物の区分（A・B・C など）を入れておくと、料理・引出物の数をすぐに数えられます。',
          'Excel で作ったリストは、CSV で保存して読み込めます。「名前」「ふりがな」「関係」「役職」などの見出しでも自動で対応します。',
        ],
      },
    ],
    table: {
      caption: 'CSV の見出し（ひな形）',
      head: ['見出し', '入れる内容', '例'],
      rows: [
        ['氏名', '姓と名（間にスペース）', '青葉 一郎'],
        ['よみ', 'ひらがな・カタカナ', 'あおば いちろう'],
        ['側', '新郎・新婦・空欄', '新郎'],
        ['グループ', '職場・友人・親族など', '職場'],
        ['肩書き', '席次表に出す肩書き', '新郎勤務先上司'],
        ['敬称', '様・さん・くん・ちゃん', '様'],
        ['出欠', '出席・欠席・未定', '出席'],
        ['区分', '大人・子ども・幼児', '大人'],
        ['アレルギー', '食事の配慮', 'えび'],
        ['引出物', '区分', 'A'],
        ['テーブル', '決まっていれば卓名', 'A'],
      ],
    },
    samples: [],
    points: ['招待状を出す前にリストを作り、返信が来たら出欠を更新する。', '人数は出席と未定を合わせて数え、欠席は除く。', '連名で招く家族も 1 人ずつ入れると、席と料理の数が正確になる。', '住所は招待状の宛名印刷（Atena）で管理すると便利。'],
    steps: ['「招待客リスト」で 1 人ずつ追加するか、CSV・貼り付けで読み込む', '出欠・アレルギー・引出物を入れる', '上の集計で人数・子ども・アレルギーの人数を確かめる', '「CSV に書き出す」で式場や家族と共有する'],
    faq: [
      { q: 'Excel の CSV が文字化けします。', a: 'Sekiji の読み込みは Shift_JIS・UTF-8 を自動で判定します。書き出す CSV は Excel で文字化けしない UTF-8（BOM 付き）です。' },
      { q: '何人まで入れられますか？', a: '1 つのイベントに 1,000 人まで入れられます。' },
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'zaseki-hyou',
    path: 'zaseki-hyou/',
    name: '座席表の作成（無料）',
    title: `座席表を無料で作成・印刷（会場の図に名前） | ${SITE_NAME}`,
    description: '座席表を無料で作成・印刷。円卓・長テーブル・くし形・コの字・教室型・会議室の会場の図に、名前と役職をそのまま入れて A4・A3 で印刷。自動の席決め、ドラッグで席替え。',
    h1: '座席表を無料で作成する',
    lead: '会場の形を選び、名前を入れて自動で配置。会場の図にそのまま名前が入った座席表を印刷できます。',
    tab: 'seating',
    sections: [
      {
        h: '6 つの会場の形',
        body: [
          '円卓（丸テーブル）、長テーブル（横長の机の両側）、くし形（縦長の机を横に並べる）、コの字（奥が閉じ、入口側が開いた形）、教室型（前を向いて座る）、会議室（1 つの机を囲み、奥に議長席）から選べます。',
          'テーブルの数・1 卓の人数・横に並べる数を変えると、図と席の数がすぐに変わります。',
        ],
      },
    ],
    samples: [],
    points: ['奥（入口から遠い側）を上座として自動配置する。', '座席表は A4 横・A4 縦・A3 横で印刷できる。', '役職を入れると名前の上に小さく入る。', '席替えはドラッグか、名前を選んで席を押すだけ。'],
    steps: STEPS_SEAT,
    faq: [
      { q: '学校の席替えにも使えますか？', a: '教室型を選べば使えます。くじ引きで決めたいときは、ほかの無料ツール「抽選・ルーレット・チーム分け」の席替えも使えます。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'enkai',
    path: 'enkai/',
    name: '宴会の座席表',
    title: `宴会・歓送迎会・忘年会の座席表を作る（上座・下座） | ${SITE_NAME}`,
    description: '宴会・歓送迎会・忘年会の座席表を無料で作成。長テーブル・座敷の上座と下座、役職の順に自動で席決めし、幹事が印刷して掲示。参加者リストは CSV で読み込み。',
    h1: '宴会の座席表を作る',
    lead: '幹事の悩みどころ、宴会の席順。役職と部署を入れて自動で並べ、そのまま印刷して当日貼り出せます。',
    tab: 'seating',
    kind: 'party',
    sections: [
      {
        h: '宴会の上座・下座（一例）',
        body: [
          '座敷や個室では、床の間の前や入口から遠い奥の席が上座、入口に近い席が下座とされることが多いです。幹事は注文や会計がしやすい入口近くに座るのが一般的です。',
          '歓送迎会では、送られる人・迎えられる人を主賓として上座に座らせます。',
        ],
      },
    ],
    samples: [],
    points: ['主賓（送られる人・迎えられる人）を上座に。', '部署が混ざるように座らせたいときは「グループをまとめる」を外す。', '幹事は入口に近い席に。', '「一緒にしない」で配慮が必要な組み合わせを分ける。'],
    steps: STEPS_SEAT,
    faq: [
      { q: '部署ごとにまとめずに、ばらばらにしたいです。', a: '自動配置の「グループをまとめる」を外すと、シードに応じてばらばらに並べます。「別の案」で何度でも並べ直せます。' },
      { q: '会費や出欠も管理できますか？', a: '出欠とメモは管理できます。会費の集計には、ほかの無料ツールの割り勘・立て替えも使えます。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'kaigi',
    path: 'kaigi/',
    name: '会議の席順',
    title: `会議の席順（上座・下座）と座席表の作り方 | ${SITE_NAME}`,
    description: '会議室の席順の一般的な考え方（入口から遠い奥が上座、議長席）と、コの字・教室型・会議室の座席表の作成と印刷。役職の順に自動で席を決め、A4 で印刷。',
    h1: '会議の席順と座席表',
    lead: '来客との会議、社内の定例会議、研修。役職を入れれば、上座から順に並べた座席表を作れます。',
    tab: 'seating',
    kind: 'meeting',
    sections: [
      {
        h: '会議室の上座・下座（一例）',
        body: [
          '一般に、入口から遠い奥の席が上座、入口に近い席が下座とされます。議長席（机の短い辺）がある場合は、議長席に近いほど上座と考えることがあります。',
          '来客との会議では、お客様に奥の上座に座っていただき、自社の人は入口側に座るのが一般的です。',
        ],
      },
      { h: 'コの字・教室型', body: ['コの字は奥の閉じた辺の真ん中が上座、教室型は前の列ほど上座（研修では講師に近い席）と考えることが多いです。'] },
    ],
    samples: [],
    points: ['役職を肩書き欄に入れると、格が自動で入る。', '座席表は名前の上に役職を小さく入れられる。', '人数が多い研修は教室型で 1 列の人数を決める。', '社内の慣習があればそれに合わせる。'],
    steps: STEPS_SEAT,
    faq: [
      { q: '窓側と入口側、どちらが上座ですか？', a: '入口から遠い側が上座とされることが多いですが、景色の良い窓側を上座とすることもあります。会社の慣習に合わせてください。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'uketsuke-meibo',
    path: 'uketsuke-meibo/',
    name: '受付名簿の作成',
    title: `結婚式の受付名簿を作成・印刷（五十音順・テーブル番号） | ${SITE_NAME}`,
    description: '結婚式・パーティーの受付名簿を無料で作成・印刷。五十音順（あ行・か行の見出しつき）またはテーブル順に、チェック欄・テーブル番号・アレルギー・引出物の区分を入れて A4 で。',
    h1: '受付名簿を作る（五十音順・テーブル番号）',
    lead: '受付係が名前をすぐに見つけられるよう、五十音順に並べ、チェック欄とテーブル番号を入れた名簿を印刷します。',
    tab: 'print',
    mode: 'meibo',
    sections: [
      {
        h: '受付名簿の使い方',
        body: [
          '受付では、名前を聞いて名簿にチェックし、テーブルを案内します。新郎側・新婦側で受付が分かれるときは、それぞれの名簿を印刷します。',
          'よみを入れておくと、五十音順（濁音は清音と同じ行）に並び、あ行・か行…の見出しが入ります。テーブル順にも切り替えられます。',
        ],
      },
    ],
    samples: [],
    points: ['よみ（ふりがな）を入れておくと五十音順に並ぶ。', 'アレルギー・メモ欄で受付から会場へ伝えることが分かる。', '出欠が未定の人には「（出欠未定）」と入る。', '欠席の人は名簿に入らない。'],
    steps: ['「招待客リスト」でよみを入れる', '席を決める（テーブル番号が名簿に入ります）', '「印刷・デザイン」で「受付名簿」を選び、並べ方を選ぶ', 'A4 で印刷して受付に置く'],
    faq: [
      { q: 'ご祝儀の記録にも使えますか？', a: '名簿の空いた欄にチェックして使えます。お祝いの金額の記録やお返しの計算には、ほかの無料ツール「ご祝儀・香典・のし・お返しの便利帳」が便利です。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.6',
  },
  {
    id: 'nijikai',
    path: 'nijikai/',
    name: '二次会・1.5 次会の席',
    title: `二次会・1.5 次会の座席表と受付名簿を作る | ${SITE_NAME}`,
    description: '結婚式の二次会・1.5 次会の幹事向けに、参加者リスト（出欠・会費のメモ）、座席表・エスコートカード・受付名簿を無料で作成・印刷。立食や自由席でも受付名簿に使えます。',
    h1: '二次会・1.5 次会の席と名簿を作る',
    lead: '二次会の幹事は、出欠の管理・受付・席の案内まで大忙し。参加者リストから座席表と受付名簿をまとめて作れます。',
    tab: 'guests',
    kind: 'party',
    sections: [
      {
        h: '二次会の席の決め方',
        body: [
          '二次会は自由席や立食が多いですが、着席の 1.5 次会では席を決めることもあります。新郎側・新婦側を混ぜて座らせると、交流が生まれやすくなります。',
          '自由席でも、受付名簿（五十音順）を作っておくと、受付で会費の確認がしやすくなります。',
        ],
      },
    ],
    samples: [],
    points: ['会費の受け取りは受付名簿のチェック欄で。', '新郎側・新婦側を混ぜたいときは「新郎側・新婦側を分ける」を外す。', 'ビンゴ・抽選はほかの無料ツール「抽選・ルーレット・チーム分け」で。', '参加者リストは CSV で新郎新婦と共有できる。'],
    steps: ['参加者を「招待客リスト」に入れる（CSV でも）', '着席なら「席の配置」で自動配置する', '「印刷・デザイン」で座席表・エスコートカード・受付名簿を選ぶ', '印刷して受付に置く'],
    faq: [
      { q: '会費の管理もできますか？', a: 'メモ欄に会費の受け取りなどを書けます。受付名簿にメモが印刷されます。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.6',
  },
  {
    id: 'aisatsu-bun',
    path: 'aisatsu-bun/',
    name: '席次表のあいさつ文',
    title: `席次表のあいさつ文の例（ていねい・やわらかい・短い） | ${SITE_NAME}`,
    description: '席次表に入れるあいさつ文の例。ていねいな文・やわらかい文・短い文、1.5 次会・二次会・宴会・会議の文例。忌み言葉・重ね言葉に気をつけるポイントと、縦書き・横書きの印刷。',
    h1: '席次表のあいさつ文の例',
    lead: '席次表の内側に入れる、ゲストへのお礼のあいさつ文。そのまま使える短い例を用意しました。',
    tab: 'print',
    mode: 'sekiji',
    sections: [
      {
        h: 'あいさつ文の書き方',
        body: [
          'あいさつ文には、出席へのお礼、ささやかな席であること、これからもよろしくという気持ちを短く入れます。句読点（、。）を使わず、空白や改行で区切る書き方が一般的です。区切りや終わりを連想させないためといわれます。',
          '「重ね重ね」「たびたび」などの重ね言葉、「切れる」「離れる」「終わる」などの忌み言葉は避けます。',
        ],
      },
    ],
    samples: [
      { h: 'ていねい', text: '本日はお忙しいなか 私たちの結婚披露宴にお越しいただき 誠にありがとうございます\nささやかではございますが 心ばかりの席をご用意いたしました\nどうぞごゆっくりお過ごしください' },
      { h: 'やわらかい', text: '本日は私たちのために お集まりいただき ありがとうございます\n皆さまに支えられて この日を迎えることができました\nささやかな席ですが 楽しいひとときをお過ごしください' },
      { h: '短い', text: '本日はご出席いただき 誠にありがとうございます\nどうぞごゆっくりお過ごしください' },
      { h: '1.5 次会・会費制', text: '本日はお越しいただき ありがとうございます\n堅苦しい式次第はありません\nおいしい料理とおしゃべりを ゆっくりお楽しみください' },
    ],
    points: ['句読点は使わず、空白と改行で区切る。', '重ね言葉・忌み言葉を避ける。', '最後に新郎新婦の名前を入れる（自動で入ります）。', '縦書きにすると和風の席次表になる。'],
    steps: ['「印刷・デザイン」で「席次表」を選ぶ', '「あいさつ文の例から選ぶ」で文例を選び、言葉を直す', '縦書き・横書きを選ぶ', 'プレビューで確かめて印刷する'],
    faq: [
      { q: 'あいさつ文は誰の名前で出しますか？', a: '新郎新婦の連名が一般的です。両家の親の名前で出すこともあります。' },
      { q: 'あいさつ文の例は自由に使えますか？', a: '自由に使い、言葉を変えてください。' },
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'profile',
    path: 'profile/',
    name: '席次表のプロフィール欄',
    title: `席次表のプロフィール欄の書き方と例 | ${SITE_NAME}`,
    description: '席次表の裏表紙に入れる新郎新婦のプロフィール欄の書き方と例（生まれ・趣味・仕事・ひとこと）。A3・A4 二つ折りの席次表に自動で入れて印刷できます。',
    h1: '席次表のプロフィール欄を作る',
    lead: '席次表のプロフィールは、ゲストが待ち時間に読む人気のページ。初めて会うゲスト同士の話のきっかけにもなります。',
    tab: 'print',
    mode: 'sekiji',
    sections: [
      {
        h: 'プロフィールに入れる項目',
        body: [
          '生まれた日・出身地・趣味・仕事・好きな食べもの・相手の好きなところ・ひとことなどを、1 人 4〜6 行くらいにまとめると読みやすいです。',
          'Sekiji では、二つ折りの席次表の裏表紙（外側の左半分）に新郎・新婦のプロフィールを並べます。空欄にすると手書き用の欄になります。',
        ],
      },
    ],
    samples: [
      { h: '新郎の例', text: '生まれ: 1995 年 4 月 3 日\n趣味: 山歩き・コーヒー\n仕事: 設計の仕事をしています\nひとこと: 笑顔の絶えない家庭にします' },
      { h: '新婦の例', text: '生まれ: 1996 年 9 月 21 日\n趣味: 料理・旅行\n仕事: 広告の仕事をしています\nひとこと: これからもよろしくお願いします' },
    ],
    points: ['項目は新郎新婦でそろえると比べて読める。', '住所など個人が特定できる情報は書かない。', '長くなるときは文字の大きさで調整する。', 'ふたりの Q&A 形式にするのも人気。'],
    steps: ['「印刷・デザイン」で「席次表」と二つ折りの紙を選ぶ', '「プロフィール欄（裏表紙）」に印を付ける', '新郎・新婦のプロフィールを入れる', 'プレビューで確かめて印刷する'],
    faq: [
      { q: 'プロフィールは必ず入れるものですか？', a: '入れなくてもかまいません。外すと裏表紙は空白になります。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
      FREE_FAQ,
    ],
    priority: '0.5',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。上座・下座や肩書きの書き方は一般的な一例で、正確性を保証するものではありません。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した名前・肩書き・アレルギーなどはサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 席次表・座席表の作成と印刷">`,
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
      name: `${p.id === 'top' ? 'Sekiji（席次表・座席表の作成と印刷）' : p.name}の使い方`,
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
  ${t.note ? `<p class="table-note">${esc(t.note)}</p>` : ''}
</section>`;
}

/** 説明・表・例・ポイント・違い・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const samples = p.samples.length
    ? `<section class="seo-block" aria-labelledby="samples-h">
  <h2 id="samples-h">例</h2>
  <div class="samples">${p.samples.map((s) => `<figure class="sample"><figcaption>${esc(s.h)}</figcaption><p class="sample-text">${esc(s.text).replace(/\n/g, '<br>')}</p></figure>`).join('')}</div>
</section>`
    : '';
  const points = p.points.map((m) => `<li>${esc(m)}</li>`).join('');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '席次表・座席表の作成と印刷（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${p.table ? tableHtml(p.table) : ''}
${samples}
<section class="seo-block" aria-labelledby="point-h">
  <h2 id="point-h">ポイント</h2>
  <ul class="points">${points}</ul>
  <p class="diff-note"><strong>会場・地域による違い:</strong> ${esc(DIFF_NOTE)}</p>
</section>
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力内容の扱い</h2>
  <p>招待客リスト・席の配置・印刷物の作成はすべてお使いの端末の中で行います。入力した名前・肩書き・アレルギーなどは端末のブラウザ（localStorage）にだけ保存し、運営者を含む第三者には送信しません。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">席次表・座席表のページ</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(`<footer class="site-footer">
  <p class="foot-disclaimer">上座・下座や肩書きの書き方は一般的な一例です。会場・地域・家や会社の慣習によって違うことがあります。</p>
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
  const attrs = [`data-page="${p.id}"`, `data-tab="${p.tab}"`, p.mode ? `data-mode="${esc(p.mode)}"` : '', p.kind ? `data-kind="${esc(p.kind)}"` : ''].filter(Boolean).join(' ');
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, attrs);
}
