/**
 * 税率・保険料率などの前提値（ここ 1 か所にまとめる）。画面の「計算の前提」にもこの内容を表示する。
 *
 * - 値は 10 進の文字列（例: '9.85' は 9.85%）または整数円で持ち、計算では有理数に変換する（浮動小数点を使わない）
 * - status: 'confirmed' は公的機関の発表で確認した値、'check' は公表資料の一部しか確認できなかった・
 *   見込み値・地域や加入先で異なるなどの理由で「要確認」と表示する値
 * - 確認日: 2026-12-01（Web 検索で各機関の公表資料・解説を確認。原文の PDF を全て通読できてはいない）
 */

export type Basis = {
  label: string;
  value: string;
  source: string;
  status: 'confirmed' | 'check';
  note?: string;
};

/** 年度の表示 */
export const RATES_YEAR_LABEL = '2026 年（令和 8 年）';
export const RATES_CHECKED_ON = '2026 年 12 月 1 日';

// ───────── 消費税 ─────────
/** 消費税率（国税＋地方消費税）。標準 10%・軽減 8%（2019 年 10 月 1 日〜）。出典: 国税庁「消費税の軽減税率制度」 */
export const TAX_RATES = [10, 8] as const;
export type TaxRate = (typeof TAX_RATES)[number];

// ───────── 社会保険（会社員・協会けんぽの想定）─────────
/**
 * 健康保険料率（労使合計、%）。協会けんぽ東京支部 令和 8 年度（2026 年 3 月分〜）9.85%。
 * 出典: 全国健康保険協会 東京支部 評議会資料（2026-01-16、見込み）・同支部「令和 8 年 3 月分からの保険料率が決定しました」
 * → 決定値の表を直接確認できていないため要確認。都道府県・健康保険組合で異なる（画面で変更可）
 */
export const HEALTH_RATE = '9.85';
/** 介護保険料率（労使合計、%）。40〜64 歳のみ。協会けんぽ 令和 8 年度 1.62%（全国一律）。出典: 協会けんぽ千葉支部「令和 8 年度保険料率について」→ 要確認 */
export const CARE_RATE = '1.62';
/**
 * 子ども・子育て支援金率（労使合計、%）。2026 年 4 月分から医療保険料と合わせて徴収。協会けんぽ 0.23% と理解しているが
 * 公表資料を確認できていないため要確認
 */
export const KODOMO_RATE = '0.23';
/** 厚生年金保険料率（労使合計、%）。2017 年 9 月から 18.3% で固定。出典: 日本年金機構「厚生年金保険料額表」 */
export const PENSION_RATE = '18.3';
/** 雇用保険料率（労働者負担、‰ = 1/1000）。一般の事業 令和 8 年度 5/1000。出典: 厚生労働省「令和 8 年度の雇用保険料率について」 */
export const EMPLOYMENT_RATE_PERMIL = '5';

/** 健康保険の標準報酬月額（第 1〜50 級）: [報酬月額の下限, 標準報酬月額]。出典: 協会けんぽ「保険料額表」 */
export const HEALTH_GRADES: Array<[number, number]> = [
  [0, 58_000], [63_000, 68_000], [73_000, 78_000], [83_000, 88_000], [93_000, 98_000],
  [101_000, 104_000], [107_000, 110_000], [114_000, 118_000], [122_000, 126_000], [130_000, 134_000],
  [138_000, 142_000], [146_000, 150_000], [155_000, 160_000], [165_000, 170_000], [175_000, 180_000],
  [185_000, 190_000], [195_000, 200_000], [210_000, 220_000], [230_000, 240_000], [250_000, 260_000],
  [270_000, 280_000], [290_000, 300_000], [310_000, 320_000], [330_000, 340_000], [350_000, 360_000],
  [370_000, 380_000], [395_000, 410_000], [425_000, 440_000], [455_000, 470_000], [485_000, 500_000],
  [515_000, 530_000], [545_000, 560_000], [575_000, 590_000], [605_000, 620_000], [635_000, 650_000],
  [665_000, 680_000], [695_000, 710_000], [730_000, 750_000], [770_000, 790_000], [810_000, 830_000],
  [855_000, 880_000], [905_000, 930_000], [955_000, 980_000], [1_005_000, 1_030_000], [1_055_000, 1_090_000],
  [1_115_000, 1_150_000], [1_175_000, 1_210_000], [1_235_000, 1_270_000], [1_295_000, 1_330_000], [1_355_000, 1_390_000],
];
/** 厚生年金の標準報酬月額は 88,000 円〜650,000 円（第 1〜32 級）。上限の引き上げ（68 万円など）は 2027 年 9 月以降の予定 */
export const PENSION_MIN = 88_000;
export const PENSION_MAX = 650_000;
/** 標準賞与額の上限: 健康保険は年度の累計 573 万円、厚生年金は 1 回 150 万円 */
export const HEALTH_BONUS_CAP_YEAR = 5_730_000;
export const PENSION_BONUS_CAP_ONCE = 1_500_000;

