/**
 * 日付の入力欄で受け付ける書き方。
 * 「2026/12/1」「2026-12-01」「20261201」「2026年12月1日」「12/1」（今年）「1201」（今年）「R8.12.1」「令和8年12月1日」
 * 「今日」「明日」「昨日」「あさって」「おととい」
 */
import { fromSerial, isValid, toSerial } from './date.ts';
import { fromWareki, parseWarekiText } from './wareki.ts';

const WORDS: Record<string, number> = { 今日: 0, きょう: 0, 本日: 0, 明日: 1, あした: 1, あす: 1, 明後日: 2, あさって: 2, 昨日: -1, きのう: -1, 一昨日: -2, おととい: -2 };

export type ParsedDate = { ok: true; serial: number; warning?: string } | { ok: false; error: string };

export function parseDateText(text: string, today: number): ParsedDate {
  const raw = text.normalize('NFKC').trim().replace(/\s+/g, '');
  if (!raw) return { ok: false, error: '日付を入力してください' };
  if (raw in WORDS) return { ok: true, serial: today + WORDS[raw] };
  const w = parseWarekiText(raw);
  if (w && w.m !== undefined && w.d !== undefined) {
    if (w.western) {
      if (!isValid(w.year, w.m, w.d)) return { ok: false, error: `${w.year}年${w.m}月${w.d}日という日付はありません` };
      return { ok: true, serial: toSerial(w.year, w.m, w.d) };
    }
    const r = fromWareki(w.era!, w.year, w.m, w.d);
    if (!r.ok) return r;
    return { ok: true, serial: r.serial!, warning: r.warning };
  }
  // 月日だけ（今年）
  const y = fromSerial(today).y;
  let m = /^(\d{1,2})(?:月|[./\-])(\d{1,2})日?$/.exec(raw) ?? /^(\d{2})(\d{2})$/.exec(raw);
  if (m) {
    const mo = Number(m[1]);
    const d = Number(m[2]);
    if (!isValid(y, mo, d)) return { ok: false, error: `${mo}月${d}日という日付はありません` };
    return { ok: true, serial: toSerial(y, mo, d) };
  }
  m = /^(\d{1,2})(\d{2})$/.exec(raw);
  if (m) {
    const mo = Number(m[1]);
    const d = Number(m[2]);
    if (isValid(y, mo, d)) return { ok: true, serial: toSerial(y, mo, d) };
  }
  return { ok: false, error: '読み取れませんでした（例: 2026/12/1、R8.12.1、12/1）' };
}
