import { describe, expect, it } from 'vitest';
import { checkResume, countByLevel } from '../src/core/checks.ts';
import { CAP, HIST_CAP, estimateLines, historyLines, splitHistory } from '../src/core/layout.ts';
import { emptyResume } from '../src/core/store.ts';
import type { Resume } from '../src/core/types.ts';

const TODAY = '2026-12-01';
/** ほぼ問題のない履歴書 */
function good(): Resume {
  return {
    ...emptyResume('t', new Date(2026, 11, 1)),
    date: '2026-12-01',
    name: '山田 花子',
    kana: 'やまだ はなこ',
    birth: '2000-05-10',
    zip: '100-0001',
    address: '東京都千代田区千代田 1-1',
    phone: '090-1234-5678',
    email: 'hanako@example.com',
    photo: 'data:image/jpeg;base64,AAAA',
    edu: [
      { y: 2016, m: 3, text: '千代田区立千代田中学校 卒業' },
      { y: 2016, m: 4, text: '東京都立千代田高等学校 普通科 入学' },
      { y: 2019, m: 3, text: '東京都立千代田高等学校 普通科 卒業' },
    ],
    work: [{ y: 2019, m: 4, text: '株式会社サンプル 入社' }, { y: 0, m: 0, text: '現在に至る' }],
    licenses: [{ y: 2018, m: 8, text: '普通自動車第一種運転免許 取得' }],
    motivation: '貴社の事業に関心があります。',
    wish: '貴社の規定に従います。',
  };
}
const ids = (r: Resume) => checkResume(r, TODAY).map((x) => x.id);

describe('よくある間違いのチェック', () => {
  it('ふつうの履歴書は要修正・注意が 0 件', () => {
    const c = countByLevel(checkResume(good(), TODAY));
    expect(c.error).toBe(0);
    expect(c.warn).toBe(0);
  });

  it('空欄（氏名・生年月日・住所・連絡先・記入日・学歴）は要修正', () => {
    const list = checkResume(emptyResume('x', new Date(2026, 11, 1)), TODAY);
    const errs = list.filter((x) => x.level === 'error').map((x) => x.id);
    for (const id of ['empty-name', 'empty-birth', 'empty-address', 'empty-contact', 'empty-edu']) expect(errs).toContain(id);
    expect(list.find((x) => x.id === 'empty-photo')?.level).toBe('info');
    expect(list.find((x) => x.id === 'empty-wish')?.level).toBe('info');
  });

  it('「〃」「同上」は要修正で、その行に移動できる', () => {
    const r = good();
    r.edu[2].text = '〃 卒業';
    r.work.push({ y: 2020, m: 1, text: '同上 退職' });
    const list = checkResume(r, TODAY);
    expect(list.find((x) => x.id === 'ditto-edu-2')).toMatchObject({ level: 'error', field: 'edu.2' });
    expect(list.find((x) => x.id === 'ditto-work-2')).toBeTruthy();
  });

  it('西暦と和暦の混在・表示の設定との食い違い', () => {
    const r = good();
    r.licenses = [{ y: 2018, m: 8, text: '平成30年 普通自動車第一種運転免許 取得' }];
    r.motivation = '2020年から販売の仕事をしています。';
    expect(ids(r)).toContain('era-mix');
    const s = good();
    s.motivation = '2020年から販売の仕事をしています。';
    expect(checkResume(s, TODAY).find((x) => x.id === 'era-mix')?.msg).toContain('和暦にそろえます');
    s.era = 'seireki';
    expect(ids(s)).not.toContain('era-mix');
    s.motivation = '令和2年から販売の仕事をしています。';
    expect(checkResume(s, TODAY).find((x) => x.id === 'era-mix')?.msg).toContain('西暦にそろえます');
  });

  it('年月の抜け・古い順でない・6 歳より前', () => {
    const r = good();
    r.edu[1] = { y: 2016, m: 0, text: '東京都立千代田高等学校 入学' };
    r.edu.push({ y: 2015, m: 3, text: '何かの卒業' });
    r.edu.push({ y: 2003, m: 4, text: '小学校 入学' });
    const got = ids(r);
    expect(got).toContain('nodate-edu-1');
    expect(got).toContain('order-edu');
    expect(got).toContain('before-school-edu');
  });

  it('記入日が未来・30 日より前', () => {
    const r = good();
    r.date = '2026-12-24';
    expect(ids(r)).toContain('date-future');
    r.date = '2026-09-01';
    expect(ids(r)).toContain('date-old');
  });

  it('(株) の省略・半角カナ・文例の【　】の残り', () => {
    const r = good();
    r.work[0].text = '(株)サンプル 入社';
    r.motivation = 'ｶﾞｸｾｲです。【部署名】に興味があります。';
    const got = ids(r);
    expect(got).toContain('abbr-work.0');
    expect(got).toContain('hankana-motivation');
    expect(got).toContain('placeholder-motivation');
  });

  it('「以上」が途中にある・欄からあふれる', () => {
    const r = good();
    r.work = [{ y: 2019, m: 4, text: '株式会社サンプル 入社' }, { y: 0, m: 0, text: '以上' }, { y: 2020, m: 3, text: '一身上の都合により退職' }];
    expect(ids(r)).toContain('ijou-middle');
    const many = good();
    many.work = Array.from({ length: 20 }, (_, i) => ({ y: 2019 + Math.floor(i / 2), m: 4, text: `株式会社サンプル${i} 入社` }));
    expect(ids(many)).toContain('hist-overflow');
    many.licenses = Array.from({ length: 7 }, (_, i) => ({ y: 2018, m: 1 + i, text: `資格${i} 合格` }));
    expect(ids(many)).toContain('lic-overflow');
    const long = good();
    long.motivation = 'あ'.repeat(48 * 12);
    expect(ids(long)).toContain('motivation-overflow');
    long.format = 'jis';
    long.motivation = 'あ'.repeat(30 * 12);
    expect(ids(long)).toContain('motivation-overflow');
    long.edu[0].text = 'あ'.repeat(45);
    expect(ids(long)).toContain('long-edu-0');
  });

  it('連絡先の形・年齢の範囲・給与の希望', () => {
    const r = good();
    r.email = 'hanako@';
    r.phone = '090-12';
    r.zip = '1000';
    r.birth = '2020-01-01';
    r.wish = '月給 30 万円以上を希望します。';
    const got = ids(r);
    for (const id of ['email-format', 'phone-format', 'zip-format', 'birth-range', 'wish-money']) expect(got).toContain(id);
  });
});

