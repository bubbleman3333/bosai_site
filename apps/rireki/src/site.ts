/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { hayamiRow } from './core/gakureki.ts';
import { eraRows } from './core/wareki.ts';
import { EXAMPLES, KIND_LABEL, SITUATION_LABEL, type ExampleKind, type Situation } from './data/examples.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Rireki';
export const APP_NAME_JA = 'りれき';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/rireki/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Rireki';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[]; list?: string[] };
export type QuickTable = { caption: string; head: string[]; rows: string[][]; note?: string };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初の画面（tab=resume|cv|hayami|examples&k=…&s=…&f=jis|mhlw&sec=…。? なし） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  /** 本文に文例を載せる */
  examples?: { kind: ExampleKind; tag?: Situation };
  priority: string;
};

// ---- よく出る質問 ----
const FAQ_FREE: Faq = { q: '無料ですか？ 登録は必要ですか？', a: '無料で、会員登録・ログイン・メールアドレスの入力もいりません。ページを開いたらすぐに書き始められます。作った履歴書に広告や透かしが入ることもありません。' };
const FAQ_DATA: Faq = {
  q: '入力した個人情報は外部に送信されませんか？',
  a: '氏名・住所・写真などの入力内容は、この端末のブラウザ（localStorage）にだけ保存し、外部には一切送信しません。運営者のサーバーにも残りません。共有用の URL も作りません。写真の切り抜きや PDF の作成も、すべてブラウザの中で行います。',
};
const FAQ_SHARED_PC: Faq = {
  q: '学校や図書館・ネットカフェの共用パソコンで使っても大丈夫ですか？',
  a: '使えますが、使い終わったら必ず「この端末から消去」を押してください。下書き・写真・設定がこの端末からすべて消えます。印刷や PDF の保存のあとに、ダウンロードフォルダーに残ったファイルも削除してください。プライベートブラウズ（シークレットウィンドウ）で使うと、ウィンドウを閉じたときにデータが消えます。',
};
const FAQ_PDF: Faq = {
  q: 'PDF にできますか？',
  a: '「印刷・PDF」を押し、印刷の画面で送信先を「PDF に保存」にすると PDF になります。用紙のサイズ（A4・B5）は自動で選ばれます。余白は「なし」（またはデフォルト）、「ヘッダーとフッター」はオフにすると、ずれずに 1 枚ずつ収まります。iPhone は共有メニューの「プリント」から、2 本の指でプレビューを広げると PDF にできます。',
};
const FAQ_ERA: Faq = { q: '西暦と和暦のどちらで書けばいいですか？', a: 'どちらでもかまいませんが、1 枚の中ではどちらかにそろえます。応募先が西暦の会社（外資系・IT など）なら西暦、迷ったら和暦が無難です。このツールは表示を切り替えるだけで全部の年がそろい、文の中に混ざった年は「チェック」で知らせます。' };
const FAQ_HAND: Faq = { q: '手書きでないとだめですか？', a: '最近はパソコンで作った履歴書を受け付ける会社がほとんどです。求人に「手書き」と指定がある場合だけ手書きにしましょう。手書きにするときも、このツールで下書きをして、印刷した見本を写すと書き損じが減ります。' };
const FAQ_DRAFTS: Faq = { q: '応募先ごとに書き分けられますか？', a: '「下書き」で複製すると、同じ内容のコピーができます。志望動機や本人希望だけを書き換えて、応募先の名前をつけて保存できます（最大 20 件）。JSON ファイルにバックアップして、別のパソコンに移すこともできます。' };

const BASE_FAQ = [FAQ_FREE, FAQ_DATA, FAQ_SHARED_PC];

// ---- 早見表 ----
export function hayamiTable(from = 1960, to = 2010): QuickTable {
  const rows: string[][] = [];
  for (let y = from; y <= to; y++) {
    const r = hayamiRow(y);
    rows.push([r.birth, r.hayau, r.elemIn, r.juniorOut, r.highOut, r.univOut]);
  }
  return {
    caption: `生まれ年別の入学・卒業の年月（${from}〜${to} 年生まれ）`,
    head: ['生まれ', '同じ学年の早生まれ', '小学校入学', '中学校卒業', '高校卒業', '大学卒業（4 年）'],
    rows,
    note: '1 月 1 日〜4 月 1 日生まれ（早生まれ）は、前の年の 4 月 2 日以降に生まれた人と同じ学年です。浪人・留年・留学・休学があればその年数だけ後ろにずれます。上のツールで生年月日を入れると、自分の年月を正確に出せます。',
  };
}

function eraTable(): QuickTable {
  const rows = eraRows(1985, 2030).map((r) => [`${r.y}年`, r.w]);
  return { caption: '西暦と和暦の対応（1985〜2030 年）', head: ['西暦', '和暦'], rows, note: '平成元年は 1989 年 1 月 8 日から、令和元年は 2019 年 5 月 1 日から。1989 年 1 月 1〜7 日は昭和 64 年、2019 年 1〜4 月は平成 31 年です。' };
}

const FORMAT_TABLE: QuickTable = {
  caption: '2 つの様式のちがい',
  head: ['欄', 'JIS 規格の様式（従来型）', '厚生労働省の様式例'],
  rows: [
    ['性別', '男・女（記入）', '任意（書かなくてよい）'],
    ['通勤時間', 'あり', 'なし'],
    ['扶養家族数（配偶者を除く）', 'あり', 'なし'],
    ['配偶者・配偶者の扶養義務', 'あり', 'なし'],
    ['志望の動機・特技・アピールポイントなど', 'あり（右に通勤時間などの欄）', 'あり（横幅いっぱい）'],
    ['本人希望記入欄', 'あり', 'あり'],
    ['写真', '縦 36〜40mm × 横 24〜30mm', '縦 36〜40mm × 横 24〜30mm'],
  ],
  note: '用紙はどちらも A4（または B5）で 2 枚。このツールの写真の枠は、縦 40mm × 横 30mm です。',
};

