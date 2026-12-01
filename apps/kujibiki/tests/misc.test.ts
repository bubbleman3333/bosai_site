import { describe, expect, it } from 'vitest';
import { parseRoster, nameKey, parseLevel, parseWeight, splitCsvLine, SAMPLE_ROSTER } from '../src/lib/roster.ts';
import { assignSeats, bingoCard, bingoLines, bingoLetter, drawBingo, flipCoins, parsePrizes, randomNumbers, rollDice, seatKey } from '../src/lib/misc.ts';
import { decodeShare, defaultState, encodeShare, normalizeState, shareCodeFromHash } from '../src/lib/state.ts';
import { fingerprint, formatAt, pushHistory, recordFileName, recordLines, summarizeNames, type Rec } from '../src/lib/record.ts';
import { inkFor, planSpin, sliceAt, slices, arcPath } from '../src/lib/wheel.ts';
import { upsertRoster } from '../src/lib/storage.ts';

describe('名簿の読み取り', () => {
  it('1 行 1 人・空行と前後の空白を無視', () => {
    const r = parseRoster('\n 佐藤 \n\n鈴木\n');
    expect(r.members.map((m) => m.name)).toEqual(['佐藤', '鈴木']);
    expect(r.members[0]).toEqual({ name: '佐藤', group: '', level: 0, weight: 1 });
  });

  it('CSV・タブ区切り（Excel から貼り付け）の列: 名前・グループ・経験・重み', () => {
    const csv = parseRoster('佐藤,女,○,2\n鈴木,男,,\n"高橋, 太郎",男,3,');
    expect(csv.members).toEqual([
      { name: '佐藤', group: '女', level: 1, weight: 2 },
      { name: '鈴木', group: '男', level: 0, weight: 1 },
      { name: '高橋, 太郎', group: '男', level: 3, weight: 1 },
    ]);
    expect(csv.hasGroup && csv.hasLevel && csv.hasWeight).toBe(true);
    const tsv = parseRoster('佐藤\t女\n鈴木\t男');
    expect(tsv.members.map((m) => m.group)).toEqual(['女', '男']);
  });

  it('見出し行があれば列の並びを読み取る', () => {
    const r = parseRoster('性別,名前,口数\n女,佐藤,3\n男,鈴木,1');
    expect(r.members).toEqual([
      { name: '佐藤', group: '女', level: 0, weight: 3 },
      { name: '鈴木', group: '男', level: 0, weight: 1 },
    ]);
  });

  it('同じ名前は (2) をつけて区別し、知らせる', () => {
    const r = parseRoster('佐藤\n鈴木\n佐藤さん\nｻﾄｳ');
    expect(r.members.map((m) => m.name)).toEqual(['佐藤', '鈴木', '佐藤さん(2)', 'ｻﾄｳ']);
    expect(r.duplicates).toEqual(['佐藤さん']);
  });

  it('1 行に読点で並べた名前は 1 人ずつに分ける（1 人分の CSV は分けない）', () => {
    expect(parseRoster('佐藤、鈴木、高橋').members.map((m) => m.name)).toEqual(['佐藤', '鈴木', '高橋']);
    expect(parseRoster('佐藤,女,○').members).toHaveLength(1);
  });

  it('補助: CSV の 1 行・経験・重み・名前の比較', () => {
    expect(splitCsvLine('"a""b",c', ',')).toEqual(['a"b', 'c']);
    expect(parseLevel('経験者')).toBe(1);
    expect(parseLevel('×')).toBe(0);
    expect(parseLevel('２')).toBe(2);
    expect(parseWeight('x3')).toBe(3);
    expect(parseWeight('5口')).toBe(5);
    expect(parseWeight('abc')).toBe(1);
    expect(nameKey('佐藤 さん')).toBe(nameKey('佐藤'));
    expect(parseRoster(SAMPLE_ROSTER).members).toHaveLength(12);
  });
});

describe('席替え', () => {
  it('全員が 1 席ずつ、使わない席には座らない', () => {
    const names = Array.from({ length: 20 }, (_, i) => `S${i}`);
    const r = assignSeats(names, { rows: 4, cols: 6, blocked: [seatKey(0, 0), seatKey(3, 5)] });
    expect(r.overflow).toEqual([]);
    const placed = r.grid.flat().filter((x): x is string => !!x);
    expect(placed.sort()).toEqual([...names].sort());
    expect(r.grid[0][0]).toBeNull();
    expect(r.grid[3][5]).toBeNull();
  });

  it('前の席の希望者は前から 2 行に入る', () => {
    const names = Array.from({ length: 30 }, (_, i) => `S${i}`);
    for (let rep = 0; rep < 20; rep++) {
      const r = assignSeats(names, { rows: 5, cols: 6, blocked: [] }, ['S3', 'S17', 'S29'], 2);
      for (const n of ['S3', 'S17', 'S29']) expect(r.grid.findIndex((row) => row.includes(n))).toBeLessThan(2);
    }
  });

  it('人より席が多いときは前から詰める（後ろが空く）', () => {
    for (let rep = 0; rep < 20; rep++) {
      const r = assignSeats(['a', 'b', 'c', 'd'], { rows: 3, cols: 3, blocked: [seatKey(0, 1)] });
      expect(r.grid[0].filter(Boolean)).toHaveLength(2);
      expect(r.grid[1].filter(Boolean)).toHaveLength(2);
      expect(r.grid[2].filter(Boolean)).toHaveLength(0);
    }
  });

  it('席がたりないときは知らせる', () => {
    const r = assignSeats(['a', 'b', 'c'], { rows: 1, cols: 2, blocked: [] });
    expect(r.overflow).toHaveLength(1);
    expect(r.error).toMatch(/1 人分/);
  });
});

