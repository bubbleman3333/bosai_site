import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT, parseAmountInput, parseDaiji, toDaiji, toDaijiNumber, toKansuuji, toTateNumber } from '../src/lib/daiji.ts';

describe('大字（旧字体）: よく使う金額', () => {
  const cases: [number, string][] = [
    [1, '金壱圓也'],
    [10, '金拾圓也'],
    [11, '金拾壱圓也'],
    [100, '金百圓也'],
    [500, '金伍百圓也'],
    [1000, '金壱阡圓也'],
    [3000, '金参阡圓也'],
    [5000, '金伍阡圓也'],
    [10000, '金壱萬圓也'],
    [15000, '金壱萬伍阡圓也'],
    [20000, '金弐萬圓也'],
    [30000, '金参萬圓也'],
    [50000, '金伍萬圓也'],
    [70000, '金七萬圓也'],
    [100000, '金拾萬圓也'],
    [110000, '金拾壱萬圓也'],
    [150000, '金拾伍萬圓也'],
    [200000, '金弐拾萬圓也'],
    [300000, '金参拾萬圓也'],
    [1000000, '金百萬圓也'],
    [10000000, '金壱阡萬圓也'],
    [100000000, '金壱億圓也'],
    [100001, '金拾萬壱圓也'],
    [10500, '金壱萬伍百圓也'],
    [999999999, '金九億九阡九百九拾九萬九阡九百九拾九圓也'],
  ];
  for (const [n, s] of cases) it(`${n.toLocaleString()} → ${s}`, () => expect(toDaiji(n)).toBe(s));
});

describe('大字: 新字体・也・金・すべて大字', () => {
  it('新字体は 万・円・千', () => {
    expect(toDaiji(30000, { jitai: 'shin' })).toBe('金参万円也');
    expect(toDaiji(5000, { jitai: 'shin' })).toBe('金伍千円也');
    expect(toDaiji(100000, { jitai: 'shin', nari: false })).toBe('金拾万円');
  });
  it('也・金をつけない', () => {
    expect(toDaiji(10000, { nari: false })).toBe('金壱萬圓');
    expect(toDaiji(10000, { kin: false, nari: false })).toBe('壱萬圓');
  });
  it('すべて大字（肆・陸・漆・捌・玖・佰）', () => {
    expect(toDaiji(46789, { full: true })).toBe('金肆萬陸阡漆佰捌拾玖圓也');
    expect(toDaiji(100, { full: true })).toBe('金佰圓也');
    expect(toDaiji(70000, { full: true, jitai: 'shin' })).toBe('金漆万円也');
  });
  it('数字の部分だけ', () => {
    expect(toDaijiNumber(30000)).toBe('参萬');
    expect(toDaijiNumber(30000, { jitai: 'shin' })).toBe('参万');
  });
});

describe('ゼロ・範囲外・小数は変換しない', () => {
  for (const n of [0, -1, -10000, 0.5, 1.5, 10000.1, MAX_AMOUNT + 1, 1e12, NaN, Infinity]) {
    it(String(n), () => {
      expect(toDaiji(n)).toBeNull();
      expect(toKansuuji(n)).toBeNull();
    });
  }
  it('0 の位（途中のゼロ）は書かない', () => {
    expect(toDaijiNumber(100000001)).toBe('壱億壱');
    expect(toDaijiNumber(100010000)).toBe('壱億壱萬');
    expect(toDaijiNumber(10010)).toBe('壱萬拾');
    expect(toDaijiNumber(1001)).toBe('壱阡壱');
    expect(toDaijiNumber(20002)).toBe('弐萬弐');
    expect(toDaiji(1)).not.toContain('零');
  });
});

describe('普通の漢数字', () => {
  const cases: [number, string][] = [
    [1, '一円'],
    [10, '十円'],
    [1000, '千円'],
    [5000, '五千円'],
    [10000, '一万円'],
    [15000, '一万五千円'],
    [100000, '十万円'],
    [10000000, '一千万円'],
    [11000000, '一千百万円'],
    [100000000, '一億円'],
    [123456789, '一億二千三百四十五万六千七百八十九円'],
  ];
  for (const [n, s] of cases) it(`${n} → ${s}`, () => expect(toKansuuji(n)).toBe(s));
});

/** 決まった乱数（毎回同じ値で確かめる） */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('1〜999,999,999 の多数の値で、大字 → 数に戻すと元の値になる', () => {
  const values = new Set<number>();
  // 小さい値はすべて
  for (let n = 1; n <= 12000; n++) values.add(n);
  // 桁の境目
  for (let k = 0; k <= 8; k++) {
    const p = 10 ** k;
    for (const d of [1, 2, 3, 4, 5, 9]) for (const off of [-1, 0, 1]) values.add(d * p + off);
  }
  // 乱数（桁数もばらつかせる）
  const rand = rng(20261201);
  for (let i = 0; i < 20000; i++) values.add(1 + Math.floor(rand() ** 3 * MAX_AMOUNT));
  values.add(MAX_AMOUNT);
  const list = [...values].filter((n) => n >= 1 && n <= MAX_AMOUNT);

  it(`${list.length} 件（旧字体・新字体・すべて大字・漢数字）`, () => {
    expect(list.length).toBeGreaterThan(30000);
    for (const n of list) {
      const a = toDaiji(n)!;
      const b = toDaiji(n, { jitai: 'shin', full: true })!;
      const c = toKansuuji(n)!;
      if (parseDaiji(a) !== n || parseDaiji(b) !== n || parseDaiji(c) !== n) throw new Error(`${n}: ${a} / ${b} / ${c}`);
      // 決まり: 拾・百の前に壱を書かない、壱は萬・億・阡・一の位の前だけ
      if (/壱[拾百佰]/.test(a)) throw new Error(`${n}: 拾・百の前に壱 ${a}`);
      if (/[萬億][萬億]|阡阡/.test(a.replace(/^金/, ''))) throw new Error(`${n}: 単位が続く ${a}`);
      if (/[0-9零〇]/.test(a)) throw new Error(`${n}: 数字やゼロ ${a}`);
    }
  });

  it('萬・億の前の 1 は「壱」、千の位の 1 も「壱阡」', () => {
    for (const n of list) {
      const s = toDaijiNumber(n)!;
      if (/(^|[億萬])萬/.test(s) || /(^|[億萬])億/.test(s)) throw new Error(`${n}: ${s}`);
      if (Math.floor(n / 1000) % 10 === 1 && !s.includes('壱阡')) throw new Error(`${n}: 壱阡がない ${s}`);
    }
  });
});

describe('入力の読み取り', () => {
  it.each([
    ['30000', 30000],
    ['30,000', 30000],
    ['３００００', 30000],
    ['3万', 30000],
    ['1.5万', 15000],
    ['5千', 5000],
    ['10,000円', 10000],
    [' 5000 ', 5000],
  ])('%s → %d', (s, n) => expect(parseAmountInput(s)).toBe(n));
  it.each(['', 'abc', '3万円也', '1.23', '-5000', '1e5'])('%s は読めない', (s) => expect(parseAmountInput(s)).toBeNull());
});

it('縦書きの住所の数字は漢数字に（カタカナの長音はそのまま）', () => {
  expect(toTateNumber('東京都港区1-2-3')).toBe('東京都港区一‐二‐三');
  expect(toTateNumber('ハーモニー101号')).toBe('ハーモニー一〇一号');
  expect(toTateNumber('１２３')).toBe('一二三');
});
