/**
 * 回答の取り込み（重複は上書き）と集計（おすすめ順）、未回答者の差分。
 */
import { candKey, candidatesVersion } from './codec.ts';
import type { Answer, EventDef, EventRecord, Mark } from './types.ts';

// ---- 名前の突き合わせ ----

/** 名前の比較用: 全角半角・大小・空白・敬称（さん・くん・ちゃん・様）の違いを無視する */
export function nameKey(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/(さん|くん|君|ちゃん|様|さま|氏)$/u, '');
}

// ---- 取り込み ----

export type MergeResult = {
  answers: Answer[];
  added: string[];
  updated: string[];
  /** 取り込まなかったもの（理由つき） */
  skipped: Array<{ name: string; reason: string }>;
};

/**
 * 回答を取り込む。同じ回答者（rid が同じ、または名前が同じ）がいれば新しいほうで上書きする。
 * 届いた順に関係なく、回答時刻 t が新しいものが残る。
 */
export function mergeAnswers(current: Answer[], incoming: Answer[], def: EventDef, versions: Record<string, string[]> = {}): MergeResult {
  const answers = current.slice();
  const cv = candidatesVersion(def.candidates);
  const keys = def.candidates.map(candKey);
  const added: string[] = [];
  const updated: string[] = [];
  const skipped: MergeResult['skipped'] = [];
  for (const raw of incoming) {
    if (raw.eventId !== def.id) {
      skipped.push({ name: raw.name, reason: '別のイベントへの回答です' });
      continue;
    }
    let src = raw;
    if (def.kind === 'schedule' && raw.cv && raw.cv !== cv) {
      const old = versions[raw.cv];
      if (!old) {
        skipped.push({ name: raw.name, reason: '候補日が変わる前の回答で、対応する候補がわかりません' });
        continue;
      }
      src = remapMarks(raw, old, keys, cv);
    }
    const a = normalizeAnswer(src, def);
    const i = answers.findIndex((x) => x.rid === a.rid || nameKey(x.name) === nameKey(a.name));
    if (i < 0) {
      answers.push(a);
      added.push(a.name);
      continue;
    }
    const old = answers[i];
    if (a.t < old.t) {
      skipped.push({ name: a.name, reason: '取り込み済みの回答より古いため' });
      continue;
    }
    if (a.t === old.t && sameAnswer(a, old)) {
      skipped.push({ name: a.name, reason: '取り込み済みです' });
      continue;
    }
    answers[i] = a;
    updated.push(a.name);
  }
  return { answers, added, updated, skipped };
}

/** 古い候補の並び（oldKeys）でつけた ○△× を、新しい候補の並びに付け替える */
export function remapMarks(a: Answer, oldKeys: string[], newKeys: string[], newCv: string): Answer {
  const marks = newKeys.map((k) => {
    const i = oldKeys.indexOf(k);
    return i < 0 ? -1 : (a.marks[i] ?? -1);
  }) as Mark[];
  return { ...a, marks, cv: newCv };
}

function sameAnswer(a: Answer, b: Answer): boolean {
  return JSON.stringify({ ...a, rid: '' }) === JSON.stringify({ ...b, rid: '' }) && a.rid === b.rid;
}

/** 候補の数に合わせて ○△× をそろえる（足りなければ未回答、多ければ切る） */
export function normalizeAnswer(a: Answer, def: EventDef): Answer {
  const n = def.kind === 'schedule' ? def.candidates.length : 0;
  const marks: Mark[] = Array.from({ length: n }, (_, i) => {
    const m = a.marks[i];
    if (m === undefined) return -1;
    if (m === 1 && !def.options.maybe) return -1;
    return m;
  });
  return {
    ...a,
    marks,
    cv: def.kind === 'schedule' ? candidatesVersion(def.candidates) : '',
    status: def.kind === 'attendance' ? a.status : null,
    plus: def.options.plus ? a.plus : 0,
    diet: def.options.diet ? a.diet : '',
  };
}

// ---- 集計 ----

export type CandidateStat = {
  index: number;
  yes: number;
  maybe: number;
  no: number;
  unanswered: number;
  /** ○=2 点・△=1 点 */
  score: number;
  /** ○の人の人数（同伴込み） */
  heads: number;
  /** 全員（回答者全員）が ○ */
  allYes: boolean;
};

