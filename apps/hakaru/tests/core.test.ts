import { describe, expect, it } from 'vitest';
import { add, div, eq, mul, parseDecimal, q, toDecimalString, magnitude } from '../src/core/rational.ts';
import { formatQ, readInput, groupDigits, normalizeInput } from '../src/core/format.ts';
import { CATEGORIES, TATAMI, TSUBO, categoryById, convert, rate, unitById } from '../src/core/units.ts';
import { cookingConvert, gramsPerMl, INGREDIENTS } from '../src/core/cooking.ts';
import { m2ToTsuboPrice, tsuboToM2Price, jouToM2, m2ToJou } from '../src/core/realestate.ts';
import { buildTable, TABLE_MAX_ROWS } from '../src/core/table.ts';

const U = (c: string, id: string) => unitById(categoryById(c)!, id)!;
const conv = (c: string, f: string, t: string, x: string) => convert(q(x), U(c, f), U(c, t));
const auto = (x: ReturnType<typeof q>) => formatQ(x, { digits: 'auto', group: false }).plain;

describe('有理数', () => {
  it('0.1 + 0.2 はぴったり 0.3（浮動小数点の誤差がない）', () => {
    expect(eq(add(q('0.1'), q('0.2')), q('0.3'))).toBe(true);
  });
  it('約分と符号', () => {
    expect(q(6n, -4n)).toEqual({ n: -3n, d: 2n });
    expect(parseDecimal('1.5e3')).toEqual({ n: 1500n, d: 1n });
    expect(parseDecimal('-.25')).toEqual({ n: -1n, d: 4n });
    expect(parseDecimal('abc')).toBeNull();
    expect(() => div(q(1n), q(0n))).toThrow(RangeError);
  });
  it('丸め（四捨五入は 0 から遠い方）と桁', () => {
    expect(toDecimalString(q(1n, 3n), 4)).toBe('0.3333');
    expect(toDecimalString(q(2n, 3n), 2)).toBe('0.67');
    expect(toDecimalString(q('-2.5'), 0)).toBe('-3');
    expect(toDecimalString(q('-0.0001'), 2)).toBe('0.00');
    expect(magnitude(q('0.00123'))).toBe(-3);
    expect(magnitude(q('999.9'))).toBe(2);
    expect(magnitude(q('1000'))).toBe(3);
  });
});