const PHOTO_TABLE: QuickTable = {
  caption: '履歴書の写真の目安',
  head: ['項目', '目安'],
  rows: [
    ['大きさ', '縦 4cm × 横 3cm（縦 36〜40mm × 横 24〜30mm の枠が多い）'],
    ['撮った時期', '3 か月以内'],
    ['顔の大きさ', '頭のてっぺんからあごまでが縦の 6〜7 割ほど'],
    ['服装', '応募先に合わせる（迷ったらスーツ・襟のある服）'],
    ['背景', '無地（白・水色・グレー）'],
    ['データの形式', 'JPEG。応募フォームの容量の上限があれば小さくする'],
    ['紙の写真の裏', '氏名を書いておく（はがれたときのため）'],
  ],
};

const PAPER_TABLE: QuickTable = {
  caption: '用紙の大きさ（実寸）',
  head: ['用紙', '大きさ', 'よく使う場面'],
  rows: [
    ['A4', '210mm × 297mm', '一般的。PDF で送るときや、職務経歴書と合わせるとき'],
    ['B5', '182mm × 257mm', 'アルバイト・パートの市販の履歴書に多い'],
    ['A3 二つ折り', 'A4 を 2 枚並べた大きさ', '市販の履歴書。家で印刷するときは A4 を 2 枚に分けてよい'],
  ],
};

const CV_TABLE: QuickTable = {
  caption: '職務経歴書の 3 つの書き方',
  head: ['形式', '並べ方', '向いている人'],
  rows: [
    ['逆編年体', '新しい職歴から古い順', '直近の仕事をいちばん伝えたい人（いちばん多い形式）'],
    ['編年体', '古い職歴から新しい順', '経験の積み重ねを順に見せたい人・職歴が少ない人'],
    ['キャリア式', '職種・分野ごとにまとめる', '転職が多い人・複数の職種を経験した人・専門職'],
  ],
};

const LICENSE_TABLE: QuickTable = {
  caption: '免許・資格の正式な書き方の例',
  head: ['ふだんの呼び方', '履歴書での書き方'],
  rows: [
    ['普通免許', '普通自動車第一種運転免許 取得（AT 限定のときは「（AT 限定）」）'],
    ['英検 2 級', '実用英語技能検定 2 級 合格'],
    ['TOEIC 700 点', 'TOEIC Listening & Reading Test 700 点 取得'],
    ['簿記 2 級', '日商簿記検定試験 2 級 合格'],
    ['漢検 2 級', '日本漢字能力検定 2 級 合格'],
    ['ヘルパー 2 級', '訪問介護員 2 級養成研修課程 修了（今の初任者研修にあたる）'],
    ['初任者研修', '介護職員初任者研修 修了'],
    ['宅建', '宅地建物取引士資格試験 合格（登録して宅地建物取引士証の交付を受けたら「登録」）'],
    ['MOS', 'Microsoft Office Specialist Excel 365 合格'],
  ],
  note: '取った順（古い順）に、年月とあわせて書きます。勉強中のものは「【資格名】取得に向けて勉強中」と書いてもかまいません。',
};

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: '履歴書・職務経歴書の作成',
  title: '履歴書 作成 無料｜テンプレート・PDF・職務経歴書もブラウザだけで｜Rireki',
  description:
    '履歴書と職務経歴書を無料で作成。JIS 規格と厚生労働省の様式例（性別欄は任意）、A4・B5、写真の切り抜き、学歴の早見表（早生まれ・浪人対応）、志望動機・自己PRの文例、間違いチェック、印刷・PDF 保存。個人情報は外部に送信しません。登録不要。',
  h1: '履歴書・職務経歴書を、ブラウザだけで作成',
  lead: '入力しながら実寸のプレビューを確かめて、そのまま印刷・PDF に。氏名・住所・写真はこの端末の外に出ません。',
  init: '',
  sections: [
    {
      h: 'Rireki でできること',
      body: [
        '履歴書は、JIS 規格の様式例をもとにした従来型と、厚生労働省の履歴書様式例（性別欄は任意・通勤時間や扶養家族の欄なし）の 2 つから選べます。用紙は A4・B5。写真は画像を選んで、縦 4cm × 横 3cm の比率に切り抜けます。',
        '生年月日を入れると、小学校の入学から大学の卒業までの年月を計算して学歴欄に入れられます。早生まれ（1 月 1 日〜4 月 1 日生まれ）、浪人・留年・留学の年数にも対応し、和暦と西暦はワンタッチで切り替えられます。',
        '職務経歴書は、逆編年体・編年体・キャリア式の 3 つの形式から選べます。職務要約・職務経歴・活かせるスキル・自己 PR の欄ごとに書き方のヒントがあります。',
        '志望動機・自己 PR・本人希望欄の文例（職種・状況別、すべてオリジナル）と、「〃」の使用・西暦と和暦の混在・空欄・欄からのあふれ・(株) の省略などのチェックつき。印刷・PDF、下書きの複数保存、JSON のバックアップもできます。',
      ],
    },
    {
      h: '個人情報の扱い（外部に送信しません）',
      body: [
        '入力した内容・写真は、この端末のブラウザの中だけに保存します。サーバーへの送信、共有 URL の作成、アクセス解析への記録は一切ありません。写真の切り抜きも、PDF の作成も、ブラウザの中で行います。',
        '学校・図書館・職場などの共用パソコンで使ったときは、最後に「この端末から消去」を押してください。下書き・写真・設定がすべて消えます。',
      ],
    },
  ],
  steps: ['様式（JIS・厚生労働省）と用紙（A4・B5）を選ぶ', '基本情報・写真・学歴（早見表から自動入力）・職歴・資格・志望動機を入力する', '「チェック」で間違いを直し、「印刷・PDF」で出力する'],
  faq: [FAQ_PDF, FAQ_ERA, FAQ_HAND, FAQ_DRAFTS, ...BASE_FAQ],
  tables: [FORMAT_TABLE],
  priority: '1.0',
};

type L = Omit<Page, 'priority' | 'tables'> & { tables?: QuickTable[]; priority?: string };
const land = (p: L): Page => ({ tables: [], priority: '0.8', ...p });