// ───────── 所得税（令和 8 年分）─────────
/**
 * 給与所得控除（令和 8 年分）。収入 220 万円以下は 74 万円（最低保障 69 万円 + 令和 8・9 年分の特例 5 万円）。
 * 出典: 財務省「令和 8 年度税制改正の大綱」・同解説、国税庁「令和 8 年分 年末調整のしかた」
 * [収入の上限（以下）, 率（%）, 加算額]。最後の行は上限なし（195 万円）
 */
export const EMPLOYMENT_DEDUCTION: Array<[number, number, number]> = [
  [2_200_000, 0, 740_000],
  [3_600_000, 30, 80_000],
  [6_600_000, 20, 440_000],
  [8_500_000, 10, 1_100_000],
  [Infinity, 0, 1_950_000],
];
/** 住民税（令和 9 年度 = 2026 年の収入）の給与所得控除。最低保障 74 万円（令和 9・10 年度の特例）。それ以外は所得税と同じ */
export const EMPLOYMENT_DEDUCTION_RESIDENT = EMPLOYMENT_DEDUCTION;

/**
 * 所得税の基礎控除（令和 8 年分）: [合計所得の上限（以下）, 控除額]。
 * 489 万円以下 104 万円（本則 62 万円 + 特例 42 万円）、655 万円以下 67 万円、2,350 万円以下 62 万円。
 * 2,350 万円超の段階（48・32・16 万円）は改正前の区分のままと理解しているが要確認
 */
export const BASIC_DEDUCTION: Array<[number, number]> = [
  [4_890_000, 1_040_000],
  [6_550_000, 670_000],
  [23_500_000, 620_000],
  [24_000_000, 480_000],
  [24_500_000, 320_000],
  [25_000_000, 160_000],
  [Infinity, 0],
];
/** 住民税の基礎控除（合計所得 2,400 万円以下）43 万円 */
export const BASIC_DEDUCTION_RESIDENT: Array<[number, number]> = [
  [24_000_000, 430_000],
  [24_500_000, 290_000],
  [25_000_000, 150_000],
  [Infinity, 0],
];

/** 所得税の速算表: [課税所得の上限（以下）, 税率%, 控除額]。出典: 国税庁 No.2260 */
export const INCOME_TAX_TABLE: Array<[number, number, number]> = [
  [1_949_000, 5, 0],
  [3_299_000, 10, 97_500],
  [6_949_000, 20, 427_500],
  [8_999_000, 23, 636_000],
  [17_999_000, 33, 1_536_000],
  [39_999_000, 40, 2_796_000],
  [Infinity, 45, 4_796_000],
];
/** 復興特別所得税: 所得税額 × 2.1%（2013〜2037 年） */
export const RECONSTRUCTION_PERMIL = 21;

/**
 * 配偶者控除・扶養控除（所得税／住民税）。
 * 扶養の対象になる合計所得は 令和 8 年分から 62 万円以下（給与のみなら年収 136 万円以下）。
 */
export const SPOUSE_DEDUCTION = { income: 380_000, resident: 330_000 };
/** 配偶者控除は本人の合計所得 900 万円超で 26 万円、950 万円超で 13 万円、1,000 万円超で 0（住民税は 22・11・0 万円） */
export const SPOUSE_STEPS: Array<[number, number, number]> = [
  [9_000_000, 380_000, 330_000],
  [9_500_000, 260_000, 220_000],
  [10_000_000, 130_000, 110_000],
  [Infinity, 0, 0],
];
export const DEPENDENT_DEDUCTION = {
  general: { income: 380_000, resident: 330_000 }, // 16〜18 歳・23〜69 歳
  specific: { income: 630_000, resident: 450_000 }, // 19〜22 歳（特定扶養）
  elderly: { income: 480_000, resident: 380_000 }, // 70 歳以上（同居老親以外）
};

