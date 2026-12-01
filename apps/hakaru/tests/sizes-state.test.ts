import { describe, expect, it } from 'vitest';
import { CLOTHES, SHOES, hatConvert, lookup, ringConvert, ringToCirc } from '../src/core/sizes.ts';
import {
  DEFAULT_STATE,
  HISTORY_MAX,
  csvCell,
  decodeHash,
  encodeHash,
  pushHistory,
  sanitizeFavs,
  sanitizeHistory,
  sanitizeSettings,
  toCsv,
  toggleFav,
  type AppState,
  type HistoryItem,
} from '../src/core/state.ts';

const men = SHOES.find((t) => t.id === 'men')!;
const women = SHOES.find((t) => t.id === 'women')!;
const kids = SHOES.find((t) => t.id === 'kids')!;

describe('靴のサイズ', () => {
  it('表にある値はその行（26.5 cm → US 8.5）', () => {
    const r = lookup(men, 'jp', '26.5');
    expect(r).toMatchObject({ status: 'exact' });
    if (r.status === 'exact') expect(men.rows[r.row]).toEqual(['26.5', '8.5', '7.5', '42']);
    const u = lookup(women, 'us', '7');
    expect(u.status === 'exact' && women.rows[u.row][0]).toBe('24');
  });
  it('表にない値はいちばん近い行（同じ近さなら大きいほう）', () => {
    const r = lookup(men, 'jp', '26.3');
    expect(r.status).toBe('nearest');
    if (r.status === 'nearest') expect(men.rows[r.row][0]).toBe('26.5');
    const t = lookup(men, 'jp', '26.25');
    expect(t.status === 'nearest' && men.rows[t.row][0]).toBe('26.5');
    expect(lookup(men, 'jp', '２６．５').status).toBe('exact');
  });
  it('範囲外は below / above で、範囲を返す（結果は出さない）', () => {
    expect(lookup(men, 'jp', '20')).toEqual({ status: 'below', min: '23.5', max: '32' });
    expect(lookup(men, 'jp', '35')).toEqual({ status: 'above', min: '23.5', max: '32' });
    expect(lookup(women, 'eu', '50').status).toBe('above');
    // 範囲の端から半ステップまでは、端の行とみなす
    expect(lookup(men, 'jp', '23.3').status).toBe('nearest');
  });
  it('数でない列（キッズの US 7C）は一致だけ。不正な入力は invalid、空は empty', () => {
    const r = lookup(kids, 'us', '7c');
    expect(r.status === 'exact' && kids.rows[r.row][0]).toBe('13');
    expect(lookup(kids, 'us', '99X').status).toBe('invalid');
    expect(lookup(men, 'jp', 'abc').status).toBe('invalid');
    expect(lookup(men, 'jp', ' ').status).toBe('empty');
  });
});

describe('服のサイズ', () => {
  const w = CLOTHES.find((t) => t.id === 'women')!;
  const m = CLOTHES.find((t) => t.id === 'men')!;
  it('号・S/M/L・US を相互に', () => {
    const r = lookup(w, 'jp', '9号');
    expect(r.status === 'exact' && w.rows[r.row][2]).toBe('M');
    expect(lookup(w, 'jp', '9').status).toBe('exact');
    const l = lookup(m, 'us', 'm');
    expect(l.status === 'exact' && m.rows[l.row][0]).toBe('L');
    const x = lookup(m, 'jp', 'xl');
    expect(x.status === 'exact' && m.rows[x.row][0]).toBe('LL（XL）');
  });
  it('胸囲（cm）から近いサイズ・範囲外', () => {
    const r = lookup(m, 'chest', '95');
    expect(r.status === 'nearest' && m.rows[r.row][0]).toBe('M');
    expect(lookup(m, 'chest', '60').status).toBe('below');
  });
});

describe('指輪・帽子', () => {
  it('日本 9 号 = 内周 49 mm ≈ US 5、日本 13 号 ≈ US 6.5、EU = 内周', () => {
    const r = ringConvert('jp', '9');
    expect(r).toMatchObject({ status: 'ok', jp: '9号', eu: '49' });
    if (r.status === 'ok') expect(Number(r.us)).toBeCloseTo(5, 0);
    const t = ringConvert('jp', '13号');
    if (t.status === 'ok') expect(Math.abs(Number(t.us) - 6.5)).toBeLessThanOrEqual(0.25);
  });
  it('US 7 → 内径約 17.3 mm、UK の文字から', () => {
    expect(ringToCirc('us', '7')! / Math.PI).toBeCloseTo(17.32, 1);
    const r = ringConvert('uk', 'L½');
    expect(r.status === 'ok' && r.uk).toBe('L½');
    expect(ringConvert('uk', '1').status).toBe('invalid');
  });
  it('指輪の範囲外（1〜30 号の外）', () => {
    expect(ringConvert('jp', '35').status).toBe('above');
    expect(ringConvert('circ', '30').status).toBe('below');
    expect(ringConvert('jp', '').status).toBe('empty');
  });
  it('帽子: 頭囲 57 cm ≈ US 7 1/8、UK は 1/8 小さい、M', () => {
    const r = hatConvert('cm', '57');
    expect(r).toMatchObject({ status: 'ok', us: '7 1/8', uk: '7', jp: 'M' });
    const u = hatConvert('us', '7 1/4');
    expect(u.status === 'ok' && Math.round(u.cm)).toBe(58);
    expect(hatConvert('cm', '40').status).toBe('below');
    expect(hatConvert('cm', '80').status).toBe('above');
    expect(hatConvert('jp', 'L')).toMatchObject({ status: 'ok', jp: 'L' });
  });
});

