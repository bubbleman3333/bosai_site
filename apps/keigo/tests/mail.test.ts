import { describe, expect, it } from 'vitest';
import { AUDIENCES, POLITENESS, PURPOSES, SLOT_LABEL, groupOf, type Audience, type Politeness } from '../src/data/mail.ts';
import { SECTIONS, ZERO, bodyText, buildMail, fillSegs, fullText, missingSlots, resolveLevelBlock, subjectText, usedSlots, variantCount, type Choice, type Variants } from '../src/lib/mail.ts';
import { checkText, KIND_LABEL } from '../src/lib/check.ts';
import { CLOSINGS, CUSHION, JIKOU, OPENINGS, jikouCasualLine, jikouFormalLine } from '../src/data/kotoba.ts';

const SLOT_MARK = new RegExp(`【(${Object.values(SLOT_LABEL).join('|')})】`);

const FULL = {
  aiteKaisha: '株式会社サンプル',
  aiteBusho: '営業部',
  aiteName: '田中',
  keishou: '様',
  jibunKaisha: '株式会社テスト',
  jibunBusho: '総務部',
  jibunName: '山田',
  youken: '新商品のお打ち合わせ',
  nichiji: '12月10日',
};

/** すべての組み合わせ（目的 × 相手 × 丁寧さ × 各部分の言い方） */
function* all(): Generator<Choice> {
  for (const p of PURPOSES)
    for (const a of AUDIENCES)
      for (const l of POLITENESS) {
        const counts = SECTIONS.map((s) => variantCount(p, a.v, s));
        const idx = [0, 0, 0, 0];
        for (;;) {
          const variants = Object.fromEntries(SECTIONS.map((s, i) => [s, idx[i]])) as Variants;
          yield { purpose: p.id, audience: a.v, level: l.v, variants };
          let k = 0;
          while (k < 4 && ++idx[k] >= counts[k]) idx[k++] = 0;
          if (k === 4) break;
        }
      }
}

describe('メール文例のデータ', () => {
  it('目的は 11 種類（お礼・お詫び・依頼・催促・日程調整・断り・挨拶・退職・異動・年末・年始）', () => {
    expect(PURPOSES.map((p) => p.id)).toEqual(['orei', 'owabi', 'irai', 'saisoku', 'nittei', 'kotowari', 'aisatsu', 'taishoku', 'idou', 'nenmatsu', 'nenshi']);
    for (const p of PURPOSES) {
      for (const g of ['gai', 'nai'] as const) {
        expect(p.subject[g].length, p.id).toBeGreaterThanOrEqual(2);
        expect(p.body[g].length, p.id).toBeGreaterThanOrEqual(2);
      }
      expect(p.youken.example).toBeTruthy();
    }
  });

  it('丁寧さの選択: [[a|b|c]] を選び、空になった行だけ消して、もとからの空行は残す', () => {
    const t = '[[A|B|C]]\n[[x|y|]]\n\n・{nichiji}';
    expect(resolveLevelBlock(t, 'saijou')).toBe('A\nx\n\n・{nichiji}');
    expect(resolveLevelBlock(t, 'kantan')).toBe('C\n\n・{nichiji}');
    expect(resolveLevelBlock('[[a|b]]', 'kantan')).toBe('b');
  });

  it('差し込み: 未入力は【ラベル】、省略できる欄は消え、{key?の} は入力があるときだけ「の」がつく', () => {
    const s = fillSegs('{jibunBusho?の}{jibunName}です。{aiteName}様', { jibunName: '山田' });
    expect(s.map((x) => x.text).join('')).toBe('山田です。【相手の名前】様');
    expect(s.filter((x) => x.slot && !x.filled).map((x) => x.slot)).toEqual(['aiteName']);
    expect(fillSegs('{jibunBusho?の}{jibunName}', { jibunBusho: '総務部', jibunName: '山田' }).map((x) => x.text).join('')).toBe('総務部の山田');
  });
});

