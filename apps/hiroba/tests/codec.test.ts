import { describe, expect, it } from 'vitest';
import {
  CodecError,
  answerUrl,
  decodeAnswer,
  decodeEvent,
  encodeAnswer,
  encodeEvent,
  eventUrl,
  extractCodes,
  packCandidates,
  parseHash,
  randomId,
  toBase64Url,
  unpackCandidates,
  unpackString,
  PREFIX,
} from '../src/lib/codec.ts';
import type { EventDef } from '../src/lib/types.ts';
import { DEF, ans } from './fixtures.ts';

describe('イベントの圧縮と復元', () => {
  it('往復すると同じ内容に戻る', async () => {
    const code = await encodeEvent(DEF);
    expect(code.startsWith(PREFIX)).toBe(true);
    expect(code).toMatch(/^HB1\.[rz][A-Za-z0-9_-]+$/);
    expect(await decodeEvent(code)).toEqual(DEF);
  });

  it('出欠確認・オプションなしも往復する', async () => {
    const d: EventDef = { ...DEF, kind: 'attendance', deadline: '', candidates: [{ date: '2026-12-24', start: '19:00' }], options: { maybe: false, plus: false, diet: false, fee: 0 }, host: '', place: '', memo: '' };
    expect(await decodeEvent(await encodeEvent(d))).toEqual(d);
  });

  it('長い説明は圧縮されて短くなる（z）', async () => {
    const d = { ...DEF, memo: 'お店の候補は駅前の居酒屋です。'.repeat(20) };
    const code = await encodeEvent(d);
    expect(code[4]).toBe('z');
    expect(code.length).toBeLessThan(new TextEncoder().encode(JSON.stringify(d)).length);
    expect((await decodeEvent(code)).memo).toBe(d.memo);
  });

  it('候補日は先頭からの日数で短く表す', () => {
    const [base, list] = packCandidates(DEF.candidates);
    expect(base).toBe('20261218');
    expect(list).toBe('0.1900-2100,1.1830,7,l.1900-2130');
    expect(unpackCandidates(base, list)).toEqual(DEF.candidates);
  });

  it('URL の長さ: 候補 10 件の飲み会でも 400 文字以内', async () => {
    const d: EventDef = { ...DEF, candidates: Array.from({ length: 10 }, (_, i) => ({ date: `2026-12-${String(10 + i).padStart(2, '0')}`, start: '19:00', end: '21:00' })) };
    const url = eventUrl('https://bubbleman3333.github.io/bosai_site/hiroba/', await encodeEvent(d));
    expect(url.length).toBeLessThan(400);
  });

  it('壊れたコード・途中で切れたコードはわかりやすいエラー', async () => {
    const code = await encodeEvent({ ...DEF, memo: 'あ'.repeat(200) });
    await expect(decodeEvent(code.slice(0, code.length - 20))).rejects.toBeInstanceOf(CodecError);
    await expect(decodeEvent('HB1.r!!!')).rejects.toThrow('使えない文字');
    await expect(decodeEvent('XYZ')).rejects.toThrow('Hiroba のコードではありません');
    await expect(decodeEvent('HB1.q' + 'A'.repeat(10))).rejects.toThrow('対応していない形式');
  });

  it('中身を検査する（型・長さ・候補なし）', async () => {
    const bad = async (arr: unknown[]) => {
      const raw = new TextEncoder().encode(JSON.stringify(arr));
      return decodeEvent(`${PREFIX}r${toBase64Url(raw)}`);
    };
    const ok = [1, 'Abc12345', 's', 'タイトル', '', '', '', '', '20261218', '0', 0, 0, 0];
    await expect(bad(ok)).resolves.toBeTruthy();
    await expect(bad([2, ...ok.slice(1)])).rejects.toThrow('版');
    await expect(bad(ok.map((x, i) => (i === 1 ? 'short' : x)))).rejects.toThrow('ID');
    await expect(bad(ok.map((x, i) => (i === 3 ? 'あ'.repeat(61) : x)))).rejects.toThrow('タイトル');
    await expect(bad(ok.map((x, i) => (i === 8 ? '' : i === 9 ? '' : x)))).rejects.toThrow('候補日');
    await expect(bad(ok.map((x, i) => (i === 9 ? '0.2500' : x)))).rejects.toThrow('時刻');
    await expect(bad(ok.map((x, i) => (i === 7 ? '20261340' : x)))).rejects.toThrow('締め切り');
    await expect(bad(ok.map((x, i) => (i === 11 ? -1 : x)))).rejects.toThrow('設定');
    await expect(bad(ok.map((x, i) => (i === 9 ? Array(61).fill('0').join(',') : x)))).rejects.toThrow('多すぎ');
  });

  it('大きすぎるデータは読まない', async () => {
    await expect(unpackString(PREFIX + 'r' + 'A'.repeat(30000))).rejects.toThrow('長すぎ');
  });
});