describe('ビンゴ', () => {
  it('同じ番号は出ず、75 回で全部出る', () => {
    const called: number[] = [];
    for (let i = 0; i < 75; i++) {
      const n = drawBingo(called)!;
      expect(called).not.toContain(n);
      called.push(n);
    }
    expect(drawBingo(called)).toBeNull();
    expect([...called].sort((a, b) => a - b)).toEqual(Array.from({ length: 75 }, (_, i) => i + 1));
    expect(bingoLetter(1)).toBe('B');
    expect(bingoLetter(75)).toBe('O');
  });

  it('カードは列ごとの範囲・重複なし・中央は FREE。揃った列を数える', () => {
    for (let rep = 0; rep < 30; rep++) {
      const c = bingoCard();
      expect(c[2][2]).toBe(0);
      const nums = c.flat().filter((x) => x);
      expect(new Set(nums).size).toBe(24);
      for (let col = 0; col < 5; col++)
        for (let r = 0; r < 5; r++) {
          if (r === 2 && col === 2) continue;
          expect(c[r][col]).toBeGreaterThanOrEqual(col * 15 + 1);
          expect(c[r][col]).toBeLessThanOrEqual(col * 15 + 15);
        }
      expect(bingoLines(c, new Set())).toBe(0);
      expect(bingoLines(c, new Set([c[2][0], c[2][1], c[2][3], c[2][4]]))).toBe(1);
      expect(bingoLines(c, new Set(nums))).toBe(12);
    }
  });
});

describe('サイコロ・コイン・数字', () => {
  it('サイコロは 1〜面の数、コインは表裏', () => {
    const d = rollDice(20, 6);
    expect(d).toHaveLength(20);
    expect(d.every((x) => x >= 1 && x <= 6)).toBe(true);
    expect(flipCoins(5)).toHaveLength(5);
  });

  it('数字: 重複なし・並べ替え・エラー', () => {
    const r = randomNumbers({ min: 1, max: 10, count: 10, unique: true, sort: true });
    expect(r.values).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(randomNumbers({ min: 1, max: 3, count: 5, unique: true, sort: false }).error).toMatch(/3 個まで/);
    const big = randomNumbers({ min: 1, max: 1e9, count: 100, unique: true, sort: false });
    expect(new Set(big.values).size).toBe(100);
    const neg = randomNumbers({ min: 5, max: -5, count: 200, unique: false, sort: false });
    expect(neg.values.every((v) => v >= -5 && v <= 5)).toBe(true);
    expect(randomNumbers({ min: NaN, max: 3, count: 1, unique: false, sort: false }).error).toBeTruthy();
  });
});

describe('景品の読み取り', () => {
  it('「1等 旅行券 x1」「お米 ×3」「参加賞 5名」', () => {
    expect(parsePrizes('1等 旅行券 x1\nお米 ×3\n参加賞 5名\nお菓子')).toEqual([
      { name: '1等 旅行券', count: 1 },
      { name: 'お米', count: 3 },
      { name: '参加賞', count: 5 },
      { name: 'お菓子', count: 1 },
    ]);
  });
});

