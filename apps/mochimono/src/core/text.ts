/** LINE・メールで送る文面 */
import { qtyLabel } from './build.ts';
import { dueDate, mdw } from './dates.ts';
import type { List } from './types.ts';

export const LINE_MAX = 1000;

/** カテゴリごとの文面。onlyUndone で未チェックだけ。本文（URL を除く）が長すぎるときは途中で切って「ほか n 件」 */
export function listText(list: Pick<List, 'title' | 'cats' | 'items' | 'date' | 'kind'>, opt: { onlyUndone?: boolean; url?: string; max?: number } = {}): string {
  const max = opt.max ?? LINE_MAX;
  const head = `【${list.title}】${list.date ? `${list.kind === 'todo' ? '基準日' : ''} ${mdw(list.date)}`.trimEnd() : ''}`;
  const tail = opt.url ? `\n\nチェックリストを開く（書きこめます）:\n${opt.url}` : '';
  const lines: string[] = [];
  let count = 0;
  const items = list.items.filter((i) => !opt.onlyUndone || !i.done);
  for (const c of list.cats) {
    const mine = items.filter((i) => i.cat === c.id);
    if (!mine.length) continue;
    lines.push(`\n■ ${c.name}`);
    for (const i of mine) {
      const q = qtyLabel(i);
      const due = list.date && i.due !== undefined ? `（${mdw(dueDate(list.date, i.due))}まで）` : '';
      lines.push(`${i.done ? '☑' : '□'} ${i.name}${q ? ` ×${q}` : ''}${due}${i.star ? ' ★' : ''}`);
      count++;
    }
  }
  let body = `${head}\n${lines.join('\n')}`;
  if (body.length > max) {
    const keep: string[] = [];
    let used = head.length + 20;
    let shown = 0;
    for (const l of lines) {
      if (used + l.length + 1 > max) break;
      keep.push(l);
      used += l.length + 1;
      if (!l.startsWith('\n')) shown++;
    }
    body = `${head}\n${keep.join('\n')}\n…ほか ${count - shown} 件`;
  }
  return body + tail;
}

/** LINE で送る（LINE のアプリ・サイトを開く。文面は LINE に渡すだけで、このサイトからは送信しない） */
export const lineHref = (text: string) => `https://line.me/R/share?text=${encodeURIComponent(text)}`;
