/**
 * 計算の前提と出典。数値はここに集める（画面の「計算の前提と出典」・ランディングの表もここから作る）。
 * 法律の判断は一般的な説明に留める。最終的には会社の規程・労働基準監督署・専門家に確認してもらう。
 */

export const SOURCES = {
  warimashi: { name: '厚生労働省「2023年4月1日から月60時間を超える時間外労働の割増賃金率が引き上げられます」（割増率・深夜との組み合わせ）', url: 'https://www.mhlw.go.jp/content/000930914.pdf' },
  roudoujikan: { name: '厚生労働省「労働時間・休日」', url: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/roudoukijun/roudouzikan/index.html' },
  yuukyuu: { name: '厚生労働省「年次有給休暇の付与日数は法律で決まっています」', url: 'https://www.mhlw.go.jp/new-info/kobetu/roudou/gyousei/dl/140811-3.pdf' },
  yuukyuuFaq: { name: '厚生労働省「年次有給休暇とはどのような制度ですか。パートタイム労働者でも有休があると聞きましたが、本当ですか。」', url: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/roudoukijun/faq/kijyunhou_6_00001.html' },
  yuukyuu5: { name: '厚生労働省「年5日の年次有給休暇の確実な取得 わかりやすい解説」', url: 'https://www.mhlw.go.jp/content/001140963.pdf' },
  jougen: { name: '厚生労働省「時間外労働の上限規制 わかりやすい解説」', url: 'https://www.mhlw.go.jp/content/001140962.pdf' },
  saitei: { name: '厚生労働省「地域別最低賃金の全国一覧」', url: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/roudoukijun/minimumichiran/' },
  kantokusho: { name: '厚生労働省「全国労働基準監督署の所在案内」', url: 'https://www.mhlw.go.jp/kouseiroudoushou/shozaiannai/roudoukyoku/' },
} as const;

/** 割増率（%）。法律の最低。会社の規程でこれより高いことがある */
export const RATES = {
  /** 時間外労働（法定外残業） */
  ot: 25,
  /** 月 60 時間を超える時間外労働（中小企業も 2023 年 4 月から） */
  ot60: 50,
  /** 深夜労働（22 時〜翌 5 時） */
  night: 25,
  /** 法定休日の労働 */
  hol: 35,
} as const;

/** 組み合わせの割増率（%）。説明と早見表に使う */
export const COMBOS: { label: string; rate: number; how: string }[] = [
  { label: '時間外（法定外残業）', rate: RATES.ot, how: '25%' },
  { label: '時間外 ＋ 深夜', rate: RATES.ot + RATES.night, how: '25% ＋ 25%' },
  { label: '月 60 時間を超える時間外', rate: RATES.ot60, how: '50%' },
  { label: '月 60 時間を超える時間外 ＋ 深夜', rate: RATES.ot60 + RATES.night, how: '50% ＋ 25%' },
  { label: '法定休日の労働', rate: RATES.hol, how: '35%' },
  { label: '法定休日 ＋ 深夜', rate: RATES.hol + RATES.night, how: '35% ＋ 25%' },
  { label: '深夜だけ（所定の時間内）', rate: RATES.night, how: '25%' },
];

/** 割増賃金の単価から除く手当（労働基準法 37 条 5 項・施行規則 21 条） */
export const EXCLUDED_ALLOWANCES = ['家族手当', '通勤手当', '別居手当', '子女教育手当', '住宅手当', '臨時に支払われた賃金（結婚手当など）', '1 か月を超える期間ごとに支払われる賃金（賞与など）'];

/** 最低賃金との比較で除く賃金（最低賃金法 4 条 3 項・施行規則 1 条） */
export const MINWAGE_EXCLUDED = ['賞与など 1 か月を超える期間ごとに支払われる賃金', '時間外・休日・深夜の割増賃金', '精皆勤手当', '通勤手当', '家族手当', '臨時に支払われる賃金（結婚手当など）'];

/** 年次有給休暇の付与日数（勤続 0.5・1.5・2.5・3.5・4.5・5.5・6.5 年以上） */
export const YUUKYUU_YEARS = ['6 か月', '1 年 6 か月', '2 年 6 か月', '3 年 6 か月', '4 年 6 か月', '5 年 6 か月', '6 年 6 か月以上'];
export const YUUKYUU_TABLE = {
  normal: [10, 11, 12, 14, 16, 18, 20],
  4: [7, 8, 9, 10, 12, 13, 15],
  3: [5, 6, 6, 8, 9, 10, 11],
  2: [3, 4, 4, 5, 6, 6, 7],
  1: [1, 2, 2, 2, 3, 3, 3],
} as const;
/** 比例付与の区分（週の所定労働日数・1 年間の所定労働日数） */
export const HIREI_ROWS: { key: 4 | 3 | 2 | 1; week: string; year: string }[] = [
  { key: 4, week: '週 4 日', year: '169〜216 日' },
  { key: 3, week: '週 3 日', year: '121〜168 日' },
  { key: 2, week: '週 2 日', year: '73〜120 日' },
  { key: 1, week: '週 1 日', year: '48〜72 日' },
];

/** 時間外労働の上限（時間）。特別条項がない場合と、ある場合 */
export const JOUGEN = {
  month: 45,
  year: 360,
  /** 1 年単位の変形労働時間制（対象期間 3 か月超）の場合 */
  monthHenkei: 42,
  yearHenkei: 320,
  specialYear: 720,
  /** 時間外＋休日。これ「未満」 */
  specialMonth: 100,
  /** 2〜6 か月の平均（時間外＋休日）。これ「以内」 */
  specialAvg: 80,
  /** 月 45 時間を超えられる回数（年） */
  specialTimes: 6,
};

/** 初期値（例） */
export const DEFAULTS = {
  salary: 280000,
  excluded: 20000,
  annualHolidays: 120,
  dailyHours: 8,
  hourly: 1200,
  daily: 9600,
  minWage: 1100,
  bonus: 0,
};

/** 給与明細のチェックリスト */
export const CHECKLIST: { id: string; group: string; text: string }[] = [
  { id: 'days', group: '勤怠', text: '出勤日数・欠勤・有給の日数が、自分の記録と合っている' },
  { id: 'hours', group: '勤怠', text: '残業時間（時間外・休日・深夜）が、タイムカードや自分の記録と合っている' },
  { id: 'yuukyu', group: '勤怠', text: '有給休暇を取った日が欠勤になっていない・有給の残り日数の表示が合っている' },
  { id: 'base', group: '支給', text: '基本給・時給が、雇用契約書や労働条件通知書と同じ' },
  { id: 'otpay', group: '支給', text: '残業代が「1 時間あたりの単価 × 時間 × 割増率」の計算と大きく違わない' },
  { id: 'night', group: '支給', text: '22 時〜翌 5 時に働いた分の深夜手当（25% 以上）が付いている' },
  { id: 'allow', group: '支給', text: '通勤手当・住宅手当などの手当が、決まった額で入っている' },
  { id: 'koyou', group: '控除', text: '雇用保険料・健康保険料・厚生年金保険料が引かれている（加入の条件に当てはまる場合）' },
  { id: 'tax', group: '控除', text: '所得税・住民税の欄がある（住民税は 6 月から金額が変わることが多い）' },
  { id: 'other', group: '控除', text: '寮費・社食・組合費など、知らない控除がない' },
  { id: 'net', group: '振込', text: '振込額（差引支給額）が、口座に入った金額と同じ' },
  { id: 'keep', group: '保管', text: '明細を保存した（少なくとも 2〜3 年は残しておくと、後で確かめられる）' },
];
