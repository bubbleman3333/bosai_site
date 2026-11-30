import { describe, expect, it } from 'vitest';
import { daysUntil, expiryAlerts, expiryState, isValidDate, localToday, describeDays } from '../src/lib/expiry';
import type { Item } from '../src/lib/types';

const item = (id: string, expiry: string | null): Item => ({
  id,
  name: id,
  category: 'staple',
  count: 1,
  perUnit: 1,
  expiry,
  note: '',
  updatedAt: '',
});

describe('expiry', () => {
  const today = '2026-11-30';

  it('daysUntil は月・年・うるう年をまたいで数える', () => {
    expect(daysUntil('2026-12-01', today)).toBe(1);
    expect(daysUntil('2027-01-01', today)).toBe(32);
    expect(daysUntil('2028-03-01', '2028-02-28')).toBe(2); // 2028 はうるう年
    expect(daysUntil('2026-11-29', today)).toBe(-1);
  });

  it('expiryState の境界', () => {
    expect(expiryState(null, today)).toBe('none');
    expect(expiryState('2026-11-29', today)).toBe('expired');
    expect(expiryState('2026-11-30', today)).toBe('soon'); // 当日は期限切れではない
    expect(expiryState('2026-12-30', today)).toBe('soon'); // 30日後まで soon
    expect(expiryState('2026-12-31', today)).toBe('ok');
    expect(expiryState('2026-12-10', today, 7)).toBe('ok');
  });

  it('不正な日付を弾く', () => {
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('2026/01/01')).toBe(false);
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(() => daysUntil('abc', today)).toThrow();
  });

  it('expiryAlerts は期限切れ・期限間近だけを早い順に返す', () => {
    const items = [item('ok', '2027-06-01'), item('soon', '2026-12-10'), item('none', null), item('expired', '2026-10-01')];
    const alerts = expiryAlerts(items, today);
    expect(alerts.map((a) => [a.item.id, a.state, a.days])).toEqual([
      ['expired', 'expired', -60],
      ['soon', 'soon', 10],
    ]);
  });

  it('localToday と describeDays', () => {
    expect(localToday(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(describeDays(-3)).toBe('3日前に期限切れ');
    expect(describeDays(0)).toBe('今日が期限');
    expect(describeDays(5)).toBe('あと5日');
  });
});
