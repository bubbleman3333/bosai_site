import { describe, expect, it } from 'vitest';
import { checkText, dateLine, effectiveTone, gashiFor, lineEstimate, makeProposals, makerNotes, proposalText, type MakerInput } from '../src/lib/bunrei.ts';
import { BODY, DATE_STYLES, GASHI, HITOKOTO, NEWS, NEWS_LINES, RECIPIENTS, RELATIONS, SHORT_GASHI, SOEGAKI, TONES } from '../src/data/phrases.ts';
import { JIMAI, KANCHU, MOCHU_REPLY, RELATIVES, mochuSamples } from '../src/data/special.ts';

const all: MakerInput[] = [];
for (const r of RECIPIENTS)
  for (const rel of RELATIONS)
    for (const n of NEWS)
      for (const t of TONES)
        for (const d of DATE_STYLES) all.push({ recipient: r.id, relation: rel.id, news: n.id, tone: t.id, year: 2027, dateStyle: d.id });

const isUe = (i: MakerInput) => i.relation === 'ue' || !!RECIPIENTS.find((r) => r.id === i.recipient)!.formalOnly;

describe('文例メーカー: すべての組み合わせが禁則に反しない', () => {
  it(`全 ${all.length} 通りの条件 × 3 ページ分の提案に「去年」・句読点・忌み言葉・賀詞の重なりなどが 1 つもない`, () => {
    let n = 0;
    for (const i of all) {
      for (let seed = 0; seed < 3; seed++) {
        const ps = makeProposals(i, 4, seed);
        expect(ps.length, JSON.stringify(i)).toBe(4);
        for (const p of ps) {
          const text = proposalText(p);
          expect(text).not.toMatch(/去|[、。，．]/);
          expect(checkText(text, { ue: isUe(i) }), `${JSON.stringify(i)}\n${text}`).toEqual([]);
          if (isUe(i)) expect(SHORT_GASHI).not.toContain(p.gashi);
          n++;
        }
      }
    }
    expect(n).toBe(all.length * 12);
  });

  it('部品の文（賀詞・本文・近況・添え書き・一言集）すべてが単独でも禁則に反しない', () => {
    const texts = [
      ...GASHI.map((g) => g.text),
      ...Object.values(BODY).flatMap((b) => [b.polite, b.casual].filter(Boolean).flatMap((p) => [...p!.thanks, ...p!.wish, ...p!.close])),
      ...Object.values(NEWS_LINES).flatMap((x) => [...x.work, ...x.polite, ...x.casual]),
      ...Object.values(SOEGAKI).flatMap((x) => [...x.polite, ...(x.casual ?? [])]),
      ...HITOKOTO.flatMap((h) => h.items),
    ];
    expect(texts.length).toBeGreaterThan(100);
    for (const t of texts) expect(checkText(t), t).toEqual([]);
  });

  it('同じ条件の提案は重複せず、seed を変えると別の案になる', () => {
    const i = all[0];
    const a = makeProposals(i, 4, 0).map((p) => proposalText(p));
    const b = makeProposals(i, 4, 1).map((p) => proposalText(p));
    expect(new Set(a).size).toBe(4);
    expect(a).not.toEqual(b);
  });

  it('目上・仕事の相手はカジュアルを選んでも丁寧になり、略式の賀詞を出さない', () => {
    expect(effectiveTone({ recipient: 'joushi', relation: 'ue', tone: 'casual' })).toBe('polite');
    expect(effectiveTone({ recipient: 'yuujin', relation: 'onaji', tone: 'casual' })).toBe('casual');
    expect(effectiveTone({ recipient: 'yuujin', relation: 'ue', tone: 'casual' })).toBe('polite');
    const g = gashiFor({ recipient: 'torihiki', relation: 'ue', tone: 'polite' }).map((x) => x.text);
    expect(g).toContain('謹賀新年');
    expect(g).not.toContain('賀正');
    expect(g).not.toContain('あけましておめでとうございます');
    expect(gashiFor({ recipient: 'yuujin', relation: 'onaji', tone: 'casual' }).map((x) => x.text)).toContain('賀正');
    const notes = makerNotes({ ...all[0], recipient: 'joushi', tone: 'casual' }).map((x) => x.text).join('\n');
    expect(notes).toContain('賀正');
    expect(notes).toContain('丁寧な文例を表示');
  });

  it('近況を選ぶと本文に入る', () => {
    const p = makeProposals({ recipient: 'yuujin', relation: 'onaji', news: 'kekkon', tone: 'casual', year: 2027, dateStyle: 'none' })[0];
    expect(p.body.join('')).toContain('結婚');
    expect(p.date).toBe('');
  });

  it('日付の行', () => {
    expect(dateLine(2027, 'reiwa-gantan')).toBe('令和九年　元旦');
    expect(dateLine(2027, 'seireki-gantan')).toBe('二〇二七年　元旦');
    expect(dateLine(2027, 'reiwa-ganjitsu')).toBe('令和九年　元日');
    expect(dateLine(2019, 'reiwa-gantan')).toBe('令和元年　元旦');
  });
});