describe('共有 URL', () => {
  const st = (p: Partial<AppState>): AppState => ({ ...DEFAULT_STATE, ...p });
  it('換算の往復（入力した側も保つ）', () => {
    const s = st({ view: 'convert', conv: { c: 'area', f: 'tsubo', t: 'm2', side: 'b', x: '100' } });
    const h = encodeHash(s);
    expect(h).toBe('#v=convert&c=area&f=tsubo&t=m2&y=100');
    expect(decodeHash(h).conv).toEqual(s.conv);
  });
  it('料理・サイズ・不動産・換算表の往復', () => {
    for (const s of [
      st({ view: 'cook', cook: { ...DEFAULT_STATE.cook, ing: 'flour', amt: '2', m: 'cup' } }),
      st({ view: 'size', size: { k: 'cloth', g: 'women', s: 'jp', z: '9号' } }),
      st({ view: 'size', size: { k: 'ring', g: '', s: 'us', z: '7' } }),
      st({ view: 'estate', estate: { ...DEFAULT_STATE.estate, tp: '', mp: '250000', pside: 'm2', jo: '8', jt: 'kyo', la: '50', lu: 'tsubo' } }),
      st({ view: 'table', table: { c: 'mass', f: 'lb', t: 'kg', start: '100', end: '200', step: '5' } }),
    ]) {
      const d = decodeHash(encodeHash(s));
      expect(d.view).toBe(s.view);
      expect(d[s.view as 'cook']).toEqual(s[s.view as 'cook']);
    }
  });
  it('壊れた値・知らない値は無視', () => {
    const d = decodeHash('#v=convert&c=length&f=zz&t=cm&x=<script>');
    expect(d.conv).toMatchObject({ c: 'length', f: 'in', t: 'cm', x: '1' });
    expect(decodeHash('#v=evil').view).toBe('convert');
    const z = decodeHash('#v=size&k=shoe&g=x&s=nope&z=' + 'a'.repeat(50));
    expect(z.size).toEqual({ k: 'shoe', g: 'men', s: 'jp', z: '' });
    expect(decodeHash('#v=cook&ing=poison&m=bucket').cook).toEqual(DEFAULT_STATE.cook);
  });
});

describe('設定・お気に入り・履歴・CSV', () => {
  it('設定の検査', () => {
    expect(sanitizeSettings({ digits: 'p2', group: false, tatami: 'kyo' })).toEqual({ digits: 'p2', group: false, tatami: 'kyo' });
    expect(sanitizeSettings({ digits: 'p99', group: 'x', tatami: 'big' })).toEqual({ digits: 'auto', group: true, tatami: 'edo' });
    expect(sanitizeSettings(null).digits).toBe('auto');
  });
  it('お気に入りの切り替えと検査', () => {
    const a = { c: 'length', f: 'in', t: 'cm' };
    const l = toggleFav([], a);
    expect(l).toEqual([a]);
    expect(toggleFav(l, a)).toEqual([]);
    expect(sanitizeFavs([a, { c: 'length', f: 'in', t: 'kg' }, 'x'])).toEqual([a]);
  });
  it('履歴: 同じ内容は積まない・入力途中は置きかえ・上限', () => {
    const it0: HistoryItem = { id: '1', at: 0, view: 'convert', hash: '#v=convert&c=length&f=in&t=cm&x=1', text: '1 in = 2.54 cm' };
    let l = pushHistory([], it0);
    l = pushHistory(l, { ...it0, id: '2', at: 1000 });
    expect(l.length).toBe(1);
    l = pushHistory(l, { ...it0, id: '3', at: 2000, hash: '#v=convert&c=length&f=in&t=cm&x=12', text: '12 in = 30.48 cm' });
    expect(l.map((x) => x.id)).toEqual(['3']);
    l = pushHistory(l, { ...it0, id: '4', at: 10000, text: 'x' });
    expect(l.length).toBe(2);
    let big: HistoryItem[] = [];
    for (let i = 0; i < HISTORY_MAX + 10; i++) big = pushHistory(big, { ...it0, id: String(i), at: i * 10000, text: String(i) });
    expect(big.length).toBe(HISTORY_MAX);
    expect(sanitizeHistory([it0, { id: 1 }, null]).length).toBe(1);
  });
  it('CSV: BOM・引用・数式の無害化（負の数はそのまま）', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('-40')).toBe('-40');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(toCsv([['a', 'b']])).toBe('﻿a,b\r\n');
  });
});
