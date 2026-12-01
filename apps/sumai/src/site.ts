/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 * 表の数値は src/core の計算関数から作る（画面の計算と食い違わないように）。
 */
import { chukaiLimit, hiwari, initialCosts, movingEstimate, rentFromNenshu, rentFromTedori, tenantShare, totalCost } from './core/calc.ts';
import { DISTANCES, PEOPLE } from './core/config.ts';
import { emptyBukken } from './core/store.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Sumai';
export const APP_NAME_JA = 'すまい';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/sumai/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Sumai';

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
  /** 最初の画面（t=画面&f=場所&p=指定。? なし） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  priority: string;
};

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;
const man = (n: number) => `${(n / 10000).toLocaleString('ja-JP')}万円`;

// ---- よく出る質問 ----

const FAQ_FREE: Faq = { q: '無料ですか？ 登録は必要ですか？', a: '無料で、会員登録・ログイン・メールアドレスの入力もいりません。ページを開いたらすぐに計算できます。ホーム画面に追加すればアプリのように使え、一度開けばオフラインでも動きます。' };
const FAQ_DATA: Faq = { q: '入力した収入や物件の情報は送信されますか？', a: '送信しません。計算はすべてブラウザの中で行い、保存した物件や入力の途中はこの端末のブラウザ（localStorage）にだけ残ります。運営者のサーバーにも残りません。' };
const FAQ_SHARE: Faq = { q: '家族やパートナーに物件の条件を送れますか？', a: '「初期費用」の「共有 URL」で、物件の条件（家賃・敷金・礼金など）だけを URL にできます。手取り・年収・メモは含みません。受け取った人がその URL を開くと、同じ条件で初期費用が計算されます。' };
const FAQ_CHUKAI: Faq = { q: '仲介手数料の上限はいくらですか？', a: '国土交通省の告示で、貸主と借主から受け取る合計で家賃の 1 か月分＋消費税が上限です。居住用の部屋では、借主の承諾がなければ借主から受け取れるのは 0.5 か月分＋消費税までとされています。家賃 8 万円なら上限は 88,000 円、0.5 か月分なら 44,000 円です。' };
const FAQ_HIWARI: Faq = { q: '日割り家賃はどう計算しますか？', a: '多いのは「月額 × 入居日から月末までの日数 ÷ その月の日数」です。ほかに 30 日で割る方法や、年額を 365 日で割る方法もあり、契約・管理会社によって違います。Sumai では 3 つの方法を選べ、円未満は切り捨てで計算します。' };
const FAQ_MEYASU: Faq = { q: '家賃は手取りの何割が目安ですか？', a: 'よく言われるのは「手取りの 3 分の 1 まで」で、貯金をしっかりしたいなら 25% くらいが余裕のある目安です。どちらも出典のない一般的な目安なので、生活費の内訳から逆算する方法でも確かめてみてください。' };
const FAQ_LOAN: Faq = { q: '家を買う場合の住宅ローンも計算できますか？', a: 'Sumai は賃貸と住み替えに特化しています。住宅ローンの返済額・借入可能額は、同じサイトの「お金の計算まとめ（Sanyo）」で計算できます。' };
const FAQ_GENERAL: Faq = { q: '表示される金額は正確ですか？', a: '入力した金額と一般的な計算方法にもとづく目安です。初期費用・更新料・退去費用は物件や契約で違い、引っ越し料金は会社や日にちで大きく変わります。契約の前に、必ず見積もり・重要事項説明・契約書で確かめてください。' };

const BASE_FAQ = [FAQ_FREE, FAQ_DATA];

// ---- 表（計算関数から作る）----

const SAMPLE = emptyBukken({ id: 'sample', rent: 70000, kanri: 5000, moveIn: '2027-03-20' });

const tedoriTable = (): QuickTable => ({
  caption: '手取り別の家賃の目安（管理費込み）',
  head: ['手取り（月）', '余裕をもって（25%）', '上限の目安（3 分の 1）'],
  rows: [150000, 180000, 200000, 220000, 250000, 300000, 350000, 400000].map((t) => {
    const r = rentFromTedori(t);
    return [yen(t), yen(r[0].amount), yen(r[1].amount)];
  }),
  note: '出典のない一般的な目安です。住宅手当がある場合はその額を足して考えます。',
});

const nenshuTable = (): QuickTable => ({
  caption: '年収別の家賃の目安（年収 × 割合 ÷ 12）',
  head: ['年収（額面）', '20%', '25%', '30%'],
  rows: [2_500_000, 3_000_000, 3_500_000, 4_000_000, 4_500_000, 5_000_000, 6_000_000, 7_000_000].map((n) => [man(n), ...rentFromNenshu(n).map((r) => yen(r.amount))]),
  note: '額面の年収から計算した一般的な目安です。入居審査では「家賃は月収の 3 分の 1 以下（年収が家賃の 36 倍以上）」がよく言われます。',
});

const chukaiTable = (): QuickTable => ({
  caption: '家賃別の仲介手数料（消費税 10% 込み）',
  head: ['家賃', '上限（1 か月＋税）', '0.5 か月＋税'],
  rows: [50000, 60000, 70000, 80000, 90000, 100000, 120000, 150000].map((r) => [yen(r), yen(chukaiLimit(r)), yen(chukaiLimit(r, 5))]),
  note: '管理費・共益費を含めない家賃で計算しています（契約によります）。',
});

const hiwariTable = (): QuickTable => ({
  caption: '月額 7.5 万円（家賃＋管理費）の日割りの例',
  head: ['入居日', 'その月の日数で割る', '30 日で割る', '年額 ÷ 365（366）日'],
  rows: ['2027-02-15', '2028-02-15', '2027-03-20', '2027-04-10', '2027-04-25', '2027-05-31'].map((d) => {
    const [, m, dd] = d.split('-').map(Number);
    const y = d.slice(0, 4);
    return [`${y}年${m}月${dd}日${y === '2028' ? '（うるう年）' : ''}`, yen(hiwari(75000, d, 'actual')!.amount), yen(hiwari(75000, d, 'd30')!.amount), yen(hiwari(75000, d, 'y365')!.amount)];
  }),
  note: '入居日から月末までの日数で計算し、円未満は切り捨てています。',
});

const shokiTable = (): QuickTable => {
  const r = initialCosts(SAMPLE);
  return {
    caption: '家賃 7 万円・管理費 5 千円・3 月 20 日入居の初期費用の例',
    head: ['項目', '金額'],
    rows: [...r.lines.filter((l) => l.amount).map((l) => [l.label, yen(l.amount)]), ['合計', `${yen(r.total)}（家賃の約 ${r.months} か月分）`]],
    note: '敷金・礼金 各 1 か月、保証料 50%、火災保険 2 万円、鍵交換 16,500 円の場合（一般的な目安の初期値）。物件によって大きく違います。',
  };
};

const shikiTable = (): QuickTable => ({
  caption: '敷金・礼金の月数による初期費用の違い（家賃 7 万円・管理費 5 千円）',
  head: ['敷金 / 礼金', '初期費用の合計'],
  rows: (
    [
      [0, 0],
      [10, 0],
      [0, 10],
      [10, 10],
      [20, 10],
      [20, 20],
    ] as const
  ).map(([s, k]) => [`${s / 10} か月 / ${k / 10} か月`, yen(initialCosts({ ...SAMPLE, shikiM10: s, reikinM10: k }).total)]),
  note: '3 月 20 日入居・前家賃あり・仲介手数料 1 か月＋税の場合。',
});

const movingTable = (): QuickTable => ({
  caption: '引っ越し料金の一般的な目安（通常期・荷物ふつう）',
  head: ['人数', ...DISTANCES.slice(0, 4).map((d) => d.label.replace(/（.*/, ''))],
  rows: PEOPLE.map((p) => [p.label, ...DISTANCES.slice(0, 4).map((d) => {
    const e = movingEstimate({ distance: d.id, people: p.id, load: 'normal', busy: false });
    return `${man(e.min)}〜${man(e.max)}`;
  })]),
  note: '出典のない一般的な目安です。3〜4 月の繁忙期は 1.3〜2 倍になることがあります。必ず複数の会社から見積もりを取ってください。',
});

