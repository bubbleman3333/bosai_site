/** ツールの一覧（アプリ本体とサイト生成の両方で使う。重い依存は入れない） */
export type ToolId = 'shohizei' | 'waribiki' | 'tedori' | 'loan' | 'tsumitate' | 'kyuyo' | 'percent' | 'tanka' | 'warikan';

export const TOOLS: Array<{ id: ToolId; label: string; short: string; desc: string }> = [
  { id: 'shohizei', label: '消費税', short: '消費税', desc: '税込⇔税抜・8%/10%・インボイス' },
  { id: 'waribiki', label: '割引・値引き', short: '割引', desc: '◯%オフ・2 段階・ポイント・元値' },
  { id: 'tedori', label: '給与の手取り', short: '手取り', desc: '社会保険料・所得税・住民税' },
  { id: 'loan', label: 'ローン返済', short: 'ローン', desc: '返済額・返済表・繰上げ返済' },
  { id: 'tsumitate', label: '積立・複利', short: '積立', desc: '毎月積立・目標額から逆算' },
  { id: 'kyuyo', label: '時給・月給・日割り', short: '時給月給', desc: '時給⇔月給⇔年収・日割り' },
  { id: 'percent', label: '％の計算', short: '％', desc: '何％か・増減率・◯％増し' },
  { id: 'tanka', label: '単価比較', short: '単価', desc: 'g 当たり・個当たりでお得を比較' },
  { id: 'warikan', label: '割り勘', short: '割り勘', desc: '人数・傾斜・端数の扱い' },
];

/**
 * 各ツールの URL パラメータ（共有 URL・ランディングページの初期値 data-init に使う）。
 * 値はすべて文字列。金額はカンマなしの数字（電卓入力の式もそのまま入る）。
 */
export const PARAM_DOC: Record<ToolId, string> = {
  shohizei: 'mode=single|items, dir=ex(税抜から)|in(税込から), amt, rate=10|8, rnd=floor|round|ceil, imode=exclusive|inclusive, items=名前~単価~数量~税率 を _ でつなぐ',
  waribiki: 'mode=calc|reverse, price, s1k=pct|wari|yen, s1, s2k, s2, pt(ポイント%), rnd, sale, rr(割引率%)',
  tedori: 'in=monthly|annual, m(月給), bon(賞与1回), bt(回数), an(年収), bm(賞与月数), age=u40|40to64|65to69|o70, sp=1|0, dg, ds, de, hr(健保料率%)',
  loan: 'mode=pay|max, p(借入額), r(年利%), y(年), meth=equal-payment|equal-principal, ppm(繰上げの回), ppa(繰上げ額), ppt=shorten|reduce, budget(毎月の返済額), inc(年収), ratio(返済負担率%)',
  tsumitate: 'mode=sim|goal, ini(初期), mon(毎月), r(年利%), y(年), inf(インフレ%), tax=nisa|taxable, goal(目標額), up(毎年の増額)',
  kyuyo: 'mode=wage|hiwari, amt, unit=hourly|daily|monthly|annual, h(時間/日), d(日/月), bm(賞与月数), hamt(日割りの金額), from, to(YYYY-MM-DD), den=cal|30|work|year, wd(勤務日数), used(勤務した日数), rnd',
  percent: 'mode=ratio|change|of|add|before, a, b, x',
  tanka: 'items=名前~価格~内容量~個数 を _ でつなぐ, unit(単位の名前), per(1|100|1000)',
  warikan: 'total, unit=1|10|100|500|1000, wm=collect-more|organizer-pays|exact, groups=名前~人数~比率 を _ でつなぐ',
};