describe('共有 URL', () => {
  it('名簿と選んだツールの設定を出し入れできる（日本語・記号も）', () => {
    const s = defaultState();
    s.roster = '佐藤 陽菜\n鈴木🍣\n"記号"&<>';
    s.team.count = 4;
    s.team.avoid = '佐藤-鈴木';
    const code = encodeShare('team', s);
    expect(code).toMatch(/^1\.[A-Za-z0-9_-]+$/);
    const d = decodeShare(code)!;
    expect(d.tool).toBe('team');
    expect(d.state.roster).toBe(s.roster);
    expect(d.state.team.count).toBe(4);
    expect(d.state.team.avoid).toBe('佐藤-鈴木');
    expect(shareCodeFromHash(`#k=${code}`)).toBe(code);
  });

  it('ルーレットの項目（重み・色）も共有でき、当たり除外の印は入れない', () => {
    const s = defaultState();
    s.roulette.items = [{ label: 'A', weight: 3, color: '#112233', out: true }, { label: 'B', weight: 1, color: '#445566' }];
    const d = decodeShare(encodeShare('roulette', s))!;
    expect(d.state.roulette.items).toEqual([{ label: 'A', weight: 3, color: '#112233' }, { label: 'B', weight: 1, color: '#445566' }]);
  });

  it('壊れた値は読まない・範囲外は丸める', () => {
    expect(decodeShare('1.@@@')).toBeNull();
    expect(decodeShare('2.abc')).toBeNull();
    expect(decodeShare('1.' + btoa('{"t":"nope"}'))).toBeNull();
    const st = normalizeState({ team: { count: 9999 }, roulette: { items: [{ label: '', weight: 1 }] }, seat: { blocked: ['1:2', 'x'] }, bingo: { called: [1, 1, 100, 3] } });
    expect(st.team.count).toBe(100);
    expect(st.roulette.items.length).toBeGreaterThan(0);
    expect(st.seat.blocked).toEqual(['1:2']);
    expect(st.bingo.called).toEqual([1, 3]);
    expect(normalizeState('壊れた')).toEqual(defaultState());
  });
});

describe('抽選の記録', () => {
  const rec: Rec = { id: 'x', at: new Date(2026, 11, 1, 10, 5, 9).getTime(), tool: 'chusen', method: '3 人から 1 人', input: '名簿 3 件: a、b、c', fingerprint: 'abcd', result: ['1. b'] };
  it('日時・方式・入力・指紋・乱数の種類・結果をテキストに', () => {
    const lines = recordLines(rec);
    expect(lines).toContain('日時: 2026/12/01 10:05:09');
    expect(lines).toContain('方式: 抽選 — 3 人から 1 人');
    expect(lines.join('\n')).toContain('crypto.getRandomValues');
    expect(lines[lines.length - 1]).toBe('1. b');
    expect(formatAt(rec.at)).toBe('2026/12/01 10:05:09');
    expect(recordFileName(rec, 'png')).toBe('kujibiki-chusen-20261201-100509.png');
  });
  it('入力の要約と指紋（同じ入力なら同じ・違えば違う）', async () => {
    expect(summarizeNames(['a', 'b', 'c', 'd', 'e', 'f', 'g'])).toBe('名簿 7 件: a、b、c、d、e ほか 2 件');
    const a = await fingerprint(['佐藤', '鈴木']);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(await fingerprint(['佐藤', '鈴木'])).toBe(a);
    expect(await fingerprint(['鈴木', '佐藤'])).not.toBe(a);
  });
  it('履歴は新しい順・上限つき', () => {
    let h: Rec[] = [];
    for (let i = 0; i < 120; i++) h = pushHistory(h, { ...rec, id: String(i) });
    expect(h).toHaveLength(100);
    expect(h[0].id).toBe('119');
  });
  it('名簿の保存: 同じ名前は上書きして先頭に', () => {
    const l = upsertRoster(upsertRoster([], '3年1組', 'a', 1), '部活', 'b', 2);
    expect(upsertRoster(l, '3年1組', 'c', 3).map((r) => [r.name, r.text])).toEqual([['3年1組', 'c'], ['部活', 'b']]);
  });
});

describe('ルーレットの角度', () => {
  it('扇形は重みに比例し、重み 0 は除く', () => {
    const s = slices([1, 0, 3]);
    expect(s.map((x) => x.index)).toEqual([0, 2]);
    expect(s[0].end).toBeCloseTo(90);
    expect(s[1].end).toBe(360);
    expect(slices([0, 0])).toEqual([]);
  });
  it('止める角度で針が当たりの扇形を指す（何回まわしても）', () => {
    const w = [1, 2, 0.5, 4];
    let cur = 0;
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 3000; i++) {
      const p = planSpin(w, cur)!;
      expect(p.target).toBeGreaterThanOrEqual(cur + 5 * 360);
      expect(sliceAt(slices(w), p.target)).toBe(p.index);
      counts[p.index]++;
      cur = p.target;
    }
    // 重みどおりの割合（おおよそ）
    expect(counts[3] / 3000).toBeGreaterThan(0.45);
    expect(counts[2] / 3000).toBeLessThan(0.12);
    expect(planSpin([0], 0)).toBeNull();
  });
  it('補助: 扇形のパス・文字色', () => {
    expect(arcPath(100, 100, 90, 0, 90)).toMatch(/^M 100 100 L/);
    expect(arcPath(100, 100, 90, 0, 360)).toMatch(/A 90 90 0 1 1/);
    expect(inkFor('#ffffff')).toBe('#111111');
    expect(inkFor('#000000')).toBe('#ffffff');
  });
});