// ───────── 住民税（令和 9 年度 = 2026 年の収入の分、標準税率）─────────
/** 所得割 10%（市町村 6% + 道府県 4%）、均等割 5,000 円（市町村 3,000 + 道府県 1,000 + 森林環境税 1,000） */
export const RESIDENT_RATE = 10;
export const RESIDENT_PER_CAPITA = 5_000;
/** 調整控除の人的控除差（基礎 5 万・配偶者 5 万・一般扶養 5 万・特定扶養 18 万・老人扶養 10 万） */
export const ADJUST_DIFF = { basic: 50_000, spouse: 50_000, general: 50_000, specific: 180_000, elderly: 100_000 };
/** 非課税限度額（1 級地）: 所得割 35 万円 × 人数 + 10 万円 + 扶養ありで 32 万円、均等割 35 万円 × 人数 + 10 万円 + 扶養ありで 21 万円 */
export const RESIDENT_EXEMPT = { perPerson: 350_000, base: 100_000, depAddIncome: 320_000, depAddCapita: 210_000 };

/** 画面に出す「計算の前提」 */
export const PAYROLL_BASIS: Basis[] = [
  { label: '健康保険料率（協会けんぽ・東京）', value: `${HEALTH_RATE}%（労使合計、本人は半分）`, source: '全国健康保険協会 東京支部（令和 8 年 3 月分から）', status: 'check', note: '見込み値を確認。加入先・都道府県で異なるので画面で変更できます' },
  { label: '介護保険料率（40〜64 歳）', value: `${CARE_RATE}%（労使合計）`, source: '全国健康保険協会（令和 8 年度）', status: 'check' },
  { label: '子ども・子育て支援金率', value: `${KODOMO_RATE}%（労使合計、2026 年 4 月分から）`, source: '全国健康保険協会（令和 8 年度）', status: 'check', note: '公表値を直接確認できていません' },
  { label: '厚生年金保険料率', value: `${PENSION_RATE}%（労使合計、標準報酬月額 8.8〜65 万円）`, source: '日本年金機構', status: 'confirmed' },
  { label: '雇用保険料率（一般の事業・本人負担）', value: `${EMPLOYMENT_RATE_PERMIL}/1000`, source: '厚生労働省（令和 8 年度）', status: 'confirmed' },
  { label: '給与所得控除（令和 8 年分）', value: '最低 74 万円（収入 220 万円以下）、上限 195 万円', source: '財務省「令和 8 年度税制改正」', status: 'confirmed', note: '収入 660 万円未満の「4,000 円単位」の端数計算は簡略化しています' },
  { label: '基礎控除（所得税・令和 8 年分）', value: '104 万円（合計所得 489 万円以下）／67 万円（655 万円以下）／62 万円（2,350 万円以下）', source: '財務省「令和 8 年度税制改正」', status: 'confirmed', note: '2,350 万円を超える区分は要確認' },
  { label: '所得税の税率', value: '5〜45%（速算表）＋復興特別所得税 2.1%', source: '国税庁 No.2260', status: 'confirmed' },
  { label: '住民税', value: '所得割 10%・均等割 5,000 円（森林環境税を含む）、基礎控除 43 万円、調整控除あり', source: '総務省（標準税率）', status: 'check', note: '自治体により異なることがあります。非課税限度額は 1 級地の値で簡易判定。住民税は翌年 6 月から 12 回で納めます' },
  { label: '扶養の範囲', value: '扶養する人の合計所得 62 万円以下（給与のみなら年収 136 万円以下）', source: '国税庁（令和 8 年分）', status: 'confirmed' },
];

// ───────── ローン ─────────
/** 返済負担率の目安（年収に対する年間返済額の割合）。フラット 35 の基準: 年収 400 万円未満 30%、400 万円以上 35% */
export const FLAT35_RATIO = [
  { under: 4_000_000, pct: 30 },
  { under: Infinity, pct: 35 },
];