describe('紙面の割り付け', () => {
  it('学歴・職歴の見出しと「以上」（職歴なしは「なし」）', () => {
    const lines = historyLines({ edu: [{ y: 2019, m: 3, text: 'A 高等学校 卒業' }], work: [] });
    expect(lines.map((l) => `${l.align}:${l.text}`)).toEqual(['center:学歴', 'left:A 高等学校 卒業', 'center:職歴', 'left:なし', 'right:以上']);
    const own = historyLines({ edu: [], work: [{ y: 2020, m: 4, text: 'B 入社' }, { y: 0, m: 0, text: '以 上' }] });
    expect(own.filter((l) => /以\s*上/.test(l.text))).toHaveLength(1);
    expect(own.at(-1)).toMatchObject({ text: '以上', align: 'right' });
    const now = historyLines({ edu: [], work: [{ y: 2020, m: 4, text: 'C 入社' }, { y: 2020, m: 0, text: '現在に至る' }] });
    expect(now.find((l) => l.text === '現在に至る')).toMatchObject({ y: 0, m: 0, align: 'left' });
  });

  it('1 枚目 16 行・2 枚目 6 行に分け、あふれた数を返す', () => {
    const work = Array.from({ length: 25 }, (_, i) => ({ y: 2000, m: 1, text: `w${i}` }));
    const s = splitHistory(historyLines({ edu: [], work }));
    expect(s.p1).toHaveLength(CAP.hist1);
    expect(s.p2).toHaveLength(CAP.hist2);
    expect(s.overflow).toBe(25 + 3 - HIST_CAP);
  });

  it('行数の見積もり（改行・半角は 0.5 字）', () => {
    expect(estimateLines('', 10)).toBe(0);
    expect(estimateLines('あいう', 10)).toBe(1);
    expect(estimateLines('あ'.repeat(11), 10)).toBe(2);
    expect(estimateLines('a'.repeat(20), 10)).toBe(1);
    expect(estimateLines('あ\nい\nう', 10)).toBe(3);
  });
});