const koushinTable = (): QuickTable => ({
  caption: '家賃 7 万円・管理費 5 千円の部屋に住んだ年数と総額（更新料 1 か月・2 年ごと）',
  head: ['住む年数', '更新の回数', '総額（初期費用こみ）', '1 か月あたり'],
  rows: [1, 2, 3, 4, 6, 8, 10].map((y) => {
    const t = totalCost(SAMPLE, y * 12);
    return [`${y} 年`, `${t.renewals} 回`, yen(t.total), yen(t.perMonth)];
  }),
  note: 'ちょうど 2 年・4 年で退去すれば、その時の更新料はかかりません。保証会社の更新 1 万円/年、火災保険 2 万円/2 年を含みます。',
});

const taikyoTable = (): QuickTable => ({
  caption: 'クロス（壁紙）の張り替え費用 6 万円のうち、借主のせいの傷で負担する目安',
  head: ['住んだ年数', '借主の負担の目安'],
  rows: [0, 1, 2, 3, 4, 5, 6].map((y) => [`${y} 年`, yen(tenantShare(60000, 6, y * 12))]),
  note: '国土交通省のガイドラインの「耐用年数 6 年で残存価値 1 円」の考え方で、張り替えが必要な範囲すべてが借主の過失の場合。ふつうの日焼けや画びょうの穴などは原則として貸主の負担です。',
});

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: '家賃・初期費用・引っ越しの計算',
  title: '家賃・初期費用・引っ越し費用の計算｜手取りから家賃の目安・物件の比較｜Sumai（すまい）',
  description: '無料・登録なしの賃貸の計算ツール。手取り・年収から家賃の目安、敷金・礼金・仲介手数料・日割り家賃まで初期費用を計算、物件を住む年数の総額で比較、引っ越し費用の目安、更新料・退去費用・住み替えの比較。入力は外部に送信しません。',
  h1: '家賃・初期費用・引っ越しの計算',
  lead: '家賃の目安から、初期費用・物件の比較・引っ越し・更新や退去まで。部屋探しのお金をまとめて計算できます。入力した内容は外部に送らず、この端末の中だけで計算します。',
  init: '',
  sections: [
    {
      h: 'できること',
      body: [
        '家賃の目安: 手取り（25%・3 分の 1）、年収（20〜30%）、生活費の内訳からの逆算、住みたい部屋の家賃から必要な収入。一人暮らし・二人暮らし・家族、都市部・地方の注意。',
        '初期費用: 敷金・礼金・仲介手数料（上限の考え方つき）・前家賃・入居日からの日割り家賃・保証会社・火災保険・鍵交換・消毒・フリーレントを物件ごとに入れて合計。交渉で減らせるかもしれない項目のヒント。',
        '物件の比較: 保存した物件を、住む年数ぶんの家賃・更新料まで含めた総額と 1 か月あたりで比較。いちばん安い物件と、何か月で逆転するかがわかります。',
        '引っ越し: 距離・人数・荷物の量・時期からの料金の目安と、初期費用・家具家電・退去費用を合わせた全体の予算。',
        '更新・退去: 更新料を含めた住み続ける費用、住み替えとの比較と損益分岐、原状回復のガイドラインにもとづく退去費用の考え方。',
        '便利機能: 物件の保存と比較表（この端末だけ）、共有 URL（条件だけ）、印刷、ダークモード、キーボード操作、ホーム画面に追加・オフライン。',
      ],
    },
    {
      h: '住宅ローンは Sanyo で',
      body: ['Sumai は賃貸と住み替えの計算に特化しています。家を買うときの住宅ローンの返済額や借入可能額は、同じサイトのお金の計算まとめ（Sanyo）で計算できます。'],
    },
  ],
  steps: ['「家賃の目安」で手取りや年収から、無理のない家賃を確かめる', '気になる物件を「初期費用」に入れて、比較表に保存する', '「物件の比較」で住む年数ぶんの総額を比べ、「引っ越し費用」で全体の予算を出す'],
  faq: [...BASE_FAQ, FAQ_MEYASU, FAQ_CHUKAI, FAQ_HIWARI, FAQ_SHARE, FAQ_LOAN, FAQ_GENERAL],
  tables: [],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'yachin-meyasu',
    path: 'yachin-meyasu/',
    name: '手取りから家賃の目安',
    title: '家賃の目安は手取りの何割？手取りから計算｜早見表つき｜Sumai（すまい）',
    description: '手取りから家賃の目安を計算。よく言われる「手取りの 3 分の 1」と、余裕のある 25%、生活費の内訳から逆算する方法。手取り 15〜40 万円の早見表、住宅手当がある場合も。無料・登録なし。',
    h1: '手取りから家賃の目安を計算',
    lead: '手取りの月収を入れるだけで、家賃（管理費込み）の目安がわかります。「3 分の 1」だけでなく、生活費から逆算した上限も確かめられます。',
    init: 't=meyasu',
    sections: [
      { h: '家賃は手取りの 25%〜3 分の 1 が目安', body: ['よく言われる目安は「家賃は手取りの 3 分の 1 まで」です。手取り 21 万円なら 7 万円です。ただ、貯金をしっかりしたい・奨学金の返済がある・車を持っているといった場合は、25%（手取り 21 万円なら 52,500 円）くらいにすると余裕が出ます。', '家賃は管理費・共益費を含めた「毎月払う額」で考えます。家賃 6.5 万円・管理費 5 千円なら 7 万円です。'] },
      { h: '生活費から逆算すると、自分に合った上限がわかる', body: ['手取りから、食費・水道光熱費・スマホ代・交通費・交際費などの生活費と貯金を引いた残りが、家賃にあてられる上限です。「生活費から逆算」を選ぶと、一般的な目安の額が入るので、自分の額に直して使ってください。'] },
    ],
    steps: ['「手取りから」を選ぶ', '手取りの月収と、あれば住宅手当を入れる', '25% と 3 分の 1 の目安を見る。「生活費から逆算」でも確かめる'],
    faq: [FAQ_MEYASU, { q: '手取りがわからないときは？', a: '給与明細の「差引支給額」が手取りです。まだ働いていない場合は、同じサイトの「お金の計算まとめ（Sanyo）」の手取り計算で、額面の月収から手取りのおおよそを計算できます。' }, { q: '住宅手当がある場合は？', a: '住宅手当・家賃補助の額を入れると、目安に足して計算します。手当は課税されることが多いので、手取りに含まれているかも確かめてください。' }, ...BASE_FAQ],
    tables: [tedoriTable()],
    priority: '0.9',
  },
  {
    id: 'yachin-nenshu',
    path: 'yachin-nenshu/',
    name: '年収から家賃の目安',
    title: '年収から家賃の目安を計算｜年収の何割？入居審査の目安も｜Sumai（すまい）',
    description: '年収（額面）から家賃の目安を計算。年収の 20%・25%・30% と、入居審査でよく言われる「年収は家賃の 36 倍」。年収 250〜700 万円の早見表。住みたい部屋の家賃から必要な年収も逆算。',
    h1: '年収から家賃の目安を計算',
    lead: '額面の年収から、家賃の目安を 3 つの割合で計算します。住みたい部屋の家賃から、必要な年収・手取りを逆算することもできます。',
    init: 't=meyasu&p=nenshu',
    sections: [
      { h: '年収の 20〜30% ÷ 12 か月が目安', body: ['年収から考えるときは、年収の 20〜30% を年間の家賃とし、12 か月で割ります。年収 360 万円なら月 6 万〜9 万円です。額面の年収には税金や社会保険料が含まれるので、手取りから考える方法とあわせて確かめると安心です。'] },
      { h: '入居審査の目安は「年収が家賃の 36 倍」', body: ['入居審査でよく言われる目安は「家賃は月収の 3 分の 1 以下」、つまり年収が家賃の 36 倍以上です。家賃 8 万円なら年収 288 万円以上が目安になります。保証会社・管理会社によって基準は違い、貯金や勤続年数なども見られます。'] },
    ],
    steps: ['「年収から」を選ぶ', '額面の年収（源泉徴収票の支払金額）を入れる', '20%・25%・30% の目安を見る。「家賃から必要な収入」で逆算もできる'],
    faq: [{ q: '年収 300 万円だと家賃はいくらが目安？', a: '年収の 25% なら月 62,500 円、30% なら 75,000 円が目安です。手取りに直すと月 20 万円前後のことが多いので、手取りの 3 分の 1（約 6.7 万円）と大きくは変わりません。' }, { q: '二人の収入を合わせて考えてもいい？', a: '計算はできますが、入居審査では契約者 1 人の収入で見られることが多いです。片方の収入だけでも払える額か、あわせて確かめるのがおすすめです。' }, FAQ_LOAN, ...BASE_FAQ],
    tables: [nenshuTable()],
    priority: '0.8',
  },
  {
    id: 'shoki-hiyou',
    path: 'shoki-hiyou/',
    name: '賃貸の初期費用の計算',
    title: '賃貸の初期費用を計算｜敷金・礼金・仲介手数料・日割り家賃の合計｜Sumai（すまい）',
    description: '賃貸の初期費用を物件ごとに計算。敷金・礼金・仲介手数料・前家賃・入居日からの日割り家賃・保証会社・火災保険・鍵交換・消毒・フリーレント。家賃の何か月分かも表示。保存して比較・共有 URL・印刷。',
    h1: '賃貸の初期費用を計算',
    lead: '募集図面や見積もりの金額を入れると、初期費用の合計と内訳が出ます。入居日を入れれば日割り家賃も自動で計算します。',
    init: 't=shoki',
    sections: [
      { h: '初期費用は家賃の 4〜6 か月分になることが多い', body: ['賃貸の初期費用は、敷金・礼金・仲介手数料・前家賃・日割り家賃・保証会社の保証料・火災保険・鍵交換などの合計です。敷金・礼金がそれぞれ 1 か月なら、家賃の 5 か月分前後になることがよくあります（一般的な目安）。', '敷金は退去時に原状回復の費用などを引いて返ってくる預け金、礼金は返ってこないお礼のお金です。'] },
      { h: '見積もりのチェックポイント', body: ['仲介手数料が家賃の 1 か月分＋消費税を超えていないか、消毒・抗菌やサポート料などの任意の費用が入っていないか、日割り家賃の計算のしかた（その月の日数・30 日）、前家賃が何か月分かを確かめましょう。'] },
    ],
    steps: ['家賃・管理費・敷金・礼金を入れる', '入居日と、保証会社・火災保険・鍵交換などの費用を入れる', '合計と内訳を確かめ、「比較表に保存」でほかの物件と比べる'],
    faq: [{ q: '初期費用はいつまでに払いますか？', a: '多くは契約の前（申込み・審査のあと、契約日まで）に振り込みます。引っ越し料金や家具家電の費用も重なるので、「引っ越し費用」で全体の予算も出しておくと安心です。' }, FAQ_CHUKAI, FAQ_HIWARI, FAQ_SHARE, FAQ_GENERAL, ...BASE_FAQ],
    tables: [shokiTable()],
    priority: '0.9',
  },
  {
    id: 'hiwari-yachin',
    path: 'hiwari-yachin/',
    name: '日割り家賃の計算',
    title: '日割り家賃の計算｜入居日から月末まで・うるう年の 2 月も｜Sumai（すまい）',
    description: '入居日から月末までの日割り家賃を計算。その月の日数で割る・30 日で割る・年額 ÷ 365 日の 3 つの方法、うるう年の 2 月（29 日）にも対応。管理費込み・円未満切り捨て。早見表つき。',
    h1: '日割り家賃を計算',
    lead: '入居日を入れるだけで、その月の日割り家賃を計算します。契約で決まっている計算のしかたを選べます。',
    init: 't=shoki&f=hiwari',
    sections: [
      { h: '日割り家賃の計算式', body: ['その月の日数で割る: 月額 × 入居日から月末までの日数 ÷ その月の日数（30・31 日、2 月は 28 日・うるう年は 29 日）', '30 日で割る: 月額 × 日数 ÷ 30（31 日の月でも 30 日分まで）', '年額で割る: 月額 × 12 × 日数 ÷ 365 日（うるう年は 366 日）', '月額は家賃＋管理費・共益費です。どの方法かは契約・管理会社によって違うので、見積もりや契約書で確かめてください。'] },
      { h: '入居日で初期費用が変わる', body: ['月の後半に入居すると日割りは少なくなりますが、翌月分の前家賃もいっしょに払うのが一般的です。1 日入居ならその月は 1 か月分になります。家賃が発生する日（契約開始日）を調整できると、二重家賃を減らせることがあります。'] },
    ],
    steps: ['家賃・管理費を入れる', '入居日（家賃が発生する日）を選ぶ', '計算のしかたを契約に合わせて選ぶと、日割りの額と計算式が出る'],
    faq: [FAQ_HIWARI, { q: 'うるう年の 2 月はどうなりますか？', a: 'その月の日数で割る方法では、うるう年の 2 月は 29 日で割ります。2028 年 2 月 15 日入居なら 15/29 日分です。年額で割る方法では 366 日で割ります。' }, { q: '退去するときも日割りになりますか？', a: '退去の月を日割りにするか、1 か月分（月割り）にするかは契約によります。解約予告の期限とあわせて契約書で確かめてください。' }, ...BASE_FAQ],
    tables: [hiwariTable()],
    priority: '0.8',
  },
  {
    id: 'chukai-tesuryo',
    path: 'chukai-tesuryo/',
    name: '仲介手数料の上限',
    title: '仲介手数料の上限は家賃 1 か月＋税｜0.5 か月の考え方と計算｜Sumai（すまい）',
    description: '賃貸の仲介手数料の上限を計算。国土交通省の告示で、貸主・借主から合計で家賃 1 か月分＋消費税、居住用は承諾がなければ借主から 0.5 か月分＋消費税まで。家賃別の早見表つき。',
    h1: '仲介手数料の上限を計算',
    lead: '家賃を入れると、仲介手数料の上限（1 か月＋消費税）と 0.5 か月＋消費税の額がすぐにわかります。見積もりの額が上限を超えていないかも確かめられます。',
    init: 't=shoki&f=chukai',
    sections: [
      { h: '上限は「家賃 1 か月分＋消費税」', body: ['宅地建物取引業者が受け取れる報酬の上限は、国土交通省の告示「宅地建物取引業者が宅地又は建物の売買等に関して受けることができる報酬の額」で決まっています。貸借の媒介では、貸主と借主の双方から受け取る合計で家賃の 1 か月分＋消費税以内です。', '居住用の建物では、依頼者の一方（借主など）から受け取る額は、承諾を得ている場合を除き 0.5 か月分＋消費税以内とされています。'] },
      { h: '1 か月分を請求されたら', body: ['申込みのときなどに 1 か月分で承諾している場合もあります。気になるときは、どこで承諾したことになっているかを不動産会社に確かめてみましょう。家賃に管理費を含めて計算していないかも見てみてください。'] },
    ],
    steps: ['家賃を入れる', '仲介手数料の選び方で上限と 0.5 か月の額を見る', '見積もりの額を「金額で入れる」に入れると、上限を超えていないか確かめられる'],
    faq: [FAQ_CHUKAI, { q: '仲介手数料に消費税はかかりますか？', a: 'かかります（10%）。家賃や敷金・礼金（居住用）は非課税ですが、仲介手数料は不動産会社へのサービスの対価なので課税されます。' }, { q: '管理費・共益費も含めて計算しますか？', a: '一般には家賃だけで計算します。Sumai も家賃だけで計算しています。契約によって扱いが違うことがあるので、見積もりで確かめてください。' }, ...BASE_FAQ],
    tables: [chukaiTable()],
    priority: '0.8',
  },
  {
    id: 'shikikin-reikin',
    path: 'shikikin-reikin/',
    name: '敷金・礼金の計算',
    title: '敷金・礼金とは？月数で変わる初期費用を計算｜返ってくるお金の目安も｜Sumai（すまい）',
    description: '敷金と礼金の違いと、月数による初期費用の違いを計算。敷金 0・礼金 0 の物件の注意点、退去時に敷金が返ってくる額の考え方（原状回復のガイドライン）。無料・登録なし。',
    h1: '敷金・礼金と初期費用の計算',
    lead: '敷金・礼金の月数を変えると、初期費用がいくら変わるかすぐにわかります。退去時に敷金が返ってくる額の考え方も確かめられます。',
    init: 't=shoki',
    sections: [
      { h: '敷金は返ってくる、礼金は返ってこない', body: ['敷金は家賃の滞納や、退去時の原状回復（借主のせいの傷の修理など）にあてるための預け金で、残りは返ってきます。礼金は大家さんへのお礼で、返ってきません。どちらも家賃の 0〜2 か月分がよくある範囲です（一般的な目安）。'] },
      { h: '「敷金・礼金 0」の物件の注意点', body: ['敷金がない物件では、退去時のクリーニング費用などを別に払う特約があったり、短期間で解約すると違約金がかかったりすることがあります。初期費用だけでなく、住む年数の総額と契約の内容で比べましょう。'] },
    ],
    steps: ['家賃と敷金・礼金の月数を選ぶ', '初期費用の合計を見る', '比較表に保存して、敷金・礼金なしの物件と総額で比べる'],
    faq: [{ q: '敷金はいくら返ってきますか？', a: '退去時に、借主の故意・過失による傷の修理費などを引いた残りが返ってきます。ふつうに暮らしてできた傷み（日焼け・家具の跡など）は原則として貸主の負担です。「更新・退去」で考え方の目安を計算できます。' }, { q: '礼金は交渉できますか？', a: '空室が長い物件や閑散期は、減額に応じてもらえる場合があります。必ず下がるわけではないので、ていねいに相談してみましょう。' }, ...BASE_FAQ],
    tables: [shikiTable()],
    priority: '0.7',
  },
  {
    id: 'yachin-koushou',
    path: 'yachin-koushou/',
    name: '家賃交渉と初期費用を抑えるコツ',
    title: '家賃交渉・初期費用を抑えるコツ｜減らせるかもしれない費用がわかる｜Sumai（すまい）',
    description: '家賃交渉や初期費用の値下げの考え方。礼金・仲介手数料・消毒などの任意の費用・フリーレント・入居日の調整など、物件の条件から減らせるかもしれない項目をヒント表示。無料・登録なし。',
    h1: '家賃交渉と初期費用を抑えるコツ',
    lead: '物件の条件を入れると、交渉や見直しで減らせるかもしれない項目を表示します。必ず下がるわけではありませんが、相談するときの手がかりになります。',
    init: 't=shoki&f=shoki-result',
    sections: [
      { h: '交渉しやすい時期と項目', body: ['引っ越しが少ない 5〜8 月・11〜12 月ごろや、空室が長い物件は、相談に応じてもらえることがあります（一般的な傾向）。家賃そのものより、礼金・フリーレント（最初の 1 か月無料など）・入居日の調整のほうが受け入れられやすいこともあります。', '消毒・抗菌、サポート料などは任意のオプションのことがあり、外せる場合があります。火災保険も、条件を満たせば自分で選べる場合があります。'] },
      { h: '交渉のときに気をつけること', body: ['強い言い方や、申込みのあとの急な値下げの要求は、印象を悪くすることがあります。「この条件なら申し込みたい」と具体的に伝えるのが一般的です。人気の物件・繁忙期は、交渉しているあいだに他の人に決まることもあります。'] },
    ],
    steps: ['物件の条件を入れる', '「減らせるかもしれない費用」を確かめる', '条件を変えたものをコピーして保存し、比較表で差を見る'],
    faq: [{ q: '家賃は値下げしてもらえますか？', a: '物件や時期によります。家賃は毎月の収入なので下げにくく、礼金やフリーレントなら応じてもらえる場合もあります。必ず下がるものではありません。' }, FAQ_CHUKAI, { q: '交渉したら審査に落ちますか？', a: 'ていねいな相談なら、それだけで不利になることは少ないとされますが、大家さんや管理会社の考えによります。無理な要求は避けましょう。' }, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
  {
    id: 'bukken-hikaku',
    path: 'bukken-hikaku/',
    name: '物件の比較',
    title: '賃貸物件を比較｜初期費用と家賃を住む年数の総額で比べる｜Sumai（すまい）',
    description: '気になる賃貸物件を比較表に並べて、初期費用・家賃・更新料を住む年数の総額と 1 か月あたりで比較。いちばん安い物件と、月額が安い物件が何か月で逆転するかがわかります。印刷・共有 URL。',
    h1: '賃貸物件を総額で比較',
    lead: '初期費用が安い物件と、家賃が安い物件。どちらが得かは住む年数で変わります。保存した物件を、住む年数ぶんの総額で並べて比べられます。',
    init: 't=hikaku',
    sections: [
      { h: '「総額 ÷ 住む月数」で比べる', body: ['初期費用・毎月の家賃と管理費・更新料・保証会社や火災保険の更新を、住む年数ぶん足した総額で比べます。総額を月数で割った「1 か月あたり」が、実質の家賃です。', '敷金は返ってくる可能性があるお金ですが、この比較では払うお金として数えています（退去費用がわからないため）。'] },
      { h: '何年住むかで逆転する', body: ['礼金・敷金が高いかわりに家賃が安い物件は、長く住むほど得になります。比較表では、初期費用の差を月額の差で割って、何か月で逆転するかも表示します。'] },
    ],
    steps: ['「初期費用」で物件を入れて「比較表に保存」を押す（2 件以上）', '「物件の比較」で住む年数を選ぶ', '総額・1 か月あたり・逆転する月数を見て、印刷や共有 URL で相談する'],
    faq: [{ q: '何件まで保存できますか？', a: '30 件まで、この端末のブラウザに保存できます。比較表では並べ替え・編集・削除（元に戻す）ができます。' }, { q: '比較表を家族に見せたいときは？', a: '「印刷」で紙や PDF にできます。物件ごとの「共有 URL」を送ると、相手の端末で同じ条件を開けます。' }, FAQ_SHARE, ...BASE_FAQ],
    tables: [koushinTable()],
    priority: '0.8',
  },
  {
    id: 'hikkoshi-hiyou',
    path: 'hikkoshi-hiyou/',
    name: '引っ越し費用の目安',
    title: '引っ越し費用の目安｜単身・家族、距離と繁忙期で計算｜Sumai（すまい）',
    description: '引っ越し料金の一般的な目安を、距離・人数・荷物の量・時期（3〜4 月の繁忙期）から幅で表示。新居の初期費用・家具家電・退去費用を合わせた引っ越し全体の予算も計算。見積もりのコツ。',
    h1: '引っ越し費用の目安を計算',
    lead: '距離・人数・荷物の量・引っ越す月を選ぶと、引っ越し料金の一般的な目安を幅で表示します。初期費用と合わせた全体の予算もわかります。',
    init: 't=hikkoshi',
    sections: [
      { h: '料金は「距離・荷物・時期」で決まる', body: ['引っ越し料金は、トラックの大きさ（荷物の量）・距離・作業員の人数・時期で大きく変わります。3 月〜4 月上旬の繁忙期は、通常期の 1.3〜2 倍になることもあります。ここで表示する金額は出典のない一般的な目安です。'] },
      { h: '安くするコツ', body: ['2〜3 社から見積もりを取る、平日・午後便・時間指定なし（フリー便）にする、月末を避ける、荷物を減らす（売る・捨てる）といった方法があります。単身で荷物が少なければ、単身向けのパックが合うこともあります。'] },
    ],
    steps: ['人数・荷物の量・距離・引っ越す月を選ぶ', '料金の目安（幅）を見る', '新居の初期費用・家具家電・退去費用を足して、全体の予算を出す'],
    faq: [{ q: '一人暮らしの引っ越し費用はいくら？', a: '同じ市内で荷物がふつうなら、通常期で 3 万〜5.5 万円が一般的な目安です。繁忙期や長距離ではもっと高くなります。必ず見積もりで確かめてください。' }, { q: '引っ越しのやることは？', a: '解約の連絡（解約予告の期限）、引っ越し会社の予約、電気・ガス・水道・ネット、郵便の転送、住所変更などです。期限の日付は同じサイトの「日付・年齢・和暦の計算（Hizuke）」で数えられます。' }, FAQ_GENERAL, ...BASE_FAQ],
    tables: [movingTable()],
    priority: '0.8',
  },
  {
    id: 'koushinryou',
    path: 'koushinryou/',
    name: '更新料の計算',
    title: '更新料の計算｜住み続ける総額と、更新前の住み替えの比較｜Sumai（すまい）',
    description: '賃貸の更新料（家賃 1 か月分など）を含めて、今の部屋に住み続けた総額を計算。更新事務手数料・保証会社・火災保険の更新も。更新のタイミングで住み替えた場合との比較と損益分岐。',
    h1: '更新料と住み続ける費用を計算',
    lead: '更新料の月数と次の更新までの月数を入れると、住み続けた総額がわかります。更新の前に住み替えるかどうかの比較にも使えます。',
    init: 't=sumi',
    sections: [
      { h: '更新料は 2 年ごとに家賃 1 か月分が多い', body: ['首都圏などでは、2 年ごとの契約更新のときに家賃 1 か月分程度の更新料を払うことが多いです（一般的な目安）。更新料がない地域・物件もあります。あわせて更新事務手数料、保証会社の更新料、火災保険の更新がかかることがあります。'] },
      { h: 'ちょうど満了で退去すれば更新料はかからない', body: ['更新料は、契約期間が終わって次の期間も住むときに払います。2 年契約で 2 年ちょうどで退去すれば払いません。住み替えを考えているなら、更新の前に決めると更新料のぶん得になります。'] },
    ],
    steps: ['今の家賃・管理費・更新料の月数・次の更新までの月数を入れる', '住み続ける年数を選んで総額を見る', '「住み替えと比べる」で新しい部屋と比べる'],
    faq: [{ q: '更新料は払わないといけませんか？', a: '契約書に更新料の定めがあり、額が高すぎなければ有効とされるのが一般的です（判断は個別の事情によります）。気になるときは消費者ホットライン（188）などに相談できます。' }, { q: '更新のときに家賃は上がりますか？', a: '大家さんから家賃の改定を相談されることがあります。合意できないときにどうなるかは状況によるので、管理会社とよく話し合いましょう。' }, ...BASE_FAQ],
    tables: [koushinTable()],
    priority: '0.7',
  },
  {
    id: 'taikyo-hiyou',
    path: 'taikyo-hiyou/',
    name: '退去費用の考え方',
    title: '退去費用の相場と考え方｜原状回復のガイドライン・経過年数で計算｜Sumai（すまい）',
    description: '賃貸の退去費用（原状回復）の考え方。国土交通省のガイドラインの「通常損耗は貸主負担」「クロスは耐用年数 6 年」をもとに、住んだ年数から借主の負担の目安と、敷金から返ってくる額を計算。',
    h1: '退去費用（原状回復）の考え方と計算',
    lead: '住んだ年数と見積もりの費用を入れると、ガイドラインの考え方による借主の負担の目安と、敷金から返ってくる額がわかります。請求が妥当か考える手がかりにしてください。',
    init: 't=sumi&f=taikyo',
    sections: [
      { h: 'ふつうの傷み・古くなったぶんは貸主の負担', body: ['国土交通省の「原状回復をめぐるトラブルとガイドライン（再改訂版）」では、ふつうに暮らしてできた傷み（家具の設置跡、日焼け、画びょうの穴など）や、年数が経って古くなったぶんは貸主の負担、借主の故意・過失・不注意による傷み（タバコのヤニ、ペットの傷、結露を放置したカビなど）は借主の負担、という考え方が示されています。'] },
      { h: '経過年数で負担は減る', body: ['クロス（壁紙）・カーペット・クッションフロアは耐用年数 6 年で、6 年で価値が 1 円まで下がる直線で考えるとされています。借主のせいの傷でも、3 年住んでいれば張り替え費用のおよそ半分、6 年以上ならごくわずかが負担の目安です。', 'ただし、特約の内容・傷の範囲によって変わるため、この計算は考え方の目安です。東京都の「賃貸住宅トラブル防止ガイドライン」もあわせて参考にしてください。'] },
    ],
    steps: ['住んだ年数と、預けた敷金を入れる', '見積もりの項目（クロス・カーペットなど）の費用と、借主のせいのぶんを選ぶ', '負担の目安と、敷金から返ってくる額を見る'],
    faq: [{ q: '退去費用の請求に納得できないときは？', a: '見積もりの内訳（どこを・どれだけ・いくら）と、入居時の写真や書類を確かめ、ガイドラインの考え方をもとに管理会社と話し合いましょう。消費者ホットライン（188）や自治体の相談窓口に相談できます。' }, { q: 'ハウスクリーニング代は払わないといけませんか？', a: 'ガイドラインでは原則として貸主の負担とされていますが、契約書に借主負担の特約があり、内容が明確で説明を受けている場合は払うことになるのが一般的です。' }, FAQ_GENERAL, ...BASE_FAQ],
    tables: [taikyoTable()],
    priority: '0.8',
  },
  {
    id: 'sumikae',
    path: 'sumikae/',
    name: '住み替えの比較',
    title: '住み替えと住み続けるはどっちが得？引っ越しの損益分岐を計算｜Sumai（すまい）',
    description: '今の部屋に住み続ける費用（更新料を含む）と、家賃の安い部屋に住み替える費用（初期費用・引っ越し・退去費用）を比較。何か月で引っ越し費用を取り戻せるか、損益分岐の月数を計算。',
    h1: '住み替えと住み続けるを比較',
    lead: '家賃が安い部屋に引っ越すと、何か月で初期費用や引っ越し代を取り戻せるか。住み続けた場合と、住む年数ぶんの総額で比べます。',
    init: 't=sumi&f=sumikae',
    sections: [
      { h: '住み替えの「一時的な費用」を取り戻せるか', body: ['住み替えには、新居の初期費用・引っ越し料金・今の部屋の退去費用がかかります。家賃が月 1 万円下がっても、一時的な費用が 40 万円なら取り戻すのに約 40 か月かかります。', '更新の前に住み替えれば、今の部屋の更新料がかからないぶん得になります。'] },
    ],
    steps: ['「初期費用」で住み替え先の物件を入れる', '「更新・退去」で今の部屋の家賃・更新料を入れる', '引っ越し料金と退去費用を入れて、総額と損益分岐の月数を見る'],
    faq: [{ q: '家賃が高い部屋に住み替える場合は？', a: '費用の面では取り戻せませんが、広さ・通勤時間・設備などの価値とくらべて決めることになります。総額の差を「1 か月あたりいくら」で考えると判断しやすくなります。' }, FAQ_LOAN, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
  {
    id: 'shinshakaijin',
    path: 'shinshakaijin/',
    name: '新社会人の一人暮らしの家賃',
    title: '新社会人の一人暮らし｜家賃の目安と初期費用・引っ越しの予算｜Sumai（すまい）',
    description: '新社会人・学生の一人暮らしの家賃の目安を初任給の手取りから計算。初期費用・引っ越し・家具家電を合わせた予算、住宅手当、入居審査の目安。春の繁忙期の注意も。',
    h1: '新社会人の一人暮らしの家賃と予算',
    lead: '初任給の手取りから無理のない家賃を確かめ、初期費用・引っ越し・家具家電まで、一人暮らしを始めるのに必要なお金の全体をつかめます。',
    init: 't=meyasu',
    sections: [
      { h: '初任給の手取りから考える', body: ['新社会人の 1 年目は、住民税がかからない（前年の所得がない）ため、2 年目から手取りが減ることがあります。家賃は 1 年目の手取りでぎりぎりにせず、余裕のある 25% くらいから考えると安心です。住宅手当がある会社では、その額も足して考えます。'] },
      { h: '最初にかかるお金は家賃の 6〜10 か月分になることも', body: ['初期費用（家賃の 4〜6 か月分が一般的な目安）に、引っ越し料金、家具・家電・カーテン・日用品がかかります。3〜4 月は引っ越し料金も高くなりがちなので、「引っ越し費用」で全体の予算を出しておきましょう。'] },
    ],
    steps: ['手取り（初任給）と住宅手当から家賃の目安を確かめる', '気になる物件の初期費用を入れて比べる', '「引っ越し費用」で家具家電も含めた全体の予算を出す'],
    faq: [{ q: '新社会人でも部屋を借りられますか？', a: '内定通知書や雇用契約書で収入の見込みを示して借りられることが多いです。親を連帯保証人にしたり、保証会社を使ったりします。審査の基準は会社によります。' }, FAQ_MEYASU, { q: '学生の一人暮らしの家賃は？', a: '仕送りやアルバイト代を「手取り」として入れると、同じように目安を計算できます。学生向けの物件・大学の紹介する物件も比べてみてください。' }, ...BASE_FAQ],
    tables: [tedoriTable()],
    priority: '0.7',
  },
  {
    id: 'dousei',
    path: 'dousei/',
    name: '同棲・二人暮らしの家賃',
    title: '同棲・二人暮らしの家賃の目安｜二人の手取りから計算・初期費用の分担｜Sumai（すまい）',
    description: '同棲・二人暮らしの家賃の目安を、二人の手取りと生活費から計算。間取りの目安、入居審査で見られる収入、初期費用の比較と共有 URL で物件の条件を相手に送る方法。',
    h1: '同棲・二人暮らしの家賃の目安',
    lead: '二人の手取りと、二人暮らしの生活費から無理のない家賃を計算します。物件の条件は共有 URL でパートナーに送って、同じ画面で比べられます。',
    init: 't=meyasu&p=two',
    sections: [
      { h: '二人の手取りを合わせても、片方で払えるかも確かめる', body: ['二人暮らしは 1LDK〜2DK が中心で、一人暮らしより家賃は上がりますが、光熱費や通信費は 2 倍にはなりません。「生活費から逆算」で二人暮らしの目安の額から計算できます。', '入居審査では契約者 1 人の収入で見られることが多く、片方が働けなくなったときにも払える額かを考えておくと安心です。'] },
      { h: '初期費用と家賃の分担', body: ['初期費用は家賃の何か月分にもなるので、どう分けるか先に話し合っておきましょう。折半、収入の比率で分ける、などの方法があります。立て替えた費用の精算には、同じサイトの「割り勘・立替の精算」も使えます。'] },
    ],
    steps: ['「二人暮らし」を選び、二人の手取りの合計を入れる', '生活費から逆算して、家賃の上限を確かめる', '物件の初期費用を入れ、共有 URL でパートナーに送って相談する'],
    faq: [{ q: '同棲の家賃は二人の手取りの何割？', a: '二人の手取りの合計の 25%〜3 分の 1 が一般的な目安ですが、片方の手取りの 3 分の 1 以内なら、どちらかの収入が減っても続けやすくなります。' }, FAQ_SHARE, { q: '契約は二人の名前でできますか？', a: '代表者 1 人が契約者になり、もう 1 人を同居人として届け出るのが一般的です。物件や管理会社によって違います。' }, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。計算結果は目安で、契約の内容を保証するものではありません。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した収入や物件の情報はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 家賃・初期費用・引っ越しの計算">`,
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
        applicationCategory: 'FinanceApplication',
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
      name: `${p.name}の使い方`,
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

/** 説明・表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表・計算例</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '家賃・初期費用・引っ越しの計算（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（計算は目安・入力は送信しません）</h2>
  <p>表示する金額は、入力した内容と一般的な計算方法にもとづく目安です。初期費用・更新料・退去費用は物件や契約で違い、引っ越し料金は会社や日にちで大きく変わります。出典のない値は「一般的な目安」と書いています。契約の前に、必ず見積もり・重要事項説明・契約書で確かめてください。</p>
  <p>手取り・年収・物件の条件などの入力は、ブラウザの中だけで計算し、外部には一切送信しません。保存した物件はこの端末のブラウザ（localStorage）にだけ残ります。家を買うときの住宅ローンの計算は <a href="${esc(appsRoot)}sanyo/loan/">お金の計算まとめ（Sanyo）のローン返済の計算</a> をどうぞ。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">部屋探しのお金の計算（用途別）</h2>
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
      <li><a href="${base}shoki-hiyou/">初期費用の計算</a></li>
      <li><a href="${base}yachin-meyasu/">家賃の目安</a></li>
      <li><a href="${base}bukken-hikaku/">物件の比較</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">免責: 計算結果は目安です。契約の内容・金額は、見積もり・重要事項説明・契約書で必ず確かめてください。入力した内容は外部に送信しません。</p>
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-init="${esc(p.init)}" data-apps="${esc(o.appsRoot ?? DEFAULT_APPS_ROOT)}"`);
}
