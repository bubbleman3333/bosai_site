/**
 * お返し（内祝い・香典返し・快気祝い）の金額と時期、一覧の合計、CSV。DOM に触れない純粋な関数だけ。
 */
import type { Religion } from '../data/scenes.ts';

export type OkaeshiType = 'uchiiwai' | 'koudengaeshi' | 'kaiki';
export type Rate = '1/2' | '1/3' | '1/4';

export const RATES: { v: Rate; label: string; value: number }[] = [
  { v: '1/2', label: '半返し（2 分の 1）', value: 1 / 2 },
  { v: '1/3', label: '3 分の 1', value: 1 / 3 },
  { v: '1/4', label: '4 分の 1', value: 1 / 4 },
];
export const rateValue = (r: Rate) => RATES.find((x) => x.v === r)?.value ?? 1 / 2;

export const OKAESHI_TYPES: Record<OkaeshiType, { label: string; dateLabel: string; omote: string[]; rates: Rate[]; defaultRate: Rate; preset: string; explain: string }> = {
  uchiiwai: {
    label: '内祝い（結婚・出産・新築など）',
    dateLabel: 'お祝いをいただいた日（出産なら誕生日）',
    omote: ['内祝', '結婚内祝', '出産内祝', '新築内祝'],
    rates: ['1/2', '1/3'],
    defaultRate: '1/2',
    preset: 'uchiiwai',
    explain: 'いただいた額の半分（半返し）が目安。親族などから高額をいただいたときは 3 分の 1 程度でもよいとされます。',
  },
  koudengaeshi: {
    label: '香典返し',
    dateLabel: '亡くなった日（命日）',
    omote: ['志', '満中陰志', '偲草', '茶の子'],
    rates: ['1/2', '1/3', '1/4'],
    defaultRate: '1/2',
    preset: 'kokorozashi',
    explain: 'いただいた額の半分〜3 分の 1 が目安。高額（3 万円以上）の香典や、一家の働き手を亡くしたときは 3 分の 1〜4 分の 1 でもよいとされます。',
  },
  kaiki: {
    label: '快気祝い（お見舞いのお返し）',
    dateLabel: '退院した日（床上げの日）',
    omote: ['快気祝', '快気内祝', '御見舞御礼'],
    rates: ['1/3', '1/2'],
    defaultRate: '1/3',
    preset: 'kaiki',
    explain: 'いただいた額の 3 分の 1〜半分が目安。「あとに残らないもの（お菓子・洗剤・タオルなど）」を選ぶのが一般的です。',
  },
};

/** お返しの目安額（100 円単位に四捨五入） */
export function returnAmount(amount: number, rate: Rate): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round((amount * rateValue(rate)) / 100) * 100;
}

/** 種類と金額に合う割合の提案（高額なら少なめ） */
export function suggestRate(type: OkaeshiType, amount: number): Rate {
  if (type === 'koudengaeshi' && amount >= 30000) return '1/3';
  if (type === 'uchiiwai' && amount >= 50000) return '1/3';
  return OKAESHI_TYPES[type].defaultRate;
}

// ---- 日付（UTC で計算してタイムゾーンの影響を受けない） ----
const parse = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 ? d : null;
};
const fmt = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  if (!d) return '';
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
};
/** 1 か月後（月末は丸める: 1/31 → 2/28） */
export const addMonths = (s: string, n: number) => {
  const d = parse(s);
  if (!d) return '';
  const day = d.getUTCDate();
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(day, last));
  return fmt(t);
};
const W = ['日', '月', '火', '水', '木', '金', '土'];
/** 2026-12-01 → 2026年12月1日（火） */
export function jpDate(s: string): string {
  const d = parse(s);
  if (!d) return '';
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日（${W[d.getUTCDay()]}）`;
}

export type TimingItem = { label: string; from: string; to?: string; note: string };

/**
 * お返しの時期の目安。
 * - 香典返し（仏式）: 四十九日は命日を 1 日目と数えて 49 日目（＝命日の 48 日後）。忌明けから 1 か月以内に贈る
 *   三十五日で忌明けとする地域もある（命日の 34 日後）
 * - 神式: 五十日祭（命日の 49 日後）。キリスト教: 1 か月後の追悼ミサ・召天記念日
 * - 内祝い: いただいてから 1 か月以内。快気祝い: 退院後 10 日〜1 か月
 */
export function okaeshiTiming(type: OkaeshiType, date: string, religion: Religion = 'unknown'): TimingItem[] {
  if (!parse(date)) return [];
  if (type === 'uchiiwai') {
    return [{ label: 'お返しを贈る時期', from: date, to: addMonths(date, 1), note: 'いただいてから 1 か月以内が目安。出産内祝いは生後 1 か月頃（お宮参りの頃）に。' }];
  }
  if (type === 'kaiki') {
    return [{ label: '快気祝いを贈る時期', from: addDays(date, 10), to: addMonths(date, 1), note: '退院や床上げから 10 日〜1 か月ほど。通院が続くときは「快気内祝」「御見舞御礼」とします。' }];
  }
  if (religion === 'shintou') {
    const d = addDays(date, 49);
    return [{ label: '五十日祭（忌明け）', from: d, to: addMonths(d, 1), note: '神式では五十日祭で忌明けとなり、そのあと 1 か月以内に「偲草」などとして贈ります。' }];
  }
  if (religion === 'catholic' || religion === 'protestant') {
    const d = addMonths(date, 1);
    return [{ label: religion === 'catholic' ? '追悼ミサ（約 1 か月後）' : '召天記念日（約 1 か月後）', from: d, to: addMonths(d, 1), note: 'キリスト教には香典返しの習慣はもともとありませんが、1 か月後の記念の集まりのあとに「偲草」などとして贈ることが多いです。' }];
  }
  const d49 = addDays(date, 48);
  return [
    { label: '四十九日（忌明け）', from: d49, to: addMonths(d49, 1), note: '四十九日の法要を終えて忌明けとなってから、1 か月以内に「志」（関西などでは「満中陰志」）として贈ります。' },
    { label: '三十五日（地域によって）', from: addDays(date, 34), note: '三十五日で忌明けとする地域・宗派もあります。' },
  ];
}

// ---- 一覧 ----
export type OkaeshiRow = { id: string; type: OkaeshiType; name: string; relation: string; amount: number; rate: Rate; item: string; done: boolean };

export function totals(rows: OkaeshiRow[]): { received: number; returned: number; done: number; count: number } {
  let received = 0;
  let returned = 0;
  let done = 0;
  for (const r of rows) {
    received += r.amount > 0 ? r.amount : 0;
    returned += returnAmount(r.amount, r.rate);
    if (r.done) done++;
  }
  return { received, returned, done, count: rows.length };
}

// ---- CSV ----
/** 1 つのセル。カンマ・改行・引用符を含むときは "" で囲む。=+-@ で始まる文字は表計算の式にならないよう ' をつける */
export function csvCell(v: string | number): string {
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** Excel で文字化けしないよう BOM つき・改行は CRLF */
export function toCsv(rows: (string | number)[][]): string {
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function okaeshiCsv(rows: OkaeshiRow[]): string {
  const head = ['種類', '名前', '関係', 'いただいた金額', '割合', 'お返しの目安', '品物・メモ', '済み'];
  const body = rows.map((r) => [OKAESHI_TYPES[r.type].label, r.name, r.relation, r.amount, r.rate, returnAmount(r.amount, r.rate), r.item, r.done ? '済み' : '']);
  const t = totals(rows);
  return toCsv([head, ...body, ['合計', '', '', t.received, '', t.returned, '', `${t.done}/${t.count}`]]);
}
