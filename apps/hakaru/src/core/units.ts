/**
 * 単位の定義。すべて「基準の単位」に対する厳密な分数で持つ（定義値は丸めない）。
 * - linear: 基準 = 値 × factor
 * - affine: 基準 = 値 × factor + offset（温度）
 * - inverse: 基準 = factor ÷ 値（燃費の L/100km）
 * 出典: 国際ヤード・ポンド協定（1959）、計量法（尺貫法の換算）、NIST Handbook 44 など。
 */
import { type Q, add, div, isZero, mul, q, sub } from './rational.ts';

export type Unit = {
  id: string;
  /** 日本語の名前 */
  name: string;
  /** 記号 */
  sym: string;
  kind?: 'linear' | 'affine' | 'inverse';
  factor: Q;
  offset?: Q;
  /** 定義の説明（画面の「定義」に出す） */
  def?: string;
  /** 検索用の別名 */
  alias?: string;
};

export type Category = {
  id: string;
  name: string;
  /** 換算の初期の組み合わせ */
  from: string;
  to: string;
  units: Unit[];
  note?: string;
};

const Q_ = (s: string) => q(s);
const u = (id: string, name: string, sym: string, factor: Q | string, def?: string, alias?: string): Unit => ({
  id,
  name,
  sym,
  factor: typeof factor === 'string' ? Q_(factor) : factor,
  def,
  alias,
});

// 基準量（厳密）
export const INCH = Q_('0.0254'); // m
export const FOOT = Q_('0.3048');
export const YARD = Q_('0.9144');
export const MILE = Q_('1609.344');
export const SHAKU = q(10n, 33n); // 曲尺 1 尺 = 10/33 m（計量法）
export const KEN = mul(SHAKU, q(6n)); // 1 間 = 6 尺 = 20/11 m
export const TSUBO = mul(KEN, KEN); // 1 坪 = 400/121 m²
export const POUND = Q_('0.45359237'); // kg
export const OUNCE = div(POUND, q(16n));
export const US_GALLON = Q_('3.785411784'); // L
export const US_FLOZ = div(US_GALLON, q(128n));
export const US_CUP = mul(US_FLOZ, q(8n));
export const UK_GALLON = Q_('4.54609');
export const SHO = q(64827n, 35937n); // 1 升 = 64827/35937 L（計量法）

/** 畳の種類（1 枚の大きさ）。地域や建物で違う */
export type TatamiType = { id: string; name: string; size: string; area: Q; note: string };
export const TATAMI: TatamiType[] = [
  { id: 'edo', name: '江戸間（関東間・五八間）', size: '880 × 1760 mm', area: Q_('1.5488'), note: '関東を中心に、いまの住宅でいちばん多い大きさ' },
  { id: 'chukyo', name: '中京間（三六間）', size: '910 × 1820 mm', area: Q_('1.6562'), note: '中部（名古屋周辺）・東北・北陸の一部' },
  { id: 'kyo', name: '京間（本間）', size: '955 × 1910 mm', area: Q_('1.82405'), note: '関西・中国・四国・九州。いちばん大きい' },
  { id: 'danchi', name: '団地間（公団サイズ）', size: '850 × 1700 mm', area: Q_('1.445'), note: '団地・アパート・マンションに多い。いちばん小さい' },
  { id: 'jo', name: '不動産広告の 1 帖', size: '1.62 m² 以上', area: Q_('1.62'), note: '不動産の表示に関する公正競争規約で「1 畳＝1.62 m² 以上」として広さを表す' },
];