// ───────── 積立 ─────────
/** 一般口座・特定口座の運用益にかかる税率 20.315%（所得税 15% + 復興特別所得税 0.315% + 住民税 5%） */
export const CAPITAL_GAINS_TAX = '20.315';

export const OTHER_BASIS: Basis[] = [
  { label: '消費税率', value: '標準 10%・軽減 8%（飲食料品〔酒類・外食を除く〕と定期購読の新聞）', source: '国税庁「消費税の軽減税率制度」', status: 'confirmed' },
  { label: 'インボイスの端数処理', value: '1 枚の適格請求書につき、税率ごとに 1 回', source: '国税庁「適格請求書等保存方式の概要」', status: 'confirmed' },
  { label: '運用益の税率', value: `${CAPITAL_GAINS_TAX}%（NISA は非課税）`, source: '国税庁 No.1463 ほか', status: 'confirmed' },
  { label: '借入可能額の目安', value: '返済負担率 年収 400 万円未満 30%・以上 35%（フラット 35 の基準）', source: '住宅金融支援機構', status: 'confirmed', note: '金融機関ごとに審査金利・基準が異なります' },
];

// ───────── 年末の税金（ふるさと納税・年末調整・医療費控除・住宅ローン控除）─────────
// 確認日 2026-12-01。所得税は令和 8 年分（2026 年 1〜12 月）、住民税はその翌年度（令和 9 年度）を想定。
// 上の手取りの前提（給与所得控除・基礎控除・扶養控除・住民税の標準税率・調整控除）をそのまま使う。

/** 年末の税金の計算の対象年 */
export const NENMATSU_YEAR_LABEL = '2026 年分（令和 8 年分）';

/**
 * ふるさと納税（寄附金税額控除）。出典: 総務省「ふるさと納税ポータルサイト（ふるさと納税の仕組み・税金の控除について）」、地方税法 37 条の 2・附則 5 条の 6。
 * - 自己負担 2,000 円
 * - 住民税の基本分: (寄附額 − 2,000 円) × 10%（寄附額は総所得金額等の 30% まで）
 * - 住民税の特例分: (寄附額 − 2,000 円) ×（90% − 所得税の限界税率 × 1.021）。住民税所得割額（調整控除後）の 20% が上限
 * - 所得税（確定申告のとき）: (寄附額 − 2,000 円) を所得控除（総所得金額等の 40% まで）
 * - ワンストップ特例のとき: 所得税の分も住民税から「申告特例控除」として引く（寄附先 5 自治体以内・確定申告をしない給与所得者など）
 * - 所得税の限界税率は「住民税の課税総所得金額 − 人的控除差調整額」で判定（0 未満なら 90% のまま）
 */
export const FURUSATO = {
  selfPay: 2_000,
  basicPct: 10,
  specialBasePct: 90,
  specialCapPct: 20,
  incomeCapPct: 40,
  residentCapPct: 30,
  oneStopMaxCities: 5,
  /** 特例控除額の定額上限 193 万円は令和 9 年（2027 年）の寄附分から（令和 10 年度の住民税から）。2026 年の寄附には適用しない */
  fixedCapFrom2027: 1_930_000,
};

/**
 * 生命保険料控除（新契約 = 2012 年 1 月 1 日以後の契約）: [支払保険料の上限（以下）, 掛ける率の分子, 分母, 加算額]。1 円未満切り上げ。
 * 出典: 国税庁 No.1140「生命保険料控除」
 */
export const LIFE_INS_INCOME: Array<[number, number, number, number]> = [
  [20_000, 1, 1, 0],
  [40_000, 1, 2, 10_000],
  [80_000, 1, 4, 20_000],
  [Infinity, 0, 1, 40_000],
];
/**
 * 令和 8・9 年分の特例: 23 歳未満の扶養親族がいる人の「一般生命保険料（新契約）」は上限 6 万円（3 区分の合計の上限 12 万円は変わらない）。
 * 出典: 令和 7 年度税制改正、国税庁「令和 8 年分 年末調整のしかた」を引いた解説 → 国税庁の原文は未確認のため要確認
 */
