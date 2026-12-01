/** 「サンプルで試す」用のイベント（忘年会・回答 5 人ぶん） */
import { addDays, todayJst, weekdayOf } from './date.ts';
import { candidatesVersion, randomId } from './codec.ts';
import { newRecord } from './event.ts';
import type { Answer, EventDef, EventRecord, Mark } from './types.ts';

export function demoRecord(now = Date.now()): EventRecord {
  // 今日から 2 週間後以降の金・土を 4 つ
  const dates: string[] = [];
  let d = addDays(todayJst(now), 14);
  while (dates.length < 4) {
    const w = weekdayOf(d);
    if (w === 5 || w === 6) dates.push(d);
    d = addDays(d, 1);
  }
  const def: EventDef = {
    id: randomId(8),
    kind: 'schedule',
    title: '【サンプル】忘年会の日程調整',
    host: '幹事 山田',
    place: '駅前の居酒屋（予約予定）',
    memo: 'これはサンプルです。都合のよい日に ○、行けるかもしれない日に △ をつけてください。',
    deadline: addDays(todayJst(now), 7),
    candidates: dates.map((date) => ({ date, start: '19:00', end: '21:00' })),
    options: { maybe: true, plus: false, diet: true, fee: 5000 },
    createdAt: now,
  };
  const cv = candidatesVersion(def.candidates);
  const people: Array<[string, Mark[], string, string]> = [
    ['佐藤', [2, 2, 0, 1], '', '金曜は少し遅れます'],
    ['鈴木', [2, 1, 2, 2], 'えびアレルギー', ''],
    ['高橋', [0, 2, 2, 1], '', ''],
    ['田中', [2, 2, 1, 0], 'お酒は飲めません', '2 次会も行きたい！'],
    ['伊藤', [1, 2, 0, 2], '', ''],
  ];
  const t = Math.floor(now / 1000);
  const answers: Answer[] = people.map(([name, marks, diet, comment], i) => ({
    eventId: def.id,
    rid: `demo0${i}`,
    name,
    marks,
    status: null,
    plus: 0,
    diet,
    comment,
    t: t - (5 - i) * 600,
    cv,
  }));
  return { ...newRecord(def, now), answers, invitees: ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本'] };
}