export const CATEGORIES: Category[] = [
  {
    id: 'length',
    name: '長さ',
    from: 'in',
    to: 'cm',
    units: [
      u('mm', 'ミリメートル', 'mm', '0.001'),
      u('cm', 'センチメートル', 'cm', '0.01'),
      u('m', 'メートル', 'm', '1'),
      u('km', 'キロメートル', 'km', '1000'),
      u('in', 'インチ', 'in', INCH, '1 in = 2.54 cm（国際協定・厳密）', 'インチ inch "'),
      u('ft', 'フィート', 'ft', FOOT, '1 ft = 12 in = 30.48 cm（厳密）', 'フィート feet foot \''),
      u('yd', 'ヤード', 'yd', YARD, '1 yd = 3 ft = 91.44 cm（厳密）'),
      u('mi', 'マイル', 'mi', MILE, '1 mi = 1760 yd = 1.609344 km（厳密）'),
      u('nmi', '海里（ノット距離）', 'NM', '1852', '1 海里 = 1852 m（厳密）'),
      u('um', 'マイクロメートル', 'µm', '0.000001'),
      u('sun', '寸', '寸', div(SHAKU, q(10n)), '1 寸 = 1/10 尺 = 1/33 m'),
      u('shaku', '尺', '尺', SHAKU, '1 尺 = 10/33 m ≈ 30.303 cm（計量法）'),
      u('ken', '間', '間', KEN, '1 間 = 6 尺 = 20/11 m ≈ 1.818 m'),
      u('ri', '里', '里', mul(KEN, q(2160n)), '1 里 = 36 町 = 2160 間 ≈ 3.927 km'),
    ],
  },
  {
    id: 'area',
    name: '面積',
    from: 'tsubo',
    to: 'm2',
    note: '畳の広さは種類で違います。不動産広告の「帖」は 1 帖＝1.62 m² 以上で表示されます。',
    units: [
      u('m2', '平方メートル（平米）', 'm²', '1', undefined, '平米 へいべい 平方メートル'),
      u('tsubo', '坪', '坪', TSUBO, '1 坪 = 1 間 × 1 間 = 400/121 m² ≈ 3.30579 m²', 'つぼ tsubo'),
      ...TATAMI.map((t) => u(`jo_${t.id}`, t.id === 'jo' ? '帖（不動産表示）' : `畳（${t.name.replace(/（.*$/, '')}）`, t.id === 'jo' ? '帖' : '畳', t.area, `1 枚 ${t.size} = ${toPlain(t.area)} m²`, 'じょう たたみ')),
      u('cm2', '平方センチメートル', 'cm²', '0.0001'),
      u('a', 'アール', 'a', '100'),
      u('ha', 'ヘクタール', 'ha', '10000'),
      u('km2', '平方キロメートル', 'km²', '1000000'),
      u('se', '畝', '畝', mul(TSUBO, q(30n)), '1 畝 = 30 坪'),
      u('tan', '反（段）', '反', mul(TSUBO, q(300n)), '1 反 = 300 坪 ≈ 991.7 m²'),
      u('cho', '町（町歩）', '町', mul(TSUBO, q(3000n)), '1 町 = 3000 坪 ≈ 9917 m²'),
      u('ft2', '平方フィート', 'sq ft', mul(FOOT, FOOT), '1 sq ft = 0.09290304 m²（厳密）'),
      u('yd2', '平方ヤード', 'sq yd', mul(YARD, YARD)),
      u('acre', 'エーカー', 'ac', Q_('4046.8564224'), '1 エーカー = 4840 sq yd = 4046.8564224 m²（厳密）'),
      u('mi2', '平方マイル', 'sq mi', mul(MILE, MILE)),
    ],
  },
  {
    id: 'volume',
    name: '体積',
    from: 'cup_us',
    to: 'ml',
    units: [
      u('ml', 'ミリリットル（cc）', 'mL', '0.001', undefined, 'cc シーシー'),
      u('l', 'リットル', 'L', '1'),
      u('m3', '立方メートル', 'm³', '1000'),
      u('tsp', '小さじ', '小さじ', '0.005', '小さじ 1 = 5 mL'),
      u('tbsp', '大さじ', '大さじ', '0.015', '大さじ 1 = 15 mL'),
      u('cup_jp', 'カップ（日本）', 'カップ', '0.2', '日本の計量カップ 1 杯 = 200 mL'),
      u('cup_us', 'カップ（米国）', 'US cup', US_CUP, '米国の 1 cup = 8 US fl oz = 236.5882365 mL'),
      u('cup_metric', 'カップ（メートル法・英豪加）', 'cup', '0.25', '1 cup = 250 mL'),
      u('floz_us', '液量オンス（米国）', 'US fl oz', US_FLOZ, '1 US fl oz = 29.5735295625 mL（厳密）'),
      u('floz_uk', '液量オンス（英国）', 'UK fl oz', div(UK_GALLON, q(160n)), '1 UK fl oz = 28.4130625 mL（厳密）'),
      u('pt_us', 'パイント（米国）', 'US pt', div(US_GALLON, q(8n))),
      u('qt_us', 'クォート（米国）', 'US qt', div(US_GALLON, q(4n))),
      u('gal_us', 'ガロン（米国）', 'US gal', US_GALLON, '1 US gal = 3.785411784 L（厳密）'),
      u('gal_uk', 'ガロン（英国）', 'UK gal', UK_GALLON, '1 UK gal = 4.54609 L（厳密）'),
      u('go', '合', '合', div(SHO, q(10n)), '1 合 = 1/10 升 ≈ 180.39 mL'),
      u('sho', '升', '升', SHO, '1 升 = 64827/35937 L ≈ 1.8039 L（計量法）'),
      u('to', '斗', '斗', mul(SHO, q(10n))),
      u('bbl', 'バレル（石油）', 'bbl', mul(US_GALLON, q(42n)), '1 バレル = 42 US gal ≈ 158.987 L'),
    ],
  },
  {
    id: 'mass',
    name: '重さ',
    from: 'lb',
    to: 'kg',
    units: [
      u('mg', 'ミリグラム', 'mg', '0.000001'),
      u('g', 'グラム', 'g', '0.001'),
      u('kg', 'キログラム', 'kg', '1'),
      u('t', 'トン', 't', '1000'),
      u('oz', 'オンス', 'oz', OUNCE, '1 oz = 1/16 lb = 28.349523125 g（厳密）', 'オンス ounce'),
      u('lb', 'ポンド', 'lb', POUND, '1 lb = 0.45359237 kg（厳密）', 'ポンド pound lbs'),
      u('st', 'ストーン', 'st', mul(POUND, q(14n)), '1 st = 14 lb'),
      u('ton_us', '米トン（ショートトン）', 'US ton', mul(POUND, q(2000n))),
      u('ton_uk', '英トン（ロングトン）', 'UK ton', mul(POUND, q(2240n))),
      u('ct', 'カラット', 'ct', '0.0002', '1 ct = 0.2 g'),
      u('gr', 'グレーン', 'gr', '0.00006479891'),
      u('monme', '匁', '匁', '0.00375', '1 匁 = 3.75 g（真珠の重さにも）'),
      u('kin', '斤', '斤', '0.6', '1 斤 = 160 匁 = 600 g（食パンの 1 斤は 340 g 以上という別の決まり）'),
      u('kan', '貫', '貫', '3.75', '1 貫 = 1000 匁 = 3.75 kg'),
    ],
  },
  {
    id: 'temp',
    name: '温度',
    from: 'f',
    to: 'c',
    note: '温度は比例ではないので、0 °C ＝ 32 °F のように「0 が 0 にならない」換算です。',
    units: [
      { id: 'c', name: '摂氏（セルシウス度）', sym: '°C', kind: 'affine', factor: q(1n), offset: Q_('273.15'), def: '°C = K − 273.15', alias: 'せっし 摂氏' },
      { id: 'f', name: '華氏（ファーレンハイト度）', sym: '°F', kind: 'affine', factor: q(5n, 9n), offset: mul(Q_('459.67'), q(5n, 9n)), def: '°F = °C × 9/5 + 32', alias: 'かし 華氏' },
      { id: 'k', name: 'ケルビン', sym: 'K', kind: 'affine', factor: q(1n), offset: q(0n), def: '絶対温度。0 K = −273.15 °C' },
      { id: 'r', name: 'ランキン度', sym: '°R', kind: 'affine', factor: q(5n, 9n), offset: q(0n), def: '°R = °F + 459.67' },
    ],
  },
  {
    id: 'speed',
    name: '速さ',
    from: 'mph',
    to: 'kmh',
    units: [
      u('kmh', 'キロメートル毎時', 'km/h', q(1000n, 3600n), undefined, '時速'),
      u('ms', 'メートル毎秒', 'm/s', '1', undefined, '秒速'),
      u('mph', 'マイル毎時', 'mph', div(MILE, q(3600n)), '1 mph = 1.609344 km/h（厳密）'),
      u('kn', 'ノット', 'kn', div(q(1852n), q(3600n)), '1 ノット = 1 海里/時 = 1.852 km/h'),
      u('fts', 'フィート毎秒', 'ft/s', FOOT),
      u('mmin', 'メートル毎分', 'm/min', q(1n, 60n), '分速'),
    ],
  },
  {
    id: 'data',
    name: 'データ量',
    from: 'gb',
    to: 'mb',
    note: 'KB・MB・GB は 1000 倍ごと（SI）、KiB・MiB・GiB は 1024 倍ごと（2 進）。Windows の「GB」表示は実際には GiB です。',
    units: [
      u('bit', 'ビット', 'bit', q(1n, 8n)),
      u('b', 'バイト', 'B', '1'),
      u('kb', 'キロバイト', 'KB', '1000'),
      u('mb', 'メガバイト', 'MB', '1000000'),
      u('gb', 'ギガバイト', 'GB', '1000000000', undefined, 'ギガ'),
      u('tb', 'テラバイト', 'TB', '1000000000000'),
      u('pb', 'ペタバイト', 'PB', '1000000000000000'),
      u('kib', 'キビバイト', 'KiB', q(1024n)),
      u('mib', 'メビバイト', 'MiB', q(1024n ** 2n)),
      u('gib', 'ギビバイト', 'GiB', q(1024n ** 3n)),
      u('tib', 'テビバイト', 'TiB', q(1024n ** 4n)),
      u('kbit', 'キロビット', 'kbit', '125'),
      u('mbit', 'メガビット', 'Mbit', '125000', '通信速度の Mbps の「M」'),
      u('gbit', 'ギガビット', 'Gbit', '125000000'),
    ],
  },
  {
    id: 'time',
    name: '時間',
    from: 'h',
    to: 'min',
    note: '1 か月・1 年はグレゴリオ暦の平均（1 年 = 365.2425 日）で換算しています。',
    units: [
      u('ms', 'ミリ秒', 'ms', '0.001'),
      u('s', '秒', '秒', '1'),
      u('min', '分', '分', '60'),
      u('h', '時間', '時間', '3600'),
      u('day', '日', '日', '86400'),
      u('week', '週', '週', '604800'),
      u('month', '月（平均）', 'か月', mul(Q_('365.2425'), q(86400n / 12n)), '1 か月 = 365.2425 ÷ 12 日'),
      u('year', '年（平均）', '年', mul(Q_('365.2425'), q(86400n)), '1 年 = 365.2425 日'),
    ],
  },
  {
    id: 'pressure',
    name: '圧力',
    from: 'psi',
    to: 'kpa',
    note: 'タイヤの空気圧は psi（米国）・kPa（日本の車の表示）・bar（欧州）などで書かれます。',
    units: [
      u('pa', 'パスカル', 'Pa', '1'),
      u('hpa', 'ヘクトパスカル', 'hPa', '100', '天気予報の気圧'),
      u('kpa', 'キロパスカル', 'kPa', '1000'),
      u('mpa', 'メガパスカル', 'MPa', '1000000'),
      u('bar', 'バール', 'bar', '100000'),
      u('atm', '気圧（標準大気圧）', 'atm', '101325', '1 atm = 101325 Pa（厳密）'),
      u('psi', 'psi（重量ポンド毎平方インチ）', 'psi', div(mul(POUND, Q_('9.80665')), mul(INCH, INCH)), '1 psi = 1 lbf/in² ≈ 6.894757 kPa'),
      u('kgfcm2', '重量キログラム毎平方センチ', 'kgf/cm²', '98066.5'),
      u('mmhg', '水銀柱ミリメートル', 'mmHg', '133.322387415', '血圧の単位'),
      u('torr', 'トル', 'Torr', q(101325n, 760n)),
    ],
  },
  {
    id: 'fuel',
    name: '燃費',
    from: 'mpg_us',
    to: 'kml',
    note: 'L/100km は数値が小さいほど燃費がよい表し方です（ほかとは逆向き）。',
    units: [
      u('kml', 'キロメートル毎リットル', 'km/L', '1'),
      u('mpg_us', 'マイル毎ガロン（米国）', 'mpg (US)', div(MILE, mul(US_GALLON, q(1000n))), '1 mpg(US) ≈ 0.425144 km/L'),
      u('mpg_uk', 'マイル毎ガロン（英国）', 'mpg (UK)', div(MILE, mul(UK_GALLON, q(1000n))), '1 mpg(UK) ≈ 0.354006 km/L'),
      { id: 'l100', name: 'リットル毎 100 km', sym: 'L/100km', kind: 'inverse', factor: q(100n), def: 'km/L = 100 ÷ (L/100km)' },
    ],
  },
];

