/**
 * 計算の前提値（ここ 1 か所にまとめる）。画面の「計算の前提と出典」にもこの内容を表示する。
 *
 * - 金額はすべて整数円で持ち、割合は整数（% や 1/10 か月）で持つ。計算は整数で行い、円未満は切り捨てる
 * - status: 'confirmed' は法令・公的機関の資料で確かめた値、
 *   'general' は出典のない「一般的な目安」（地域・物件・会社で大きく変わる。画面で必ずそう書く）、
 *   'check' は要確認（資料の数値を直接確かめきれていない）
 * - 確認日: 2026-12-01
 */

export type Basis = { label: string; value: string; source: string; status: 'confirmed' | 'general' | 'check'; note?: string };

export const CHECKED_ON = '2026 年 12 月 1 日';

// ───────── 消費税 ─────────
/** 消費税率（%）。仲介手数料・鍵交換などにかかる。居住用の家賃・敷金・礼金にはかからない。出典: 国税庁「消費税の軽減税率制度」・同「住宅の貸付け」 */
export const TAX_PCT = 10;

// ───────── 仲介手数料 ─────────
/**
 * 貸借の媒介の報酬の上限（1/10 か月単位）。貸主と借主の双方から受け取る合計で家賃の 1 か月分（＋消費税）以内。
 * 居住用の建物で、依頼者の一方から受け取る額は、承諾を得ている場合を除き 0.5 か月分（＋消費税）以内。
 * 出典: 国土交通省告示「宅地建物取引業者が宅地又は建物の売買等に関して受けることができる報酬の額」（昭和 45 年建設省告示第 1552 号）第四
 */
export const CHUKAI_MAX_M10 = 10;
export const CHUKAI_HALF_M10 = 5;

// ───────── 家賃の目安（一般的な目安。出典なし）─────────
/** 手取り月収に対する家賃（管理費込み）の割合（%）。「手取りの 3 分の 1」はよく言われる上限、25% は余裕をもった目安 */
export const TEDORI_RATIOS = [
  { id: 'yoyu', label: '余裕をもって（手取りの 25%）', num: 1, den: 4 },
  { id: 'third', label: 'よく言われる上限（手取りの 3 分の 1）', num: 1, den: 3 },
] as const;
/** 年収（額面）に対する年間の家賃の割合（%）。一般的な目安 */
export const NENSHU_PCTS = [20, 25, 30] as const;
/** 入居審査でよく言われる目安: 家賃は月収（額面）の 3 分の 1 以下（＝年収は家賃の 36 倍以上）。会社によって違う */
export const SHINSA_MULT = 36;

/** 生活費の内訳の初期値（円・月）。一般的な目安で、出典のある統計の値ではない。家計調査（総務省統計局）で地域・世帯の平均を確かめられる */
export type LivingItem = { id: string; label: string; one: number; two: number; family: number };
export const LIVING_ITEMS: LivingItem[] = [
  { id: 'food', label: '食費', one: 40000, two: 65000, family: 85000 },
  { id: 'util', label: '水道・光熱費', one: 11000, two: 17000, family: 23000 },
  { id: 'phone', label: 'スマホ・ネット', one: 8000, two: 13000, family: 17000 },
  { id: 'daily', label: '日用品', one: 5000, two: 8000, family: 12000 },
  { id: 'move', label: '交通費', one: 5000, two: 8000, family: 10000 },
  { id: 'fun', label: '交際・娯楽', one: 20000, two: 25000, family: 25000 },
  { id: 'cloth', label: '衣服・美容', one: 8000, two: 12000, family: 15000 },
  { id: 'ins', label: '保険・医療', one: 5000, two: 10000, family: 18000 },
  { id: 'other', label: 'その他・予備費', one: 8000, two: 10000, family: 20000 },
];
/** 貯金の初期値（手取りに対する %）。一般的な目安 */
export const SAVING_PCT = 10;

// ───────── 初期費用の各項目の初期値（一般的な目安。物件で違う）─────────
export const DEFAULTS = {
  shikiM10: 10, // 敷金 1 か月
  reikinM10: 10, // 礼金 1 か月
  hoshoPct: 50, // 保証会社の初回保証料（月額＝家賃＋管理費に対する %）
  hoshoRenew: 10000, // 保証会社の年間の更新料（円）
  kasai: 20000, // 火災保険（2 年・円）
  kagi: 16500, // 鍵交換（円）
  shodoku: 0, // 消毒・抗菌（円）。任意のことが多い
  koushinM10: 10, // 更新料 1 か月
  cycleY: 2, // 更新の周期（年）
  jimu: 0, // 更新事務手数料（円）
} as const;