describe('定義値は厳密', () => {
  it('長さ: 1 in = 2.54 cm、1 ft = 30.48 cm、1 mi = 1.609344 km、1 尺 = 10/33 m', () => {
    expect(auto(conv('length', 'in', 'cm', '1'))).toBe('2.54');
    expect(auto(conv('length', 'ft', 'cm', '1'))).toBe('30.48');
    expect(auto(conv('length', 'mi', 'km', '1'))).toBe('1.609344');
    expect(conv('length', 'shaku', 'm', '1')).toEqual(q(10n, 33n));
    expect(auto(conv('length', 'ft', 'in', '1'))).toBe('12');
    expect(auto(conv('length', 'yd', 'ft', '1'))).toBe('3');
  });
  it('面積: 1 坪 = 400/121 m²、畳 4 種と帖の大きさ、1 エーカー = 4046.8564224 m²', () => {
    expect(TSUBO).toEqual(q(400n, 121n));
    expect(conv('area', 'tsubo', 'm2', '1')).toEqual(q(400n, 121n));
    expect(auto(conv('area', 'jo_edo', 'm2', '1'))).toBe('1.5488');
    expect(auto(conv('area', 'jo_chukyo', 'm2', '1'))).toBe('1.6562');
    expect(auto(conv('area', 'jo_kyo', 'm2', '1'))).toBe('1.82405');
    expect(auto(conv('area', 'jo_danchi', 'm2', '1'))).toBe('1.445');
    expect(auto(conv('area', 'jo_jo', 'm2', '1'))).toBe('1.62');
    expect(TATAMI.map((t) => t.id)).toEqual(['edo', 'chukyo', 'kyo', 'danchi', 'jo']);
    expect(auto(conv('area', 'acre', 'm2', '1'))).toBe('4046.8564224');
    expect(auto(conv('area', 'ft2', 'm2', '1'))).toBe('0.09290304');
    expect(auto(conv('area', 'tan', 'tsubo', '1'))).toBe('300');
  });
  it('重さ: 1 lb = 0.45359237 kg、1 oz = 28.349523125 g、1 匁 = 3.75 g', () => {
    expect(auto(conv('mass', 'lb', 'kg', '1'))).toBe('0.45359237');
    expect(auto(conv('mass', 'oz', 'g', '1'))).toBe('28.349523125');
    expect(auto(conv('mass', 'lb', 'oz', '1'))).toBe('16');
    expect(auto(conv('mass', 'monme', 'g', '1'))).toBe('3.75');
  });
  it('体積: US cup = 236.5882365 mL、US gal = 3.785411784 L、1 升 = 64827/35937 L', () => {
    expect(auto(conv('volume', 'cup_us', 'ml', '1'))).toBe('236.5882365');
    expect(auto(conv('volume', 'gal_us', 'l', '1'))).toBe('3.785411784');
    expect(auto(conv('volume', 'floz_us', 'ml', '1'))).toBe('29.5735295625');
    expect(conv('volume', 'sho', 'l', '1')).toEqual(q(64827n, 35937n));
    expect(auto(conv('volume', 'tbsp', 'tsp', '1'))).toBe('3');
  });
  it('温度: 0 °C = 32 °F、100 °C = 212 °F、−40 は同じ、0 K = −273.15 °C、華氏 350 度 ≈ 176.67 °C', () => {
    expect(auto(conv('temp', 'c', 'f', '0'))).toBe('32');
    expect(auto(conv('temp', 'c', 'f', '100'))).toBe('212');
    expect(auto(conv('temp', 'f', 'c', '-40'))).toBe('-40');
    expect(auto(conv('temp', 'k', 'c', '0'))).toBe('-273.15');
    expect(conv('temp', 'f', 'c', '350')).toEqual(q(1590n, 9n));
    expect(auto(conv('temp', 'f', 'r', '0'))).toBe('459.67');
    expect(formatQ(conv('temp', 'f', 'c', '350'), { digits: 'p2', group: false }).plain).toBe('176.67');
  });
  it('速さ・データ・時間・圧力・燃費', () => {
    expect(auto(conv('speed', 'mph', 'kmh', '1'))).toBe('1.609344');
    expect(auto(conv('speed', 'kn', 'kmh', '1'))).toBe('1.852');
    expect(auto(conv('data', 'gib', 'b', '1'))).toBe('1073741824');
    expect(auto(conv('data', 'gb', 'mb', '1'))).toBe('1000');
    expect(auto(conv('data', 'mbit', 'kb', '8'))).toBe('1000');
    expect(auto(conv('time', 'day', 'min', '1'))).toBe('1440');
    expect(auto(conv('time', 'year', 'day', '1'))).toBe('365.2425');
    expect(auto(conv('pressure', 'atm', 'hpa', '1'))).toBe('1013.25');
    expect(formatQ(conv('pressure', 'psi', 'kpa', '1'), { digits: 's7', group: false } as never).plain).toBeDefined();
    expect(formatQ(conv('pressure', 'psi', 'kpa', '32'), { digits: 'p1', group: false }).plain).toBe('220.6');
    expect(auto(conv('fuel', 'l100', 'kml', '5'))).toBe('20');
    expect(auto(conv('fuel', 'kml', 'l100', '20'))).toBe('5');
    expect(formatQ(conv('fuel', 'mpg_us', 'kml', '30'), { digits: 'p2', group: false }).plain).toBe('12.75');
    expect(() => conv('fuel', 'l100', 'kml', '0')).toThrow(RangeError);
  });
});