function toPlain(a: Q): string {
  // 有限小数で書ける定義値だけを表示に使う（畳の面積は全部割り切れる）
  let d = a.d;
  let places = 0;
  while (d !== 1n && places < 20) {
    d = d % 10n === 0n ? d / 10n : d % 2n === 0n ? d / 2n : d / 5n;
    places++;
  }
  const p = 10n ** BigInt(places + 2);
  const s = ((a.n * p) / a.d).toString().padStart(places + 3, '0');
  return `${s.slice(0, -(places + 2))}.${s.slice(-(places + 2))}`.replace(/0+$/, '').replace(/\.$/, '');
}

export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id);
export const unitById = (c: Category, id: string) => c.units.find((x) => x.id === id);

export function toBase(x: Q, unit: Unit): Q {
  if (unit.kind === 'inverse') {
    if (isZero(x)) throw new RangeError('division by zero');
    return div(unit.factor, x);
  }
  const v = mul(x, unit.factor);
  return unit.kind === 'affine' ? add(v, unit.offset ?? q(0n)) : v;
}

export function fromBase(b: Q, unit: Unit): Q {
  if (unit.kind === 'inverse') {
    if (isZero(b)) throw new RangeError('division by zero');
    return div(unit.factor, b);
  }
  const v = unit.kind === 'affine' ? sub(b, unit.offset ?? q(0n)) : b;
  return div(v, unit.factor);
}

/** x [from] を [to] に換算（厳密）。0 で割ることになるときは RangeError */
export function convert(x: Q, from: Unit, to: Unit): Q {
  return fromBase(toBase(x, from), to);
}

/** 単位の「1 from = ? to」 */
export const rate = (from: Unit, to: Unit) => convert(q(1n), from, to);
