/**
 * 金額の目安と、避ける金額（偶数・4・9）の判定。DOM に触れない純粋な関数だけ。
 */
import { sceneById, type Range, type Scene } from '../data/scenes.ts';
import { isValidAmount, yen } from './daiji.ts';

export type Level = 'ng' | 'warn' | 'info' | 'ok';
export type Notice = { level: Level; code: string; text: string };

/** 目安の範囲（関係と軸の番号から）。軸が 1 つの場面は axis を無視 */
export function rangeOf(scene: Scene, relationId: string, axis: number): Range | null {
  const rel = scene.relations.find((r) => r.id === relationId) ?? scene.relations[0];
  const i = scene.axis.length === 1 ? 0 : Math.min(Math.max(0, axis), scene.axis.length - 1);
  return rel.ranges[i] ?? null;
}

/** 金額を「d × 10^k」の形に分ける。1 桁だけでないときは null（15,000 など） */
export function leadDigit(n: number): number | null {
  if (!isValidAmount(n)) return null;
  let x = n;
  while (x % 10 === 0) x /= 10;
  return x < 10 ? x : null;
}

/** 0 以外の各桁に 4 か 9 があるか */
export const has4or9 = (n: number) => /[49]/.test(String(n).replace(/0/g, ''));

/**
 * 包む金額の注意。強いものから並べる。
 * - 4（死）・9（苦）を含む金額は避ける（どの場面でも）
 * - 結婚・弔事では偶数を避ける（2 万円・8 万円は場面によって許容）
 * - 目安より大きく外れるときは知らせる
 */
export function checkAmount(sceneId: string, amount: number, range: Range | null = null): Notice[] {
  const scene = sceneById(sceneId);
  const out: Notice[] = [];
  if (!isValidAmount(amount)) return [{ level: 'ng', code: 'invalid', text: '1 円以上の整数で入れてください（9 億 9,999 万円まで）。' }];
  if (!scene) return out;
  if (has4or9(amount)) {
    out.push({ level: 'ng', code: '49', text: '4（死）・9（苦）を連想させる数字を含む金額は、避けるのが一般的です。' });
  }
  const d = leadDigit(amount);
  if (d !== null && d % 2 === 0 && d !== 4) {
    if (scene.even === 'kekkon') {
      if (d === 2) out.push({ level: 'warn', code: 'even2', text: '偶数は「割り切れる（別れる）」として避ける人がいます。2 万円は「ペア」として許容されることが増えていますが、気になるなら 1 万円札 1 枚と 5 千円札 2 枚にして、お札の枚数を奇数にする方法もあります。' });
      else if (d === 8) out.push({ level: 'info', code: 'even8', text: '8 は偶数ですが「末広がり」で縁起がよいとされ、結婚のお祝いにも使われます。' });
      else out.push({ level: 'warn', code: 'even', text: '偶数は「割り切れる（別れる）」として、結婚のお祝いでは避けるのが一般的です。' });
    } else if (scene.even === 'chouji') {
      if (d === 2) out.push({ level: 'warn', code: 'even2', text: '弔事では偶数を避けるのが一般的です。2 万円は許容されることもありますが、1 万円か 3 万円が無難です。' });
      else out.push({ level: 'warn', code: 'even', text: '弔事では偶数（割り切れる・不幸が重なる）を避けるのが一般的です。' });
    }
  } else if (d === null && (scene.even === 'kekkon' || scene.even === 'chouji') && amount >= 10000) {
    out.push({ level: 'info', code: 'round', text: '1・3・5・10 万円のような、きりのよい金額にすることが多いです。' });
  }
  if (range) {
    if (amount < range[0]) out.push({ level: 'info', code: 'low', text: `一般的な目安（${yen(range[0])}〜）より少なめです。地域や間柄によっては問題ありません。` });
    else if (amount > range[1] * 1.5) out.push({ level: 'info', code: 'high', text: `一般的な目安（〜${yen(range[1])}）よりかなり多めです。相手がお返しに気を使うことがあります。` });
  }
  if (amount % 1000 !== 0 && amount >= 1000) out.push({ level: 'info', code: 'odd-yen', text: '千円未満の端数があります。お札でそろえる金額が一般的です。' });
  if (scene.id === 'otoshidama' && amount < 1000) out.push({ level: 'info', code: 'coin', text: '1,000 円未満は硬貨になります。ぽち袋に入れて渡します。' });
  if (!out.some((n) => n.level === 'ng' || n.level === 'warn')) out.unshift({ level: 'ok', code: 'ok', text: '避けたい数字（4・9' + (scene.even === 'none' ? '' : '・偶数') + '）は含まれていません。' });
  return out;
}

/** 目安の範囲から、まず候補にする金額（避ける数字にならない下限寄りの額） */
export function suggestAmount(sceneId: string, range: Range | null): number | null {
  if (!range) return null;
  const scene = sceneById(sceneId);
  const ok = (n: number) => !checkAmount(sceneId, n, range).some((x) => x.level === 'ng' || (scene?.even !== 'none' && x.level === 'warn'));
  for (const n of [range[0], range[1]]) if (ok(n)) return n;
  return range[0];
}

/** お札の向きと新札 */
export function satsuText(s: Scene): string {
  if (s.satsu === 'new') return '新札（折り目のないお札）を用意します。「この日のために準備していた」という気持ちを表します。お札の肖像が表側の上に来るように入れます。';
  if (s.satsu === 'avoid') return '新札は「不幸を予期して準備していた」と受け取られるため避けます。新札しかないときは、一度折り目をつけてから入れます。お札の肖像が裏側（下）になるように入れます。';
  return '新札でなくてもかまいませんが、汚れや破れのないきれいなお札を選びます。';
}

/** 上包み（外袋）の裏の折り返し */
export function oriText(s: Scene): string {
  return s.kind === 'chouji'
    ? '外袋の裏は、上側の折り返しを下側にかぶせます（悲しみで頭を下げる・涙が流れ落ちる）。'
    : '外袋の裏は、下側の折り返しを上側にかぶせます（喜びを受け止める・幸せが上を向く）。';
}