describe('メール文例: 全組み合わせ', () => {
  const choices = [...all()];
  it('組み合わせの数（300 以上）', () => {
    expect(choices.length).toBeGreaterThanOrEqual(300);
  });

  it('どの組み合わせにも二重敬語・敬語の誤用・バイト敬語・ら抜き・くだけた言い方などのチェックが一つも出ない', () => {
    const bad: string[] = [];
    for (const c of choices) {
      const b = buildMail(c, FULL);
      const t = fullText(b);
      for (const f of checkText(t)) bad.push(`${c.purpose}/${c.audience}/${c.level}/${JSON.stringify(c.variants)}: ${KIND_LABEL[f.kind]}「${f.text}」`);
    }
    expect(bad.slice(0, 20)).toEqual([]);
  });

  it('すべて埋めると未入力の欄が残らず、【】も「{」「[[」「|」も残らない。空の行が 2 行以上続かない', () => {
    for (const c of choices) {
      const b = buildMail(c, FULL);
      expect(missingSlots(b), JSON.stringify(c)).toEqual([]);
      const t = fullText(b);
      expect(t, JSON.stringify(c)).not.toMatch(/[{}|]|\[\[|\]\]/);
      expect(t).not.toMatch(SLOT_MARK);
      expect(t, JSON.stringify(c)).not.toMatch(/\n\n\n/);
      expect(subjectText(b).length).toBeLessThan(45);
    }
  });

  it('社外の文には宛名に会社名、社外向けの署名。社内の文には「お疲れ様です」', () => {
    for (const c of choices) {
      const t = bodyText(buildMail(c, FULL));
      if (c.audience === 'gai') {
        expect(t.startsWith('株式会社サンプル\n営業部\n田中様'), JSON.stringify(c)).toBe(true);
        expect(t).toContain('株式会社テスト\n総務部\n山田');
        expect(t).not.toContain('お疲れ様');
        expect(t).not.toMatch(/了解|ご苦労/);
      } else {
        expect(t.startsWith('田中様'), JSON.stringify(c)).toBe(true);
        if (c.purpose !== 'nenshi') expect(t).toContain('お疲れ様です。');
      }
    }
  });

  it('未入力のときは使っている差し込み欄が【】で残り、usedSlots に入っている', () => {
    for (const c of choices.filter((x) => x.variants.body === 0 && x.variants.subject === 0)) {
      const b = buildMail(c, {});
      const miss = missingSlots(b);
      const used = usedSlots(c);
      for (const k of miss) expect(used, `${c.purpose}/${c.audience}`).toContain(k);
      expect(miss).toContain('jibunName');
      expect(fullText(b)).toContain(`【${SLOT_LABEL.jibunName}】`);
    }
  });

  it('部署を空にしても「の山田」や空の行が残らない', () => {
    const v = { ...FULL, aiteBusho: '', jibunBusho: '' };
    for (const c of choices) {
      const t = fullText(buildMail(c, v));
      expect(t, JSON.stringify(c)).not.toMatch(/^の|\nの/);
      expect(t).not.toMatch(SLOT_MARK);
      if (groupOf(c.audience) === 'gai') expect(t).toContain('株式会社サンプル\n田中様');
    }
  });

  it('丁寧さで文が変わる（とても丁寧のほうが長い）', () => {
    for (const p of PURPOSES)
      for (const a of ['gai', 'joushi'] as Audience[]) {
        const len = (l: Politeness) => bodyText(buildMail({ purpose: p.id, audience: a, level: l, variants: ZERO }, FULL)).length;
        expect(len('saijou'), `${p.id}/${a}`).toBeGreaterThan(len('kantan'));
      }
  });
});

describe('言葉の一覧', () => {
  it('クッション言葉 20・書き出し 15・結び 15 以上、時候の挨拶は 12 か月分', () => {
    expect(CUSHION.length).toBeGreaterThanOrEqual(20);
    expect(OPENINGS.length).toBeGreaterThanOrEqual(15);
    expect(CLOSINGS.length).toBeGreaterThanOrEqual(15);
    expect(JIKOU.map((j) => j.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const j of JIKOU) {
      expect(j.formal.length).toBeGreaterThanOrEqual(3);
      for (const f of j.formal) expect(f).toMatch(/の候$/);
    }
  });

  it('一覧のどの言葉・例文にもチェックが出ない', () => {
    const texts = [
      ...CUSHION.flatMap((c) => [c.text, c.ex ?? '']),
      ...OPENINGS.map((c) => c.text),
      ...CLOSINGS.map((c) => c.text),
      ...JIKOU.flatMap((j) => [...j.formal.map(jikouFormalLine), ...j.casual.map(jikouCasualLine), ...j.closing]),
    ];
    const bad = texts.flatMap((t) => checkText(t).map((f) => `${t}: ${f.rule}「${f.text}」`));
    expect(bad).toEqual([]);
  });
});
