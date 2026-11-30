import { describe, expect, it } from 'vitest';
import { BLANK, fill } from '../lib/template';

describe('fill', () => {
  it('変数を置換する', () => {
    expect(fill('ラストオーダーは{time}です', { time: '21:30' })).toBe('ラストオーダーは21:30です');
  });

  it('未指定・空の変数は下線で埋める', () => {
    expect(fill('営業時間 {open}〜{close}', { open: '11:00', close: ' ' })).toBe(`営業時間 11:00〜${BLANK}`);
    expect(BLANK).toBe('＿＿');
  });

  it('値に { } が入っても再帰的に置換しない', () => {
    expect(fill('{ssid} / {password}', { ssid: '{password}', password: 'pw' })).toBe('{password} / pw');
  });
});