export const LIFE_INS_INCOME_CHILD: Array<[number, number, number, number]> = [
  [30_000, 1, 1, 0],
  [60_000, 1, 2, 15_000],
  [120_000, 1, 4, 30_000],
  [Infinity, 0, 1, 60_000],
];
export const LIFE_INS_INCOME_TOTAL = 120_000;
/** 住民税の生命保険料控除（新契約）。各 2.8 万円、合計 7 万円まで。出典: 総務省・各自治体の案内 */
export const LIFE_INS_RESIDENT: Array<[number, number, number, number]> = [
  [12_000, 1, 1, 0],
  [32_000, 1, 2, 6_000],
  [56_000, 1, 4, 14_000],
  [Infinity, 0, 1, 28_000],
];
export const LIFE_INS_RESIDENT_TOTAL = 70_000;
/** 地震保険料控除: 所得税は全額（5 万円まで）、住民税は 1/2（2.5 万円まで）。出典: 国税庁 No.1145 */
export const QUAKE = { incomeMax: 50_000, residentMax: 25_000 };

/**
 * 医療費控除: (医療費 − 保険金などの補てん − 10 万円と総所得金額等の 5% の少ない方)、上限 200 万円。出典: 国税庁 No.1120
 * セルフメディケーション税制: (対象の市販薬の購入額 − 1.2 万円)、上限 8.8 万円。医療費控除とどちらか一方。2026 年 12 月 31 日までの購入分。出典: 国税庁 No.1129・厚生労働省
 */
export const MEDICAL = { floor: 100_000, floorPct: 5, max: 2_000_000, selfMedFloor: 12_000, selfMedMax: 88_000 };

/**
 * 住宅ローン控除（住宅借入金等特別控除、2022 年以降の入居）。控除率 0.7%、控除額は 100 円未満切り捨て。
 * 所得税から引ききれない分は住民税から（所得税の課税総所得金額等の 5%、上限 9.75 万円）。合計所得 2,000 万円以下。
 * 出典: 国税庁 No.1211-1・国土交通省「住宅ローン減税」、2026 年以降は令和 8 年度税制改正（国土交通省の概要・金融機関の解説）
 */
export const HOUSING_RATE = '0.7';
export const HOUSING_RESIDENT = { pct: 5, max: 97_500 };
export const HOUSING_INCOME_LIMIT = 20_000_000;
export type HousingKind = 'nintei' | 'zeh' | 'shoene' | 'other';
export const HOUSING_KIND_LABEL: Record<HousingKind, string> = {
  nintei: '長期優良住宅・低炭素住宅（認定住宅）',
  zeh: 'ZEH 水準省エネ住宅',
  shoene: '省エネ基準適合住宅',
  other: 'その他の住宅（省エネ基準を満たさない）',
};
export type HousingRule = {
  /** 入居年の範囲 */
  from: number;
  to: number;
  /** 新築・買取再販の借入限度額（万円ではなく円） */
  newLimit: Record<HousingKind, number>;
  /** 子育て世帯・若者夫婦世帯の新築の借入限度額 */
  newKosodate?: Record<HousingKind, number>;
  newYears: Record<HousingKind, number>;
  usedLimit: Record<HousingKind, number>;
  usedKosodate?: Record<HousingKind, number>;
  usedYears: Record<HousingKind, number>;
  status: 'confirmed' | 'check';
  note: string;
};
const M = 10_000;
export const HOUSING_RULES: HousingRule[] = [
  {
    from: 2022,
    to: 2023,
    newLimit: { nintei: 5000 * M, zeh: 4500 * M, shoene: 4000 * M, other: 3000 * M },
    newYears: { nintei: 13, zeh: 13, shoene: 13, other: 13 },
    usedLimit: { nintei: 3000 * M, zeh: 3000 * M, shoene: 3000 * M, other: 2000 * M },
    usedYears: { nintei: 10, zeh: 10, shoene: 10, other: 10 },
    status: 'confirmed',
    note: '令和 4 年度税制改正',
  },
  {
    from: 2024,
    to: 2025,
    newLimit: { nintei: 4500 * M, zeh: 3500 * M, shoene: 3000 * M, other: 0 },
    newKosodate: { nintei: 5000 * M, zeh: 4500 * M, shoene: 4000 * M, other: 0 },
    newYears: { nintei: 13, zeh: 13, shoene: 13, other: 10 },
    usedLimit: { nintei: 3000 * M, zeh: 3000 * M, shoene: 3000 * M, other: 2000 * M },
    usedYears: { nintei: 10, zeh: 10, shoene: 10, other: 10 },
    status: 'confirmed',
    note: '新築の「その他の住宅」は 2023 年末までに建築確認を受けたもの（または 2024 年 6 月 30 日までに建築）のみ 2,000 万円・10 年',
  },
  {
    from: 2026,
    to: 2026,
    newLimit: { nintei: 4500 * M, zeh: 3500 * M, shoene: 2000 * M, other: 0 },
    newKosodate: { nintei: 5000 * M, zeh: 4500 * M, shoene: 3000 * M, other: 0 },
    newYears: { nintei: 13, zeh: 13, shoene: 13, other: 13 },
    usedLimit: { nintei: 3500 * M, zeh: 3500 * M, shoene: 2000 * M, other: 2000 * M },
    usedKosodate: { nintei: 4500 * M, zeh: 4500 * M, shoene: 3000 * M, other: 2000 * M },
    usedYears: { nintei: 13, zeh: 13, shoene: 13, other: 10 },
    status: 'check',
    note: '令和 8 年度税制改正（2030 年入居まで延長）。中古の限度額・期間は解説によって差があり要確認',
  },
];
export const HOUSING_YEARS = HOUSING_RULES.flatMap((r) => Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i));

