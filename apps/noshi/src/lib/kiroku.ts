/**
 * お祝い・お見舞いの記録帳（いつ・誰に・いくら、いただいた／贈った）。DOM に触れない純粋な関数だけ。
 */
import { sceneById } from '../data/scenes.ts';
import { toCsv } from './okaeshi.ts';

export type Dir = 'got' | 'gave';
export type KirokuEntry = { id: string; date: string; dir: Dir; person: string; scene: string; amount: number; memo: string; at: number };

export const DIR_LABEL: Record<Dir, string> = { got: 'いただいた', gave: '贈った' };

export const sceneLabel = (id: string) => sceneById(id)?.short ?? (id === 'other' ? 'そのほか' : id || 'そのほか');

/** ひらがな・カタカナ・全角英数をそろえて比べる */
export function norm(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/\s+/g, '');
}

/** 検索（名前・場面・メモ・日付・金額）と向きで絞り込む。新しい日付が先 */
export function filterKiroku(list: KirokuEntry[], q: string, dir: Dir | 'all'): KirokuEntry[] {
  const words = norm(q) ? q.split(/[\s　]+/).map(norm).filter(Boolean) : [];
  return list
    .filter((e) => dir === 'all' || e.dir === dir)
    .filter((e) => {
      if (!words.length) return true;
      const hay = norm(`${e.person} ${sceneLabel(e.scene)} ${e.memo} ${e.date} ${e.amount} ${DIR_LABEL[e.dir]}`);
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => (a.date === b.date ? b.at - a.at : a.date < b.date ? 1 : -1));
}

export function kirokuTotals(list: KirokuEntry[]): { got: number; gave: number } {
  let got = 0;
  let gave = 0;
  for (const e of list) {
    if (e.dir === 'got') got += e.amount;
    else gave += e.amount;
  }
  return { got, gave };
}

export function kirokuCsv(list: KirokuEntry[]): string {
  return toCsv([['日付', '向き', '相手', '場面', '金額', '品物・メモ'], ...list.map((e) => [e.date, DIR_LABEL[e.dir], e.person, sceneLabel(e.scene), e.amount, e.memo])]);
}
