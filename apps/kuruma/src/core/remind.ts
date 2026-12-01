/**
 * 車検・点検・オイル交換・タイヤ交換・保険の満期・自動車税の納期のリマインド（純粋な関数）。
 * ブラウザでこのページを開いたときに画面に出すだけで、通知は送らない。
 */
import type { Car } from './store.ts';

export type RemindStatus = 'over' | 'soon' | 'ok';
export type Remind = { id: string; label: string; status: RemindStatus; text: string; days?: number };

/** 日付（YYYY-MM-DD）の差（b − a の日数） */
export function daysBetween(a: string, b: string): number {
  const t = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(b) - t(a)) / 86400000);
}

/** YYYY-MM-DD に月数を足す（月末に丸める） */
export function addMonths(s: string, months: number): string {
  const [y, m, d] = s.split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

export const jpDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return `${y}年${m}月${d}日`;
};

/** 何日前から「近い」とみなすか */
export const SOON_DAYS = { shaken: 45, other: 30 };
export const SOON_KM = 500;

function byDate(id: string, label: string, due: string, today: string, soonDays: number, what: string): Remind | null {
  if (!due) return null;
  const days = daysBetween(today, due);
  const status: RemindStatus = days < 0 ? 'over' : days <= soonDays ? 'soon' : 'ok';
  const text = days < 0 ? `${jpDate(due)}（${-days} 日過ぎています）` : days === 0 ? `${jpDate(due)}（今日）${what}` : `${jpDate(due)}（あと ${days} 日）${what}`;
  return { id, label, status, text, days };
}

export function reminders(car: Car, today: string, lastOdo: number | null): Remind[] {
  const m = car.maint;
  const out: Remind[] = [];
  const push = (r: Remind | null) => r && out.push(r);
  push(byDate('shaken', '車検の満了日', m.shaken, today, SOON_DAYS.shaken, '。満了日の 1 か月前から受けられます'));
  push(byDate('tenken', '法定点検（12 か月点検）', m.tenken, today, SOON_DAYS.other, ''));
  push(byDate('hoken', '任意保険の満期', m.hoken, today, SOON_DAYS.other, '。更新の手続きを忘れずに'));
  push(byDate('tire', 'タイヤ交換（履き替え）', m.tire, today, SOON_DAYS.other, ''));
  // オイル交換: 日付と走行距離の早いほう
  if (m.oilDate || m.oilOdo) {
    const parts: string[] = [];
    let status: RemindStatus = 'ok';
    let days: number | undefined;
    if (m.oilDate && m.oilMonths > 0) {
      const due = addMonths(m.oilDate, m.oilMonths);
      days = daysBetween(today, due);
      status = days < 0 ? 'over' : days <= SOON_DAYS.other ? 'soon' : 'ok';
      parts.push(days < 0 ? `${jpDate(due)} を ${-days} 日過ぎています` : `${jpDate(due)} まで あと ${days} 日`);
    }
    if (m.oilOdo > 0 && m.oilKm > 0 && lastOdo !== null && lastOdo >= m.oilOdo) {
      const left = m.oilOdo + m.oilKm - lastOdo;
      const s: RemindStatus = left < 0 ? 'over' : left <= SOON_KM ? 'soon' : 'ok';
      if (s === 'over' || (s === 'soon' && status === 'ok')) status = s;
      parts.push(left < 0 ? `目安の ${(m.oilOdo + m.oilKm).toLocaleString('ja-JP')} km を ${(-left).toLocaleString('ja-JP')} km 超えています` : `目安の ${(m.oilOdo + m.oilKm).toLocaleString('ja-JP')} km まで あと ${left.toLocaleString('ja-JP')} km`);
    }
    if (parts.length) out.push({ id: 'oil', label: 'オイル交換', status, text: parts.join('・'), days });
  }
  // 自動車税・軽自動車税の納期（多くは 5 月末）。5 月に出す
  const [y, mo] = today.split('-').map(Number);
  if (mo === 5) out.push({ id: 'tax', label: car.kind === 'futsu' ? '自動車税（種別割）の納付' : '軽自動車税（種別割）の納付', status: 'soon', text: `納期限は多くの地域で ${y}年5月末です（地域によって違います）。納税通知書で確かめてください` });
  const rank: Record<RemindStatus, number> = { over: 0, soon: 1, ok: 2 };
  return out.sort((a, b) => rank[a.status] - rank[b.status] || (a.days ?? 0) - (b.days ?? 0));
}

/** 今日の日付（端末の時刻） */
export function todayStr(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