describe('文面のチェック', () => {
  const ids = (t: string, o = {}) => checkText(t, o).map((x) => x.id);
  it('「去年」はエラー、句読点・忌み言葉・重なりは注意', () => {
    expect(ids('去年はお世話になりました')).toContain('kyonen');
    expect(ids('昨年はお世話になりました。')).toEqual(['kutouten']);
    expect(ids('昨年は、ありがとう')).toEqual(['kutouten']);
    expect(ids('新年あけましておめでとうございます')).toEqual(['shinnen-akemashite']);
    expect(ids('一月元旦')).toEqual(['gantan']);
    expect(ids('元旦の朝')).toEqual(['gantan']);
    expect(ids('謹賀新年\nあけましておめでとうございます')).toEqual(['gashi-double']);
    expect(ids('仕事が終わり次第')).toEqual(['imi']);
    expect(ids('ご迷惑をおかけし失礼いたしました　落ち着いたら連絡します')).toEqual([]);
    expect(ids('お体をご自愛ください')).toEqual(['jiai']);
    expect(ids('拝啓　新春の候')).toEqual(['haikei']);
    expect(ids('〇〇さんへ')).toEqual(['placeholder']);
  });
  it('目上には 1〜2 文字の賀詞を注意（対等なら注意しない）', () => {
    expect(ids('賀正\n昨年はお世話になりました', { ue: true })).toEqual(['short-gashi']);
    expect(ids('賀正\n昨年はお世話になりました', { ue: false })).toEqual([]);
  });
  it('喪中の文面ではお祝いの言葉を注意', () => {
    expect(ids('あけましておめでとうございます', { mode: 'mochu' })).toEqual(['mochu-celebrate']);
  });
  it('行数の目安', () => {
    expect(lineEstimate('あいうえお\nかき', 3)).toEqual({ chars: 7, lines: 3 });
  });
});

describe('年賀状じまい・喪中・寒中の文例', () => {
  it('年賀状じまいは年賀状として禁則に反しない', () => {
    for (const s of JIMAI) expect(checkText(s.lines.join('\n'), { ue: true }), s.id).toEqual([]);
  });
  it('喪中の方への便り・寒中見舞いにお祝いの言葉や禁則がない', () => {
    for (const s of [...MOCHU_REPLY, ...KANCHU]) expect(checkText(s.lines.join('\n'), { mode: 'mochu' }), s.id).toEqual([]);
  });
  it('喪中はがき: 続柄・月・年齢・書き方のすべての組み合わせで禁則に反しない', () => {
    let n = 0;
    for (const relative of RELATIVES)
      for (const month of [null, 1, 11, 12])
        for (const age of [null, 9, 92, 100])
          for (const ageStyle of ['man', 'kyonen'] as const)
            for (const name of ['', '一郎'])
              for (const s of mochuSamples({ relative, name, month, age, ageStyle, sendYear: 2026, sendMonth: 12 })) {
                expect(checkText(s.lines.join('\n'), { mode: 'mochu' }), s.lines.join('\n')).toEqual([]);
                n++;
              }
    expect(n).toBeGreaterThan(1000);
  });
  it('喪中はがきの年齢・月・差し出しの年は漢数字', () => {
    const [s] = mochuSamples({ relative: '父', name: '一郎', month: 11, age: 92, ageStyle: 'man', sendYear: 2026, sendMonth: 12 });
    expect(s.lines.join('\n')).toContain('本年十一月に父　一郎が九十二歳で永眠いたしました');
    expect(s.lines.at(-1)).toBe('令和八年十二月');
    const [k] = mochuSamples({ relative: '祖母', name: '', month: null, age: 100, ageStyle: 'kyonen', sendYear: 2026, sendMonth: 11 });
    expect(k.lines.join('\n')).toContain('本年祖母が享年百にて永眠いたしました');
  });
});
