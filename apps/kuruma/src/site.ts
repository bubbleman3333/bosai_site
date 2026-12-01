/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 * 表の数値は src/core の計算関数から作る（画面の計算と食い違わないように）。
 */
import { annualFuel, gasCost, perKm, warikan } from './core/calc.ts';
import { DEFAULTS, JIBAISEKI_24, JIDOUSHA_ZEI, KEI_ZEI, KENSA_TESURYO, TAX_TABLE_YEAR } from './core/config.ts';
import { analyze, type Fill } from './core/fuel.ts';
import { monthlyOf } from './core/loan.ts';
import { ijiTotal, juryoZei } from './core/tax.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Kuruma';
export const APP_NAME_JA = 'くるま';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/kuruma/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Kuruma';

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

const yen = (n: number) => `${Math.round(n).toLocaleString('ja-JP')}円`;
const man = (n: number) => `${(n / 10000).toLocaleString('ja-JP')}万円`;
const f2 = (n: number) => n.toLocaleString('ja-JP', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f1 = (n: number) => n.toLocaleString('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const P = DEFAULTS.price;

// ---- よく出る質問 ----

const FAQ_FREE: Faq = { q: '無料ですか？ 登録は必要ですか？', a: '無料で、会員登録・ログイン・メールアドレスの入力もいりません。ページを開いたらすぐに計算できます。ホーム画面に追加すればアプリのように使え、一度開けばオフラインでも動きます。' };
const FAQ_DATA: Faq = { q: '入力した内容や給油の記録は送信されますか？', a: '送信しません。計算はすべてブラウザの中で行い、給油の記録や入力はこの端末のブラウザ（localStorage）にだけ残ります。運営者のサーバーにも残りません。機種変更に備えて「バックアップを保存」で JSON ファイルに残せます。' };
const FAQ_TAX_YEAR: Faq = { q: '税額はいつ時点のものですか？', a: `${TAX_TABLE_YEAR}時点で総務省などが公表している税額の表を使っています。税額や保険料は年度で変わることがあるため、表示は目安です。最新・正確な額は総務省・都道府県・市区町村の案内や納税通知書で確かめてください。` };
const FAQ_NENPI_HOW: Faq = { q: '燃費はどう計算しますか？', a: '満タン法で計算します。満タンにしてから次に満タンにするまでに走った距離を、2 回目に入れた量で割ります（途中で継ぎ足し給油をしたら、その量も足します）。たとえば 450 km 走って 30 L 入れたら 15 km/L です。' };
const FAQ_WARIKAN: Faq = { q: 'ガソリン代の割り勘の端数はどうしますか？', a: '決まりはないので仲間内で決めます。Kuruma では 1 円・10 円・100 円単位で切り捨てて 1 人あたりを出し、端数は運転した人（幹事）が持つ形にしています。集めすぎ・足りないが出ません。運転した人は払わない設定にもできます。' };
const FAQ_GENERAL: Faq = { q: '表示される金額は正確ですか？', a: '入力した数字と一般的な計算方法にもとづく目安です。実際の燃費は乗り方・季節・道路で変わり、税額・保険料・車検の費用は年度や車・依頼先で変わります。大きな買い物の前は、見積もりと公式の案内で確かめてください。' };
const FAQ_PRICE: Faq = { q: 'ガソリン価格は自動で入りますか？', a: '入りません。外部と通信しない作りのため、ガソリンや電気の単価は自分で入れます（初期値は例です）。給油のレシートや電気料金の明細の単価を入れると、より実際に近くなります。' };

const BASE_FAQ = [FAQ_FREE, FAQ_DATA];

// ---- 表（計算関数から作る）----

const gasTable = (): QuickTable => {
  const ns = [10, 15, 20, 25];
  return {
    caption: `走る距離と燃費ごとのガソリン代（単価 ${P} 円/L・片道）`,
    head: ['距離', ...ns.map((n) => `燃費 ${n} km/L`)],
    rows: [10, 30, 50, 100, 200, 300, 500].map((km) => [`${km} km`, ...ns.map((n) => yen(gasCost({ km, nenpi: n, price: P, roundTrip: false, toll: 0, parking: 0 })!.fuelCost))]),
    note: '距離 ÷ 燃費 × 単価で、円未満は四捨五入しています。往復なら 2 倍です。',
  };
};

const warikanTable = (): QuickTable => {
  const ps = [2, 3, 4, 5];
  return {
    caption: 'ガソリン代・高速代の合計と人数ごとの 1 人あたり（10 円単位・端数は運転した人）',
    head: ['合計', ...ps.map((p) => `${p} 人`)],
    rows: [3000, 5000, 8000, 10000, 15000, 20000].map((t) => [yen(t), ...ps.map((p) => yen(warikan(t, p, 10)!.each))]),
    note: '運転した人は「1 人あたり＋端数」を負担します（例: 10,000 円を 3 人なら 3,330 円ずつ、運転した人は 3,340 円）。',
  };
};

const tankaTable = (): QuickTable => {
  const ns = [10, 12, 15, 18, 20, 25];
  return {
    caption: 'ガソリン単価と燃費ごとの 1 km あたりの燃料代',
    head: ['単価', ...ns.map((n) => `${n} km/L`)],
    rows: [140, 150, 160, 170, 180, 190].map((p) => [`${p} 円/L`, ...ns.map((n) => `${f2(perKm(p, n))}円`)]),
    note: '単価 ÷ 燃費 です（小数第 2 位まで）。',
  };
};

const tsuukinTable = (): QuickTable => ({
  caption: `通勤の片道の距離ごとの燃料代（月 20 日・燃費 ${DEFAULTS.nenpi} km/L・${P} 円/L）`,
  head: ['片道', '1 か月の距離', '1 か月', '1 年'],
  rows: [3, 5, 10, 15, 20, 30].map((km) => {
    const m = Math.round(((km * 2 * 20) / DEFAULTS.nenpi) * P);
    return [`${km} km`, `${km * 40} km`, yen(m), yen(m * 12)];
  }),
  note: '通勤手当の額は会社の規程によります。非課税の上限は国税庁の案内で確かめてください。',
});

const zeiTable = (): QuickTable => ({
  caption: `自動車税（種別割）の年税額（自家用乗用車・${TAX_TABLE_YEAR}時点）`,
  head: ['総排気量', '2019 年 10 月以降に初回登録', '2019 年 9 月以前に初回登録', '13 年超（重課）'],
  rows: JIDOUSHA_ZEI.map((c) => [c.label, ...c.yen.map(yen)]),
  note: '出典: 総務省「自動車税・軽自動車税の税率」。電気自動車は 1 リットル以下の区分。グリーン化特例・減免は含めていません。年度で変わることがあります。',
});

const keiTable = (): QuickTable => ({
  caption: `軽自動車税（種別割）の年税額（四輪・自家用・${TAX_TABLE_YEAR}時点）`,
  head: ['区分', '2015 年 4 月以降に最初の検査', '2015 年 3 月以前', '13 年超（重課）'],
  rows: [KEI_ZEI.jouyou, KEI_ZEI.kamotsu].map((k) => [k.label, ...k.yen.map(yen)]),
  note: '出典: 総務省「自動車税・軽自動車税の税率」。市区町村の税で、4 月 1 日の持ち主に 1 年分がかかります（月割なし）。',
});

const IJI_FUTSU = ijiTotal({ kind: 'futsu', tax: 30500, juryo: juryoZei('futsu', 1.2, 'n')!, jibaiseki: JIBAISEKI_24.futsu, tesuryo: KENSA_TESURYO, seibi: DEFAULTS.seibi, hoken: DEFAULTS.hokenYear, maint: DEFAULTS.maintYear, parking: 0, other: 0, loan: 0, annualKm: DEFAULTS.annualKm, nenpi: DEFAULTS.nenpi, unitPrice: P });
const IJI_KEI = ijiTotal({ kind: 'kei', tax: KEI_ZEI.jouyou.yen[0], juryo: juryoZei('kei', 0, 'n')!, jibaiseki: JIBAISEKI_24.kei, tesuryo: KENSA_TESURYO, seibi: 40000, hoken: 60000, maint: 20000, parking: 0, other: 0, loan: 0, annualKm: DEFAULTS.annualKm, nenpi: 18, unitPrice: P });
const IJI_FUTSU_P = ijiTotal({ kind: 'futsu', tax: 30500, juryo: juryoZei('futsu', 1.2, 'n')!, jibaiseki: JIBAISEKI_24.futsu, tesuryo: KENSA_TESURYO, seibi: DEFAULTS.seibi, hoken: DEFAULTS.hokenYear, maint: DEFAULTS.maintYear, parking: 10000, other: 0, loan: 0, annualKm: DEFAULTS.annualKm, nenpi: DEFAULTS.nenpi, unitPrice: P });

const ijiTable = (): QuickTable => {
  const cols = [IJI_FUTSU, IJI_FUTSU_P, IJI_KEI];
  return {
    caption: `車の維持費の例（1 年・年 ${DEFAULTS.annualKm.toLocaleString('ja-JP')} km）`,
    head: ['項目', '1.5 L 普通車', '1.5 L・駐車場 月 1 万円', '軽自動車'],
    rows: [
      ...IJI_FUTSU.lines.filter((l) => l.id !== 'loan' && l.id !== 'other').map((l) => [l.label, ...cols.map((c) => yen(c.lines.find((x) => x.id === l.id)!.year))]),
      ['合計（1 年）', ...cols.map((c) => yen(c.year))],
      ['月々', ...cols.map((c) => yen(c.month))],
    ],
    note: `普通車は 2019 年 10 月以降登録の 1.5 L（税 30,500 円）・燃費 ${DEFAULTS.nenpi} km/L・任意保険 ${man(DEFAULTS.hokenYear)}、軽は燃費 18 km/L・任意保険 6 万円の例。保険・整備費は一般的な目安で、人と車で大きく違います。`,
  };
};

const shakenTable = (): QuickTable => {
  const ws = [1.0, 1.5, 2.0, 2.5];
  const ages = [
    ['eco', 'エコカー（本則）'],
    ['n', '13 年未満'],
    ['y13', '13 年経過'],
    ['y18', '18 年経過'],
  ] as const;
  return {
    caption: '自動車重量税（2 年分・自家用乗用）の目安',
    head: ['車両重量', ...ages.map((a) => a[1])],
    rows: [...ws.map((w) => [`〜${w.toFixed(1)} トン`, ...ages.map((a) => yen(juryoZei('futsu', w, a[0])!))]), ['軽自動車', ...ages.map((a) => yen(juryoZei('kei', 0, a[0])!))]],
    note: `出典: 国土交通省「自動車重量税額について」。エコカー減税の免税・軽減、新車の最初の車検（3 年分）は含めていません。自賠責保険（24 か月）は普通車 ${yen(JIBAISEKI_24.futsu)}・軽 ${yen(JIBAISEKI_24.kei)}（本土）。`,
  };
};

const shakenTotalTable = (): QuickTable => {
  const row = (label: string, kind: 'futsu' | 'kei', w: number, seibi: number) => {
    const j = juryoZei(kind, w, 'n')!;
    const jb = kind === 'futsu' ? JIBAISEKI_24.futsu : JIBAISEKI_24.kei;
    return [label, yen(j), yen(jb), yen(KENSA_TESURYO), yen(j + jb + KENSA_TESURYO), yen(j + jb + KENSA_TESURYO + seibi)];
  };
  return {
    caption: '車検の費用の目安（13 年未満・エコカー減税なし）',
    head: ['車', '重量税', '自賠責（24 か月）', '検査手数料', '法定費用の合計', `整備費を足した例`],
    rows: [row('軽自動車', 'kei', 0, 40000), row('〜1.0 トン', 'futsu', 1.0, 50000), row('〜1.5 トン', 'futsu', 1.5, 50000), row('〜2.0 トン', 'futsu', 2.0, 60000)],
    note: '整備費は軽 4 万円・普通車 5〜6 万円の例（一般的な目安）。車の状態や依頼先（ディーラー・車検専門店・ガソリンスタンドなど）で大きく変わります。',
  };
};

const loanTable = (): QuickTable => {
  const ys = [3, 5, 7];
  return {
    caption: 'カーローンの月々の返済額（年 3.0%・ボーナス払いなし）',
    head: ['借入額', ...ys.map((y) => `${y} 年（${y * 12} 回）`)],
    rows: [1_000_000, 1_500_000, 2_000_000, 2_500_000, 3_000_000, 4_000_000].map((p) => [man(p), ...ys.map((y) => yen(monthlyOf(p, 3, y)))]),
    note: '元利均等返済。円未満は四捨五入（金融機関によって数円違うことがあります）。',
  };
};

const evTable = (): QuickTable => {
  const ks = [5000, 8000, 10000, 15000];
  return {
    caption: `1 年の燃料代の比較（ガソリン ${P} 円/L・電気 ${DEFAULTS.elecPrice} 円/kWh）`,
    head: ['年間の走行距離', `ガソリン車 ${DEFAULTS.nenpi} km/L`, `ハイブリッド ${DEFAULTS.hybridNenpi} km/L`, `EV ${DEFAULTS.denpi} km/kWh`],
    rows: ks.map((k) => [`${k.toLocaleString('ja-JP')} km`, yen(annualFuel(k, DEFAULTS.nenpi, P)), yen(annualFuel(k, DEFAULTS.hybridNenpi, P)), yen(annualFuel(k, DEFAULTS.denpi, DEFAULTS.elecPrice))]),
    note: '燃費・電費・単価は例です。EV の電気代は自宅で充電するか急速充電かで大きく変わります。',
  };
};

const SAMPLE_FILLS: Fill[] = [
  { id: 's1', date: '2027-01-05', odo: 12000, liters: 32, amount: 5280, full: true },
  { id: 's2', date: '2027-01-14', odo: 12280, liters: 12, amount: 1980, full: false },
  { id: 's3', date: '2027-01-24', odo: 12590, liters: 26, amount: 4290, full: true },
  { id: 's4', date: '2027-02-08', odo: 13050, liters: 30, amount: 4950, full: true },
];
const nenpiTable = (): QuickTable => {
  const { rows } = analyze(SAMPLE_FILLS);
  return {
    caption: '満タン法の計算の例（途中に継ぎ足し給油あり）',
    head: ['日付', '走行距離', '給油量', '満タン', '燃費'],
    rows: rows.map((r) => [r.fill.date.replace(/-/g, '/'), `${r.fill.odo.toLocaleString('ja-JP')} km`, `${r.fill.liters} L`, r.fill.full ? '○' : '継ぎ足し', r.nenpi ? `${f1(r.nenpi)} km/L（${r.dist} km ÷ ${r.used} L）` : r.fill.full ? '起点' : '次の満タンに足す']),
    note: '1 月 24 日の燃費は、1 月 5 日からの 590 km を、継ぎ足しの 12 L と満タンの 26 L の合計 38 L で割って出します。',
  };
};

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'ガソリン代・燃費・車の維持費の計算',
  title: 'ガソリン代・燃費・車の維持費の計算と給油記録｜自動車税・ローンも｜Kuruma（くるま）',
  description: '無料・登録なしの車のお金の計算ツール。ガソリン代と割り勘・1 km あたりの単価、満タン法の燃費の記録とグラフ、自動車税・軽自動車税・車検費用・年間の維持費、カーローンと車種の比較、車検やオイル交換のリマインド。入力は外部に送信しません。',
  h1: 'ガソリン代・燃費・車の維持費の計算',
  lead: 'ガソリン代の割り勘から、給油の記録と燃費のグラフ、自動車税・車検・年間の維持費、ローンと車選びの比較まで。車のお金をまとめて計算できます。入力は外部に送らず、この端末の中だけで計算・保存します。',
  init: '',
  sections: [
    {
      h: 'できること',
      body: [
        'ガソリン代: 距離・燃費・単価からガソリン代（片道・往復）、高速代・駐車場を足した合計、人数での割り勘（端数は 1・10・100 円単位）、1 km あたりの単価、通勤の燃料代。EV の電気代と、ガソリン車・ハイブリッド・EV の比較。',
        '給油記録: 日付・オドメーター・給油量・金額を記録すると、満タン法で燃費を自動計算。継ぎ足し給油・記録漏れにも対応。燃費の推移と月ごとの金額のグラフ、月別・年別の集計、CSV の保存と読み込み、複数の車。',
        '税・維持費: 自動車税（種別割）・軽自動車税（種別割）を排気量と初回登録の時期から、重課・月割も。車検の重量税・自賠責・整備費の目安。任意保険・駐車場・燃料代を合わせた年間・月々・1 km あたりの維持費。',
        '比較・ローン: カーローンの月々の返済額と総支払額（ボーナス払い・残価の据え置き）、2 台の車を乗る年数ぶんの総額で比較、高い車の差額を何年で取り返せるか。',
        '点検・データ: 車検・点検・オイル交換・タイヤ交換・保険の満期を、ページを開いたときに表示（通知は送りません）。JSON のバックアップ、ダークモード、キーボード操作、ホーム画面に追加・オフライン。',
      ],
    },
    {
      h: '税額と費用は「目安」です',
      body: [`自動車税・軽自動車税は総務省が公表している ${TAX_TABLE_YEAR}時点の税額の表を内蔵しています。税額・保険料・費用は年度で変わることがあるので、表示は目安として使い、最新は総務省・都道府県・市区町村・国土交通省などの公式の案内や、納税通知書・見積もりで確かめてください。`],
    },
  ],
  steps: ['「ガソリン代」で距離と燃費・単価を入れて、ガソリン代と割り勘を出す', '給油のたびに「給油記録」で走行距離と給油量を記録して、燃費の推移を見る', '「税・維持費」で自動車税と年間の維持費を、「比較・ローン」で車選びとローンを計算する'],
  faq: [...BASE_FAQ, FAQ_NENPI_HOW, FAQ_WARIKAN, FAQ_TAX_YEAR, FAQ_PRICE, FAQ_GENERAL],
  tables: [],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'gasoline-dai',
    path: 'gasoline-dai/',
    name: 'ガソリン代の計算',
    title: 'ガソリン代の計算｜距離と燃費から往復・高速代込みの合計｜早見表つき｜Kuruma（くるま）',
    description: '走る距離・燃費・ガソリン単価からガソリン代を計算。往復・高速代・駐車場を足した合計、人数での割り勘、1 km あたりの単価も。距離と燃費ごとの早見表つき。無料・登録なし・入力は送信しません。',
    h1: 'ガソリン代を計算する',
    lead: '距離と燃費・単価を入れるだけで、ガソリン代がすぐ出ます。ドライブ・帰省・旅行の予算に。',
    init: 't=gas&f=gas-calc',
    sections: [
      { h: 'ガソリン代の計算式', body: ['ガソリン代 = 走る距離（km）÷ 燃費（km/L）× ガソリン単価（円/L）です。たとえば 100 km を燃費 15 km/L の車で、165 円/L のガソリンで走ると、100 ÷ 15 × 165 = 1,100 円です。', '往復なら距離を 2 倍にします。高速代・駐車場代は、ルートや時間帯で変わるので、自分で調べた額を入れて合計します（Kuruma は料金を外部から取ってきません）。'] },
      { h: '燃費は「実際の値」で計算すると近くなる', body: ['カタログの燃費（WLTC モード）より、実際の燃費は低くなることが多いです。「給油記録」で何回か記録すると、自分の車の平均燃費がわかり、ガソリン代の計算にそのまま使えます。'] },
    ],
    steps: ['片道の距離・燃費・ガソリン単価を入れる', '往復か片道かを選び、高速代・駐車場代があれば入れる', '合計と 1 km あたりの単価を見る。必要なら下の割り勘へ'],
    faq: [FAQ_PRICE, { q: 'ハイブリッド車や軽自動車でも使えますか？', a: '使えます。燃費（km/L）を車に合わせて入れてください。電気自動車（EV）は「電気自動車（EV）」を選ぶと、電費（km/kWh）と電気代の単価で計算します。' }, FAQ_WARIKAN, ...BASE_FAQ],
    tables: [gasTable()],
    priority: '0.9',
  },
  {
    id: 'nenpi',
    path: 'nenpi/',
    name: '燃費の計算（満タン法）',
    title: '燃費の計算方法｜満タン法で km/L を計算・記録してグラフに｜Kuruma（くるま）',
    description: '燃費を満タン法で計算。走った距離 ÷ 給油量ですぐ計算できるほか、給油の記録から燃費を自動計算して推移をグラフに。継ぎ足し給油の扱いも説明。無料・登録なし・記録は端末の中だけ。',
    h1: '燃費を計算する（満タン法）',
    lead: '走った距離と給油量を入れると、燃費（km/L）がすぐ出ます。給油のたびに記録すれば、平均燃費と推移もわかります。',
    init: 't=log&f=nenpi-quick',
    sections: [
      { h: '満タン法の計算のしかた', body: ['① ガソリンを満タンにして、トリップメーターを 0 にする（または走行距離を控える）。② ふだんどおり走る。③ 次に満タンにしたとき、走った距離と入った量を控える。燃費 = 走った距離 ÷ 2 回目に入れた量 です。', '途中で満タンにしない「継ぎ足し給油」をしたときは、その量も足して割ります。Kuruma の給油記録は、継ぎ足しを自動でまとめて計算します。'] },
      { h: '燃費が悪くなる主な原因', body: ['エアコン（特に暖房の始めと冷房）、短い距離の運転のくり返し、渋滞、急発進・急加速、タイヤの空気圧の不足、重い荷物などで燃費は下がります。冬は夏より悪くなりがちです。記録のグラフで季節ごとの違いを見てみてください。'] },
    ],
    steps: ['満タンから満タンまでに走った距離と、2 回目の給油量を入れる', 'その場で燃費が出る', '「給油を記録」で毎回記録すると、平均燃費とグラフが出る'],
    faq: [FAQ_NENPI_HOW, { q: '継ぎ足し給油（満タンにしない給油）をしたら？', a: '「満タンにした」を外して記録してください。次に満タンにしたとき、継ぎ足しの量も合わせて燃費を計算します。満タンにしなかった給油だけでは燃費は出ません。' }, { q: '給油を記録し忘れたら？', a: '次の給油を記録するときに「この前の給油を記録し忘れた」に印を付けると、そこで区間を切って、間違った燃費が出ないようにします。' }, { q: 'カタログ燃費と違うのはなぜ？', a: 'カタログの燃費（WLTC モード）は決められた条件で測った値で、実際は乗り方・道路・気温・エアコンで変わります。実燃費はカタログ値の 7〜8 割くらいになることも多いと言われます（一般的な目安）。' }, ...BASE_FAQ],
    tables: [nenpiTable()],
    priority: '0.9',
  },
  {
    id: 'warikan',
    path: 'warikan/',
    name: 'ガソリン代の割り勘',
    title: 'ガソリン代の割り勘計算｜高速代込み・端数は運転手持ち｜早見表つき｜Kuruma（くるま）',
    description: 'ドライブ・旅行のガソリン代と高速代・駐車場を人数で割り勘。1 円・10 円・100 円単位で端数を処理し、運転した人が端数を持つ形で集めすぎなし。運転手は払わない設定も。無料・登録なし。',
    h1: 'ガソリン代を割り勘する',
    lead: '距離と燃費からガソリン代を出して、高速代・駐車場と合わせて人数で割ります。LINE に貼れる文面もコピーできます。',
    init: 't=gas&f=warikan',
    sections: [
      { h: 'ガソリン代の割り勘のしかた', body: ['まずガソリン代（距離 ÷ 燃費 × 単価）を出し、高速代・駐車場を足して合計します。それを乗った人数で割ります。運転した人も払うか、運転した人は払わず同乗者だけで割るかは、仲間内で決めましょう。', '端数が出たら、10 円や 100 円単位に切り捨てて 1 人あたりを決め、残りの端数を運転した人（幹事）が持つと、集めすぎにも足りなくもなりません。'] },
      { h: '宿代や食事代もまとめて精算するなら', body: ['旅行全体で、宿代を A さん、食事を B さんが立て替えた…という場合は、同じサイトの「割り勘・立替の精算（Tatekae）」で、誰が誰にいくら払えばよいかをまとめて計算できます。'] },
    ],
    steps: ['ガソリン代の欄で距離・燃費・単価と、高速代・駐車場を入れる', '乗る人数と端数の単位を選ぶ', '1 人あたりと運転した人の負担を見て、内容をコピーして送る'],
    faq: [FAQ_WARIKAN, { q: '運転した人もガソリン代を払うべき？', a: '決まりはありません。車を出した人・運転した人の負担（車の維持費や疲れ）を考えて、同乗者だけで割ることもよくあります。「運転した人は払わない」に印を付けると、同乗者の人数で割ります。' }, { q: '車の持ち主への「車代」も入れたい', a: '1 km あたりの単価に、維持費の一部（1 km あたりの維持費）を足す考え方もあります。「税・維持費」で 1 km あたりの維持費を出して、合計に足して割ってください。' }, ...BASE_FAQ],
    tables: [warikanTable()],
    priority: '0.9',
  },
  {
    id: '1km-tanka',
    path: '1km-tanka/',
    name: '1 km あたりのガソリン代',
    title: '1 km あたりのガソリン代の計算｜交通費精算の単価の目安｜早見表つき｜Kuruma（くるま）',
    description: 'ガソリン単価と燃費から、1 km あたりのガソリン代を計算。交通費・出張の精算や、通勤手当の単価の目安に。単価 140〜190 円・燃費 10〜25 km/L の早見表つき。無料・登録なし。',
    h1: '1 km あたりのガソリン代を計算する',
    lead: '1 km あたりのガソリン代 = ガソリン単価 ÷ 燃費。交通費精算や、社用車・私用車の使い分けの目安になります。',
    init: 't=gas&f=tanka',
    sections: [
      { h: '1 km あたりの計算式', body: ['ガソリン単価 165 円/L・燃費 15 km/L なら、165 ÷ 15 = 11 円/km です。片道 20 km の往復なら 40 km × 11 円 = 440 円になります。', '会社の交通費精算では「1 km あたり ○ 円」と決まっていることが多いので、実際のガソリン代と比べて、規程の単価が見合っているかの目安にできます。'] },
      { h: 'ガソリン代だけでなく維持費も考えると', body: ['車を使うと、ガソリン代のほかにタイヤ・オイルの減りや、税金・保険などの固定費がかかります。「税・維持費」で年間の維持費を出すと、維持費まで含めた 1 km あたりの費用もわかります。'] },
    ],
    steps: ['ガソリン単価と燃費を入れる', '1 km あたりの燃料代と、10 km・100 km あたりを見る', '通勤の片道距離を入れると、1 か月の燃料代も出る'],
    faq: [{ q: '交通費精算の 1 km あたりの単価はいくらが普通？', a: '会社ごとの規程で決まり、法律での決まりはありません。実費（ガソリン代）に近い単価にする会社や、車の維持費の一部を含めた単価にする会社があります。' }, { q: '燃費がわからないときは？', a: 'カタログ燃費の 7〜8 割くらいを目安に入れるか、「給油記録」で何回か記録して実際の燃費を出すのがおすすめです。' }, FAQ_PRICE, ...BASE_FAQ],
    tables: [tankaTable()],
    priority: '0.8',
  },
  {
    id: 'tsuukin-teate',
    path: 'tsuukin-teate/',
    name: '通勤のガソリン代・通勤手当の目安',
    title: 'マイカー通勤のガソリン代の計算｜通勤手当の目安・月額と年額｜Kuruma（くるま）',
    description: '片道の通勤距離と出勤日数から、マイカー通勤のガソリン代を月額・年額で計算。1 km あたりの単価、通勤手当と比べる目安に。非課税限度額は国税庁の案内へ。無料・登録なし。',
    h1: 'マイカー通勤のガソリン代を計算する',
    lead: '片道の距離と 1 か月の出勤日数を入れると、通勤にかかるガソリン代がわかります。通勤手当が足りているかの目安に。',
    init: 't=gas&f=tsuukin',
    sections: [
      { h: '通勤のガソリン代の計算式', body: ['1 か月のガソリン代 = 片道の距離 × 2 × 出勤日数 ÷ 燃費 × 単価 です。片道 10 km・月 20 日・燃費 15 km/L・165 円/L なら、400 km ÷ 15 × 165 = 4,400 円です。'] },
      { h: '通勤手当と非課税の上限', body: ['マイカー通勤の通勤手当は会社の規程で決まります。所得税がかからない上限（非課税限度額）は片道の通勤距離ごとに決まっていて、改正されることがあります。最新の額は国税庁のタックスアンサー「No.2585 マイカー・自転車通勤者の通勤手当」で確かめてください。'] },
    ],
    steps: ['燃費とガソリン単価を入れる', '通勤の片道の距離と 1 か月の出勤日数を入れる', '1 か月・1 年のガソリン代を見て、通勤手当と比べる'],
    faq: [{ q: '通勤手当はガソリン代と同じ額になりますか？', a: '会社によって違います。距離に応じた定額のこともあれば、ガソリン代の実費に近い額のこともあります。会社の規程で確かめてください。' }, { q: '非課税限度額はいくらですか？', a: '片道の通勤距離によって段階的に決まっていて、改正されることがあるため、このツールでは額を表示していません。国税庁のタックスアンサー No.2585 で最新の額を確かめてください。' }, FAQ_PRICE, ...BASE_FAQ],
    tables: [tsuukinTable()],
    priority: '0.8',
  },
  {
    id: 'jidoushazei',
    path: 'jidoushazei/',
    name: '自動車税の計算',
    title: `自動車税はいくら？排気量と初回登録で計算｜${TAX_TABLE_YEAR}の税額表｜Kuruma（くるま）`,
    description: `自動車税（種別割）を排気量と初回登録の年月から計算。2019 年 10 月以降の引き下げ、13 年超の重課、年度の途中で買ったときの月割も。${TAX_TABLE_YEAR}時点の税額表つき（出典: 総務省）。無料・登録なし。`,
    h1: '自動車税（種別割）を計算する',
    lead: '総排気量と初回新規登録の年月を選ぶと、1 年分の自動車税がわかります。古い車の重課や、買った年度の月割も計算します。',
    init: 't=iji&f=zei',
    sections: [
      { h: '自動車税は排気量と登録の時期で決まる', body: ['自動車税（種別割）は、毎年 4 月 1 日に車を持っている人にかかる都道府県の税です。自家用の乗用車は総排気量の区分ごとに税額が決まっていて、2019 年 10 月 1 日以降に初めて登録した車は、それより前の車より少し安い税額です（例: 1.5 リットル超 2 リットル以下で 39,500 円 → 36,000 円）。', '新車の登録から 13 年（ディーゼル車は 11 年）を経過したガソリン車などは、税がおおむね 15% 重くなります（重課）。電気自動車・ハイブリッド車などは重課の対象外です。'] },
      { h: '年度の途中で買ったとき（月割）', body: ['普通車を年度の途中で登録すると、登録した月の翌月から 3 月までの月割の税がかかります（100 円未満切り捨て）。たとえば 36,000 円の車を 6 月に登録すると、7 月〜3 月の 9 か月分で 27,000 円です。軽自動車税には月割がありません。'] },
      { h: '最新の税額は公式の案内で', body: [`税額は${TAX_TABLE_YEAR}時点の総務省の公表資料にもとづきます。税制改正で変わることがあるので、最新は総務省・お住まいの都道府県の案内や、5 月ごろに届く納税通知書で確かめてください。グリーン化特例（新車の翌年度の軽減）や障害者の方などの減免は計算に入れていません。`] },
    ],
    steps: ['車の区分（普通車・軽自動車）と動力を選ぶ', '総排気量と、車検証の初度登録年月を入れる', '1 年分の税額と、重課・月割の有無を見る'],
    faq: [FAQ_TAX_YEAR, { q: '自動車税はいつ払いますか？', a: '多くの都道府県で、5 月上旬ごろに納税通知書が届き、納期限は 5 月末です（地域によって違います）。Kuruma では 5 月に開くと納付のお知らせを表示します。' }, { q: '電気自動車の自動車税は？', a: '電気自動車は「1 リットル以下」の区分の税額（2019 年 10 月以降の登録なら 25,000 円）です。新車を登録した翌年度は、グリーン化特例で軽くなる場合があります。' }, { q: 'ハイブリッド車は 13 年たっても重課されない？', a: 'ガソリンを使うハイブリッド車は、重課の対象外とされています。ただし細かい条件があるので、都道府県の案内で確かめてください。' }, ...BASE_FAQ],
    tables: [zeiTable()],
    priority: '0.9',
  },
  {
    id: 'kei-jidoushazei',
    path: 'kei-jidoushazei/',
    name: '軽自動車税の計算',
    title: `軽自動車税はいくら？10,800円と7,200円の違い・13年超の重課｜Kuruma（くるま）`,
    description: `軽自動車税（種別割）を最初の新規検査の年月から計算。2015 年 4 月以降は 10,800 円、2015 年 3 月以前は 7,200 円、13 年超は 12,900 円（四輪・乗用・自家用）。${TAX_TABLE_YEAR}時点の表つき。無料・登録なし。`,
    h1: '軽自動車税（種別割）を計算する',
    lead: '軽自動車の税は、最初に検査を受けた年月で決まります。年月を選ぶと、今年度の税額がわかります。',
    init: 't=iji&f=zei&p=kei',
    sections: [
      { h: '軽自動車税は 3 つの額', body: ['四輪の乗用・自家用の軽自動車は、2015 年 4 月 1 日以降に最初の新規検査を受けた車が 10,800 円、2015 年 3 月 31 日以前の車が 7,200 円、最初の検査から 13 年を経過した車が 12,900 円です（重課。電気自動車などは対象外）。貨物（自家用）は 5,000 円・4,000 円・6,000 円です。', '軽自動車税は市区町村の税で、4 月 1 日の持ち主に 1 年分がかかります。年度の途中で買っても月割はなく、手放しても月割で戻ってきません。'] },
      { h: '最新の税額は公式の案内で', body: [`${TAX_TABLE_YEAR}時点の総務省の公表資料にもとづきます。税額は改正されることがあるので、最新はお住まいの市区町村の案内や納税通知書で確かめてください。`] },
    ],
    steps: ['車の区分で「軽自動車（乗用）」か「軽自動車（貨物）」を選ぶ', '車検証の初度検査年月を入れる', '今年度の税額と、重課かどうかを見る'],
    faq: [FAQ_TAX_YEAR, { q: '4 月に軽自動車を買ったら税はかかる？', a: '4 月 1 日の持ち主にその年度の 1 年分がかかります。4 月 2 日以降に買った場合、その年度の税はかからず、翌年度から 1 年分がかかります（月割はありません）。' }, { q: '軽自動車の維持費は全部でいくら？', a: '「軽自動車の維持費」のページで、税金・車検・保険・燃料代を合わせた年間の維持費を計算できます。' }, ...BASE_FAQ],
    tables: [keiTable()],
    priority: '0.8',
  },
  {
    id: 'iji-hi',
    path: 'iji-hi/',
    name: '車の維持費の計算（年間・月々）',
    title: '車の維持費は年間いくら？税金・車検・保険・ガソリン代を合計｜Kuruma（くるま）',
    description: '車の維持費を年間・月々・1 km あたりで計算。自動車税・車検（重量税・自賠責・整備）・任意保険・ガソリン代・駐車場・メンテナンスを合計。普通車と軽自動車の例つき。無料・登録なし。',
    h1: '車の維持費を計算する',
    lead: '車を持つのにかかるお金を、税金・車検・保険・燃料代・駐車場まで合わせて、年間と月々で出します。',
    init: 't=iji&f=iji-total',
    sections: [
      { h: '車の維持費の内訳', body: ['毎年かかるもの: 自動車税（軽自動車税）、任意保険、燃料代、駐車場代、オイル・タイヤなどのメンテナンス。2 年ごと（新車は最初 3 年）にかかるもの: 車検（自動車重量税・自賠責保険・検査手数料・整備費用）。Kuruma は 2 年ごとの費用を半分にして、1 年あたりに直して合計します。'] },
      { h: '維持費を下げるには', body: ['大きいのは駐車場・任意保険・燃料代です。保険は補償内容と年齢条件・運転者の範囲を見直す、燃料代は燃費のよい乗り方と車選び、車検は複数の店で見積もりを取ると下がることがあります。'] },
    ],
    steps: ['車の区分・排気量・初回登録の年月を入れて自動車税を出す', '車検の項目（車両重量・整備費）を入れる', '任意保険・駐車場・走る距離・燃費を入れて、年間と月々の維持費を見る'],
    faq: [{ q: '車の維持費の平均はいくら？', a: '車の大きさ・地域（駐車場代）・保険の条件・走る距離で大きく変わります。下の表は一例です。自分の条件で計算するのがいちばん確かです。' }, { q: 'ローンの返済も入れられますか？', a: '「ローンの返済（月）」に入れると合計に足します。返済額は「比較・ローン」で計算できます。' }, FAQ_TAX_YEAR, FAQ_GENERAL, ...BASE_FAQ],
    tables: [ijiTable()],
    priority: '0.9',
  },
  {
    id: 'kei-iji-hi',
    path: 'kei-iji-hi/',
    name: '軽自動車の維持費',
    title: '軽自動車の維持費は年間いくら？税金・車検・保険・ガソリン代｜Kuruma（くるま）',
    description: '軽自動車の維持費を年間・月々で計算。軽自動車税 10,800 円・車検の重量税と自賠責・任意保険・ガソリン代を合計し、普通車とも比べられます。無料・登録なし・入力は送信しません。',
    h1: '軽自動車の維持費を計算する',
    lead: '軽自動車は税金・車検・燃料代が普通車より安くなりやすい車です。自分の条件で年間の維持費を出してみましょう。',
    init: 't=iji&f=iji-total&p=kei',
    sections: [
      { h: '軽自動車が安くなるところ', body: ['軽自動車税は 10,800 円（2015 年 4 月以降に最初の検査・乗用）で、1.5 リットルの普通車（30,500〜34,500 円）より安く、車検の自動車重量税も 2 年で 6,600 円と定額です。燃費のよい車種が多く、高速道路の料金も普通車より安い区分です。', '一方、任意保険は車の大きさよりも年齢や等級で決まる部分が大きく、普通車とあまり変わらないこともあります。'] },
    ],
    steps: ['車の区分が「軽自動車（乗用）」になっていることを確かめる', '最初の検査の年月・任意保険・駐車場・走る距離を入れる', '年間・月々・1 km あたりの維持費を見る'],
    faq: [{ q: '軽自動車と普通車、維持費の差は？', a: '税金と車検の重量税で年に 2〜3 万円前後の差が出ることが多いです（一般的な目安）。下の表で普通車の例と比べられます。燃費や保険で差は変わります。' }, FAQ_TAX_YEAR, FAQ_GENERAL, ...BASE_FAQ],
    tables: [ijiTable(), keiTable()],
    priority: '0.8',
  },
  {
    id: 'shaken',
    path: 'shaken/',
    name: '車検費用の目安',
    title: '車検費用の目安はいくら？重量税・自賠責・整備費を計算｜Kuruma（くるま）',
    description: '車検の費用を、法定費用（自動車重量税・自賠責保険・検査手数料）と整備費用に分けて計算。車両重量と年数ごとの重量税、軽自動車の目安の早見表つき。無料・登録なし。',
    h1: '車検の費用を計算する',
    lead: '車検の費用は「どこで受けても同じ法定費用」と「依頼先で変わる整備費用」に分かれます。車両重量と年数を入れると、法定費用の目安がわかります。',
    init: 't=iji&f=shaken',
    sections: [
      { h: '法定費用は 3 つ', body: [`自動車重量税（車両重量 0.5 トンごと。軽は定額）、自賠責保険（24 か月で普通車 ${yen(JIBAISEKI_24.futsu)}・軽 ${yen(JIBAISEKI_24.kei)}・本土）、検査手数料（印紙代など 1,800〜2,300 円くらい）です。重量税は、エコカーかどうかと、初度登録から 13 年・18 年を経過したかで変わります。`] },
      { h: '整備費用は依頼先で変わる', body: ['点検・整備の費用や代行手数料は、ディーラー・車検専門店・整備工場・ガソリンスタンドなどで違い、交換する部品によっても大きく変わります。見積もりを比べ、必要な整備かどうかを確かめましょう。'] },
      { h: '車検の時期', body: ['新車は最初の車検が 3 年後、その後は 2 年ごとです（自家用乗用車）。満了日の 1 か月前から受けても、次の満了日は変わりません。Kuruma の「点検・データ」で満了日を入れておくと、近づいたときにページの上に表示します。'] },
    ],
    steps: ['車両重量と、重量税の区分（年数・エコカー）を選ぶ', '整備費用の見積もりを入れる', '法定費用と合計を見る'],
    faq: [{ q: '重量税の正確な額は？', a: '国土交通省の「次回自動車重量税額照会サービス」で、車検証の情報から次回の額を調べられます。Kuruma の額はエコカー減税の免税・軽減を含めない目安です。' }, { q: '自賠責保険料は変わりますか？', a: '損害保険料率算出機構の基準料率が見直されると変わります。Kuruma は 2023 年 4 月 1 日以降の契約の保険料を使っています。最新は保険会社で確かめてください。' }, FAQ_GENERAL, ...BASE_FAQ],
    tables: [shakenTotalTable()],
    priority: '0.9',
  },
  {
    id: 'juuryouzei',
    path: 'juuryouzei/',
    name: '自動車重量税の目安',
    title: '自動車重量税はいくら？車両重量と年数（13年・18年）別の早見表｜Kuruma（くるま）',
    description: '車検のときに払う自動車重量税の目安を、車両重量（0.5 トンごと）とエコカー・13 年経過・18 年経過の区分で計算。軽自動車の額も。早見表つき（出典: 国土交通省）。無料・登録なし。',
    h1: '自動車重量税を計算する',
    lead: '自動車重量税は車検のときに次の車検までの分をまとめて払う国の税です。車両重量と年数で額が決まります。',
    init: 't=iji&f=shaken',
    sections: [
      { h: '重量税の決まり方', body: ['自家用の乗用車は、車両重量 0.5 トンごとに額が決まります（1.2 トンの車は 1.5 トン以下の区分）。初度登録から 13 年・18 年を経過すると重くなり、エコカー減税の対象車は軽くなったり免税になったりします。軽自動車は重さに関係なく定額です。'] },
    ],
    steps: ['車両重量（車検証）を入れる', '重量税の区分（エコカー・13 年未満・13 年経過・18 年経過）を選ぶ', '2 年分の重量税を見る'],
    faq: [{ q: '正確な額を調べるには？', a: '国土交通省の「次回自動車重量税額照会サービス」で、車検証の情報から次回の重量税を調べられます。' }, FAQ_GENERAL, ...BASE_FAQ],
    tables: [shakenTable()],
    priority: '0.7',
  },
  {
    id: 'car-loan',
    path: 'car-loan/',
    name: 'カーローンの返済額の計算',
    title: 'カーローンの返済額シミュレーション｜月々・総支払額・ボーナス払い・残価｜Kuruma（くるま）',
    description: '車の価格・頭金・金利・回数から、カーローンの月々の返済額と総支払額・利息を計算。ボーナス月の加算や、残価設定（最終回の据え置き）にも対応。借入額別の早見表つき。無料・登録なし。',
    h1: 'カーローンの返済額を計算する',
    lead: '車の価格と頭金・金利・返済期間を入れると、月々の返済額と総支払額がわかります。ボーナス払いや残価の据え置きも試せます。',
    init: 't=hikaku&f=loan',
    sections: [
      { h: '元利均等返済で計算', body: ['毎月の返済額（元金＋利息）が同じになる元利均等返済で計算します。300 万円を年 3%・5 年（60 回）で借りると、月々約 53,906 円、総支払額は約 323 万円です。', 'ボーナス月の加算を入れると、その分の元金をボーナス払いに回して月々の額が下がります。残価（据え置き）を入れると、最終回にまとめて払う額を残して月々を下げます（残価設定ローンの考え方）。'] },
      { h: '金利の差は大きい', body: ['ディーラーのローン、銀行・信用金庫のマイカーローン、信販会社などで金利が違います。同じ 300 万円・5 年でも、年 2% と 6% では利息の合計が 30 万円以上違います。複数の金利を入れて比べてみてください。'] },
    ],
    steps: ['車両価格（諸費用込み）と頭金を入れる', '金利と返済期間を入れ、ボーナス加算・残価があれば入れる', '月々の返済額・総支払額・利息を見る'],
    faq: [{ q: '残価設定ローンとは？', a: '数年後の車の予想下取り価格（残価）を最終回まで据え置き、残りの金額を分割で払うローンです。月々は下がりますが、据え置いた分にも利息がかかり、返却時には走行距離や傷の条件があります。' }, { q: '住宅ローンも計算できますか？', a: 'Kuruma は車向けです。住宅ローンや積立の計算は、同じサイトの「お金の計算まとめ（Sanyo）」をどうぞ。' }, { q: '計算結果は実際の返済額と同じ？', a: '端数の扱いや初回の日割りなどで、金融機関の返済予定表と数円〜数百円ずれることがあります。契約前に必ず金融機関の返済予定表で確かめてください。' }, ...BASE_FAQ],
    tables: [loanTable()],
    priority: '0.9',
  },
  {
    id: 'kuruma-hikaku',
    path: 'kuruma-hikaku/',
    name: '車種の比較（総額）',
    title: '車の買い替え・車種の比較｜購入価格と維持費の総額で比べる｜Kuruma（くるま）',
    description: '2 台の車を、購入価格・残価（売却額）・燃費・税や保険で、乗る年数ぶんの総額と月々・1 km あたりで比較。高い車の差額を何年で取り返せるかも。無料・登録なし。',
    h1: '2 台の車を総額で比べる',
    lead: '本体価格だけでなく、燃料代・税・保険と、乗り終えたときの売却額まで含めた総額で比べます。',
    init: 't=hikaku&f=kuruma-hikaku',
    sections: [
      { h: '総額の考え方', body: ['総額 = 購入価格 − 乗り終えたときの売却額（残価）＋ 乗る年数 ×（燃料代＋税・保険・車検・メンテなどの維持費）です。月々や 1 km あたりに直すと、ほかの移動手段（カーシェア・レンタカー・タクシー）とも比べやすくなります。'] },
    ],
    steps: ['乗る年数と 1 年に走る距離を入れる', '車 A・車 B の価格・残価・燃費・年間の維持費を入れる', '総額の差と、差額を取り返せる年数を見る'],
    faq: [{ q: '残価（売却額）がわからない', a: 'わからなければ 0 で比べても、維持費の差は比べられます。人気の車種・色は売却額が高くなりやすいです。' }, { q: '年間の維持費には何を入れる？', a: '燃料代以外の、税金・任意保険・車検（1 年あたり）・メンテナンス・駐車場などです。「税・維持費」で計算した合計から燃料代を引いた額を入れられます。' }, FAQ_GENERAL, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
  {
    id: 'hybrid-hikaku',
    path: 'hybrid-hikaku/',
    name: 'ハイブリッドとガソリン車の比較',
    title: 'ハイブリッドとガソリン車はどっちが得？元が取れる年数を計算｜Kuruma（くるま）',
    description: 'ハイブリッド車とガソリン車を、価格差と燃料代の差から比較。何年・何 km 乗ると元が取れるかを計算し、乗る年数ぶんの総額も比べます。EV の電気代との比較も。無料・登録なし。',
    h1: 'ハイブリッドとガソリン車を比べる',
    lead: 'ハイブリッド車は価格が高いぶん燃料代が安くなります。その差額を何年で取り返せるかを計算します。',
    init: 't=hikaku&f=kuruma-hikaku',
    sections: [
      { h: '元が取れる年数の計算', body: ['元が取れる年数 = 購入価格の差 ÷ 1 年あたりの維持費の差 です。たとえば価格の差が 40 万円、1 年の燃料代の差が 4 万円なら 10 年です。年間の走行距離が長いほど、燃費のよい車の差額は早く取り返せます。', '実際には、売却額（残価）の差や、税金（ハイブリッド車は重課の対象外・エコカー減税）も影響します。Kuruma では残価も入れて総額で比べられます。'] },
    ],
    steps: ['乗る年数・1 年に走る距離・ガソリン単価を入れる', '車 A（ハイブリッド）と車 B（ガソリン）の価格・燃費・維持費を入れる', '元が取れる年数と、総額の差を見る'],
    faq: [{ q: '年間何 km 以上走るならハイブリッドが得？', a: '価格差と燃費の差、ガソリン単価で変わるので一概には言えません。Kuruma で自分の走る距離を入れて、元が取れる年数を確かめてください。' }, { q: 'EV（電気自動車）とも比べられますか？', a: '動力で「電気自動車（EV）」を選ぶと、電費（km/kWh）と電気代の単価で燃料代を計算します。「ガソリン代」の画面では 3 種類の燃料代を一覧で比べられます。' }, FAQ_GENERAL, ...BASE_FAQ],
    tables: [evTable()],
    priority: '0.8',
  },
  {
    id: 'ev-denki-dai',
    path: 'ev-denki-dai/',
    name: 'EV の電気代の計算',
    title: '電気自動車（EV）の電気代の計算｜1 km あたり・ガソリン車との比較｜Kuruma（くるま）',
    description: '電気自動車の充電にかかる電気代を、走る距離・電費（km/kWh）・電気の単価から計算。1 km あたりの電気代、ガソリン車・ハイブリッドとの 1 年の燃料代の比較も。無料・登録なし。',
    h1: 'EV の電気代を計算する',
    lead: '走る距離と電費・電気の単価を入れると、電気自動車の電気代がわかります。ガソリン車と比べてどれくらい安いかも見られます。',
    init: 't=gas&f=gas-calc&p=ev',
    sections: [
      { h: 'EV の電気代の計算式', body: ['電気代 = 走る距離（km）÷ 電費（km/kWh）× 電気の単価（円/kWh）です。電費 6.5 km/kWh・31 円/kWh で 100 km 走ると、100 ÷ 6.5 × 31 ≒ 477 円です。', '自宅で充電する場合は電気料金の単価（夜間が安いプランもあります）、急速充電器では 1 回・時間あたりの料金や会員料金で単価が変わります。'] },
    ],
    steps: ['「電気自動車（EV）」を選ぶ', '距離・電費・電気の単価を入れる', '電気代と 1 km あたりを見る。下の比較でガソリン車・ハイブリッドとも比べる'],
    faq: [{ q: '電費はどこで確かめる？', a: '車のメーターやアプリに表示される平均電費か、カタログの「交流電力量消費率（Wh/km）」から換算します（1000 ÷ Wh/km = km/kWh）。冬は暖房で電費が下がりがちです。' }, FAQ_PRICE, ...BASE_FAQ],
    tables: [evTable()],
    priority: '0.8',
  },
  {
    id: 'kyuuyu-kiroku',
    path: 'kyuuyu-kiroku/',
    name: '給油記録・燃費記録',
    title: '給油記録・燃費記録アプリ（無料・登録なし）｜満タン法で燃費グラフ・CSV｜Kuruma（くるま）',
    description: '給油のたびに走行距離・給油量・金額を記録すると、満タン法で燃費を自動計算。燃費の推移と月ごとのガソリン代をグラフに、月別・年別の集計、CSV の保存と読み込み、複数の車に対応。データは端末の中だけ。',
    h1: '給油と燃費を記録する',
    lead: 'ガソリンスタンドで片手で入力できる、シンプルな給油記録です。登録不要で、記録はこの端末の中だけに保存します。',
    init: 't=log',
    sections: [
      { h: '記録するのは 3 つだけ', body: ['給油のたびに、オドメーター（総走行距離）・給油量・金額を入れて「記録する」を押すだけです。日付は今日が入っています。満タンにしなかったときは「満タンにした」を外します。', '満タン法で燃費を自動計算し、平均・最新・最高・最低の燃費、燃費の推移のグラフ、月ごとのガソリン代のグラフ、月別・年別の集計を表示します。'] },
      { h: 'データの持ち出しと複数の車', body: ['記録は CSV（Excel で開ける）で保存でき、表計算ソフトで作った記録を CSV から読み込むこともできます。車は 10 台まで登録でき、車ごとに記録を分けられます。機種変更のときは「バックアップを保存」した JSON ファイルを新しい端末で読み込みます。'] },
    ],
    steps: ['給油したら、オドメーター・給油量・金額を入れて「記録する」', '満タンにしなかったときは「満タンにした」を外す', '燃費のまとめとグラフ、月別の集計を見る。ときどきバックアップを保存する'],
    faq: [FAQ_NENPI_HOW, { q: '記録はどこに保存されますか？', a: 'この端末のブラウザ（localStorage）だけです。サーバーには送りません。ブラウザのデータを消すと記録も消えるので、ときどき「バックアップを保存」してください。' }, { q: 'ほかのアプリの記録を読み込めますか？', a: '日付・走行距離・給油量（と金額）の列がある CSV なら読み込めます。見出しの名前（日付・走行距離・給油量・金額・満タンなど）で列を探します。' }, ...BASE_FAQ],
    tables: [nenpiTable()],
    priority: '0.9',
  },
  {
    id: 'oil-koukan',
    path: 'oil-koukan/',
    name: 'オイル交換の時期の目安',
    title: 'オイル交換の時期の目安｜距離と期間で次の交換をお知らせ｜Kuruma（くるま）',
    description: '前回のオイル交換の日と走行距離から、次の交換の目安（距離と期間の早いほう）を計算。ページを開いたときに近い予定を表示します（通知は送りません）。車検・点検・タイヤ交換・保険の満期も。無料・登録なし。',
    h1: 'オイル交換の時期を管理する',
    lead: '前回の交換の日と走行距離を入れておくと、次の交換の目安と、あと何 km・何日かを表示します。',
    init: 't=memo&f=oil',
    sections: [
      { h: 'オイル交換の目安', body: ['エンジンオイルの交換時期は、車の取扱説明書に「○ km または ○ か月ごと」と書かれています。よく言われる目安はガソリン車で 5,000〜15,000 km または 6 か月〜1 年ごとですが、車種・オイル・乗り方で違います（一般的な目安）。', '短い距離の運転のくり返し、坂道や悪路、渋滞が多いなどの「シビアコンディション」では、早めの交換がすすめられています。オイルフィルター（エレメント）は、オイル交換 2 回に 1 回が目安とよく言われます。'] },
      { h: 'ほかのメンテナンスもまとめて', body: ['車検の満了日、12 か月点検、タイヤの履き替え、任意保険の満期も入れておけます。ページを開いたときに、期限切れと 30 日以内（車検は 45 日以内）の予定を上に表示します。通知やメールは送りません。'] },
    ],
    steps: ['前回のオイル交換の日と走行距離を入れる', '交換の目安（km と か月）を取扱説明書に合わせる', '給油を記録すると、最新の走行距離から「あと何 km」かがわかる'],
    faq: [{ q: '通知は来ますか？', a: 'このツールは通知やメールを送りません。ページを開いたときに、近い予定と期限切れを画面の上に表示します。ホーム画面に追加しておくと、すぐ開けて便利です。' }, { q: '走行距離はどこから取りますか？', a: '「給油記録」でいちばん新しい記録の走行距離を使います。給油を記録していない場合は、日付の目安だけを表示します。' }, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。計算結果は目安で、税額・費用・返済額を保証するものではありません。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。給油の記録や入力した内容はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} ガソリン代・燃費・車の維持費の計算">`,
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

/** 用途別リンクの見出し（グループ） */
const GROUPS: { h: string; ids: string[] }[] = [
  { h: 'ガソリン代・燃費', ids: ['gasoline-dai', 'warikan', '1km-tanka', 'tsuukin-teate', 'nenpi', 'kyuuyu-kiroku', 'ev-denki-dai'] },
  { h: '税金・維持費・車検', ids: ['jidoushazei', 'kei-jidoushazei', 'iji-hi', 'kei-iji-hi', 'shaken', 'juuryouzei', 'oil-koukan'] },
  { h: '車選び・ローン', ids: ['car-loan', 'kuruma-hikaku', 'hybrid-hikaku'] },
];

/** 説明・表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表・計算例</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const link = (x: Page) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'ガソリン代・燃費・車の維持費の計算（トップ）' : x.name)}</a></li>`;
  const groups = GROUPS.map((g) => {
    const items = g.ids.filter((id) => id !== p.id).map((id) => LANDINGS.find((l) => l.id === id)!).map(link).join('');
    return `<h3>${esc(g.h)}</h3><ul>${items}</ul>`;
  }).join('');
  const top = p.id === 'top' ? '' : `<ul>${link(TOP)}</ul>`;
  return `${sections}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（金額は目安・入力は送信しません）</h2>
  <p>表示する金額は、入力した数字と一般的な計算方法にもとづく目安です。税額・保険料は年度で変わることがあり、${TAX_TABLE_YEAR}時点の公表資料の値を使っています。最新・正確な額は総務省・都道府県・市区町村・国土交通省などの公式の案内や、納税通知書・見積もり・返済予定表で確かめてください。出典のない値は「一般的な目安」と書いています。</p>
  <p>距離・燃費・給油の記録などの入力は、ブラウザの中だけで計算し、外部には一切送信しません。記録はこの端末のブラウザ（localStorage）にだけ残ります。ガソリン価格や高速料金を外部から取ってくることもしません。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">車のお金の計算（用途別）</h2>
  ${top}${groups}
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
      <li><a href="${base}gasoline-dai/">ガソリン代の計算</a></li>
      <li><a href="${base}kyuuyu-kiroku/">給油記録</a></li>
      <li><a href="${base}iji-hi/">車の維持費</a></li>
      <li><a href="${base}jidoushazei/">自動車税</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">免責: 計算結果は目安です。税額・保険料・費用は年度や条件で変わります。最新は公式の案内・見積もりで必ず確かめてください。入力した内容は外部に送信しません。</p>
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
