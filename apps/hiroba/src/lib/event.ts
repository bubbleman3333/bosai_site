/** イベントの作成・複製・候補日の並べ替えなど */
import { candKey, candidatesVersion, randomId } from './codec.ts';
import { normalizeAnswer, remapMarks } from './tally.ts';
import type { Candidate, EventDef, EventRecord } from './types.ts';

export function sortCandidates(list: Candidate[]): Candidate[] {
  const key = (c: Candidate) => `${c.date} ${c.start ?? '  :  '} ${c.end ?? ''}`;
  const seen = new Set<string>();
  return list
    .slice()
    .sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
    .filter((c) => {
      const k = key(c);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

export function newRecord(def: EventDef, now = Date.now()): EventRecord {
  return { def, answers: [], invitees: [], decided: null, paid: {}, updatedAt: now };
}

/** イベントの複製: 中身と参加予定者を引き継ぎ、回答・決定・会費は空に。ID は新しく */
export function duplicateRecord(rec: EventRecord, now = Date.now()): EventRecord {
  const def: EventDef = { ...rec.def, id: randomId(8), title: `${rec.def.title}（コピー）`.slice(0, 60), createdAt: now, candidates: rec.def.candidates.map((c) => ({ ...c })), options: { ...rec.def.options } };
  return { def, answers: [], invitees: rec.invitees.slice(), decided: null, paid: {}, updatedAt: now };
}

/** 日程調整で決まった日から、出欠確認のイベントを作る */
export function attendanceFromDecided(rec: EventRecord, now = Date.now()): EventRecord | null {
  if (rec.decided === null) return null;
  const c = rec.def.candidates[rec.decided];
  if (!c) return null;
  const def: EventDef = {
    ...rec.def,
    id: randomId(8),
    kind: 'attendance',
    title: rec.def.title.replace(/の?日程調整$/, '') || rec.def.title,
    candidates: [{ ...c }],
    deadline: '',
    createdAt: now,
    options: { ...rec.def.options },
  };
  return { def, answers: [], invitees: rec.invitees.slice(), decided: 0, paid: {}, updatedAt: now };
}

/**
 * イベントを編集して保存する。候補日が変わったら、
 * - 取り込み済みの回答の ○△× を新しい候補に付け替え
 * - 古い候補の並びを versions に残す（古い URL から届く回答も付け替えられるように）
 * - 決定した候補が消えたら決定を外す
 */
export function applyEdit(rec: EventRecord, def: EventDef, now = Date.now()): EventRecord {
  const oldCv = candidatesVersion(rec.def.candidates);
  const newCv = candidatesVersion(def.candidates);
  if (oldCv === newCv && rec.def.kind === def.kind) return { ...rec, def, updatedAt: now };
  const oldKeys = rec.def.candidates.map(candKey);
  const newKeys = def.candidates.map(candKey);
  const versions = { ...(rec.versions ?? {}), [oldCv]: oldKeys };
  const answers = rec.answers.map((a) => normalizeAnswer(def.kind === 'schedule' ? remapMarks(a, oldKeys, newKeys, newCv) : a, def));
  const decidedKey = rec.decided !== null ? oldKeys[rec.decided] : undefined;
  const decided = def.kind === 'attendance' ? 0 : decidedKey !== undefined && newKeys.includes(decidedKey) ? newKeys.indexOf(decidedKey) : null;
  return { ...rec, def, answers, versions, decided, updatedAt: now };
}