export type SortMode = 'yes' | 'score';

export function candidateStats(def: EventDef, answers: Answer[]): CandidateStat[] {
  return def.candidates.map((_, i) => {
    let yes = 0;
    let maybe = 0;
    let no = 0;
    let unanswered = 0;
    let heads = 0;
    for (const a of answers) {
      const m = a.marks[i] ?? -1;
      if (m === 2) {
        yes++;
        heads += 1 + (a.plus || 0);
      } else if (m === 1) maybe++;
      else if (m === 0) no++;
      else unanswered++;
    }
    return { index: i, yes, maybe, no, unanswered, score: yes * 2 + maybe, heads, allYes: answers.length > 0 && yes === answers.length };
  });
}

/**
 * おすすめ順。
 * - yes: ○の数 → △の数 → ×の少なさ → 日付の早さ
 * - score: 点数（○2・△1）→ ○の数 → ×の少なさ → 日付の早さ
 */
export function ranking(def: EventDef, answers: Answer[], mode: SortMode = 'yes'): CandidateStat[] {
  const stats = candidateStats(def, answers);
  return stats.slice().sort((a, b) => {
    const primary = mode === 'yes' ? b.yes - a.yes || b.maybe - a.maybe : b.score - a.score || b.yes - a.yes;
    return primary || a.no - b.no || a.index - b.index;
  });
}

/** 1 位と同じ成績の候補（同率 1 位）をすべて返す */
export function bestCandidates(def: EventDef, answers: Answer[], mode: SortMode = 'yes'): number[] {
  const r = ranking(def, answers, mode);
  if (!r.length || !answers.length) return [];
  const top = r[0];
  const same = (x: CandidateStat) => (mode === 'yes' ? x.yes === top.yes && x.maybe === top.maybe : x.score === top.score && x.yes === top.yes) && x.no === top.no;
  return r.filter(same).map((x) => x.index);
}

export type AttendanceSummary = { yes: number; no: number; maybe: number; heads: number; unanswered: number };

/** 出欠の集計（日程調整で決定した日は、その候補の ○ を参加・△ を未定として数える） */
export function attendanceOf(a: Answer, rec: Pick<EventRecord, 'def' | 'decided'>): 'yes' | 'no' | 'maybe' | null {
  if (rec.def.kind === 'attendance') return a.status;
  if (rec.decided === null) return null;
  const m = a.marks[rec.decided] ?? -1;
  return m === 2 ? 'yes' : m === 1 ? 'maybe' : m === 0 ? 'no' : null;
}

export function attendanceSummary(rec: Pick<EventRecord, 'def' | 'decided' | 'answers'>): AttendanceSummary {
  const s: AttendanceSummary = { yes: 0, no: 0, maybe: 0, heads: 0, unanswered: 0 };
  for (const a of rec.answers) {
    const st = attendanceOf(a, rec);
    if (st === 'yes') {
      s.yes++;
      s.heads += 1 + (a.plus || 0);
    } else if (st === 'no') s.no++;
    else if (st === 'maybe') s.maybe++;
    else s.unanswered++;
  }
  return s;
}

// ---- 未回答者 ----

/** 参加予定者リストの文字列を名前の配列に（改行・読点・カンマ区切り、番号や記号を除く） */
export function parseInvitees(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of text.split(/[\n,、，;；\t]+/)) {
    const name = part
      .replace(/^\s*(?:[-・*•]|\d+[.)．、]?)\s*/u, '')
      .trim()
      .slice(0, 30);
    if (!name) continue;
    const k = nameKey(name);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(name);
  }
  return out;
}

/** 参加予定者と回答者の差分。unanswered: まだの人、extra: リストに無いが回答した人 */
export function inviteeDiff(invitees: string[], answers: Answer[]): { unanswered: string[]; answered: string[]; extra: string[] } {
  const answeredKeys = new Map(answers.map((a) => [nameKey(a.name), a.name]));
  const inviteeKeys = new Set(invitees.map(nameKey));
  return {
    unanswered: invitees.filter((n) => !answeredKeys.has(nameKey(n))),
    answered: invitees.filter((n) => answeredKeys.has(nameKey(n))),
    extra: answers.filter((a) => !inviteeKeys.has(nameKey(a.name))).map((a) => a.name),
  };
}
