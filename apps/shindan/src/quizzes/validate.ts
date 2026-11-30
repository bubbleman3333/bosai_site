import type { QuizDefinition } from './types.ts';

/** 診断の定義を検査し、問題を文字列の配列で返す（空なら合格） */
export function validateQuiz(def: QuizDefinition): string[] {
  const errors: string[] = [];
  const keys = def.elements.map((e) => e.key);
  const n = keys.length;

  if (n < 3) errors.push(`成分は 3 つ以上必要 (${n})`);
  if (new Set(keys).size !== n) errors.push('成分の key が重複している');
  if (def.questions.length < n) errors.push(`質問数 (${def.questions.length}) が成分数 (${n}) より少ない`);

  def.questions.forEach((q, i) => {
    const els = q.choices.map((c) => c.el);
    if (q.no !== i + 1) errors.push(`Q${i + 1}: 番号が ${q.no}`);
    if (els.length !== n || [...els].sort().join() !== [...keys].sort().join()) {
      errors.push(`Q${i + 1}: 選択肢が全成分に 1 つずつ対応していない (${els.join(',')})`);
    }
  });

  const expected = keys.flatMap((m) => keys.filter((s) => s !== m).map((s) => `${m}-${s}`)).sort();
  const ids = def.types.map((t) => t.id);
  if (new Set(ids).size !== ids.length) errors.push('タイプ ID が重複している');
  if ([...ids].sort().join() !== expected.join()) errors.push(`タイプ ID が全組み合わせ（${expected.length} 種）と一致しない`);

  const idSet = new Set(ids);
  for (const t of def.types) {
    if (t.id !== `${t.main}-${t.sub}`) errors.push(`${t.id}: main/sub と id が合わない`);
    if (t.best !== `${t.sub}-${t.main}`) errors.push(`${t.id}: best が鏡タイプでない (${t.best})`);
    if (!idSet.has(t.spark)) errors.push(`${t.id}: spark が実在しない (${t.spark})`);
    if (t.spark === t.id || t.spark === t.best) errors.push(`${t.id}: spark が自分か best と同じ`);
    if (t.aruaru.length !== 3) errors.push(`${t.id}: aruaru が 3 件でない`);
    if (t.aruaruMore.length !== 2) errors.push(`${t.id}: aruaruMore が 2 件でない`);
    if (t.affiliate.length !== 3) errors.push(`${t.id}: affiliate が 3 件でない`);
  }

  // 空文字の検査（ui の関数は除く）
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'string') {
      if (!v.trim() && !path.endsWith('legalLangNote')) errors.push(`${path} が空`);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk({ ...def }, def.slug);

  // 相性のおすすめ: メイン成分の全組（重複あり）
  for (let i = 0; i < n; i++)
    for (let j = i; j < n; j++) {
      const k = `${keys[i]}|${keys[j]}`;
      if (!def.pairActivities[k]) errors.push(`pairActivities に ${k} が無い`);
    }
  return errors;
}