export const LANDINGS: Page[] = [
  land({
    id: 'rirekisho',
    path: 'rirekisho/',
    name: '履歴書の書き方と作成',
    title: '履歴書の書き方と作成テンプレート（無料・印刷・PDF）｜Rireki',
    description: '履歴書の書き方を欄ごとに解説し、そのまま無料で作成。日付・氏名・住所・学歴・職歴・免許資格・志望動機・本人希望欄の書き方、よくある間違いのチェック、A4・B5 の印刷と PDF 保存。個人情報は送信しません。',
    h1: '履歴書の書き方と作成',
    lead: '欄ごとの書き方を確かめながら、その場で履歴書を作れます。入力した内容は外部に送信しません。',
    init: 'tab=resume',
    sections: [
      {
        h: '欄ごとの書き方',
        body: ['上から順に、次のポイントを押さえれば大丈夫です。'],
        list: [
          '日付（○年○月○日現在）: 提出する日。郵送なら投函する日、持参なら持っていく日、メールなら送る日。',
          '氏名・ふりがな: 戸籍のとおりの字で。欄の見出しが「ふりがな」ならひらがな、「フリガナ」ならカタカナ。',
          '現住所: 都道府県から書き、番地は「1-2-3」でもかまいませんが、建物名・部屋番号は省略しない。',
          '学歴: 中学校卒業から書くのが一般的。学校名は「高校」と略さず「高等学校」、「〃」「同上」は使わない。',
          '職歴: 会社名は「株式会社」まで正式に。今も働いていれば最後に「現在に至る」、最後の行の右に「以上」。',
          '免許・資格: 取った順に、正式な名前で。ないときは「特になし」。',
          '志望動機など: 応募先でなければならない理由を、自分の経験と結びつけて 200〜300 字ほどで。',
          '本人希望記入欄: 特になければ「貴社の規定に従います。」。職種・勤務地・勤務時間など譲れない条件だけを書く。',
        ],
      },
      {
        h: 'よくある間違い',
        body: [
          '学校名や会社名の「〃」「同上」、西暦と和暦の混在、(株) などの省略、「以上」の書き忘れ、空欄、欄からあふれた文字、記入日の古いままの提出がよくある間違いです。このツールの「チェック」でまとめて確かめられます。',
        ],
      },
    ],
    steps: ['様式と用紙を選ぶ', '欄ごとのヒントを見ながら入力する', 'チェックして印刷・PDF にする'],
    faq: [
      { q: '学歴はどこから書けばいいですか？', a: '中学校の卒業から書くのが一般的です（義務教育の卒業）。職歴が少なく欄が余る場合は、小学校の卒業や中学校の入学から書いてもかまいません。高校からは入学と卒業の両方を書きます。' },
      { q: '「以上」はどこに書きますか？', a: '職歴の最後の行の、次の行の右端に「以上」と書きます。職歴がない場合は「職歴」の下に「なし」と書き、その下の右端に「以上」と書きます。このツールでは自動で入ります。' },
      FAQ_ERA,
      FAQ_PDF,
      ...BASE_FAQ,
    ],
    tables: [PAPER_TABLE],
  }),
  land({
    id: 'shokumu-keirekisho',
    path: 'shokumu-keirekisho/',
    name: '職務経歴書の書き方とテンプレート',
    title: '職務経歴書の書き方とテンプレート（逆編年体・編年体・キャリア式）無料作成｜Rireki',
    description: '職務経歴書を無料で作成。逆編年体・編年体・キャリア式の 3 つの形式、職務要約・職務経歴・活かせるスキル・自己PR の書き方のヒントつき。A4 で印刷・PDF 保存。入力内容は外部に送信しません。',
    h1: '職務経歴書の書き方と作成',
    lead: '形式を選び、会社ごとの仕事内容と実績を入れるだけで、A4 の職務経歴書ができます。',
    init: 'tab=cv',
    sections: [
      {
        h: '職務経歴書に書くこと',
        body: ['履歴書が「経歴の一覧」なら、職務経歴書は「何ができる人か」を伝える書類です。A4 で 1〜2 枚にまとめるのが目安です。'],
        list: [
          '職務要約: これまでの仕事を 3〜5 行で。何年・どんな会社で・何を担当し・何が得意か。',
          '職務経歴: 会社ごとに在籍期間・事業内容・従業員数・雇用形態、担当した業務、実績（数字は事実のまま）。',
          '活かせる経験・知識・スキル: 応募先の仕事に関係するものを優先して、具体的に（ソフトの名前・できる作業の範囲）。',
          '資格: 履歴書と同じく正式な名前で。',
          '自己 PR: 強みと、それを示すエピソード、入社後の生かし方。',
        ],
      },
      {
        h: '実績の書き方（盛らない）',
        body: [
          '実績は「何をした結果、どうなったか」を数字で書くと伝わりますが、数字は必ず事実の範囲で書きます。面接では「どうやって達成したか」を詳しく聞かれるので、説明できないことは書かないのがいちばんの対策です。チームの成果は、その中での自分の役割を書きます。',
        ],
      },
    ],
    steps: ['形式（逆編年体・編年体・キャリア式）を選ぶ', '職務要約と会社ごとの職務経歴を入力する', 'スキル・資格・自己 PR を書いて、A4 で印刷・PDF にする'],
    faq: [
      { q: '職務経歴書は何枚がいいですか？', a: 'A4 で 1〜2 枚が目安です。経歴が長い人でも 3 枚までにまとめます。応募先の仕事に関係の薄い経歴は短くし、関係の深い経歴を詳しく書きます。' },
      { q: 'アルバイトの経験も書いていいですか？', a: '正社員の経験がない人や、応募先の仕事に関係するアルバイトの経験は書いてかまいません。雇用形態の欄に「アルバイト」と書きます。' },
      { q: '履歴書と同じことを書いてもいいですか？', a: '会社名や期間は同じになりますが、職務経歴書では「何をしたか・何ができるか」を詳しく書きます。自己 PR は、履歴書より具体的なエピソードを入れて書き分けると読みやすくなります。' },
      FAQ_PDF,
      ...BASE_FAQ,
    ],
    tables: [CV_TABLE],
  }),
  land({
    id: 'gakureki-hayamihyou',
    path: 'gakureki-hayamihyou/',
    name: '学歴の早見表（入学・卒業年の自動計算）',
    title: '履歴書の学歴 早見表｜生年月日から入学・卒業年を自動計算（早生まれ・浪人・和暦対応）｜Rireki',
    description: '生年月日を入れるだけで、小学校・中学校・高校・大学・専門学校・短大・大学院の入学・卒業の年月を和暦と西暦で自動計算。早生まれ・浪人・留年・留学に対応。そのまま履歴書の学歴欄に入れられます。',
    h1: '学歴の早見表（入学・卒業年を自動計算）',
    lead: '生年月日と進路を入れると、入学・卒業の年月を和暦・西暦で出します。早生まれ・浪人・留年も調整できます。',
    init: 'tab=hayami',
    sections: [
      {
        h: '計算のしかた',
        body: [
          '日本の学年は、4 月 2 日生まれから翌年の 4 月 1 日生まれまでが 1 つの学年です。小学校には、満 6 歳になった翌日以降の最初の 4 月に入学します。そのため 1 月 1 日〜4 月 1 日生まれ（早生まれ）の人は、前の年に生まれた人と同じ学年になります。4 月 1 日生まれも早生まれです。',
          '入学は 4 月、卒業は 3 月として計算します。浪人した年数は高校卒業から大学などの入学までに、留年・休学・留学の年数はその学校の卒業までに足します。9 月入学や、飛び級・編入などは、出た年月を手で直してください。',
        ],
      },
    ],
    steps: ['生年月日を入れる', '最終学歴・浪人・留年の年数を選ぶ', '「学歴欄に入れる」を押し、学校名の【　】を書き換える'],
    faq: [
      { q: '早生まれの場合はどうなりますか？', a: '1 月 1 日〜4 月 1 日生まれの人は、前の年の 4 月 2 日以降に生まれた人と同じ学年です。たとえば 2001 年 3 月生まれの人は、2000 年 5 月生まれの人と同じく 2007 年 4 月に小学校に入学します。このツールは生年月日から自動で判定します。' },
      { q: '浪人・留年した場合は？', a: '「浪人」の年数を入れると大学・専門学校・短大の入学と卒業が、「留年・休学・留学」の年数を入れるとその学校の卒業が、その年数だけ後ろにずれます。' },
      { q: '和暦で書くときの元年は？', a: '平成元年は 1989 年（1 月 8 日から）、令和元年は 2019 年（5 月 1 日から）です。2019 年 3 月の卒業は「平成 31 年 3 月」、2019 年 4 月の入学は「平成 31 年 4 月」です。' },
      ...BASE_FAQ,
    ],
    tables: [hayamiTable(), eraTable()],
  }),
  land({
    id: 'shiboudouki',
    path: 'shiboudouki/',
    name: '志望動機の例文（職種・状況別）',
    title: '履歴書の志望動機 例文集（事務・営業・販売・介護・IT・新卒・パート）と書き方｜Rireki',
    description: '履歴書の志望動機の例文を職種・状況別に掲載（すべてオリジナル）。事務・営業・販売・飲食・介護・IT・保育・医療事務・新卒・第二新卒・パート・ブランクあり。書き方のポイントつき。履歴書にそのまま入れて編集できます。',
    h1: '志望動機の例文と書き方',
    lead: '職種・状況別の例文を、自分の経験に置き換えて使えます。【　】の部分を自分の言葉にしてください。',
    init: 'tab=examples&k=motivation',
    sections: [
      {
        h: '志望動機の組み立て方',
        body: ['次の 3 つを、200〜300 字ほどでつなげると読みやすくなります。'],
        list: ['なぜその仕事か（自分の経験・きっかけ）', 'なぜその会社・お店か（調べて分かった具体的なこと 1 つ）', '入社後にどう生かすか・何をしたいか'],
      },
      {
        h: '例文の使い方（誇張しない）',
        body: [
          '例文はそのまま使わず、【　】の部分を自分の事実に置き換え、言い回しも自分の言葉に直してください。経験していないことや、事実より大きな数字を書くのはやめましょう。面接で必ず詳しく聞かれます。【　】が残ったままだと、「チェック」で知らせます。',
        ],
      },
    ],
    steps: ['職種・状況の近い例文を選ぶ', '「志望動機に入れる」を押す', '【　】を自分の事実に置き換え、言い回しを自分の言葉に直す'],
    faq: [
      { q: '志望動機は何文字くらいがいいですか？', a: '履歴書の欄の大きさにもよりますが、200〜300 字ほどが目安です。厚生労働省の様式例ならおよそ 500 字、JIS の様式なら 300 字ほどまで収まります。欄からあふれる場合は「チェック」で知らせます。' },
      { q: '「御社」と「貴社」はどちらを使いますか？', a: '書類（履歴書・メール）では「貴社」、面接など話すときは「御社」を使います。お店なら「貴店」、病院なら「貴院」、保育園などなら「貴園」、学校法人なら「貴校」にします。' },
      { q: '例文をそのまま使ってもいいですか？', a: 'おすすめしません。採用の担当者は多くの履歴書を読むので、どこにでもある文はすぐに分かります。【　】を埋めるだけでなく、自分の経験の具体的な場面を 1 つ入れてください。' },
      ...BASE_FAQ,
    ],
    examples: { kind: 'motivation' },
  }),
  land({
    id: 'jiko-pr',
    path: 'jiko-pr/',
    name: '自己PRの例文（強み別）',
    title: '自己PR 例文集（新卒・転職・アルバイト・パート・ブランクあり）と書き方｜Rireki',
    description: '履歴書・職務経歴書の自己PRの例文を強み別に掲載（すべてオリジナル）。続ける力・営業の実績・調整力・正確さ・接客・学ぶ姿勢・段取り・改善・傾聴・主体性。誇張しない書き方のポイントつき。',
    h1: '自己 PR の例文と書き方',
    lead: '強みをエピソードで示す例文です。数字や出来事は、必ず自分の事実に置き換えてください。',
    init: 'tab=examples&k=pr',
    sections: [
      {
        h: '自己 PR の組み立て方',
        body: ['「強み → それを示すエピソード → 仕事での生かし方」の順に書きます。'],
        list: ['強みは 1 つにしぼる（たくさん並べると印象に残らない）', 'エピソードは「状況・自分がしたこと・結果」を具体的に', '結果の数字は事実のまま。チームの成果なら自分の役割を書く', '最後に、応募先の仕事でどう生かすかを 1 文で'],
      },
    ],
    steps: ['強みの近い例文を選ぶ', '「志望動機の欄に入れる」または「職務経歴書の自己 PR に入れる」を押す', '【　】を自分の事実に置き換える'],
    faq: [
      { q: '履歴書に自己 PR の欄がありません。', a: '厚生労働省の様式例・JIS の様式では、「志望の動機、特技、好きな学科、アピールポイントなど」の欄に、志望動機と合わせて書きます。詳しい自己 PR は職務経歴書に書きます。' },
      { q: '強みが見つかりません。', a: '仕事・アルバイト・学校・家事や育児・地域の活動で「頼まれたこと」「続けていること」「工夫したこと」を書き出すと見つかります。大きな成果でなくてもかまいません。' },
      ...BASE_FAQ,
    ],
    examples: { kind: 'pr' },
  }),
  land({
    id: 'honnin-kibou',
    path: 'honnin-kibou/',
    name: '本人希望記入欄の書き方と例文',
    title: '履歴書の本人希望記入欄の書き方と例文（特になし・勤務地・勤務時間・在職中）｜Rireki',
    description: '履歴書の本人希望記入欄の書き方と例文。特に希望がないときの「貴社の規定に従います」、職種・勤務地・勤務時間・扶養の範囲・在職中の連絡時間・入社可能日の書き方。給与の希望の扱いも解説。',
    h1: '本人希望記入欄の書き方',
    lead: '空欄にせず、譲れない条件だけを短く書きます。状況別の例文を履歴書にそのまま入れられます。',
    init: 'tab=examples&k=wish',
    sections: [
      {
        h: '書くこと・書かないこと',
        body: ['本人希望記入欄は、「これだけは」という条件を伝える欄です。希望を並べすぎると、条件の合わない人と受け取られることがあります。'],
        list: [
          '特に希望がない: 「貴社の規定に従います。」',
          '複数の職種・勤務地の募集: 応募する職種・勤務地を必ず書く',
          'アルバイト・パート: 働ける曜日・時間帯、扶養の範囲など',
          '在職中: 連絡のつく時間帯、入社できる時期',
          '給与: 面接で相談するのが一般的。書くなら理由と合わせて簡潔に',
        ],
      },
    ],
    steps: ['状況の近い例文を選ぶ', '「本人希望に入れる」を押す', '【　】を自分の条件に置き換える'],
    faq: [
      { q: '本人希望記入欄は空欄でもいいですか？', a: '空欄は「書き忘れ」と思われることがあるので、特に希望がなければ「貴社の規定に従います。」と書きます。' },
      { q: '給与の希望は書いてもいいですか？', a: '書いてもかまいませんが、条件だけを並べると印象がよくないことがあります。求人に「希望給与を記入」とある場合や、前職の給与を伝える必要がある場合に、簡潔に書きます。' },
      ...BASE_FAQ,
    ],
    examples: { kind: 'wish' },
  }),
  land({
    id: 'arubaito',
    path: 'arubaito/',
    name: 'アルバイト・パートの履歴書',
    title: 'アルバイト・パートの履歴書の書き方（高校生・大学生・主婦）無料作成・B5 印刷｜Rireki',
    description: 'アルバイト・パートの履歴書を無料で作成。学歴・職歴の書き方、シフトの希望（本人希望欄）、志望動機の例文、B5・A4 の印刷とコンビニ印刷用の PDF。高校生・大学生・主婦（主夫）・ブランクありの例文つき。',
    h1: 'アルバイト・パートの履歴書',
    lead: 'アルバイト・パートの履歴書は、通える時間・曜日がいちばん大事です。B5 の印刷にも対応しています。',
    init: 'tab=resume&p=B5',
    sections: [
      {
        h: 'アルバイト・パートの履歴書のポイント',
        body: ['正社員の応募ほど長い文はいりません。読みやすく、空欄を作らないことを心がけます。'],
        list: [
          '学歴: 中学校卒業から。在学中なら最後の行を「【　】高等学校 在学中」「【　】大学【　】学部 在学中（2028 年 3 月 卒業見込み）」に',
          '職歴: アルバイトの経験も書いてよい（「株式会社【　】【　】店 アルバイトとして勤務」）。なければ「なし」',
          '志望動機: お店を知ったきっかけと、通える・続けられる理由を 2〜3 文で',
          '本人希望記入欄: 働ける曜日・時間帯・週の日数、試験期間など入れない時期',
          '写真: スーパーやコンビニの証明写真機・スマホで撮った写真でよい（縦 4cm × 横 3cm に切り抜けます）',
        ],
      },
      {
        h: '家にプリンターがないとき',
        body: ['PDF にして、コンビニのマルチコピー機のネットプリントなどで印刷できます。ネットプリントは外部のサービスに PDF を登録することになるので、使い終わったら登録したファイルを削除しましょう。'],
      },
    ],
    steps: ['用紙（B5・A4）と様式を選ぶ', '学歴・職歴（アルバイト経験）と、働ける曜日・時間を入力する', '印刷するか、PDF にしてコンビニで印刷する'],
    faq: [
      { q: '高校生のアルバイトの履歴書で気をつけることは？', a: '学歴は中学校卒業と高校入学、最後の行に「在学中」と書きます。保護者の同意が必要なお店も多いので、本人希望記入欄や面接で確認しましょう。連絡先は自分の携帯電話でかまいません。' },
      { q: '主婦（主夫）のパートで、職歴にブランクがあります。', a: '職歴は以前の勤め先をそのまま書き、ブランクの説明は志望動機に 1 文（「子育てが一段落し、平日の日中に働けるようになったため」など）で十分です。' },
      ...BASE_FAQ,
    ],
    examples: { kind: 'motivation', tag: 'arubaito' },
  }),
  land({
    id: 'tenshoku',
    path: 'tenshoku/',
    name: '転職の履歴書と職務経歴書',
    title: '転職の履歴書・職務経歴書の書き方（職歴・退職理由・在職中）無料作成｜Rireki',
    description: '転職用の履歴書と職務経歴書を無料で作成。職歴の書き方（入社・退職・現在に至る）、退職理由の書き方、在職中の本人希望欄、志望動機・自己PRの例文。応募先ごとに下書きを複製して書き分けられます。',
    h1: '転職の履歴書と職務経歴書',
    lead: '履歴書と職務経歴書を 1 つの下書きでまとめて作れます。応募先ごとに複製して書き分けられます。',
    init: 'tab=resume&s=tenshoku',
    sections: [
      {
        h: '転職の履歴書のポイント',
        body: [],
        list: [
          '職歴は会社ごとに入社と退職の 2 行。部署・担当を短く添えてもよい',
          '退職理由は「一身上の都合により退職」、会社の都合なら「会社都合により退職」、契約期間の満了なら「契約期間満了により退職」',
          '在職中なら最後の行に「現在に至る」。本人希望記入欄に連絡のつく時間と入社できる時期',
          '詳しい仕事内容・実績は職務経歴書に書き、履歴書は簡潔に',
        ],
      },
    ],
    steps: ['履歴書の職歴を会社ごとに入れる', '職務経歴書に仕事内容・実績・スキルを書く', '応募先ごとに下書きを複製して、志望動機を書き分ける'],
    faq: [
      { q: '転職回数が多く、職歴欄に収まりません。', a: '学歴を中学校卒業からにして行を空けるか、短い期間の職歴を 1 行（「株式会社【　】 入社・同年【　】月 退職」）にまとめます。省略はせず、詳しくは職務経歴書に書きます。このツールは収まらないときに「チェック」で知らせます。' },
      { q: '派遣社員の職歴はどう書きますか？', a: '「【派遣会社名】に派遣社員として登録」「株式会社【派遣先】に派遣（【業務内容】）」「派遣期間満了により退職」のように、派遣元と派遣先がわかるように書きます。' },
      FAQ_DRAFTS,
      ...BASE_FAQ,
    ],
    examples: { kind: 'motivation', tag: 'tenshoku' },
  }),
  land({
    id: 'shinsotsu',
    path: 'shinsotsu/',
    name: '新卒・就活の履歴書',
    title: '新卒・就活の履歴書の書き方（卒業見込み・学歴・自己PR）無料作成｜Rireki',
    description: '新卒の就職活動の履歴書を無料で作成。「卒業見込み」の書き方、学歴の早見表、職歴なしの書き方、ゼミ・部活・アルバイトを使った志望動機・自己PRの例文。大学指定の様式がない場合に。',
    h1: '新卒・就活の履歴書',
    lead: '学歴は早見表から自動で入り、最後の行は「卒業見込み」に。自己 PR はゼミ・部活・アルバイトの経験から。',
    init: 'tab=hayami&c=univ',
    sections: [
      {
        h: '新卒の履歴書のポイント',
        body: ['大学・専門学校で指定の履歴書がある場合は、そちらを使います。指定がない場合や、Web で提出する場合に使ってください。'],
        list: [
          '学歴は高校の入学から書くことが多い。最後の行は「【　】大学【　】学部【　】学科 卒業見込み」（年月は卒業の予定の年の 3 月）',
          '職歴は「なし」。アルバイトは職歴には書かず、自己 PR などで生かす',
          '自己 PR は、ゼミ・研究・部活・サークル・アルバイトの経験から 1 つ',
          '免許・資格は取った順に。取得予定のものは「【　】取得見込み」',
        ],
      },
    ],
    steps: ['早見表で生年月日を入れ、学歴を自動で入れる', '最後の行を「卒業見込み」にして、学校名を書き換える', '自己 PR・志望動機を書いて PDF にする'],
    faq: [
      { q: '「卒業見込み」はいつから書けますか？', a: '一般に、最終学年（大学なら 4 年生）になってから書きます。年月は卒業の予定の年の 3 月です。' },
      { q: 'アルバイトは職歴に書きますか？', a: '新卒の場合、アルバイトは職歴に書かないのが一般的で、職歴は「なし」とします。アルバイトで身についたことは自己 PR に書きます。' },
      ...BASE_FAQ,
    ],
    examples: { kind: 'pr', tag: 'shinsotsu' },
  }),
  land({
    id: 'pdf',
    path: 'pdf/',
    name: '履歴書を PDF で作成・保存',
    title: '履歴書を PDF で作成・保存する方法（スマホ・パソコン・メール添付）無料｜Rireki',
    description: '履歴書をブラウザだけで PDF に。パソコンは「PDF に保存」、iPhone・Android の手順、ずれない印刷設定（余白・ヘッダー）、メールで送るときのファイル名・パスワードの考え方。個人情報は外部に送信しません。',
    h1: '履歴書を PDF で作成・保存',
    lead: 'A4・B5 の実寸で作るので、PDF にしてもずれません。PDF もこの端末の中だけで作ります。',
    init: 'tab=resume&sec=output',
    sections: [
      {
        h: 'パソコン（Chrome・Edge・Safari・Firefox）',
        body: [],
        list: ['「印刷・PDF」を押す', '送信先（プリンター）を「PDF に保存」（Mac は左下の「PDF」→「PDF として保存」）', '用紙サイズは自動（A4 または B5）。倍率は 100%、余白は「なし」かデフォルト', '「ヘッダーとフッター」をオフにして保存'],
      },
      {
        h: 'スマホ（iPhone・Android）',
        body: [],
        list: ['iPhone: 「印刷・PDF」→ プリントの画面でプレビューを 2 本の指で広げる → 共有ボタンから「ファイルに保存」', 'Android: 「印刷・PDF」→ プリンターを「PDF 形式で保存」→ ダウンロードのボタン'],
      },
      {
        h: 'メールで送るとき',
        body: [
          'ファイル名は「履歴書_氏名_日付.pdf」のように、相手が見て分かる名前にします。応募先からパスワードの指定があればそれに従い、指定がなければ応募フォームやメールの案内どおりに送ります。送ったあと、共用パソコンなら PDF のファイルも削除しましょう。',
        ],
      },
    ],
    steps: ['履歴書を入力して「チェック」で確かめる', '「印刷・PDF」を押し、送信先を「PDF に保存」にする', '余白なし・ヘッダーとフッターなしで保存する'],
    faq: [
      FAQ_PDF,
      { q: '写真も PDF に入りますか？', a: '入ります。写真を貼り付けて切り抜いておけば、写真の枠（縦 4cm × 横 3cm）にそのまま入ります。写真なしで印刷して、紙の写真をあとから貼ることもできます。' },
      { q: 'PDF を作るときに、データがどこかに送られませんか？', a: 'PDF はブラウザの印刷の機能で、この端末の中だけで作ります。Rireki のサーバーにも、ほかのサービスにも送りません。' },
      ...BASE_FAQ,
    ],
  }),
  land({
    id: 'shashin',
    path: 'shashin/',
    name: '履歴書の写真（サイズ・切り抜き・データ）',
    title: '履歴書の写真サイズ（縦4cm×横3cm）と切り抜き・データの貼り方｜Rireki',
    description: '履歴書の写真のサイズ（縦 4cm × 横 3cm）、撮り方・服装・背景、スマホで撮った写真のデータを縦横比 4:3 に切り抜いて履歴書に入れる方法。画像は外部に送信せず、ブラウザの中だけで処理します。',
    h1: '履歴書の写真（縦 4cm × 横 3cm）',
    lead: 'スマホで撮った写真や証明写真のデータを、縦 4cm × 横 3cm の比率に切り抜いて入れられます。画像は外部に送信しません。',
    init: 'tab=resume&sec=photo',
    sections: [
      {
        h: '写真の入れ方',
        body: ['「写真」の欄で画像を選び、枠の中でドラッグして位置を、スライダーで大きさを合わせて「この範囲で決定」を押します。キーボードでは矢印キーで位置、＋・−で大きさを変えられます。切り抜いた写真は、この端末の下書きの中にだけ保存されます。'],
      },
      {
        h: '撮るときのポイント',
        body: ['明るい場所で、正面から、肩まで入るように撮ります。背景は白い壁などの無地にします。スマホのカメラは少し離して撮り、あとで切り抜くと顔がゆがみにくくなります。'],
      },
    ],
    steps: ['写真の欄で画像を選ぶ', 'ドラッグとスライダーで位置と大きさを合わせる', '「この範囲で決定」を押す'],
    faq: [
      { q: 'スマホで撮った写真でもいいですか？', a: '応募先の指定がなければかまいません。明るさ・背景・服装に気をつければ、証明写真機の写真と見た目は大きく変わりません。' },
      { q: '写真を貼らずに印刷して、あとから紙の写真を貼ってもいいですか？', a: 'はい。写真の枠だけが印刷されるので、縦 4cm × 横 3cm の写真を貼ってください。裏に氏名を書いておくと、はがれたときに安心です。' },
      { q: '写真のデータはどこに送られますか？', a: 'どこにも送りません。切り抜きはブラウザの中で行い、下書きと一緒にこの端末にだけ保存します。「この端末から消去」で写真も消えます。' },
      ...BASE_FAQ,
    ],
    tables: [PHOTO_TABLE],
  }),
  land({
    id: 'menkyo-shikaku',
    path: 'menkyo-shikaku/',
    name: '免許・資格欄の書き方',
    title: '履歴書の免許・資格欄の書き方（正式名称の一覧・運転免許・勉強中）｜Rireki',
    description: '履歴書の免許・資格欄の書き方。運転免許・英検・TOEIC・簿記・漢検・介護・宅建・MOS などの正式な書き方の一覧、取得と合格の違い、勉強中・取得見込みの書き方、資格がないときの書き方。',
    h1: '免許・資格欄の書き方',
    lead: '正式な名前で、取った順に書きます。よく使う免許・資格の書き方を一覧にしました。',
    init: 'tab=resume&sec=licenses',
    sections: [
      {
        h: '書き方のきまり',
        body: [],
        list: [
          '取った順（古い順）に、年月と正式な名前で',
          '免許は「取得」、試験に受かるものは「合格」、研修は「修了」',
          '運転免許は、仕事で使わなくても書いてよい（いちばん上に書くことが多い）',
          '応募先の仕事に関係のないものは省いてもよい。欄に収まらないときは関係の深いものを優先',
          '何もないときは「特になし」。勉強中なら「【　】取得に向けて勉強中」',
        ],
      },
    ],
    steps: ['免許・資格の欄に、取った順に入力する', '正式な名前になっているか、一覧で確かめる', '「チェック」で省略や年月の抜けを確かめる'],
    faq: [
      { q: '「取得」と「合格」はどう違いますか？', a: '運転免許のように免許証が交付されるものは「取得」、検定試験のように合格したものは「合格」と書くのが一般的です。TOEIC のようにスコアのものは「○点 取得」とします。' },
      { q: '古いスコアや、低い級は書いたほうがいいですか？', a: '応募先の仕事に関係があれば書いてかまいません。TOEIC は 2 年ほど前までのスコアを書くことが多いです。同じ検定で上の級を持っていれば、上の級だけを書きます。' },
      ...BASE_FAQ,
    ],
    tables: [LICENSE_TABLE],
  }),
  land({
    id: 'kouseiroudoushou-yoshiki',
    path: 'kouseiroudoushou-yoshiki/',
    name: '厚生労働省の履歴書様式例',
    title: '厚生労働省の履歴書様式例で作成（性別欄は任意）と JIS 規格との違い｜Rireki',
    description: '厚生労働省の履歴書様式例（性別欄は任意記載・通勤時間・扶養家族・配偶者の欄なし）に沿った履歴書を無料で作成。JIS 規格の様式との違いを表で比較。A4・B5 で印刷・PDF。',
    h1: '厚生労働省の履歴書様式例',
    lead: '性別の記入は任意。通勤時間・扶養家族・配偶者の欄はありません。JIS 規格の様式との切り替えもワンタッチです。',
    init: 'tab=resume&f=mhlw',
    sections: [
      {
        h: '厚生労働省の様式例とは',
        body: [
          '厚生労働省が 2021 年に公表した、公正な採用選考のための履歴書の様式例です。それまで広く使われていた JIS 規格（JIS Z 8303）の解説に載っていた様式例が 2020 年に削除されたことを受けて作られました。',
          '性別の欄は「記載は任意」で、書かなくてもかまいません。また、通勤時間・扶養家族数・配偶者・配偶者の扶養義務の欄がありません。ハローワークでもこの様式が使われています。',
        ],
      },
      {
        h: 'どちらの様式を使えばいい？',
        body: ['応募先の指定がなければ、どちらでもかまいません。迷ったら厚生労働省の様式例がおすすめです。JIS の様式は、通勤時間や扶養家族を伝えておきたい場合などに使えます。'],
      },
    ],
    steps: ['様式で「厚生労働省」を選ぶ（はじめから選ばれています）', '性別は書きたいときだけ入力する', '入力して印刷・PDF にする'],
    faq: [
      { q: '性別は書かなくてもいいですか？', a: '厚生労働省の様式例では、性別の欄は任意です。書かずに空欄のままでもかまいません。書く場合は、男・女に限らず自分が書きたい内容を書けます。' },
      { q: 'JIS 規格の履歴書はもう使えないのですか？', a: '使えます。規格の解説から様式例が削除されただけで、使ってはいけないわけではありません。市販の履歴書にも JIS の様式のものがあります。' },
      ...BASE_FAQ,
    ],
    tables: [FORMAT_TABLE],
  }),
  land({
    id: 'shokureki',
    path: 'shokureki/',
    name: '職歴の書き方（退職理由・現在に至る・以上）',
    title: '履歴書の職歴の書き方（入社・退職理由・現在に至る・以上・派遣・アルバイト）｜Rireki',
    description: '履歴書の職歴欄の書き方。会社名の正式名称、入社と退職の書き方、退職理由（一身上の都合・会社都合・契約期間満了）、在職中の「現在に至る」、最後の「以上」、派遣・アルバイト・職歴なしの書き方。',
    h1: '職歴の書き方',
    lead: '会社ごとに入社と退職の 2 行。最後の「以上」はこのツールが自動で入れます。',
    init: 'tab=resume&sec=history',
    sections: [
      {
        h: '職歴の書き方の例',
        body: ['「学歴」のあと 1 行空けずに、中央に「職歴」と書き、次の行から古い順に書きます。'],
        list: [
          '株式会社【　】 入社（【　】部 配属）',
          '一身上の都合により退職',
          '株式会社【　】 入社',
          '現在に至る（在職中のとき）',
          '以上（右寄せ・最後の行）',
        ],
      },
      {
        h: '退職理由の書き方',
        body: ['自分の都合で辞めたときは「一身上の都合により退職」、倒産・事業所の閉鎖・人員の整理などは「会社都合により退職」、契約社員・派遣社員の契約の終わりは「契約期間満了により退職」と書きます。詳しい理由は面接で聞かれたときに話します。'],
      },
    ],
    steps: ['会社ごとに入社の行と退職の行を入れる', '在職中なら最後に「現在に至る」', '「チェック」で省略・年月の順番・あふれを確かめる'],
    faq: [
      { q: '会社名が変わった場合は？', a: '「株式会社【新しい名前】（旧 株式会社【古い名前】）入社」のように、今の名前と入社したときの名前の両方を書きます。' },
      { q: '職歴がない場合は？', a: '「職歴」の下の行に「なし」、その下の右に「以上」と書きます。このツールでは、職歴を入れなければ自動でそうなります。' },
      { q: '「現在に至る」と「以上」の両方が必要ですか？', a: '在職中なら両方書きます。「現在に至る」は職歴の最後の行に、「以上」はその次の行の右端に書きます。' },
      ...BASE_FAQ,
    ],
  }),
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシー。入力した個人情報は外部に送信しません。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 履歴書・職務経歴書の作成">`,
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
      name: `${p.id === 'top' ? '履歴書' : p.name}の作り方`,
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
  const rows = t.rows.map((r) => `<tr>${r.map((c, j) => (j === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('');
  return `<div class="quick-wrap" role="region" aria-labelledby="qt-${i}" tabindex="0"><table class="quick"><caption id="qt-${i}">${esc(t.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>${t.note ? `<p class="quick-note">${esc(t.note)}</p>` : ''}`;
}

/** 文例（JS なしでも読める本文） */
export function staticExamplesHtml(p: Page): string {
  if (!p.examples) return '';
  const { kind, tag } = p.examples;
  const list = EXAMPLES.filter((e) => e.kind === kind && (!tag || e.tags.includes(tag)));
  const others = tag ? EXAMPLES.filter((e) => e.kind === kind && !e.tags.includes(tag)) : [];
  const card = (e: (typeof EXAMPLES)[number]) =>
    `<article class="ex-static"><h3>${esc(e.title)}</h3><p class="ex-tags">${e.tags.map((t) => `<span>${esc(SITUATION_LABEL[t])}</span>`).join('')}</p><p class="ex-text">${esc(e.text).replace(/\n/g, '<br>')}</p><p class="ex-point"><strong>ポイント:</strong> ${esc(e.point)}</p></article>`;
  const title = tag ? `${SITUATION_LABEL[tag]}の${KIND_LABEL[kind]}の例文` : `${KIND_LABEL[kind]}の例文（${list.length} 件）`;
  const more = others.length ? `<h3 class="ex-more-h">ほかの${KIND_LABEL[kind]}の例文</h3><ul class="ex-more">${others.map((e) => `<li>${esc(e.title)}</li>`).join('')}</ul>` : '';
  return `<section class="seo-block static-ex" aria-labelledby="ex-h"><h2 id="ex-h">${esc(title)}</h2><p>【　】の部分は、自分の事実・言葉に置き換えてください。上のツールの「文例」から、履歴書にそのまま入れられます。</p>${list.map(card).join('')}${more}</section>`;
}

/** 説明・表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map(
      (s, i) =>
        `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}${s.list ? `<ul class="points">${s.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</section>`,
    )
    .join('\n');
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表・一覧</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '履歴書・職務経歴書の作成（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${staticExamplesHtml(p)}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（入力した内容は送信しません）</h2>
  <p>氏名・住所・電話番号・写真などの入力内容は、この端末のブラウザ（localStorage）にだけ保存し、外部には一切送信しません。運営者のサーバーにも残らず、共有用の URL も作りません。共用のパソコンで使ったときは、使い終わったら「この端末から消去」を押してください。</p>
  <p>書き方・様式の説明は一般的な目安です。応募先から様式・書き方の指定がある場合は、そちらを優先してください。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">履歴書・職務経歴書の書き方</h2>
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
      <li><a href="${base}rirekisho/">履歴書の書き方</a></li>
      <li><a href="${base}shokumu-keirekisho/">職務経歴書</a></li>
      <li><a href="${base}gakureki-hayamihyou/">学歴の早見表</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">入力した内容・写真はこの端末の中だけに保存し、外部に送信しません。共用のパソコンでは、使い終わったら「この端末から消去」を押してください。</p>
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
