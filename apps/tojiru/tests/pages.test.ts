import { describe, expect, it } from 'vitest';
import { PAGE_INIT, withLanding, withoutLanding } from '../src/pages.ts';
import { DEFAULT_PREFS } from '../src/lib/settings.ts';

describe('ランディングページの初期設定', () => {
  it('用途に合わせて変える', () => {
    expect(withLanding(DEFAULT_PREFS, PAGE_INIT['page-bangou']).numbers.on).toBe(true);
    expect(withLanding(DEFAULT_PREFS, PAGE_INIT.sukashi).watermark.on).toBe(true);
    expect(withLanding(DEFAULT_PREFS, PAGE_INIT.keiryouka).compress).toBe('medium');
    expect(withLanding(DEFAULT_PREFS, PAGE_INIT.chuushutsu).splitMode).toBe('ranges');
    expect(withLanding(DEFAULT_PREFS, PAGE_INIT.top)).toEqual(DEFAULT_PREFS);
  });
  it('保存するときは、ランディングが変えたままの値を元に戻す（利用者が変えた値は残す）', () => {
    const init = PAGE_INIT['page-bangou'];
    const cur = withLanding(DEFAULT_PREFS, init);
    expect(withoutLanding(cur, DEFAULT_PREFS, init).numbers.on).toBe(false);
    // 位置を変えたら位置は保存する
    const moved = { ...cur, numbers: { ...cur.numbers, pos: 'top-right' as const } };
    expect(withoutLanding(moved, DEFAULT_PREFS, init).numbers).toMatchObject({ on: false, pos: 'top-right' });
    const k = PAGE_INIT.keiryouka;
    expect(withoutLanding(withLanding(DEFAULT_PREFS, k), DEFAULT_PREFS, k).compress).toBe('off');
    expect(withoutLanding({ ...withLanding(DEFAULT_PREFS, k), compress: 'strong' }, DEFAULT_PREFS, k).compress).toBe('strong');
  });
  it('すべてのランディングに初期設定がある', () => {
    for (const id of ['ketsugou', 'bunkatsu', 'page-sakujo', 'kaiten', 'narabekae', 'chuushutsu', 'gazou-pdf', 'pdf-gazou', 'page-bangou', 'sukashi', 'keiryouka']) expect(PAGE_INIT[id], id).toBeTruthy();
  });
});
