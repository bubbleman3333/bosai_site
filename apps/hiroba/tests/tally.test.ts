import { describe, expect, it } from 'vitest';
import { applyEdit, newRecord } from '../src/lib/event.ts';
import { candidatesVersion } from '../src/lib/codec.ts';
import { attendanceSummary, bestCandidates, candidateStats, inviteeDiff, mergeAnswers, nameKey, parseInvitees, ranking } from '../src/lib/tally.ts';
import { DEF, ans } from './fixtures.ts';
import type { Answer } from '../src/lib/types.ts';

const people: Answer[] = [
  ans({ rid: 'aaaaaa', name: '佐藤', marks: [2, 2, 0, 1], plus: 0 }),
  ans({ rid: 'bbbbbb', name: '鈴木', marks: [2, 1, 2, 1], plus: 1 }),
  ans({ rid: 'cccccc', name: '高橋', marks: [0, 2, 2, 1], plus: 0 }),
];

describe('集計とおすすめ順', () => {
  it('候補ごとの ○△× と点数・人数', () => {
    const s = candidateStats(DEF, people);
    expect(s.map((x) => [x.yes, x.maybe, x.no, x.score])).toEqual([
      [2, 0, 1, 4],
      [2, 1, 0, 5],
      [2, 0, 1, 4],
      [0, 3, 0, 3],
    ]);
    expect(s[0].heads).toBe(3); // 佐藤 1 + 鈴木 2
    expect(s.every((x) => !x.allYes)).toBe(true);
  });

  it('○の数でおすすめ順（同数なら △ → × の少なさ → 日付）', () => {
    expect(ranking(DEF, people, 'yes').map((x) => x.index)).toEqual([1, 0, 2, 3]);
  });

  it('△込みの点数でおすすめ順', () => {
    const p = [ans({ rid: 'aaaaaa', name: 'A', marks: [2, 1, 1, 0] }), ans({ rid: 'bbbbbb', name: 'B', marks: [0, 1, 1, 2] }), ans({ rid: 'cccccc', name: 'C', marks: [0, 1, 1, 2] })];
    // ○の数: 3 番目（○2）が 1 位。点数: 2・3 番目（△3=3 点）と 4 番目（○2=4 点）→ 4 番目
    expect(ranking(DEF, p, 'yes')[0].index).toBe(3);
    expect(ranking(DEF, p, 'score').map((x) => x.index)).toEqual([3, 1, 2, 0]);
  });

  it('同率 1 位をすべて返す・回答なしなら空', () => {
    const p = [ans({ rid: 'aaaaaa', name: 'A', marks: [2, 2, 0, 0] })];
    expect(bestCandidates(DEF, p)).toEqual([0, 1]);
    expect(bestCandidates(DEF, [])).toEqual([]);
  });

  it('全員 ○ の候補がわかる', () => {
    const p = [ans({ rid: 'aaaaaa', name: 'A', marks: [2, 0, 0, 0] }), ans({ rid: 'bbbbbb', name: 'B', marks: [2, 2, 0, 0] })];
    expect(candidateStats(DEF, p).map((x) => x.allYes)).toEqual([true, false, false, false]);
  });

  it('出欠の集計（出欠確認・日程調整の決定日）', () => {
    const def = { ...DEF, kind: 'attendance' as const };
    const a = [ans({ rid: 'aaaaaa', name: 'A', status: 'yes', plus: 2 }), ans({ rid: 'bbbbbb', name: 'B', status: 'no' }), ans({ rid: 'cccccc', name: 'C', status: 'maybe' }), ans({ rid: 'dddddd', name: 'D', status: null })];
    expect(attendanceSummary({ def, decided: 0, answers: a })).toEqual({ yes: 1, no: 1, maybe: 1, heads: 3, unanswered: 1 });
    expect(attendanceSummary({ def: DEF, decided: 1, answers: people })).toEqual({ yes: 2, no: 0, maybe: 1, heads: 2, unanswered: 0 });
  });
});