describe('回答コードの往復', () => {
  it('往復すると同じ回答に戻る', async () => {
    const a = ans();
    const code = await encodeAnswer(a);
    expect(await decodeAnswer(code)).toEqual(a);
  });

  it('出欠の回答も往復する', async () => {
    const a = ans({ marks: [], status: 'maybe', plus: 0, diet: '', comment: '' });
    expect(await decodeAnswer(await encodeAnswer(a))).toEqual(a);
  });

  it('短い回答のコードは短い（LINE で送りやすい）', async () => {
    const code = await encodeAnswer(ans({ name: 'たろう', comment: '', diet: '', plus: 0 }));
    expect(code.length).toBeLessThan(100);
  });

  it('不正な回答は読まない', async () => {
    const enc = (arr: unknown[]) => `${PREFIX}r${toBase64Url(new TextEncoder().encode(JSON.stringify(arr)))}`;
    const ok = ['Abc12345', 'r00001', '名前', '21', '', 0, '', '', 'abc'];
    await expect(decodeAnswer(enc(ok))).resolves.toBeTruthy();
    await expect(decodeAnswer(enc(ok.map((x, i) => (i === 2 ? '  ' : x))))).rejects.toThrow('名前');
    await expect(decodeAnswer(enc(ok.map((x, i) => (i === 3 ? '23' : x))))).rejects.toThrow('○△×');
    await expect(decodeAnswer(enc(ok.map((x, i) => (i === 4 ? 'x' : x))))).rejects.toThrow('出欠');
    await expect(decodeAnswer(enc(ok.map((x, i) => (i === 5 ? 99 : x))))).rejects.toThrow('人数');
    await expect(decodeAnswer(enc(ok.map((x, i) => (i === 1 ? 'r1' : x))))).rejects.toThrow('回答者');
  });
});

describe('URL とコードの取り出し', () => {
  it('ハッシュを読む', () => {
    expect(parseHash('#e=HB1.zAbc_-')).toEqual({ type: 'event', code: 'HB1.zAbc_-' });
    expect(parseHash('#a=HB1.rXYZ')).toEqual({ type: 'answer', code: 'HB1.rXYZ' });
    expect(parseHash('#x=HB1.rXYZ')).toBeNull();
    expect(parseHash('')).toBeNull();
  });

  it('URL を組み立てる（?やハッシュは落とす）', () => {
    expect(eventUrl('https://x.test/hiroba/?v=1#old', 'HB1.rA')).toBe('https://x.test/hiroba/#e=HB1.rA');
    expect(answerUrl('https://x.test/hiroba/', 'HB1.rB')).toBe('https://x.test/hiroba/#a=HB1.rB');
  });

  it('LINE のメッセージをまとめて貼っても回答コードを全部拾う（イベント URL は除く・重複は 1 つ）', () => {
    const text = `【回答】忘年会\n佐藤\n回答コード:\nHB1.rAAA\nhttps://x.test/hiroba/#a=HB1.rAAA\n\n山田: https://x.test/hiroba/#a=HB1.zBBB_-\n案内 https://x.test/hiroba/#e=HB1.zEEE\nHB1.rCCC。`;
    expect(extractCodes(text)).toEqual({ answers: ['HB1.rAAA', 'HB1.zBBB_-', 'HB1.rCCC'], events: ['HB1.zEEE'] });
  });

  it('ランダム ID', () => {
    const a = randomId(8);
    expect(a).toMatch(/^[A-Za-z0-9]{8}$/);
    expect(randomId(8)).not.toBe(a);
  });
});
