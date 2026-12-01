/** 幹事向けのテンプレート（タイトル・時間帯・聞く項目の初期値） */
import type { EventKind, EventOptions } from './types.ts';

export type Template = {
  id: string;
  label: string;
  emoji: string;
  kind: EventKind;
  title: string;
  memo: string;
  /** 候補日に付ける既定の時間帯 */
  start: string;
  end: string;
  options: EventOptions;
};

const base: EventOptions = { maybe: true, plus: false, diet: false, fee: 0 };

export const TEMPLATES: Template[] = [
  {
    id: 'nomikai',
    label: '飲み会',
    emoji: '🍻',
    kind: 'schedule',
    title: '飲み会の日程調整',
    memo: '都合のよい日に ○、行けるかもしれない日に △ をつけてください。お店は日程が決まってから予約します。',
    start: '19:00',
    end: '21:00',
    options: { ...base, diet: true, fee: 0 },
  },
  {
    id: 'bounenkai',
    label: '忘年会・新年会',
    emoji: '🎍',
    kind: 'schedule',
    title: '忘年会の日程調整',
    memo: '今年もおつかれさまでした！ 参加できる日に ○ をお願いします。苦手な食べ物・アレルギーがあれば書いてください。',
    start: '18:30',
    end: '21:00',
    options: { ...base, diet: true },
  },
  {
    id: 'kaigi',
    label: '会議・打ち合わせ',
    emoji: '💼',
    kind: 'schedule',
    title: '打ち合わせの日程調整',
    memo: '参加できる時間帯に ○ をつけてください。オンライン参加の場合はコメントに書いてください。',
    start: '10:00',
    end: '11:00',
    options: { ...base },
  },
  {
    id: 'offkai',
    label: 'オフ会・イベント',
    emoji: '🎉',
    kind: 'schedule',
    title: 'オフ会の日程調整',
    memo: '参加できそうな日に ○ をつけてください。お友だちを連れてくる場合は人数を入れてください。',
    start: '13:00',
    end: '17:00',
    options: { ...base, plus: true },
  },
  {
    id: 'pta',
    label: 'PTA・保護者会',
    emoji: '🏫',
    kind: 'schedule',
    title: 'PTA 役員会の日程調整',
    memo: '出席できる日に ○、時間によっては出られる日に △ をつけてください。お子さんの同伴があれば人数を入れてください。',
    start: '10:00',
    end: '11:30',
    options: { ...base, plus: true },
  },
  {
    id: 'shukketsu',
    label: '出欠確認',
    emoji: '✅',
    kind: 'attendance',
    title: '出欠確認',
    memo: '参加・不参加を教えてください。会費は当日集めます。',
    start: '19:00',
    end: '21:00',
    options: { ...base, plus: true, diet: true, fee: 4000 },
  },
];

export const templateById = (id: string | undefined) => TEMPLATES.find((t) => t.id === id);