// ───────── 引っ越し費用（一般的な目安。出典なし。見積もりで大きく変わる）─────────
export const DISTANCES = [
  { id: 'd15', label: '同じ市区町村（〜15km）' },
  { id: 'd50', label: '同じ県内（〜50km）' },
  { id: 'd200', label: '近くの県（〜200km）' },
  { id: 'd500', label: '遠方（〜500km）' },
  { id: 'dfar', label: '長距離（500km〜）' },
] as const;
export type DistanceId = (typeof DISTANCES)[number]['id'];
export const PEOPLE = [
  { id: 'p1', label: '単身' },
  { id: 'p2', label: '2 人' },
  { id: 'p3', label: '3 人' },
  { id: 'p4', label: '4 人以上' },
] as const;
export type PeopleId = (typeof PEOPLE)[number]['id'];
/** 通常期（5〜2 月）の目安 [下限, 上限]（円・税込みのつもり）。距離の順に並ぶ */
export const MOVING_BASE: Record<PeopleId, [number, number][]> = {
  p1: [[30000, 55000], [35000, 65000], [45000, 85000], [60000, 110000], [75000, 150000]],
  p2: [[55000, 100000], [65000, 120000], [85000, 160000], [110000, 220000], [140000, 280000]],
  p3: [[75000, 130000], [85000, 150000], [110000, 200000], [150000, 270000], [190000, 350000]],
  p4: [[95000, 170000], [105000, 190000], [140000, 250000], [190000, 330000], [240000, 420000]],
};
/** 荷物の量による補正（%） */
export const LOADS = [
  { id: 'few', label: '少なめ', pct: 80 },
  { id: 'normal', label: 'ふつう', pct: 100 },
  { id: 'many', label: '多め', pct: 125 },
] as const;
export type LoadId = (typeof LOADS)[number]['id'];
/** 繁忙期（3 月〜4 月上旬）の補正（%）[下限, 上限]。一般的な目安 */
export const BUSY_PCT: [number, number] = [130, 200];
/** 繁忙期とみなす月（1〜12） */
export const BUSY_MONTHS = [3, 4];

// ───────── 退去費用（原状回復）─────────
/**
 * 経過年数を考える内装と、残存価値が 1 円になるまでの年数。
 * 出典: 国土交通省「原状回復をめぐるトラブルとガイドライン（再改訂版）」（平成 23 年 8 月）。
 * クロス（壁紙）・カーペット・クッションフロアは耐用年数 6 年で、6 年で残存価値 1 円になる直線で考えるとされている。
 * 通常の使い方による損耗・経年変化は貸主の負担が原則で、借主が負担するのは故意・過失などによる傷み。特約で変わることがある
 */
export const TAIKYO_ITEMS = [
  { id: 'cloth', label: 'クロス（壁紙）', years: 6 },
  { id: 'carpet', label: 'カーペット', years: 6 },
  { id: 'cf', label: 'クッションフロア', years: 6 },
  { id: 'other', label: 'その他（フローリングの部分補修・畳表・ふすまなど。経過年数を考えない）', years: 0 },
] as const;
export type TaikyoItemId = (typeof TAIKYO_ITEMS)[number]['id'];

export const BASIS: Basis[] = [
  { label: '仲介手数料の上限', value: '貸主・借主から合計で家賃の 1 か月分＋消費税。居住用は、承諾がなければ借主から 0.5 か月分＋消費税まで', source: '国土交通省告示「宅地建物取引業者が宅地又は建物の売買等に関して受けることができる報酬の額」第四', status: 'confirmed', note: '家賃に管理費・共益費を含めるかは契約によります。この計算では家賃だけで計算します' },
  { label: '消費税率', value: `${TAX_PCT}%（仲介手数料・鍵交換など。居住用の家賃・敷金・礼金は非課税）`, source: '国税庁「消費税の軽減税率制度」・タックスアンサー「住宅の貸付け」', status: 'confirmed' },
  { label: '日割り家賃', value: '入居日から月末までの日数 ÷ その月の日数（ほかに 30 日で割る・年額 ÷ 365 日も選べる）', source: '法令の決まりはなく、契約・管理会社によって違います', status: 'general' },
  { label: '退去費用（原状回復）', value: 'クロス・カーペットなどは 6 年で残存価値 1 円とする考え方。通常損耗・経年変化は貸主負担が原則', source: '国土交通省「原状回復をめぐるトラブルとガイドライン（再改訂版）」平成 23 年 8 月・東京都「賃貸住宅トラブル防止ガイドライン」', status: 'confirmed', note: '特約の内容や傷みの程度で変わります。困ったときは消費者ホットライン 188 へ' },
  { label: '家賃の目安', value: '手取りの 25%〜3 分の 1、年収の 20〜30%', source: '出典のない一般的な目安です', status: 'general' },
  { label: '入居審査の目安', value: `家賃は月収の 3 分の 1 以下（年収が家賃の ${SHINSA_MULT} 倍以上）`, source: '出典のない一般的な目安です。保証会社・管理会社によって違います', status: 'general' },
  { label: '生活費の内訳の初期値', value: '食費 4 万円など（一人暮らし）', source: '出典のない一般的な目安です。総務省統計局「家計調査」で地域・世帯の平均を確かめられます', status: 'general' },
  { label: '初期費用の項目の初期値', value: '敷金・礼金 各 1 か月、保証料 50%、火災保険 2 万円、鍵交換 16,500 円', source: '出典のない一般的な目安です。物件の募集図面・見積もりの金額に直して使ってください', status: 'general' },
  { label: '更新料', value: '2 年ごとに家賃 1 か月分（初期値）', source: '出典のない一般的な目安です。更新料がない地域・物件も多くあります', status: 'general' },
  { label: '引っ越し費用', value: '単身・同じ市内で 3〜5.5 万円 など。繁忙期（3〜4 月）は 1.3〜2 倍', source: '出典のない一般的な目安です。必ず複数の引っ越し会社から見積もりを取ってください', status: 'check' },
];
