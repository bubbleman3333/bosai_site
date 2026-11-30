import { DEFAULT_SOON_DAYS } from './guidelines';
import type { Item } from './types';

export type ExpiryState = 'expired' | 'soon' | 'ok' | 'none';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** YYYY-MM-DD を UTC の通日に変換（タイムゾーン・夏時間の影響を受けない） */
export function toDayNumber(date: string): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`日付の形式が不正です: ${date}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) {
    throw new Error(`存在しない日付です: ${date}`);
  }
  return Math.round(t / 86_400_000);
}

export const isValidDate = (date: string): boolean => {
  try {
    toDayNumber(date);
    return true;
  } catch {
    return false;
  }
};

/** today から expiry まであと何日か（当日 0、過ぎたら負） */
export const daysUntil = (expiry: string, today: string): number => toDayNumber(expiry) - toDayNumber(today);

/** 期限の状態。期限当日はまだ「期限切れ」ではなく「期限が近い」 */
export function expiryState(expiry: string | null | undefined, today: string, soonDays = DEFAULT_SOON_DAYS): ExpiryState {
  if (!expiry) return 'none';
  const d = daysUntil(expiry, today);
  if (d < 0) return 'expired';
  if (d <= soonDays) return 'soon';
  return 'ok';
}

export interface ExpiryAlert {
  item: Item;
  state: 'expired' | 'soon';
  days: number;
}

/** 期限切れ・期限が近い品目を、期限の早い順に返す */
export function expiryAlerts(items: Item[], today: string, soonDays = DEFAULT_SOON_DAYS): ExpiryAlert[] {
  return items
    .filter((i) => i.expiry)
    .map((item) => ({ item, state: expiryState(item.expiry, today, soonDays), days: daysUntil(item.expiry!, today) }))
    .filter((a): a is ExpiryAlert => a.state === 'expired' || a.state === 'soon')
    .sort((a, b) => a.days - b.days);
}

/** 端末のローカル日付を YYYY-MM-DD で返す */
export function localToday(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function describeDays(days: number): string {
  if (days < 0) return `${-days}日前に期限切れ`;
  if (days === 0) return '今日が期限';
  return `あと${days}日`;
}
