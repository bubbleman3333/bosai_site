/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { ageTable, humanAge, KIND_LABEL, STAGE_START, type AgeKind } from './core/age.ts';
import { DEFAULT_GRAMS_PER_CUP, der, factorById, foodPlan, rer } from './core/food.ts';
import { SIM_PRESETS, SIM_PRESET_LABEL, simulate, type SimPreset } from './core/records.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Petto';
export const APP_NAME_JA = 'ぺっと';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/petto/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Petto';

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
  /** 最初の画面（v=画面&sp=犬か猫&size=大きさ&s=場所。? なし） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  priority: string;
};

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

// ---- よく出る質問 ----

const FAQ_FREE: Faq = { q: '無料ですか？ 登録は必要ですか？', a: '無料で、会員登録・ログイン・メールアドレスの入力もいりません。ページを開いたらすぐに計算や記録ができます。ホーム画面に追加すると、アプリのように開けます。' };
const FAQ_DATA: Faq = { q: '入力した内容や写真は外部に送信されますか？', a: '送信しません。ペットの名前・写真・体重・費用などは、この端末のブラウザの中（localStorage）だけに保存します。運営者のサーバーにも残りません。ブラウザのデータを消したり端末を変えたりすると消えるので、ときどき「もっと」→「バックアップを書き出す」で保存してください。' };
const FAQ_VET: Faq = { q: '計算の結果は正確ですか？', a: '一般的に使われている計算式や換算表にもとづく「目安」です。犬種・体質・持病・暮らし方で大きく変わります。体調の変化や、ごはん・薬・予防の量や時期は、かかりつけの獣医師に相談してください。' };
const FAQ_MULTI: Faq = { q: '何匹まで登録できますか？', a: '何匹でも登録できます（犬と猫の両方も OK）。ホームの上のなまえを押すと切り替わり、体重・お世話のチェック・予定・費用をそれぞれに記録できます。' };
const FAQ_MOVE: Faq = { q: '機種変更のときは？', a: '古い端末で「もっと」→「バックアップを書き出す」でファイル（.json）を保存し、新しい端末で「バックアップから戻す」で選ぶと、写真も含めてそのまま移せます。自動では同期しません。' };
const FAQ_NOTIFY: Faq = { q: 'ワクチンなどの日にお知らせは届きますか？', a: '通知は送りません。開いたときに、ホームと「予定」に「あと何日」「すぎています」を表示します。ホーム画面に追加して、ときどき開くのがおすすめです。カレンダーアプリに入れたいときは、表示された日付を写してください。' };
const FAQ_AGE_WHY: Faq = { q: 'なぜ体の大きさで年のとり方が違うのですか？', a: '一般に、小型犬は成長が早く 1 歳ごろには大人の体になり、そのあとはゆっくり年をとります。大型犬は大人になるまで時間がかかる一方、そのあとの年のとり方が早い傾向があります。そのため換算表も、大きさごとに分けて考えるのが一般的です。' };
const FAQ_AGE_FORMULA: Faq = { q: '「16 × ln(年齢) + 31」という式を見ました。どちらが正しいですか？', a: '犬の DNA の変化（エピジェネティック時計）をもとに、対数を使った換算式を提案した研究があります。ただ、特定の犬種のデータからの提案で、犬種や大きさの違いまでは表しきれていません。Petto では、よく知られている大きさ別の換算表の考え方を目安として使い、研究の式は紹介にとどめています。' };
const FAQ_FOOD_PKG: Faq = { q: 'パッケージの給与量と結果が違います。どちらに合わせますか？', a: 'パッケージの表示と獣医師の指示を優先してください。この計算は体重と係数からの一般的な目安で、同じ体重でも運動量・体質・季節で必要な量は変わります。2〜4 週間ごとに体重と体つきを見て、少しずつ調整するのが一般的です。' };
const FAQ_KCAL: Faq = { q: 'フードのカロリーはどこを見ればわかりますか？', a: 'フードの袋の「成分値」や「代謝エネルギー」の欄に「〇〇kcal/100g」のように書かれています。「kcal/kg」の場合は 10 で割ると 100g あたりになります（Petto では単位を選べます）。' };
const FAQ_CUP: Faq = { q: '計量カップで量ってもいいですか？', a: 'カップ 1 杯の重さは、粒の大きさや形でかなり変わります。Petto では 200mL のカップ 1 杯を 90g として目安を出していますが、一度キッチンスケールで量り、「カップ 1 杯 = 何 g」を入れ直すと正確になります。' };
const FAQ_TREAT: Faq = { q: 'おやつはどのくらいまで？', a: '一般的に、1 日に必要なエネルギーの 10% 程度までが目安とされています。おやつをあげた日は、そのぶんフードを減らします。Petto ではおやつの kcal を入れると、フードの量を引いて計算し、10% をこえたら知らせます。' };
const FAQ_WEIGHT_HOW: Faq = { q: '家で体重をはかるには？', a: '小型犬や猫は、飼い主さんが抱っこして体重計に乗り、その体重から飼い主さんだけの体重を引く方法が手軽です。週 1 回くらい、同じ時間帯（ごはんの前など）にはかると、変化がわかりやすくなります。' };
const FAQ_WEIGHT_CHANGE: Faq = { q: 'どのくらい体重が変わったら気にしたほうがいい？', a: '短い期間で体重が大きく変わったとき（Petto では 1 か月で ±5% 以上を「変化が大きめ」と表示）は、食欲や元気、水を飲む量なども合わせて見て、気になるときは獣医師に相談してください。表示は目安で、病気かどうかを判断するものではありません。' };

const BASE_FAQ = [FAQ_FREE, FAQ_DATA, FAQ_VET];

// ---- 表 ----

const ageQuick = (kinds: AgeKind[], max = 20, caption = '犬・猫の年齢 人間換算の早見表（目安）'): QuickTable => ({
  caption,
  head: ['年齢', ...kinds.map((k) => KIND_LABEL[k])],
  rows: ageTable(max).map((r) => [`${r.years}歳`, ...kinds.map((k) => `${r[k]}歳`)]),
  note: 'よく知られている換算表の考え方にもとづく目安です。犬種・個体差で変わります。',
});

const puppyQuick = (kinds: AgeKind[]): QuickTable => ({
  caption: '1 歳までの月齢と人間の年齢（目安）',
  head: ['月齢', ...kinds.map((k) => KIND_LABEL[k])],
  rows: [1, 2, 3, 6, 9, 12, 18].map((m) => [`${m}か月`, ...kinds.map((k) => `約${humanAge(k, m)}歳`)]),
  note: '最初の 1 年でぐんと大人になります。',
});

const stageQuick: QuickTable = {
  caption: 'ライフステージの目安（シニアの始まり）',
  head: ['区分', '子ども期', 'シニア期', 'ハイシニア期'],
  rows: (['small', 'medium', 'large', 'giant', 'cat'] as AgeKind[]).map((k) => {
    const s = STAGE_START[k];
    const yrs = (m: number) => (m % 12 ? `${m}か月` : `${m / 12}歳`);
    return [KIND_LABEL[k], `〜${yrs(s.adult)}ごろ`, `${s.senior / 12}歳ごろ〜（人間の約${humanAge(k, s.senior)}歳）`, `${s.highSenior / 12}歳ごろ〜（人間の約${humanAge(k, s.highSenior)}歳）`];
  }),
  note: 'フードの表示や動物病院によって区切りは少しずつ違います。目安としてご覧ください。',
};

const energyQuick = (sp: 'dog' | 'cat'): QuickTable => {
  const ids = sp === 'dog' ? ['puppy12', 'dogNeutered', 'dogIntact', 'dogSenior', 'dogDiet'] : ['kitten', 'catNeutered', 'catIntact', 'catLight', 'catDiet'];
  const ws = sp === 'dog' ? [2, 3, 4, 5, 7, 10, 15, 20, 30, 40] : [2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7];
  return {
    caption: `${sp === 'dog' ? '犬' : '猫'}の 1 日に必要なエネルギーの早見表（kcal/日・目安）`,
    head: ['体重', '安静時（RER）', ...ids.map((id) => `${factorById(id)!.label}（×${factorById(id)!.value}）`)],
    rows: ws.map((kg) => [`${kg}kg`, `${Math.round(rer(kg))}`, ...ids.map((id) => `${Math.round(der(kg, factorById(id)!.value))}`)]),
    note: 'RER = 70 × 体重(kg)^0.75。係数は一般的な目安で、パッケージの表示と獣医師の指示を優先してください。',
  };
};

const gramsQuick = (sp: 'dog' | 'cat'): QuickTable => {
  const kcal100 = sp === 'dog' ? 350 : 380;
  const fid = sp === 'dog' ? 'dogNeutered' : 'catNeutered';
  const ws = sp === 'dog' ? [2, 3, 4, 5, 7, 10, 15, 20, 30] : [2.5, 3, 3.5, 4, 4.5, 5, 6];
  const f = factorById(fid)!;
  return {
    caption: `${sp === 'dog' ? 'ドッグ' : 'キャット'}フード（${kcal100}kcal/100g）の 1 日の量の目安（${f.label}）`,
    head: ['体重', '1日のエネルギー', '1日の量', '2回に分けると', `カップ（200mL=${DEFAULT_GRAMS_PER_CUP}g）`],
    rows: ws.map((kg) => {
      const r = foodPlan({ kg, factor: f.value, kcal100, times: 2, gramsPerCup: DEFAULT_GRAMS_PER_CUP });
      return [`${kg}kg`, `${r.der}kcal`, `約${Math.round(r.perDay)}g`, `1回 約${Math.round(r.perMeal)}g`, `約${r.cups}杯`];
    }),
    note: 'おやつをあげる日は、そのぶんフードを減らします。カップの重さは粒によって変わるので、一度はかりで量るのがおすすめです。',
  };
};

const treatQuick: QuickTable = {
  caption: 'おやつの上限の目安（1 日のエネルギーの 10%）',
  head: ['体重', '犬（避妊・去勢済み）', '猫（避妊・去勢済み）'],
  rows: [2, 3, 4, 5, 7, 10, 20].map((kg) => [`${kg}kg`, `約${Math.round(der(kg, 1.6) * 0.1)}kcal`, kg <= 7 ? `約${Math.round(der(kg, 1.2) * 0.1)}kcal` : '—']),
  note: 'おやつの袋に書いてある「1 本（1 個）あたりの kcal」とくらべてみてください。',
};

const costQuick = (years: number): QuickTable => ({
  caption: `年間の費用の例（入力例の合計。${years}年分も）`,
  head: ['区分', '1か月あたり', '1年', `${years}年`],
  rows: (Object.keys(SIM_PRESETS) as SimPreset[]).map((k) => {
    const s = simulate(SIM_PRESETS[k], years);
    return [SIM_PRESET_LABEL[k], yen(s.monthly), yen(s.yearly), yen(s.total)];
  }),
  note: 'アプリの入力の初期値（例）を合計したものです。フードの種類・保険・地域・病気の有無で大きく変わります。自分の場合の金額を入れて計算してください。',
});

const vaccineQuick: QuickTable = {
  caption: 'ワクチンのスケジュールの一般的な例（子犬・子猫）',
  head: ['時期', '子犬', '子猫'],
  rows: [
    ['生後 6〜8 週ごろ', '混合ワクチン 1 回目', '混合ワクチン 1 回目（8 週ごろ）'],
    ['その 3〜4 週間後', '2 回目', '2 回目'],
    ['生後 16 週ごろ以降', '3 回目（最後の接種）', '3 回目（最後の接種）'],
    ['生後 91 日以降', '狂犬病の予防注射と登録（法律で義務）', '—'],
    ['最後の接種の約 1 年後', '追加接種', '追加接種'],
    ['そのあと', '混合は獣医師と相談（1〜3 年ごとなど）、狂犬病は毎年', '獣医師と相談（1〜3 年ごとなど）'],
  ],
  note: '回数・間隔・種類は、母親からの免疫・暮らし方・地域で変わります。必ずかかりつけの動物病院で相談して決めてください。',
};

const filariaQuick: QuickTable = {
  caption: 'フィラリア予防の期間の考え方（例）',
  head: ['蚊が出る時期（例）', '予防薬の期間の例'],
  rows: [
    ['4 月〜11 月', '5 月〜12 月（毎月 1 回）'],
    ['5 月〜10 月', '6 月〜11 月（毎月 1 回）'],
    ['3 月〜12 月', '4 月〜翌年 1 月（毎月 1 回）'],
  ],
  note: '一般に「蚊が出始めて 1 か月後から、蚊がいなくなって 1 か月後まで」毎月投薬します。開始前の検査や期間は、地域と獣医師の指示に合わせてください。',
};

const careKindsQuick: QuickTable = {
  caption: 'Petto の「予定」の初期の間隔（あとで変えられます）',
  head: ['予定', '初期の間隔', 'メモ'],
  rows: [
    ['混合ワクチン', '1 年', '獣医師の指示に合わせて変更'],
    ['狂犬病の予防注射（犬）', '1 年', '毎年 4〜6 月が一般的'],
    ['フィラリア予防', '1 か月（5〜12 月）', '時期の外は次の時期の始まりへ'],
    ['ノミ・マダニ予防', '1 か月', '薬の種類で 1〜3 か月'],
    ['健康診断', '1 年', 'シニアは半年ごとも'],
    ['トリミング・爪切り', '1 か月', ''],
  ],
};

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: '犬・猫の年齢・ごはん・お世話の記録',
  title: '犬・猫の年齢換算・ごはんの量・体重と健康の記録｜無料・登録なし｜Petto（ぺっと）',
  description: '犬（小型・中型・大型・超大型）と猫の年齢を人間に換算、1日に必要なカロリーとフードの量（1回のグラム）、体重グラフ、ごはん・散歩・トイレのチェック、ワクチン・フィラリアの次回日、費用の記録、迷子チラシの印刷。無料・登録なし、データは端末の中だけ。',
  h1: '犬・猫の年齢換算・ごはんの量・お世話の記録',
  lead: 'うちの子の年齢を人間に換算、ごはんの量を計算、体重と毎日のお世話を記録。データはこの端末の中だけに保存し、外部に送りません。',
  init: '',
  sections: [
    {
      h: 'できること',
      body: [
        '年齢: 犬（小型・中型・大型・超大型）と猫の年齢を人間の年齢に換算（目安）。誕生日から「3歳2か月」のような月齢も。子犬期・成犬期・シニア期などのライフステージと、1〜20 歳の早見表。',
        'ごはん: 体重と係数から 1 日に必要なエネルギー（RER × 係数）を計算し、フードの kcal/100g から 1 日と 1 回の量（グラム）、計量カップの目安。おやつは 1 日の 10% までの目安と、そのぶんのフードの減らし方。',
        '記録: 何匹でも登録（写真は端末の中だけ）。体重のグラフと増減の割合、ごはん・散歩・トイレ・お薬の毎日のチェックと連続日数、通院・ワクチン・フィラリア・ノミダニの次回日（あと何日）、費用の記録と月・年の集計。',
        'もっと: 年間の費用のシミュレーション、迷子のときのチラシ（A4 印刷）、預けるときの申し送りシート（A4 印刷）、防災の持ち物の確認。バックアップ・CSV の書き出し・ダークモード。',
      ],
    },
    {
      h: '健康のことは獣医師に',
      body: [
        'Petto の数字は、一般的な計算式や換算表にもとづく目安です。病気かどうかの判断や、ごはん・薬・予防の量や時期を決めるものではありません。体調の変化や気になることは、かかりつけの獣医師に相談してください。',
      ],
    },
  ],
  steps: ['「ペットを登録」でなまえ・犬か猫・誕生日・体の大きさを入れる', '「年齢」で人間の年齢、「ごはん」で 1 日と 1 回の量を見る', '体重・毎日のチェック・ワクチンなどの予定を記録する'],
  faq: [...BASE_FAQ, FAQ_MULTI, FAQ_NOTIFY, FAQ_MOVE],
  tables: [ageQuick(['small', 'medium', 'large', 'cat'], 15)],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'inu-nenrei',
    path: 'inu-nenrei/',
    name: '犬の年齢 人間換算',
    title: '犬の年齢を人間に換算｜小型犬・中型犬・大型犬の早見表と計算｜Petto',
    description: '犬の年齢を人間の年齢に換算（目安）。小型犬・中型犬・大型犬・超大型犬の大きさ別に、1〜20 歳の早見表と、誕生日から月齢まで計算。ライフステージ（子犬期・成犬期・シニア期）もわかります。',
    h1: '犬の年齢を人間に換算（大きさ別）',
    lead: '年齢と体の大きさを選ぶだけ。誕生日を入れると「3歳2か月」から換算します。',
    init: 'v=age&sp=dog',
    sections: [
      {
        h: '犬の年齢換算の考え方',
        body: [
          'よく知られている換算表では、犬は最初の 1 年で人間の 15 歳くらい（大型犬は 12 歳くらい）まで一気に育ち、2 歳で 24 歳くらい（大型犬は 19 歳くらい）になります。そのあとは 1 年ごとに、小型犬は 4 歳ずつ、中型犬は 5 歳ずつ、大型犬は 7 歳ずつ年をとる、という考え方です。',
          'これはあくまで目安で、犬種や個体差、暮らし方によって変わります。シニア期の始まりの目安や、体の変化に気づくきっかけとして使ってください。',
        ],
      },
      {
        h: '研究で提案された換算式について',
        body: ['近年、DNA の変化をもとに「人間の年齢 = 16 × ln(犬の年齢) + 31」という対数の式を提案した研究も知られています。特定の犬種のデータにもとづく提案で、大きさによる違いまでは表していないため、Petto では一般的な大きさ別の換算表を目安として使っています。'],
      },
    ],
    steps: ['「犬」と体の大きさ（小型・中型・大型・超大型）を選ぶ', '年齢（歳・か月）か誕生日を入れる', '人間の年齢とライフステージ、早見表の行を見る'],
    faq: [FAQ_AGE_WHY, FAQ_AGE_FORMULA, { q: '雑種で大きさがわかりません', a: '大人になったときの体重で選んでください。目安は 10kg 未満が小型犬、10〜25kg が中型犬、25〜40kg が大型犬、40kg 以上が超大型犬です。子犬のうちは、獣医師に成犬時の大きさの見込みを聞いてみるのもおすすめです。' }, ...BASE_FAQ],
    tables: [ageQuick(['small', 'medium', 'large', 'giant']), puppyQuick(['small', 'large'])],
    priority: '0.9',
  },
  {
    id: 'neko-nenrei',
    path: 'neko-nenrei/',
    name: '猫の年齢 人間換算',
    title: '猫の年齢計算｜人間に換算すると何歳？早見表と月齢｜Petto',
    description: '猫の年齢を人間の年齢に換算（目安）。1 歳で約 15 歳、2 歳で約 24 歳、そのあとは 1 年に 4 歳ずつ。1〜20 歳の早見表、誕生日からの月齢、子猫期・シニア期の目安も。',
    h1: '猫の年齢を人間に換算',
    lead: '誕生日か年齢を入れると、人間に換算した年齢とライフステージがわかります。',
    init: 'v=age&sp=cat',
    sections: [
      {
        h: '猫の年齢換算の考え方',
        body: [
          'よく知られている換算表では、猫は 1 歳で人間の 15 歳くらい、2 歳で 24 歳くらいになり、そのあとは 1 年ごとに 4 歳ずつ年をとると考えます。10 歳の猫は人間の 56 歳くらい、15 歳なら 76 歳くらいです。',
          '室内飼いの猫は長生きする子も多く、20 歳をこえることもあります。7 歳ごろからはシニア期のはじまりとして、ごはんや健康診断の見直しの目安にしてみてください。',
        ],
      },
    ],
    steps: ['「猫」を選ぶ', '年齢（歳・か月）か誕生日を入れる', '人間の年齢とライフステージを見る'],
    faq: [{ q: '保護した猫で誕生日がわかりません', a: '動物病院で歯や体つきから推定した年齢を聞いて、だいたいの誕生日を入れてください。登録の画面で「推定」にしておくと、表示に「推定」と添えます。' }, FAQ_AGE_FORMULA, ...BASE_FAQ],
    tables: [ageQuick(['cat']), puppyQuick(['cat'])],
    priority: '0.9',
  },
  {
    id: 'kogata-ken',
    path: 'kogata-ken/',
    name: '小型犬の年齢早見表',
    title: '小型犬の年齢 早見表｜人間だと何歳？チワワ・トイプードルも｜Petto',
    description: '小型犬（チワワ・トイプードル・ミニチュアダックス・ポメラニアンなど）の年齢を人間に換算した早見表（目安）。1 歳 15 歳、2 歳 24 歳、そのあと 1 年 4 歳ずつ。シニア期の目安と誕生日からの計算も。',
    h1: '小型犬の年齢 早見表（人間換算）',
    lead: '小型犬は大人になるのが早く、そのあとはゆっくり年をとります。誕生日を入れて計算できます。',
    init: 'v=age&sp=dog&size=small',
    sections: [
      {
        h: '小型犬の年のとり方',
        body: [
          '体重が 10kg 未満の小型犬は、1 歳ごろには大人の体になり、人間の 15 歳くらいにあたります。2 歳で 24 歳くらい、そのあとは 1 年に 4 歳ずつ年をとるのが一般的な換算の考え方です。',
          '小型犬は長生きの子が多く、7 歳ごろからシニア期、11 歳ごろからハイシニア期を目安にする考え方があります。歯の健康や関節、体重の変化にも気をつけてあげましょう。',
        ],
      },
    ],
    steps: ['「犬」と「小型犬」を選ぶ', '年齢か誕生日を入れる', '人間の年齢とシニア期までの年数を見る'],
    faq: [{ q: '小型犬は何歳からシニアですか？', a: '7 歳ごろからシニア期とすることが多いですが、フードや動物病院によって区切りは違います。年齢より、体や行動の変化を見てあげることが大切です。' }, FAQ_AGE_WHY, ...BASE_FAQ],
    tables: [ageQuick(['small']), puppyQuick(['small'])],
    priority: '0.8',
  },
  {
    id: 'oogata-ken',
    path: 'oogata-ken/',
    name: '大型犬の年齢早見表',
    title: '大型犬の年齢 人間換算｜ゴールデン・ラブラドールは何歳？早見表｜Petto',
    description: '大型犬（ゴールデン・ラブラドールなど）と超大型犬の年齢を人間に換算した早見表（目安）。1 歳 12 歳、2 歳 19 歳、そのあと 1 年 7 歳ずつ。シニア期は 6 歳ごろからが目安。',
    h1: '大型犬・超大型犬の年齢 早見表（人間換算）',
    lead: '大型犬は大人になるまでゆっくり、そのあとは早く年をとります。',
    init: 'v=age&sp=dog&size=large',
    sections: [
      {
        h: '大型犬の年のとり方',
        body: [
          '一般的な換算表では、大型犬は 1 歳で人間の 12 歳くらい、2 歳で 19 歳くらい、そのあとは 1 年に 7 歳ずつ年をとると考えます。40kg をこえる超大型犬は、さらに早く年をとる傾向があります。',
          'シニア期の始まりも早く、大型犬は 6 歳ごろ、超大型犬は 5 歳ごろが目安です。関節や心臓などの変化に気づけるよう、定期的な健康診断を獣医師と相談してください。',
        ],
      },
    ],
    steps: ['「犬」と「大型犬」または「超大型犬」を選ぶ', '年齢か誕生日を入れる', '人間の年齢とライフステージを見る'],
    faq: [{ q: '大型犬の子犬期はいつまで？', a: '大型犬は体ができあがるまで時間がかかり、1 歳半〜2 歳ごろまでを成長期と考えることが多いです。成長期用のフードから切りかえる時期は、獣医師に相談してください。' }, FAQ_AGE_WHY, ...BASE_FAQ],
    tables: [ageQuick(['large', 'giant']), stageQuick],
    priority: '0.8',
  },
  {
    id: 'senior',
    path: 'senior/',
    name: 'シニア犬・シニア猫の目安',
    title: 'シニア犬・シニア猫は何歳から？ライフステージの目安と年齢換算｜Petto',
    description: '犬と猫のシニア期は何歳から？小型犬・中型犬は 7 歳ごろ、大型犬は 6 歳ごろ、猫は 7 歳ごろからが目安。ライフステージの表、人間の年齢への換算、シニア期の体重管理とお世話の記録。',
    h1: 'シニア犬・シニア猫の目安（何歳から？）',
    lead: '年齢と大きさから、いまのライフステージとシニア期までの年数がわかります。',
    init: 'v=age&s=stage',
    sections: [
      {
        h: 'シニア期の始まりの目安',
        body: [
          '一般的に、小型犬・中型犬は 7 歳ごろ、大型犬は 6 歳ごろ、超大型犬は 5 歳ごろ、猫は 7 歳ごろからをシニア期の始まりとすることが多いです。さらに年をとるとハイシニア（高齢）期と呼ぶこともあります。',
          '年齢の区切りより大切なのは、いつもとの違いに気づくことです。体重・食欲・水を飲む量・トイレ・歩き方・寝ている時間などの変化は、早めに獣医師に相談しましょう。',
        ],
      },
      {
        h: 'シニア期の記録のすすめ',
        body: ['Petto の体重グラフで増減の割合を、毎日のチェックでごはんやトイレのようすを、予定で健康診断の次回日を記録できます。病院で「いつから」と聞かれたときにも役立ちます。'],
      },
    ],
    steps: ['犬か猫と大きさを選び、年齢か誕生日を入れる', 'ライフステージとシニア期までの年数を見る', '体重と毎日のチェックを記録して、変化を見守る'],
    faq: [{ q: 'シニア用のフードにはいつ切りかえますか？', a: '年齢だけでなく、体重や体つき、運動量、健康診断の結果を見て決めるのが一般的です。急に切りかえず、1〜2 週間かけて少しずつ混ぜて移るのが一般的なやり方です。切りかえの時期は獣医師に相談してください。' }, FAQ_WEIGHT_CHANGE, ...BASE_FAQ],
    tables: [stageQuick],
    priority: '0.8',
  },
  {
    id: 'inu-gohan-ryou',
    path: 'inu-gohan-ryou/',
    name: 'ドッグフードの量の計算',
    title: 'ドッグフードの量 計算｜体重から 1 日・1 回のグラム数と計量カップ｜Petto',
    description: '犬の体重とフードのカロリー（kcal/100g）から、1 日と 1 回のドッグフードの量（グラム）を計算。子犬・成犬・シニア・減量中の係数、おやつのぶんの減らし方、計量カップの目安。早見表つき。',
    h1: 'ドッグフードの量を計算（1 日・1 回）',
    lead: '体重とフードの kcal を入れると、1 日と 1 回の量（グラム）が出ます。',
    init: 'v=food&sp=dog',
    sections: [
      {
        h: '計算のしかた',
        body: [
          'まず安静時に必要なエネルギー（RER）を「70 × 体重(kg) の 0.75 乗」で出し、成長期・避妊去勢・運動量などに応じた係数をかけて 1 日に必要なエネルギー（kcal）を出します。それをフードの「100g あたりの kcal」で割ると、1 日の量（グラム）になります。',
          '例: 体重 5kg・避妊去勢済みの成犬（係数 1.6）・フード 350kcal/100g なら、RER 約 234kcal × 1.6 = 約 374kcal、374 ÷ 3.5 = 約 107g。朝晩 2 回なら 1 回 約 53g です。',
        ],
      },
      {
        h: '量を決めるときの注意',
        body: ['係数は一般的な目安で、同じ体重でも必要な量は違います。パッケージの給与量の表示と獣医師の指示を優先し、2〜4 週間ごとに体重と体つきを見て調整してください。'],
      },
    ],
    steps: ['体重と、子犬・成犬・シニアなどの係数を選ぶ', 'フードの袋の kcal/100g と、1 日の回数を入れる', '1 日の量と 1 回の量（グラム）、カップの目安を見る'],
    faq: [FAQ_FOOD_PKG, FAQ_KCAL, FAQ_CUP, FAQ_TREAT, ...BASE_FAQ],
    tables: [gramsQuick('dog')],
    priority: '0.9',
  },
  {
    id: 'neko-gohan-ryou',
    path: 'neko-gohan-ryou/',
    name: 'キャットフードの量の計算',
    title: 'キャットフード 1 日の量 計算｜体重から 1 回のグラム数｜Petto',
    description: '猫の体重とキャットフードのカロリー（kcal/100g）から、1 日と 1 回の量（グラム）を計算。子猫・成猫・避妊去勢・シニア・減量中の係数、ドライとウェットの組み合わせ、おやつのぶんの減らし方。',
    h1: 'キャットフードの量を計算（1 日・1 回）',
    lead: '体重とフードの kcal を入れると、1 日と 1 回の量（グラム）が出ます。',
    init: 'v=food&sp=cat',
    sections: [
      {
        h: '猫のごはんの量の考え方',
        body: [
          '安静時のエネルギー（RER = 70 × 体重^0.75）に、子猫は 2.5、避妊・去勢済みの成猫は 1.2 などの係数をかけて、1 日に必要なエネルギーを出します。例: 4kg・避妊去勢済み・380kcal/100g のドライフードなら、約 198kcal × 1.2 = 約 238kcal、1 日 約 63g です。',
          'ウェットフードもあげるときは、ウェットの kcal を「おやつ・ほかのごはん」の欄に入れると、そのぶんドライフードを減らして計算します。',
        ],
      },
    ],
    steps: ['体重と、子猫・成猫・シニアなどの係数を選ぶ', 'フードの kcal/100g と回数を入れる', 'ウェットやおやつの kcal を入れると、そのぶんを引いて計算'],
    faq: [FAQ_FOOD_PKG, FAQ_KCAL, { q: '猫は少しずつ何回も食べます。回数はどうしますか？', a: '1 日の量は変わらないので、置きえさにするなら 1 日の量を量ってから器に入れるのがおすすめです。回数の欄に 3〜4 回などを入れると、1 回の量も出ます。' }, ...BASE_FAQ],
    tables: [gramsQuick('cat')],
    priority: '0.9',
  },
  {
    id: 'inu-calorie',
    path: 'inu-calorie/',
    name: '犬のカロリー計算',
    title: '犬のカロリー計算｜1 日に必要なカロリー（RER・DER）早見表｜Petto',
    description: '犬の 1 日に必要なカロリーを計算。安静時エネルギー（RER = 70 × 体重^0.75）に、子犬・成犬・避妊去勢・シニア・減量中などの係数をかけた目安（DER）。体重 2〜40kg の早見表つき。',
    h1: '犬のカロリー計算（1 日に必要なエネルギー）',
    lead: '体重と生活の段階を選ぶと、1 日に必要な kcal がわかります。',
    init: 'v=food&sp=dog&s=energy',
    sections: [
      {
        h: 'RER と DER',
        body: [
          'RER（安静時エネルギー要求量）は、静かに休んでいるときに必要なエネルギーで、「70 × 体重(kg)^0.75」で求めるのが一般的です。DER（1 日のエネルギー要求量）は、RER に生活の段階の係数をかけたものです。',
          '係数の目安は、生後 4 か月までの子犬 3.0、4 か月〜1 歳 2.0、避妊・去勢済みの成犬 1.6、していない成犬 1.8、シニアや太りやすい子 1.4、減量中 1.0（目標体重で計算）などです。教科書や資料によって少しずつ違います。',
        ],
      },
    ],
    steps: ['体重を入れる', '生活の段階（係数）を選ぶ', '1 日に必要な kcal と、おやつの上限の目安を見る'],
    faq: [{ q: '減量したいときは？', a: '一般的には、いまの体重ではなく目標体重で RER を出し、係数 1.0 前後で計算します。急な減量は体に負担がかかるので、目標体重や進め方は獣医師に相談してください。' }, FAQ_FOOD_PKG, ...BASE_FAQ],
    tables: [energyQuick('dog')],
    priority: '0.8',
  },
  {
    id: 'neko-calorie',
    path: 'neko-calorie/',
    name: '猫のカロリー計算',
    title: '猫のカロリー計算｜1 日に必要なカロリー（RER・DER）早見表｜Petto',
    description: '猫の 1 日に必要なカロリーを計算。安静時エネルギー（RER）に、子猫・成猫・避妊去勢・室内飼い・減量中などの係数をかけた目安。体重 2〜7kg の早見表と、フードの量への換算。',
    h1: '猫のカロリー計算（1 日に必要なエネルギー）',
    lead: '体重と生活の段階から、1 日に必要な kcal とフードの量がわかります。',
    init: 'v=food&sp=cat&s=energy',
    sections: [
      {
        h: '猫の係数の目安',
        body: [
          '一般的な目安として、子猫 2.5、避妊・去勢済みの成猫 1.2、していない成猫 1.4、室内で運動が少なく太りやすい子 1.0、減量中 0.8（目標体重で計算）などが使われます。',
          '室内飼いの猫は運動量が少なく、避妊・去勢のあとは太りやすくなる傾向があります。体重の記録とあわせて、量を見直すきっかけにしてください。',
        ],
      },
    ],
    steps: ['体重を入れる', '生活の段階（係数）を選ぶ', '1 日に必要な kcal と、フードの量を見る'],
    faq: [{ q: '猫が太りぎみです。いきなり量を減らしていい？', a: '猫は急にごはんを減らしたり食べなかったりすると体調をくずすことがあります。減らし方や目標体重は、必ず獣医師に相談してください。' }, FAQ_FOOD_PKG, ...BASE_FAQ],
    tables: [energyQuick('cat')],
    priority: '0.8',
  },
  {
    id: 'oyatsu',
    path: 'oyatsu/',
    name: 'おやつの量の目安',
    title: '犬・猫のおやつの量は 1 日どれくらい？10% の目安を計算｜Petto',
    description: '犬・猫のおやつは 1 日に必要なエネルギーの 10% 程度までが目安。体重から上限の kcal を計算し、おやつをあげた日のフードの減らし方もわかります。早見表つき。',
    h1: 'おやつの量の目安（1 日の 10%）',
    lead: 'おやつの kcal を入れると、上限の目安と、そのぶん減らしたフードの量が出ます。',
    init: 'v=food&s=treat',
    sections: [
      {
        h: 'おやつは 1 日の 10% までが目安',
        body: [
          'おやつやトッピングは、1 日に必要なエネルギーの 10% 程度までにするのが一般的な目安です。たとえば 1 日 375kcal の犬なら、おやつは 37kcal くらいまで。おやつをあげた日は、そのぶんフードを減らします。',
          'しつけのごほうびは、小さくちぎったり、1 日のフードの一部をごほうびに使ったりすると、とりすぎを防げます。',
        ],
      },
    ],
    steps: ['体重と係数、フードの kcal を入れる', 'その日のおやつの kcal を入れる', '上限の目安と、減らしたフードの量を見る'],
    faq: [FAQ_TREAT, { q: '人間の食べ物をおやつにしてもいい？', a: '犬や猫には与えてはいけない食べ物があります（たとえば犬のチョコレート・ぶどう・ねぎ類など）。人の食べ物は塩分や脂肪も多いので、ペット用のおやつを選び、迷ったら獣医師に相談してください。' }, ...BASE_FAQ],
    tables: [treatQuick],
    priority: '0.7',
  },
  {
    id: 'taijuu-kiroku',
    path: 'taijuu-kiroku/',
    name: '犬・猫の体重管理と記録',
    title: '犬・猫の体重管理｜体重グラフと増減の割合を記録（無料）｜Petto',
    description: '犬・猫の体重を記録してグラフに。前回・1 か月前・1 年前からの増減（kg・%）、変化が大きいときの表示、CSV の書き出し。複数のペットに対応。無料・登録なし、データは端末の中だけ。',
    h1: '犬・猫の体重管理（グラフで記録）',
    lead: '体重を入れるとグラフになり、1 か月前からの増減の割合がわかります。',
    init: 'v=record&s=weight',
    sections: [
      {
        h: '体重を記録するコツ',
        body: [
          '週に 1 回くらい、同じ時間帯（朝のごはんの前など）・同じ体重計ではかると、変化がわかりやすくなります。小型犬や猫は、抱っこしてはかり、飼い主さんの体重を引く方法が手軽です。',
          'Petto では、いちばん新しい記録と 1 か月前・1 年前とをくらべて、増減を kg と % で表示します。1 か月で ±5% 以上の変化は「変化が大きめ」と表示します（病気かどうかを判断するものではありません）。',
        ],
      },
    ],
    steps: ['ペットを登録する', '「記録」で日付と体重を入れる', 'グラフと増減の割合を見る。CSV でも書き出せる'],
    faq: [FAQ_WEIGHT_HOW, FAQ_WEIGHT_CHANGE, FAQ_MULTI, ...BASE_FAQ],
    tables: [],
    priority: '0.8',
  },
  {
    id: 'osewa-kiroku',
    path: 'osewa-kiroku/',
    name: 'お世話のチェックリスト',
    title: 'ペットのお世話チェックリスト｜ごはん・散歩・トイレ・お薬を毎日記録｜Petto',
    description: '犬・猫の毎日のお世話をチェック。ごはん（朝・夜）・散歩・トイレ・お水・お薬をワンタップで記録し、連続日数も。家族で「もうごはんあげた？」を防ぐのに。項目は自由に変更できます。',
    h1: 'お世話のチェックリスト（毎日）',
    lead: 'ごはん・散歩・トイレ・お薬を押すだけ。全部済んだ日が続くと連続日数が伸びます。',
    init: 'v=home&s=checks',
    sections: [
      {
        h: '毎日のチェックでできること',
        body: [
          '「ごはん（朝）」「散歩」などの項目を押すと、その日の済みとして記録します。すべて済んだ日が続くと、連続日数が伸びます。今日まだでも、昨日まで続いていれば連続は途切れません。',
          'お薬を飲んでいる期間は「お薬」の項目を足しておくと、飲ませ忘れを防ぐのに役立ちます。項目は自由に追加・削除できます。',
        ],
      },
    ],
    steps: ['ペットを登録する', 'ホームの「今日のお世話」で済んだ項目を押す', '項目は「項目を編集」で追加・削除'],
    faq: [{ q: '家族で共有できますか？', a: '自動の共有はしません。データは端末の中だけにあるので、1 台の端末（リビングのタブレットなど）を家族で使うか、バックアップを書き出して別の端末で戻してください。' }, FAQ_MULTI, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
  {
    id: 'vaccine',
    path: 'vaccine/',
    name: 'ワクチンの時期と記録',
    title: '子犬・子猫のワクチンの時期｜混合ワクチン・狂犬病の次回日を記録｜Petto',
    description: '子犬・子猫のワクチンの一般的なスケジュールの例と、混合ワクチン・狂犬病の予防注射の次回日の記録。前回の日を入れると次回と「あと何日」を表示。時期や回数は獣医師に相談を。',
    h1: 'ワクチンの時期と次回日の記録',
    lead: '前回の接種日を入れると、次回の日と「あと何日」を表示します（通知は送りません）。',
    init: 'v=care&s=vaccine',
    sections: [
      {
        h: '子犬・子猫のワクチンの一般的な流れ',
        body: [
          '子犬・子猫は、母親からもらった免疫が少しずつ減っていく時期に合わせて、生後 6〜8 週ごろから 3〜4 週間おきに、混合ワクチンを 2〜3 回接種するのが一般的です。最後の接種は生後 16 週ごろ以降にすることが多く、その約 1 年後に追加接種をします。',
          '犬は、生後 91 日以上になったら市区町村への登録と、年 1 回の狂犬病の予防注射が法律で決められています（毎年 4〜6 月が一般的）。具体的な時期・回数・種類は、必ずかかりつけの動物病院で相談してください。',
        ],
      },
    ],
    steps: ['「予定」で「混合ワクチン」や「狂犬病の予防注射」を追加', '前回の接種日を入れる（次回の日を手で決めることも）', '済んだら「済んだ」を押すと、次回の日が更新される'],
    faq: [{ q: '成犬・成猫になったら毎年必要ですか？', a: '混合ワクチンの間隔は、ワクチンの種類や暮らし方（ほかの犬猫との接触、ペットホテルの利用など）によって 1〜3 年ごとなどさまざまです。抗体検査で判断する病院もあります。獣医師と相談して決めてください。' }, FAQ_NOTIFY, ...BASE_FAQ],
    tables: [vaccineQuick, careKindsQuick],
    priority: '0.8',
  },
  {
    id: 'filaria',
    path: 'filaria/',
    name: 'フィラリア予防の時期',
    title: 'フィラリア予防はいつからいつまで？毎月の投薬日を記録｜Petto',
    description: 'フィラリア予防の期間の考え方（蚊が出始めて 1 か月後から、いなくなって 1 か月後まで）と、毎月の投薬日の記録。予防する月（例: 5〜12 月）を決めると、次回の日と「あと何日」を表示。ノミ・マダニ予防も。',
    h1: 'フィラリア予防の時期と投薬日の記録',
    lead: '前回の投薬日と予防する月を入れると、次回の日がわかります。時期の外は次の季節の始まりに。',
    init: 'v=care&s=filaria',
    sections: [
      {
        h: 'フィラリア予防の期間',
        body: [
          'フィラリアは蚊が運ぶ寄生虫です。一般的な予防薬は、蚊に刺されてから体の中で育つ前の幼虫を駆除するしくみのため、「蚊が出始めて 1 か月後から、蚊がいなくなって 1 か月後まで」毎月 1 回投薬するのが一般的です。',
          '地域や年によって蚊の時期は違い、飲み始める前に検査をすることもあります。期間や薬の種類は、かかりつけの獣医師の指示に合わせてください。猫のフィラリア予防もあります。',
        ],
      },
      {
        h: 'ノミ・マダニ予防もいっしょに',
        body: ['ノミ・マダニの予防薬も、1 か月ごとのものが多くあります（薬によって 3 か月など）。Petto の「予定」に追加しておくと、フィラリアと並べて次回の日を確認できます。'],
      },
    ],
    steps: ['「予定」で「フィラリア予防」を追加', '前回の投薬日と、予防する月（例: 5〜12 月）を入れる', '投薬したら「済んだ」を押す'],
    faq: [{ q: '冬に飲ませ忘れに気づきました', a: '最後の投薬はとても大切とされています。飲ませ忘れに気づいたら、自己判断せず、まず動物病院に相談してください。' }, FAQ_NOTIFY, ...BASE_FAQ],
    tables: [filariaQuick],
    priority: '0.8',
  },
  {
    id: 'petto-hiyou',
    path: 'petto-hiyou/',
    name: 'ペットの費用 年間シミュレーション',
    title: 'ペットの費用は年間いくら？犬・猫の 1 年の費用シミュレーション｜Petto',
    description: '犬（小型・中型・大型）と猫の年間の費用を、フード・おやつ・トイレ用品・保険・トリミング・ワクチン・健康診断などの入力から計算。1 か月あたり・1 年・○年分。実際の費用の記録と月・年の集計も。',
    h1: 'ペットの費用 年間シミュレーション',
    lead: '月や年の金額を入れると、1 か月あたり・1 年・これから○年分の目安がわかります。',
    init: 'v=more&s=sim',
    sections: [
      {
        h: '費用の内訳',
        body: [
          '毎月かかるのは、フード・おやつ・トイレ用品（シーツ・砂）・用品やおもちゃ・ペット保険など。年に何回かかかるのは、トリミング・ワクチン・フィラリアやノミダニの予防薬・健康診断・ペットホテルなどです。犬は狂犬病の予防注射と登録の費用もかかります。',
          'けがや病気の治療費は、保険の有無や病気によって大きく変わります。シミュレーションでは「けが・病気のそなえ」として、年間でとっておきたい額を入れてみてください。',
        ],
      },
      {
        h: '実際の費用も記録できる',
        body: ['「記録」の費用の欄に、日付・金額・カテゴリを入れると、月ごと・年ごとの合計とカテゴリ別の内訳がわかります。CSV で書き出して家計簿に入れることもできます。'],
      },
    ],
    steps: ['犬の大きさか猫を選んで、入力例を読みこむ', '自分の場合の金額に直す', '1 か月あたり・1 年・これから○年分を見る'],
    faq: [{ q: '表の金額は平均ですか？', a: 'いいえ、アプリの入力欄の初期値（例）を合計したものです。実際の費用は、フードの種類・保険・住んでいる地域・病気の有無などで大きく変わります。自分の場合の金額を入れて計算してください。' }, ...BASE_FAQ],
    tables: [costQuick(10)],
    priority: '0.8',
  },
  {
    id: 'maigo-chirashi',
    path: 'maigo-chirashi/',
    name: '迷子のチラシ作成',
    title: '迷子犬・迷子猫のチラシを作成｜写真入り A4 で印刷（無料・テンプレート）｜Petto',
    description: '迷子になった犬・猫のチラシを写真入りで作って A4 で印刷。なまえ・特徴・いなくなった日と場所・連絡先を入れるだけ。データは外部に送らず、連絡先も端末の中だけ。迷子のときにすることも。',
    h1: '迷子のチラシ（A4 で印刷）',
    lead: '写真・特徴・連絡先を入れて「印刷する」を押すだけ。入力内容は外部に送りません。',
    init: 'v=more&s=flyer',
    sections: [
      {
        h: '迷子になったらすること',
        body: [
          'まずは近所を、名前を呼びながら探します。猫は家の近くの物かげにひそんでいることが多いといわれます。同時に、警察署（遺失物）・保健所・動物愛護センターに届け出て、保護されていないか問い合わせましょう。',
          'チラシは、動物病院・ペットショップ・スーパー・コンビニなどに、お店の許可をもらって貼らせてもらいます。マイクロチップを入れている場合は、登録先の情報も確認しておきましょう。',
        ],
      },
      {
        h: 'チラシに入れること',
        body: ['大きな写真（全身と顔）、なまえ、種類・毛の色・体の大きさ・首輪などの特徴、いなくなった日と場所、連絡先。個人情報をのせすぎないよう、連絡先は電話番号だけにするなど工夫してください。'],
      },
    ],
    steps: ['登録したペットを選ぶ（写真と特徴が入る）', 'いなくなった日・場所・連絡先を入れる', '「印刷する」で A4 に印刷'],
    faq: [{ q: '連絡先はどこかに保存されますか？', a: 'この端末のブラウザの中だけに保存し、外部には送信しません。印刷が終わったら、連絡先の欄を消しておくこともできます。' }, { q: 'カラーで印刷できないときは？', a: '白黒でも読みやすいよう、文字は大きく太く、写真は大きめにしています。コンビニのマルチコピー機で印刷するときは、PDF に保存してから持っていくと便利です。' }, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
  {
    id: 'azukeru',
    path: 'azukeru/',
    name: '預けるときの申し送りシート',
    title: 'ペットを預けるときの申し送りシート｜ペットホテル・シッター・家族に（A4 印刷）｜Petto',
    description: 'ペットホテル・ペットシッター・実家や友人に預けるときの申し送りシートを A4 で印刷。ごはんの量と回数、お薬、散歩、トイレ、苦手なこと、かかりつけの動物病院、緊急連絡先。登録した情報から自動で入ります。',
    h1: '預けるときの申し送りシート（A4 印刷）',
    lead: 'ごはんの量・お薬・散歩・苦手なこと・かかりつけの病院をまとめて印刷できます。',
    init: 'v=more&s=sheet',
    sections: [
      {
        h: '申し送りに書いておくこと',
        body: [
          'ごはん（フードの名前・1 回の量・回数・時間）、お水、お薬（名前・量・飲ませ方）、散歩（回数・時間・コース）、トイレ（場所・回数）、苦手なこと・こわがるもの、かかりつけの動物病院、飼い主さんの緊急連絡先。',
          'ワクチンの接種日やノミ・マダニ予防の日も、ペットホテルで聞かれることがあります。Petto の「予定」に入れておくと、シートに自動で入ります。',
        ],
      },
    ],
    steps: ['預けるペットを選ぶ', 'ごはん・お薬・散歩などを入れる（登録した情報は自動で入る）', '「印刷する」で A4 に印刷して渡す'],
    faq: [{ q: '旅行や防災の持ち物も準備したい', a: 'ペット連れの旅行や避難の持ち物は、持ち物チェックリスト（Mochimono）の「防災」や「旅行」が便利です。フード・水・薬・トイレ用品・リード・ケージなどを確認できます。' }, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。ペットの情報・写真・記録はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 犬・猫の年齢換算・ごはんの量・お世話の記録">`,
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
        applicationCategory: 'LifestyleApplication',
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
      name: `${p.id === 'top' ? 'Petto' : p.name}の使い方`,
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

/** 説明・表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表・目安</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'Petto（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（目安です・データは送信しません）</h2>
  <p>年齢の換算・ごはんの量・おやつの上限・体重の増減の表示は、一般的な計算式や換算表にもとづく目安です。病気かどうかの判断や、ごはん・薬・予防の量や時期を決めるものではありません。パッケージの表示と獣医師の指示を優先し、体調の変化は獣医師に相談してください。</p>
  <p>ペットの名前・写真・体重・費用・連絡先などの入力内容は、この端末のブラウザ（localStorage）にだけ保存し、外部には一切送信しません。ブラウザのデータを消したり、端末を変えたりすると消えるので、ときどき「もっと」→「バックアップを書き出す」で保存してください。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">犬・猫の計算と記録のページ</h2>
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
      <li><a href="${base}inu-nenrei/">犬の年齢</a></li>
      <li><a href="${base}neko-nenrei/">猫の年齢</a></li>
      <li><a href="${base}inu-gohan-ryou/">ごはんの量</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">計算は目安です。体調の変化は獣医師に相談してください。入力内容はこの端末の中だけに保存し、外部に送信しません。</p>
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