describe('往復換算は元の値に完全に戻る', () => {
  const samples = ['0', '1', '-3.5', '0.1', '12.345', '1/3', '1000000', '0.000123', '7 1/8'];
  for (const cat of CATEGORIES) {
    it(`${cat.name}: すべての単位の組み合わせ`, () => {
      for (const a of cat.units)
        for (const b of cat.units)
          for (const s of samples) {
            const r = readInput(s);
            if (!r.ok) throw new Error(s);
            if (cat.id === 'fuel' && r.value.n === 0n) continue;
            const there = convert(r.value, a, b);
            if (cat.id === 'fuel' && there.n === 0n) continue;
            expect(eq(convert(there, b, a), r.value), `${cat.id} ${a.id}→${b.id} ${s}`).toBe(true);
          }
    });
  }
  it('rate と逆向きの rate を掛けると 1', () => {
    for (const cat of CATEGORIES.filter((c) => c.id !== 'temp' && c.id !== 'fuel'))
      for (const a of cat.units) for (const b of cat.units) expect(eq(mul(rate(a, b), rate(b, a)), q(1n))).toBe(true);
  });
  it('単位の id はカテゴリ内で重複しない・初期の組み合わせが存在する', () => {
    for (const c of CATEGORIES) {
      expect(new Set(c.units.map((u) => u.id)).size).toBe(c.units.length);
      expect(unitById(c, c.from) && unitById(c, c.to)).toBeTruthy();
    }
  });
});

describe('表示と入力', () => {
  it('自動: 割り切れれば厳密・割り切れなければ 10 桁と ≈', () => {
    expect(formatQ(q('30.48'))).toEqual({ text: '30.48', plain: '30.48', exact: true });
    const t = formatQ(q(400n, 121n));
    expect(t.exact).toBe(false);
    expect(t.plain).toBe('3.305785124');
    expect(formatQ(q('1234567.5')).text).toBe('1,234,567.5');
    expect(formatQ(q('1e20')).text).toBe('1 × 10^20');
    expect(formatQ(q('0.00000012345')).text).toBe('1.2345 × 10^-7');
  });
  it('小数点以下・有効数字の指定', () => {
    expect(formatQ(q(400n, 121n), { digits: 'p2', group: true }).plain).toBe('3.31');
    expect(formatQ(q(400n, 121n), { digits: 's3', group: true }).plain).toBe('3.31');
    expect(formatQ(q('123456'), { digits: 's3', group: true }).text).toBe('123,456');
    expect(formatQ(q('2.5'), { digits: 'p0', group: true }).plain).toBe('3');
    expect(formatQ(q('2.5'), { digits: 'p2', group: true })).toMatchObject({ plain: '2.50', exact: true });
    expect(groupDigits('-1234567.891')).toBe('-1,234,567.891');
  });
  it('全角・カンマ・電卓の式・帯分数・％', () => {
    expect(normalizeInput('１２．５')).toBe('12.5');
    const v = (s: string) => {
      const r = readInput(s);
      return r.ok ? toDecimalString(r.value, 6) : r.reason;
    };
    expect(v('1,234.5')).toBe('1234.500000');
    expect(v('（１＋２）×３')).toBe('9.000000');
    expect(v('10÷4')).toBe('2.500000');
    expect(v('7 1/8')).toBe('7.125000');
    expect(v('7⅛')).toBe('7.125000');
    expect(v('½')).toBe('0.500000');
    expect(v('50%')).toBe('0.500000');
    expect(v('-3*-2')).toBe('6.000000');
    expect(v('1/0')).toBe('div0');
    expect(v('1+')).toBe('invalid');
    expect(v('abc')).toBe('invalid');
    expect(v('1,2,')).toBe('invalid');
    expect(v('')).toBe('empty');
    expect(v('((((1))))')).toBe('1.000000');
    expect(readInput('3*4')).toMatchObject({ ok: true, isExpr: true });
  });
});

