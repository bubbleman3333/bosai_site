/**
 * 妊娠週数・出産予定日の日付計算（成長の目安は扱わない）。
 * 予定日は最終月経開始日 + 280 日（40 週 0 日）。月経周期が 28 日と違う場合は差の日数だけずらす（目安）。
 * ネーゲレ概算法: 最終月経開始日の「月 − 3（引けなければ + 9）、日 + 7」。暗算用の近似で、280 日法と数日ずれることがある。
 */
import { addDays, addMonths, diffDays, isYmd, toDays, fromDays } from './dates.ts';

export const TERM_DAYS = 280;

export type Gest = { weeks: number; days: number; total: number };

export function gestAt(lmp: string, on: string): Gest {
  const total = diffDays(lmp, on);
  return { weeks: Math.floor(total / 7), days: ((total % 7) + 7) % 7, total };
}

/** 妊娠の月数（数え方: 0〜3 週が 1 か月、4〜7 週が 2 か月 …） */
export const monthOf = (weeks: number) => Math.floor(weeks / 4) + 1;

export type Trimester = '妊娠初期' | '妊娠中期' | '妊娠後期';
/** 初期: 〜13 週 6 日、中期: 14 週 0 日〜27 週 6 日、後期: 28 週 0 日〜（日本産科婦人科学会の区分） */
export const trimesterOf = (weeks: number): Trimester => (weeks < 14 ? '妊娠初期' : weeks < 28 ? '妊娠中期' : '妊娠後期');

/** 月経周期の補正をした「計算上の最終月経開始日」 */
export const adjustedLmp = (lmp: string, cycle = 28) => addDays(lmp, cycle - 28);

export const dueDate = (lmp: string, cycle = 28) => addDays(adjustedLmp(lmp, cycle), TERM_DAYS);

/** ネーゲレ概算法（月 −3 / +9、日 +7。年をまたぐ場合は翌年） */
export function naegele(lmp: string): string {
  // 「翌年の月 − 3」も「同じ年の月 + 9」も、9 か月後の同じ日にあたる。そこから日 + 7（月末を超えたら翌月へ）
  return addDays(addMonths(lmp, 9), 7);
}

/** 予定日から計算上の最終月経開始日を逆算する */
export const lmpFromDue = (due: string) => addDays(due, -TERM_DAYS);

/** 妊娠 w 週 d 日になる日 */
export const dateAt = (lmp: string, w: number, d = 0) => addDays(lmp, w * 7 + d);

export type Milestone = { key: string; label: string; date: string; w: number; d: number };

export function milestones(lmp: string, due: string): Milestone[] {
  const at = (key: string, label: string, w: number, d = 0): Milestone => ({ key, label, date: dateAt(lmp, w, d), w, d });
  return [
    at('m2', '妊娠 2 か月に入る（4 週 0 日）', 4),
    at('m3', '妊娠 3 か月に入る（8 週 0 日）', 8),
    at('m4', '妊娠 4 か月に入る（12 週 0 日）', 12),
    at('mid', '妊娠中期に入る（14 週 0 日）', 14),
    at('m5', '妊娠 5 か月に入る（16 週 0 日）', 16),
    at('w22', '22 週 0 日', 22),
    at('late', '妊娠後期に入る（28 週 0 日）', 28),
    { key: 'leave', label: '産前休業を請求できる日の目安（予定日の 6 週間前・単胎）', date: maternityLeaveStart(due, false), w: 34, d: 1 },
    at('term', '正期産の始まり（37 週 0 日）', 37),
    at('due', '出産予定日（40 週 0 日）', 40),
    at('termEnd', '正期産の終わり（41 週 6 日）', 41, 6),
  ];
}

/**
 * 産前休業: 出産予定日の 6 週間（多胎は 14 週間）前から請求できる（労働基準法 第 65 条）。
 * 予定日を含めて 42 日（多胎 98 日）として数えた開始日。勤務先・健康保険の扱いは要確認。
 */
export const maternityLeaveStart = (due: string, multiple = false) => addDays(due, -(multiple ? 98 : 42) + 1);

/** 産後休業: 出産の翌日から 8 週間（56 日）。終わる日 */
export const postnatalLeaveEnd = (birth: string) => addDays(birth, 56);

export type PregResult = {
  lmp: string;
  due: string;
  naegele: string;
  today: Gest;
  month: number;
  trimester: Trimester;
  daysLeft: number;
  milestones: Milestone[];
};

export function pregnancy(input: { mode: 'lmp' | 'due'; date: string; cycle?: number; today: string }): PregResult | null {
  if (!isYmd(input.date) || !isYmd(input.today)) return null;
  const cycle = input.cycle && input.cycle >= 20 && input.cycle <= 45 ? Math.round(input.cycle) : 28;
  const lmp = input.mode === 'lmp' ? adjustedLmp(input.date, cycle) : lmpFromDue(input.date);
  const due = addDays(lmp, TERM_DAYS);
  const g = gestAt(lmp, input.today);
  return {
    lmp,
    due,
    naegele: input.mode === 'lmp' ? naegele(input.date) : due,
    today: g,
    month: monthOf(Math.max(0, g.weeks)),
    trimester: trimesterOf(g.weeks),
    daysLeft: diffDays(input.today, due),
    milestones: milestones(lmp, due),
  };
}

export { toDays, fromDays };
