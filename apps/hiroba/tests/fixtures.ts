import type { Answer, EventDef } from '../src/lib/types.ts';
import { candidatesVersion } from '../src/lib/codec.ts';

export const DEF: EventDef = {
  id: 'Abc12345',
  kind: 'schedule',
  title: '忘年会の日程調整',
  host: '山田',
  place: '新宿駅周辺',
  memo: '都合のよい日に ○ をつけてください。\n2 行目',
  deadline: '2026-12-10',
  candidates: [
    { date: '2026-12-18', start: '19:00', end: '21:00' },
    { date: '2026-12-19', start: '18:30' },
    { date: '2026-12-25' },
    { date: '2027-01-08', start: '19:00', end: '21:30' },
  ],
  options: { maybe: true, plus: true, diet: true, fee: 5000 },
  createdAt: 1764550800000,
};

export const ans = (over: Partial<Answer> = {}): Answer => ({
  eventId: DEF.id,
  rid: 'r00001',
  name: '佐藤',
  marks: [2, 1, 0, -1],
  status: null,
  plus: 1,
  diet: 'えびアレルギー',
  comment: '遅れるかも',
  t: 1764600000,
  cv: candidatesVersion(DEF.candidates),
  ...over,
});

