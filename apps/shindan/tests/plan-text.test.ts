import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TYPES } from '../src/data/types';
import { QUESTIONS } from '../src/data/questions';
import { PAIR_ACTIVITIES_JA, PAIR_RULES_JA } from '../src/quizzes/oshikatsu/pair';

// 計画書に「全文確定」と書かれた文章が、データと一字一句同じであることを確かめる
const plan1 = readFileSync(resolve(__dirname, '../PLAN.md'), 'utf8');
const plan2 = readFileSync(resolve(__dirname, '../PLAN-phase2.md'), 'utf8');

describe('PLAN.md 3・4 章', () => {
  const sec = plan1.slice(plan1.indexOf('## 3. 質問'), plan1.indexOf('## 5. 画面'));
  const data = JSON.stringify({ QUESTIONS, TYPES });
  it('質問・選択肢・タイプの文章がすべてデータにある', () => {
    const texts: string[] = [];
    for (const line of sec.split('\n')) {
      let m: RegExpMatchArray | null;
      if ((m = line.match(/^\*\*Q\d+\. (.+)\*\*$/))) texts.push(m[1]);
      else if ((m = line.match(/^- (?:go|say|dig|buy): (.+)$/))) texts.push(m[1]);
      else if ((m = line.match(/^- (?:catch|description|strength|caution|advice): (.+)$/))) texts.push(m[1]);
      else if ((m = line.match(/^- (?:aruaru|affiliate): (.+)$/))) texts.push(...m[1].split(' ／ '));
      else if ((m = line.match(/sparkReason: (.+)$/))) texts.push(m[1]);
      else if ((m = line.match(/^### \d+\. `[a-z-]+` (\S+) /))) texts.push(m[1]);
    }
    expect(texts.length).toBeGreaterThan(200);
    for (const s of texts) expect(data.includes(JSON.stringify(s).slice(1, -1)), s).toBe(true);
  });
});

describe('PLAN-phase2.md の確定文言', () => {
  it('あるある追加 24 文', () => {
    const rows = [...plan2.matchAll(/^\| `([a-z]+-[a-z]+)` \S+ \| (.+?) \| (.+?) \|$/gm)];
    expect(rows).toHaveLength(12);
    for (const [, id, a, b] of rows) {
      expect(TYPES.find((t) => t.id === id)!.aruaruMore).toEqual([a, b]);
    }
  });

  it('相性 7 種（ラベル・%・説明文）', () => {
    const rows = [...plan2.matchAll(/^\| \d \| .+? \| (.+?) \| (\d+) \| (.+?) \|$/gm)];
    expect(rows).toHaveLength(7);
    expect(rows.map(([, label, pct, text]) => ({ label, percent: Number(pct), text }))).toEqual(Object.values(PAIR_RULES_JA));
  });

  it('2 人におすすめの推し活 10 文', () => {
    const names: Record<string, string> = { 通う: 'go', 叫ぶ: 'say', 掘る: 'dig', 積む: 'buy' };
    const rows = [...plan2.matchAll(/^\| (通う|叫ぶ|掘る|積む) × (通う|叫ぶ|掘る|積む) \| (.+?) \|$/gm)];
    expect(rows).toHaveLength(10);
    for (const [, x, y, text] of rows) expect(PAIR_ACTIVITIES_JA[`${names[x]}|${names[y]}`]).toBe(text);
  });
});