export const NENMATSU_BASIS: Basis[] = [
  { label: 'ふるさと納税の控除上限', value: '住民税所得割額（調整控除後）× 20% ÷（90% − 所得税率 × 1.021）＋ 2,000 円', source: '総務省「ふるさと納税ポータルサイト」', status: 'confirmed', note: '所得税率は住民税の課税所得 − 人的控除差調整額で判定。特例控除の定額上限 193 万円は 2027 年の寄附分から' },
  { label: 'ワンストップ特例', value: '寄附先 5 自治体以内・確定申告をしない人。申請書は寄附の翌年 1 月 10 日必着', source: '総務省「ふるさと納税ポータルサイト」', status: 'confirmed' },
  { label: '生命保険料控除（新契約）', value: '所得税 各 4 万円・合計 12 万円、住民税 各 2.8 万円・合計 7 万円', source: '国税庁 No.1140', status: 'confirmed' },
  { label: '生命保険料控除の子育て特例', value: '23 歳未満の扶養親族がいれば一般生命保険料の上限 6 万円（令和 8・9 年分）', source: '令和 7 年度税制改正（国税庁「令和 8 年分 年末調整のしかた」を引く解説で確認）', status: 'check', note: '国税庁の原文は未確認。住民税には特例がない想定' },
  { label: '地震保険料控除', value: '所得税 5 万円まで（全額）、住民税 2.5 万円まで（1/2）', source: '国税庁 No.1145', status: 'confirmed' },
  { label: 'iDeCo・小規模企業共済の掛金', value: '全額が所得控除（小規模企業共済等掛金控除）', source: '国税庁 No.1135', status: 'confirmed' },
  { label: '医療費控除', value: '医療費 − 補てん − 10 万円（総所得金額等が 200 万円未満なら 5%）、上限 200 万円', source: '国税庁 No.1120', status: 'confirmed' },
  { label: 'セルフメディケーション税制', value: '対象の市販薬 − 1.2 万円、上限 8.8 万円（2026 年 12 月 31 日の購入分まで）', source: '国税庁 No.1129', status: 'confirmed', note: '医療費控除とどちらか一方。健康診断などの取り組みが条件' },
  { label: '住宅ローン控除（2022〜2025 年入居）', value: '年末残高（限度額まで）× 0.7%、新築 13 年・中古 10 年', source: '国税庁 No.1211-1・国土交通省', status: 'confirmed' },
  { label: '住宅ローン控除（2026 年入居）', value: '新築: 認定 4,500 万・ZEH 3,500 万・省エネ 2,000 万円（子育て・若者夫婦世帯は 5,000・4,500・3,000 万円）、中古: 認定・ZEH 3,500 万円ほか', source: '令和 8 年度税制改正（国土交通省「住宅ローン減税」の概要・金融機関の解説）', status: 'check', note: '中古の限度額・控除期間は解説によって差があります' },
  { label: '住宅ローン控除の住民税分', value: '所得税から引ききれない分を、所得税の課税総所得金額等の 5%（上限 9.75 万円）まで', source: '総務省・国税庁', status: 'confirmed' },
];
