/** 計算履歴（端末内のみ） */
import { formatPermille } from './calc.ts';
import { toCsv } from './csv.ts';
import type { CalcResult, PlatformConfig, PlatformId } from './types.ts';

export const HISTORY_MAX = 200;

export interface HistoryEntry {
  id: string;
  savedAt: string;
  platform: PlatformId;
  memo: string;
  price: number;
  cost: number;
  shipping: number;
  shipName: string;
  otherCost: number;
  fee: number;
  payout: number;
  profit: number;
  marginPermille: number;
}

export function makeEntry(o: { id: string; now: Date; platform: PlatformId; memo: string; price: number; cost: number; otherCost: number; shipName: string; result: CalcResult }): HistoryEntry {
  const { result: r } = o;
  return {
    id: o.id,
    savedAt: o.now.toISOString(),
    platform: o.platform,
    memo: o.memo.slice(0, 80),
    price: o.price,
    cost: o.cost,
    shipping: r.shipping,
    shipName: o.shipName,
    otherCost: o.otherCost,
    fee: r.fee,
    payout: r.payout,
    profit: r.profit,
    marginPermille: r.marginPermille,
  };
}

/** 先頭に足す（上限を超えた古いものは消える） */
export function addEntry(list: HistoryEntry[], e: HistoryEntry, max = HISTORY_MAX): HistoryEntry[] {
  return [e, ...list.filter((x) => x.id !== e.id)].slice(0, max);
}

export function sanitizeHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (x): x is HistoryEntry =>
      !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.price === 'number' && typeof x.profit === 'number' && typeof x.platform === 'string',
  );
}

export const HISTORY_HEADER = ['保存日時', '出品先', 'メモ', '販売価格', '販売手数料', '配送方法', '送料', '手取り', '仕入れ値', 'その他経費', '利益', '利益率'];

/** 日本時間の「2026/12/01 10:00」 */
export function jpDateTime(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function historyToCsv(list: HistoryEntry[], platforms: PlatformConfig[]): string {
  const nameOf = (id: string) => platforms.find((p) => p.id === id)?.name ?? id;
  return toCsv(
    HISTORY_HEADER,
    list.map((e) => [jpDateTime(e.savedAt), nameOf(e.platform), e.memo, e.price, e.fee, e.shipName, e.shipping, e.payout, e.cost, e.otherCost, e.profit, formatPermille(e.marginPermille)]),
  );
}