describe('取り込みと重複の上書き', () => {
  it('新しい回答は追加、同じ人（rid）の新しい回答は上書き', () => {
    const r1 = mergeAnswers([], people, DEF);
    expect(r1.added).toEqual(['佐藤', '鈴木', '高橋']);
    const newer = ans({ rid: 'aaaaaa', name: '佐藤', marks: [0, 0, 0, 0], t: people[0].t + 10 });
    const r2 = mergeAnswers(r1.answers, [newer], DEF);
    expect(r2.updated).toEqual(['佐藤']);
    expect(r2.answers).toHaveLength(3);
    expect(r2.answers[0].marks).toEqual([0, 0, 0, 0]);
  });

  it('別の端末から回答し直した（rid は違うが名前が同じ）ときも上書き。敬称・全角半角・空白は無視', () => {
    const r1 = mergeAnswers([], [ans({ rid: 'aaaaaa', name: '佐藤 太郎' })], DEF);
    const r2 = mergeAnswers(r1.answers, [ans({ rid: 'zzzzzz', name: '佐藤太郎さん', t: 1764600100, marks: [2, 2, 2, 2] })], DEF);
    expect(r2.updated).toEqual(['佐藤太郎さん']);
    expect(r2.answers).toHaveLength(1);
    expect(r2.answers[0].rid).toBe('zzzzzz');
  });

  it('古い回答・同じ回答・別イベントの回答は取り込まない', () => {
    const base = mergeAnswers([], people, DEF).answers;
    const older = ans({ rid: 'aaaaaa', name: '佐藤', t: people[0].t - 100, marks: [0, 0, 0, 0] });
    const r = mergeAnswers(base, [older, people[1], ans({ eventId: 'Zzz99999', rid: 'eeeeee', name: '他人' })], DEF);
    expect(r.added).toEqual([]);
    expect(r.updated).toEqual([]);
    expect(r.skipped.map((s) => s.reason)).toEqual(['取り込み済みの回答より古いため', '取り込み済みです', '別のイベントへの回答です']);
    expect(r.answers[0].marks).toEqual(people[0].marks);
  });

  it('まとめて貼った中に同じ人が 2 回あれば新しいほうが残る（順不同）', () => {
    const a1 = ans({ rid: 'aaaaaa', name: 'A', t: 200, marks: [2, 2, 2, 2] });
    const a0 = ans({ rid: 'aaaaaa', name: 'A', t: 100, marks: [0, 0, 0, 0] });
    expect(mergeAnswers([], [a1, a0], DEF).answers[0].marks).toEqual([2, 2, 2, 2]);
    expect(mergeAnswers([], [a0, a1], DEF).answers[0].marks).toEqual([2, 2, 2, 2]);
  });

  it('候補の数に合わせてそろえる・△なしのイベントの △ は未回答', () => {
    const def = { ...DEF, options: { ...DEF.options, maybe: false, plus: false, diet: false } };
    const r = mergeAnswers([], [ans({ marks: [2, 1], plus: 3, diet: 'x' })], def);
    expect(r.answers[0].marks).toEqual([2, -1, -1, -1]);
    expect(r.answers[0].plus).toBe(0);
    expect(r.answers[0].diet).toBe('');
  });
});

describe('未回答者の差分', () => {
  it('名前の正規化', () => {
    expect(nameKey('ｻﾄｳ さん')).toBe(nameKey('サトウ'));
    expect(nameKey('Yamada Kun')).toBe('yamadakun');
    expect(nameKey('山田くん')).toBe('山田');
  });

  it('参加予定者リストを読む（改行・読点・番号・重複）', () => {
    expect(parseInvitees('1. 佐藤\n2. 鈴木、高橋\n・田中\n\n佐藤さん\n- 伊藤')).toEqual(['佐藤', '鈴木', '高橋', '田中', '伊藤']);
  });

  it('まだの人・回答済み・リストに無い回答者', () => {
    const d = inviteeDiff(['佐藤さん', '鈴木', '田中', '伊藤'], [...people, ans({ rid: 'xxxxxx', name: '渡辺' })]);
    expect(d.unanswered).toEqual(['田中', '伊藤']);
    expect(d.answered).toEqual(['佐藤さん', '鈴木']);
    expect(d.extra).toEqual(['高橋', '渡辺']);
  });
});

describe('候補日の編集と古い回答', () => {
  it('編集で候補が増減しても、取り込み済みの ○△× は日時で付け替わる', () => {
    const rec = { ...newRecord(DEF, 0), answers: mergeAnswers([], people, DEF).answers, decided: 2 };
    const def = { ...DEF, candidates: [DEF.candidates[2], { date: '2026-12-20' }, DEF.candidates[0]] };
    const r = applyEdit(rec, def);
    expect(r.answers[0].marks).toEqual([0, -1, 2]); // 佐藤: 12/25 ×、新しい 12/20 は未回答、12/18 ○
    expect(r.decided).toBe(0);
    expect(r.versions?.[candidatesVersion(DEF.candidates)]).toHaveLength(4);
    // 古い URL から届いた回答も付け替えて取り込める
    const late = ans({ rid: 'dddddd', name: '田中', marks: [2, 2, 1, 0], t: 1764600500 });
    const m = mergeAnswers(r.answers, [late], def, r.versions);
    expect(m.added).toEqual(['田中']);
    expect(m.answers[3].marks).toEqual([1, -1, 2]);
    // 版がわからない回答は取り込まない
    const unknown = mergeAnswers(r.answers, [{ ...late, rid: 'eeeeee', name: '伊藤', cv: 'zzzz' }], def, r.versions);
    expect(unknown.skipped[0].reason).toContain('候補日が変わる前');
  });

  it('候補を変えない編集（タイトルだけ）はそのまま', () => {
    const rec = { ...newRecord(DEF, 0), answers: mergeAnswers([], people, DEF).answers, decided: 1 };
    const r = applyEdit(rec, { ...DEF, title: '新しいタイトル' });
    expect(r.answers).toEqual(rec.answers);
    expect(r.decided).toBe(1);
    expect(r.versions).toBeUndefined();
  });
});
