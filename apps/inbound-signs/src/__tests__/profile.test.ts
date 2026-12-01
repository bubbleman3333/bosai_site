import { describe, expect, it } from 'vitest';
import { emptyProfile, normalizeProfile, normalizeTime } from '../lib/profile';
import { effectiveVars } from '../lib/signVars';
import { templateBlock } from '../lib/signDoc';

describe('normalizeProfile', () => {
  it.each([
    ['09:05', '09:05'],
    ['23:59', '23:59'],
    ['25:00', ''],
    ['9:5', ''],
    ['12:60', ''],
    [930, ''],
  ])('時刻 %j → %j', (input, out) => {
    expect(normalizeTime(input)).toBe(out);
  });

  it('不正な値は既定に戻す', () => {
    const p = normalizeProfile({ name: '  店  ', wifiSecurity: 'WEP', tableCharge: -1, open: '25:00', extra: 1 });
    expect(p).toEqual({ ...emptyProfile(), name: '店' });
    expect(normalizeProfile(null)).toEqual(emptyProfile());
    expect(normalizeProfile({ tableCharge: 500, wifiSecurity: 'nopass' })).toMatchObject({ tableCharge: 500, wifiSecurity: 'nopass' });
  });
});

describe('effectiveVars', () => {
  const profile = { ...emptyProfile(), open: '11:00', close: '22:00', lastOrder: '21:30', wifiSsid: 'Shop', wifiPassword: 'pw', tableCharge: 300 };

  it('店舗情報の値が自動で入る', () => {
    expect(effectiveVars(templateBlock('open-hours'), profile)).toEqual({ open: '11:00', close: '22:00' });
    expect(effectiveVars(templateBlock('last-order'), profile)).toEqual({ time: '21:30' });
    expect(effectiveVars(templateBlock('wifi'), profile)).toEqual({ ssid: 'Shop', password: 'pw' });
    expect(effectiveVars(templateBlock('table-charge'), profile)).toEqual({ amount: '300' });
  });

  it('掲示物側で入力した値が優先。空欄なら店舗情報', () => {
    expect(effectiveVars(templateBlock('open-hours', { open: '10:00', close: ' ' }), profile)).toEqual({ open: '10:00', close: '22:00' });
  });

  it('店舗情報と結び付かない変数・変数なしのテンプレート', () => {
    expect(effectiveVars(templateBlock('time-limit', { minutes: '90' }), profile)).toEqual({ minutes: '90' });
    expect(effectiveVars(templateBlock('toilet'), profile)).toEqual({});
    expect(effectiveVars(templateBlock('table-charge'), emptyProfile())).toEqual({ amount: '' });
  });
});
