/**
 * 計算の前提値（ここ 1 か所にまとめる）。画面の「計算の前提と出典」にもこの内容を表示する。
 *
 * - 金額は整数円で持つ。円未満は四捨五入（ガソリン代など）か切り捨て（税の月割）で、関数ごとに書く
 * - status: 'confirmed' は法令・公的機関の公表資料にある値、
 *   'general' は出典のない「一般的な目安」（画面で必ずそう書く）、
 *   'check' は改定されることがある値（最新は公式の案内で確かめるよう画面に書く）
 * - 税額は 2026 年度（令和 8 年度）時点の表。年度で変わることがあるので、断定しない
 * - 確認日: 2026-12-01
 */

export type Basis = { label: string; value: string; source: string; status: 'confirmed' | 'general' | 'check'; note?: string };

export const CHECKED_ON = '2026 年 12 月 1 日';
export const TAX_TABLE_YEAR = '2026 年度（令和 8 年度）';

// ───────── 自動車税（種別割）自家用乗用車 ─────────
/**
 * 総排気量の区分（cc の上限。この値「以下」がその区分）。最後は上限なし。
 * 税額: [2019 年 10 月 1 日以降に初回新規登録, 2019 年 9 月 30 日以前に初回新規登録, 重課（13 年超・ガソリン車など）]
 * 出典: 総務省「自動車税・軽自動車税の税率」（地方税法第 177 条の 7・令和元年度税制改正）
 * 電気自動車は「1 リットル以下」の区分。
 */
export type ZeiClass = { id: string; label: string; maxCc: number; yen: [number, number, number] };
export const JIDOUSHA_ZEI: ZeiClass[] = [
  { id: 'c10', label: '1 リットル以下', maxCc: 1000, yen: [25000, 29500, 33900] },
  { id: 'c15', label: '1 リットル超 1.5 リットル以下', maxCc: 1500, yen: [30500, 34500, 39600] },
  { id: 'c20', label: '1.5 リットル超 2 リットル以下', maxCc: 2000, yen: [36000, 39500, 45400] },
  { id: 'c25', label: '2 リットル超 2.5 リットル以下', maxCc: 2500, yen: [43500, 45000, 51700] },
  { id: 'c30', label: '2.5 リットル超 3 リットル以下', maxCc: 3000, yen: [50000, 51000, 58600] },
  { id: 'c35', label: '3 リットル超 3.5 リットル以下', maxCc: 3500, yen: [57000, 58000, 66700] },
  { id: 'c40', label: '3.5 リットル超 4 リットル以下', maxCc: 4000, yen: [65500, 66500, 76400] },
  { id: 'c45', label: '4 リットル超 4.5 リットル以下', maxCc: 4500, yen: [75500, 76500, 87900] },
  { id: 'c60', label: '4.5 リットル超 6 リットル以下', maxCc: 6000, yen: [87000, 88000, 101200] },
  { id: 'cmax', label: '6 リットル超', maxCc: Infinity, yen: [110000, 111000, 127600] },
];
/** 新しい税額表になった初回新規登録の年月（この月から新しい表） */
export const ZEI_NEW_FROM = '2019-10';

// ───────── 軽自動車税（種別割）四輪の自家用 ─────────
/**
 * [2015 年 4 月 1 日以降に最初の新規検査, 2015 年 3 月 31 日以前に最初の新規検査, 重課（13 年超）]
 * 出典: 総務省「自動車税・軽自動車税の税率」（地方税法第 463 条の 15）
 */
export const KEI_ZEI = {
  jouyou: { label: '軽自動車（四輪・乗用・自家用）', yen: [10800, 7200, 12900] as [number, number, number] },
  kamotsu: { label: '軽自動車（四輪・貨物・自家用）', yen: [5000, 4000, 6000] as [number, number, number] },
};
export const KEI_NEW_FROM = '2015-04';

/** 重課になる年数（ガソリン車・LPG 車など 13 年、ディーゼル車 11 年）。電気・ハイブリッドなどは重課の対象外 */
export const JUKA_YEARS = { gasoline: 13, diesel: 11 } as const;

// ───────── 自動車重量税（車検のとき・2 年分・自家用）─────────
/**
 * 乗用車は車両重量 0.5 トンごと、軽自動車は 1 台あたり。2 年分の継続検査の額。
 * [エコカー（本則税率）, 13 年未満, 13 年経過, 18 年経過]
 * 出典: 国土交通省「自動車重量税額について」（自動車重量税法・租税特別措置法）
 * 新車の最初の車検（3 年分）や、エコカー減税の免税・軽減は扱わない（画面に書く）
 */
export const JURYO_ZEI = {
  futsuPerHalfTon: [5000, 8200, 11400, 12600] as [number, number, number, number],
  kei: [5000, 6600, 8200, 8800] as [number, number, number, number],
};
export const JURYO_AGES = [
  { id: 'eco', label: 'エコカー（本則税率）' },
  { id: 'n', label: '13 年未満' },
  { id: 'y13', label: '13 年経過' },
  { id: 'y18', label: '18 年経過' },
] as const;
export type JuryoAge = (typeof JURYO_AGES)[number]['id'];

// ───────── 自賠責保険（24 か月・本土）─────────
/** 出典: 損害保険料率算出機構「自賠責保険の基準料率」（2023 年 4 月 1 日以降の契約）。改定されることがある */
export const JIBAISEKI_24 = { futsu: 17650, kei: 17540 };