describe('料理', () => {
  const ing = (id: string) => INGREDIENTS.find((i) => i.id === id)!;
  it('砂糖 大さじ 1 = 9 g、小さじ 1 = 3 g、カップ 1 = 130 g（表の値どおり）', () => {
    const r = cookingConvert(ing('sugar'), q(1n), 'tbsp');
    expect(auto(r.g!)).toBe('9');
    expect(auto(r.tsp!)).toBe('3');
    expect(auto(r.ml!)).toBe('15');
    const c = cookingConvert(ing('sugar'), q(1n), 'cup');
    expect(auto(c.g!)).toBe('130');
  });
  it('グラムからスプーンへ（逆向き）: 塩 18 g = 大さじ 1', () => {
    const r = cookingConvert(ing('salt'), q(18n), 'g');
    expect(auto(r.tbsp!)).toBe('1');
    expect(auto(r.tsp!)).toBe('3');
  });
  it('米は合で量る（精白米 1 合 ≈ 150 g）。小さじ・大さじは無い', () => {
    const r = cookingConvert(ing('rice'), q(2n), 'go');
    expect(auto(r.g!)).toBe('300');
    expect(r.tbsp).toBeNull();
    expect(cookingConvert(ing('rice'), q(1n), 'tbsp').g).toBeNull();
  });
  it('食材の id は重複しない・mL あたりの重さは正', () => {
    expect(new Set(INGREDIENTS.map((i) => i.id)).size).toBe(INGREDIENTS.length);
    for (const i of INGREDIENTS) expect(gramsPerMl(i).n > 0n).toBe(true);
  });
});

describe('不動産', () => {
  it('坪単価 100 万円 = 平米単価 302,500 円（1 坪 = 400/121 m²）、往復で一致', () => {
    expect(auto(tsuboToM2Price(q('1000000')))).toBe('302500');
    expect(auto(m2ToTsuboPrice(q('302500')))).toBe('1000000');
    const x = q('123456');
    expect(eq(m2ToTsuboPrice(tsuboToM2Price(x)), x)).toBe(true);
  });
  it('6 畳（江戸間）= 9.2928 m²、京間 6 畳 = 10.9443 m²', () => {
    expect(auto(jouToM2(q(6n), 'edo'))).toBe('9.2928');
    expect(auto(jouToM2(q(6n), 'kyo'))).toBe('10.9443');
    expect(auto(m2ToJou(q('9.72'), 'jo'))).toBe('6');
  });
});

describe('換算表', () => {
  const inch = U('length', 'in');
  const cm = U('length', 'cm');
  it('範囲と刻みの一覧（端を含む）・逆順も', () => {
    const r = buildTable(inch, cm, '1', '3', '0.5');
    expect(r.ok && r.rows.map((x) => auto(x.y!))).toEqual(['2.54', '3.81', '5.08', '6.35', '7.62']);
    const d = buildTable(inch, cm, '3', '1', '1');
    expect(d.ok && d.rows.map((x) => auto(x.x))).toEqual(['3', '2', '1']);
  });
  it('刻みが 0・負・不正、行数が多すぎるときはエラー', () => {
    expect(buildTable(inch, cm, '1', '3', '0')).toMatchObject({ ok: false, reason: 'step' });
    expect(buildTable(inch, cm, '1', '3', '-1')).toMatchObject({ ok: false, reason: 'step' });
    expect(buildTable(inch, cm, 'x', '3', '1')).toMatchObject({ ok: false, field: 'start' });
    expect(buildTable(inch, cm, '1', String(TABLE_MAX_ROWS + 5), '1')).toMatchObject({ ok: false, reason: 'too-many' });
    expect(buildTable(inch, cm, '1', String(TABLE_MAX_ROWS), '1').ok).toBe(true);
  });
  it('燃費の 0 は換算できない行として null', () => {
    const r = buildTable(U('fuel', 'l100'), U('fuel', 'kml'), '0', '2', '1');
    expect(r.ok && r.rows.map((x) => (x.y ? auto(x.y) : null))).toEqual([null, '100', '50']);
  });
});
