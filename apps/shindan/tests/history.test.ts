import { beforeEach, describe, expect, it } from 'vitest';
import { type HistoryEntry, addHistory, appendHistory, clearHistory, diffPercents, HISTORY_MAX, loadHistory, parseHistory, percentsOf } from '../src/lib/history';

const KEY = 'shindan:history';
const e = (i: number) => ({ typeId: 'go-say', counts: { go: 7, say: 5, dig: 0, buy: 0 }, at: i });

beforeEach(() => localStorage.clear());

describe('history', () => {
  it('上限 20 件で古い順に捨てる', () => {
    let list: HistoryEntry[] = [];
    for (let i = 0; i < 25; i++) list = appendHistory(list, e(i));
    expect(list).toHaveLength(HISTORY_MAX);
    expect(list[0].at).toBe(5);
    expect(list.at(-1)!.at).toBe(24);
  });

  it('壊れた JSON・壊れた要素は無視', () => {
    expect(parseHistory('{oops')).toEqual([]);
    expect(parseHistory('"str"')).toEqual([]);
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory(JSON.stringify([e(1), { typeId: 3 }, null, { typeId: 'a', at: 1, counts: { go: 'x' } }, e(2)]))).toEqual([e(1), e(2)]);
  });

  it('localStorage に保存・読みこみ・消去', () => {
    localStorage.setItem(KEY, 'broken');
    expect(loadHistory(KEY)).toEqual([]);
    addHistory(KEY, e(1));
    addHistory(KEY, e(2));
    expect(loadHistory(KEY).map((x) => x.at)).toEqual([1, 2]);
    clearHistory(KEY);
    expect(loadHistory(KEY)).toEqual([]);
  });

  it('成分の推移（% ポイント）', () => {
    const keys = ['go', 'say', 'dig', 'buy'];
    expect(percentsOf({ go: 6, say: 6, dig: 0, buy: 0 }, keys)).toEqual({ go: 50, say: 50, dig: 0, buy: 0 });
    const d = diffPercents({ go: 7, say: 3, dig: 1, buy: 1 }, { go: 7, say: 5, dig: 0, buy: 0 }, keys);
    expect(d).toEqual([
      { key: 'say', delta: 17 },
      { key: 'dig', delta: -8 },
      { key: 'buy', delta: -8 },
    ]);
    expect(diffPercents({ go: 12 }, { go: 12 }, keys)).toEqual([]);
  });
});