// ───────── 車検の手数料・整備（一般的な目安）─────────
/** 検査手数料（印紙代など）。検査を受ける場所・申請の方法で 1,800〜2,300 円くらい。一般的な目安 */
export const KENSA_TESURYO = 1800;

// ───────── 初期値（一般的な目安。自分の額に直して使う）─────────
export const DEFAULTS = {
  price: 165, // ガソリン単価（円/L）の例
  dieselPrice: 145,
  elecPrice: 31, // 電気代（円/kWh）の例
  nenpi: 15, // km/L
  denpi: 6.5, // km/kWh
  hybridNenpi: 25,
  hokenYear: 70000, // 任意保険（年）
  parkingMonth: 0,
  maintYear: 30000, // オイル・タイヤなどのメンテナンス（年）
  seibi: 50000, // 車検の整備費用（2 年ごと）
  annualKm: 8000,
  oilKm: 5000,
  oilMonths: 6,
} as const;

/** 1 年あたりの日数・月数など、計算に使う定数 */
export const MONTHS = 12;

export const BASIS: Basis[] = [
  { label: '自動車税（種別割）', value: '排気量の区分ごとの年税額。2019 年 10 月 1 日以降の初回新規登録は引き下げ後の額（例: 1.5〜2 リットル 36,000 円）', source: '総務省「自動車税・軽自動車税の税率」（地方税法）', status: 'confirmed', note: `${TAX_TABLE_YEAR}時点の表です。税額は年度で変わることがあります。最新は総務省・都道府県の案内で確かめてください` },
  { label: '自動車税の重課', value: 'ガソリン車などは新規登録から 13 年、ディーゼル車は 11 年を経過するとおおむね 15% 重くなります（電気・ハイブリッドなどは対象外）', source: '総務省「自動車税・軽自動車税の税率」', status: 'confirmed', note: '重課になる年度は初回登録の年月から判定します。正確な判定は納税通知書・都道府県の案内で' },
  { label: 'グリーン化特例・減免', value: '電気自動車などは新車を登録した翌年度の税が軽くなる特例があります。障害者の方などの減免もあります', source: '総務省・都道府県の案内', status: 'general', note: 'このツールでは特例・減免は計算に入れていません' },
  { label: '軽自動車税（種別割）', value: '四輪・乗用・自家用 10,800 円（2015 年 4 月以降の最初の検査）、7,200 円（2015 年 3 月以前）、13 年超 12,900 円', source: '総務省「自動車税・軽自動車税の税率」（地方税法）', status: 'confirmed', note: '市区町村の税です。4 月 1 日の持ち主に 1 年分がかかり、月割はありません' },
  { label: '自動車重量税（車検時）', value: '乗用車は 0.5 トンごとに 2 年で 8,200 円（エコカーでない 13 年未満）、軽自動車は 2 年で 6,600 円 など', source: '国土交通省「自動車重量税額について」', status: 'check', note: '新車の最初の車検（3 年分）・エコカー減税の免税・軽減は計算に入れていません。正確な額は国土交通省の「次回自動車重量税額照会サービス」で' },
  { label: '自賠責保険（24 か月）', value: `普通自動車 ${JIBAISEKI_24.futsu.toLocaleString('ja-JP')} 円、軽自動車 ${JIBAISEKI_24.kei.toLocaleString('ja-JP')} 円（本土）`, source: '損害保険料率算出機構「自賠責保険の基準料率」（2023 年 4 月 1 日以降の契約）', status: 'check', note: '保険料は改定されることがあります。離島・沖縄は額が違います' },
  { label: '車検の整備費用・手数料', value: `整備費用 ${DEFAULTS.seibi.toLocaleString('ja-JP')} 円・検査手数料 ${KENSA_TESURYO.toLocaleString('ja-JP')} 円（初期値）`, source: '出典のない一般的な目安です。車の状態・依頼先で大きく変わります', status: 'general' },
  { label: '任意保険・メンテナンス・駐車場', value: `任意保険 年 ${DEFAULTS.hokenYear.toLocaleString('ja-JP')} 円、メンテナンス 年 ${DEFAULTS.maintYear.toLocaleString('ja-JP')} 円（初期値）`, source: '出典のない一般的な目安です。自分の額に直して使ってください', status: 'general' },
  { label: 'ガソリン・電気の単価', value: `ガソリン ${DEFAULTS.price} 円/L・電気 ${DEFAULTS.elecPrice} 円/kWh（初期値の例）`, source: '外部から価格は取得していません。給油・電気の明細の単価を入れてください', status: 'general' },
  { label: 'ガソリン代・割り勘の端数', value: 'ガソリン代は円未満を四捨五入。割り勘は 1 円・10 円・100 円単位で切り捨て、端数は運転した人（幹事）が持つ', source: '計算方法の決まりはありません。仲間内で決めてください', status: 'general' },
  { label: '燃費（満タン法）', value: '満タンから次の満タンまでの走行距離 ÷ その間に入れた量（途中の継ぎ足し給油も足す）', source: '一般的な計算方法です。カタログ燃費（WLTC モード）とは条件が違います', status: 'general' },
  { label: 'ローンの返済額', value: '元利均等返済。月々は円未満を四捨五入し、最終回で端数を調整', source: '一般的な計算方法です。金融機関によって端数の扱いが違います', status: 'general' },
];
