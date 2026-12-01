/** 招待客リストの CSV（読み込み・書き出し）。Excel の CSV（Shift_JIS・UTF-8 BOM）に対応 */
import { suggestRank } from './rank.ts';
import { toHiragana } from './kana.ts';
import type { Age, Guest, Rsvp, Side } from './types.ts';

export function guessDelimiter(text: string): string {
  const lines = text.split(/\r\n|\n|\r/).filter((l) => l.trim()).slice(0, 10);
  let best = ',';
  let bestScore = -1;
  for (const d of ['\t', ',', ';']) {
    const counts = lines.map((l) => l.split(d).length - 1);
    if (!counts.length || counts[0] === 0) continue;
    const same = counts.filter((c) => c === counts[0]).length;
    const score = same * 100 + counts[0];
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

/** RFC 4180（引用符の中の改行・カンマ・"" に対応）。空の行は除く */
export function parseCsv(text: string, delimiter = guessDelimiter(text)): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let i = 0;
  const src = text.replace(/^﻿/, '');
  while (i < src.length) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      cell += ch;
      i++;
      continue;
    }
    if (ch === '"' && cell === '') {
      quoted = true;
      i++;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
      i++;
    } else if (ch === '\r' || ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += ch === '\r' && src[i + 1] === '\n' ? 2 : 1;
    } else {
      cell += ch;
      i++;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** 表計算ソフトで式として動かないように（= + - @ で始まるセルの先頭に '） */
export function safeCell(s: string): string {
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

export function toCsv(rows: string[][]): string {
  return (
    rows
      .map((r) =>
        r
          .map((c0) => {
            const c = safeCell(c0);
            return /[",\r\n]/.test(c) || /^\s|\s$/.test(c) ? `"${c.replace(/"/g, '""')}"` : c;
          })
          .join(','),
      )
      .join('\r\n') + '\r\n'
  );
}

export const CSV_HEAD = ['氏名', 'よみ', '側', 'グループ', '肩書き', '敬称', '出欠', '格', '区分', 'アレルギー', '引出物', 'テーブル', 'メモ'];

type Field = 'name' | 'yomi' | 'side' | 'group' | 'title' | 'honor' | 'rsvp' | 'rank' | 'age' | 'allergy' | 'gift' | 'table' | 'note' | 'sei' | 'mei';

const ALIASES: [Field, RegExp][] = [
  ['sei', /^(姓|苗字|名字|last ?name)$/i],
  ['mei', /^(名|first ?name)$/i],
  ['name', /^(氏名|名前|お名前|招待客|ゲスト|name|full ?name)$/i],
  ['yomi', /^(よみ|読み|ふりがな|フリガナ|ヨミ|かな|カナ|よみがな|kana|yomi)$/i],
  ['side', /^(側|新郎新婦|新郎側\/新婦側|どちら側|side)$/i],
  ['group', /^(グループ|関係|区分け|所属|group)$/i],
  ['title', /^(肩書き|肩書|役職|title)$/i],
  ['honor', /^(敬称|honou?r)$/i],
  ['rsvp', /^(出欠|出席|返信|rsvp)$/i],
  ['rank', /^(格|順位|席順|rank)$/i],
  ['age', /^(区分|大人子ども|年齢区分|子ども|age)$/i],
  ['allergy', /^(アレルギー|食事|食事の配慮|allergy)$/i],
  ['gift', /^(引出物|引き出物|gift)$/i],
  ['table', /^(テーブル|卓|卓名|table)$/i],
  ['note', /^(メモ|備考|note|memo)$/i],
];

export function mapHeader(head: string[]): (Field | null)[] {
  const used = new Set<Field>();
  return head.map((h0) => {
    const h = h0.trim();
    const f = ALIASES.find(([k, re]) => !used.has(k) && re.test(h))?.[0] ?? null;
    if (f) used.add(f);
    return f;
  });
}

export function parseSide(s: string): Side {
  const t = s.trim();
  if (/^(新郎|郎|groom|g|男|m)/i.test(t)) return 'groom';
  if (/^(新婦|婦|bride|b|女|f)/i.test(t)) return 'bride';
  return 'none';
}

export function parseRsvp(s: string): Rsvp {
  const t = s.trim();
  if (!t) return 'yes';
  if (/^(欠|×|x|no|不参加|欠席)/i.test(t)) return 'no';
  if (/^(未|保留|\?|？|pending|検討)/i.test(t)) return 'pending';
  return 'yes';
}

export function parseAge(s: string): Age {
  const t = s.trim();
  if (/(幼|乳|infant|baby)/i.test(t)) return 'infant';
  if (/(子|小|child|kid)/i.test(t)) return 'child';
  return 'adult';
}

export type ImportResult = { guests: Guest[]; tables: string[]; skipped: number; headerFound: boolean };

/** CSV の文字列から招待客を作る。見出し行が無いときは「氏名,よみ,側,グループ,肩書き…」の順とみなす */
export function importGuests(text: string, newId: () => string): ImportResult {
  const rows = parseCsv(text);
  if (!rows.length) return { guests: [], tables: [], skipped: 0, headerFound: false };
  let map = mapHeader(rows[0]);
  const headerFound = map.some((f) => f === 'name' || f === 'sei');
  let body = rows;
  if (headerFound) body = rows.slice(1);
  else map = ['name', 'yomi', 'side', 'group', 'title', 'honor', 'rsvp', 'rank', 'age', 'allergy', 'gift', 'table', 'note'];
  const guests: Guest[] = [];
  const tables: string[] = [];
  let skipped = 0;
  for (const r of body) {
    const v: Partial<Record<Field, string>> = {};
    map.forEach((f, i) => {
      if (f && r[i] !== undefined) v[f] = r[i].trim();
    });
    const name = (v.name || [v.sei, v.mei].filter(Boolean).join(' ')).trim();
    if (!name) {
      skipped++;
      continue;
    }
    const title = v.title ?? '';
    const group = v.group ?? '';
    const rank = Number(v.rank);
    guests.push({
      id: newId(),
      name: name.slice(0, 40),
      yomi: toHiragana(v.yomi ?? '').slice(0, 60),
      side: parseSide(v.side ?? ''),
      group: group.slice(0, 20),
      title: title.slice(0, 60),
      honor: v.honor !== undefined ? v.honor.slice(0, 4) : '様',
      rsvp: parseRsvp(v.rsvp ?? ''),
      rank: rank >= 1 && rank <= 9 ? Math.round(rank) : suggestRank(title, group),
      age: parseAge(v.age ?? ''),
      allergy: (v.allergy ?? '').slice(0, 60),
      gift: (v.gift ?? '').slice(0, 10),
      note: (v.note ?? '').slice(0, 200),
      avoid: [],
    });
    tables.push(v.table ?? '');
  }
  return { guests, tables, skipped, headerFound };
}

const SIDE_TEXT: Record<Side, string> = { groom: '新郎', bride: '新婦', none: '' };
const RSVP_TEXT: Record<Rsvp, string> = { yes: '出席', no: '欠席', pending: '未定' };
const AGE_TEXT: Record<Age, string> = { adult: '大人', child: '子ども', infant: '幼児' };

/** 招待客を CSV に（tableOf はテーブル名を返す関数） */
export function exportGuests(guests: Guest[], tableOf: (id: string) => string): string {
  return toCsv([
    CSV_HEAD,
    ...guests.map((g) => [g.name, g.yomi, SIDE_TEXT[g.side], g.group, g.title, g.honor, RSVP_TEXT[g.rsvp], String(g.rank), AGE_TEXT[g.age], g.allergy, g.gift, tableOf(g.id), g.note]),
  ]);
}

/** CSV のひな形（架空の名前） */
export const CSV_SAMPLE = toCsv([
  CSV_HEAD,
  ['青葉 一郎', 'あおば いちろう', '新郎', '主賓', '株式会社さくら商事 営業部長', '様', '出席', '1', '大人', '', 'A', '', ''],
  ['白石 花子', 'しらいし はなこ', '新婦', '友人', '新婦大学友人', '様', '出席', '', '大人', 'えび', 'B', '', ''],
  ['白石 ゆい', 'しらいし ゆい', '新婦', '親族', '新婦姪', 'ちゃん', '出席', '', '子ども', '', 'C', '', 'お子様ランチ'],
]);
