import { describe, expect, it } from 'vitest';
import { appsRootFrom, feedbackHref, installMode, nextVisit, pickTip, pushRecent, updatesState, SESSION_GAP_MS } from '../src/retention/core.ts';
import { RETENTION } from '../src/retention/config.ts';

const T0 = new Date(2026, 11, 1, 9, 0).getTime();

describe('リピーター化の部品', () => {
  it('訪問は 30 分以上あけて開いたときだけ数える', () => {
    const v1 = nextVisit(null, T0);
    expect(v1).toEqual({ n: 1, first: '2026-12-01', last: T0 });
    expect(nextVisit(v1, T0 + 60_000).n).toBe(1);
    const v2 = nextVisit(v1, T0 + SESSION_GAP_MS + 1);
    expect(v2.n).toBe(2);
    expect(v2.first).toBe('2026-12-01');
    expect(nextVisit('壊れた値', T0).n).toBe(1);
  });

  it('最近使ったツールは重複を先頭に移し、上限で切る', () => {
    const a = pushRecent([{ id: 'qrin', at: 1 }, { id: 'hizuke', at: 2 }, { bad: 1 }], 'hizuke', 5);
    expect(a).toEqual([{ id: 'hizuke', at: 5 }, { id: 'qrin', at: 1 }]);
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `t${i}`, at: i }));
    expect(pushRecent(many, 'x', 99)).toHaveLength(12);
    expect(pushRecent('壊れた値', 'x', 1)).toEqual([{ id: 'x', at: 1 }]);
  });

  it('ヒントは 2 回目の訪問から順番に出し、止めたら出さない', () => {
    const tips = ['a', 'b', 'c'];
    expect(pickTip(tips, { n: 1, first: '', last: 0 }, {})).toBeNull();
    expect(pickTip(tips, { n: 2, first: '', last: 0 }, {})).toBe('a');
    expect(pickTip(tips, { n: 3, first: '', last: 0 }, {})).toBe('b');
    expect(pickTip(tips, { n: 2, first: '', last: 0 }, {}, 5)).toBe('c');
    expect(pickTip(tips, { n: 5, first: '', last: 0 }, { tipsOff: true })).toBeNull();
    expect(pickTip([], { n: 5, first: '', last: 0 }, {})).toBeNull();
  });

  it('更新情報の NEW は、最後に見た日より新しい更新があるときだけ', () => {
    expect(updatesState('2026-12-01', null, '2026-12-03')).toEqual({ isNew: false, seen: '2026-12-03' });
    expect(updatesState('2026-12-01', '2026-11-20', '2026-12-03')).toEqual({ isNew: true, seen: '2026-11-20' });
    expect(updatesState('2026-12-01', '2026-12-01', '2026-12-03').isNew).toBe(false);
    expect(updatesState('2026-12-01', 'xx', '2026-11-01').isNew).toBe(true);
  });

  it('ご意見の mailto は件名にツール名と画面を入れ、? 以降は入れない', () => {
    const href = feedbackHref('a@example.com', 'Mojikazoe', '/bosai_site/mojikazoe/x-moji-count/?text=秘密#h');
    const u = new URL(href);
    expect(u.protocol).toBe('mailto:');
    expect(decodeURIComponent(u.searchParams.get('subject')!)).toBe('【ご意見】Mojikazoe（/bosai_site/mojikazoe/x-moji-count/）');
    expect(href).not.toContain('%E7%A7%98%E5%AF%86');
    expect(feedbackHref('', 'x', '/')).toBe('');
  });

  it('ツールを並べている場所とインストール案内の出し分け', () => {
    expect(appsRootFrom('/bosai_site/mojikazoe/')).toBe('/bosai_site/');
    expect(appsRootFrom('/mojikazoe')).toBe('/');
    expect(appsRootFrom('/')).toBe('/');
    expect(installMode('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', false)).toBe('ios');
    expect(installMode('Mozilla/5.0 (Linux; Android 15)', false)).toBe('android');
    expect(installMode('Mozilla/5.0 (Windows NT 10.0)', false)).toBe('desktop');
    expect(installMode('anything', true)).toBe('installed');
  });

  it('このアプリの設定: 日付の形・ヒント・次はこれ（自分自身は勧めない）', () => {
    expect(RETENTION.latestUpdate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(RETENTION.tips.length).toBeGreaterThanOrEqual(3);
    expect(RETENTION.next.length).toBeGreaterThanOrEqual(1);
    expect(RETENTION.next.map((t) => t.id)).not.toContain(RETENTION.id);
  });
});
