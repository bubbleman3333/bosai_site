import type { Pattern, Requirements } from './types.ts';

/**
 * 業種別のテンプレート（勤務パターンの例と、曜日別の必要人数の例）。
 * あくまで入力の出発点で、時刻・休憩・人数は自由に変えられる。
 */
export type Template = {
  id: string;
  name: string;
  desc: string;
  patterns: Pattern[];
  /** パターン id → [日,月,火,水,木,金,土,祝] */
  req: Requirements;
  sampleMembers: string[];
  maxConsecutive: number;
};

const P = (id: string, name: string, short: string, color: string, start: string, end: string, breakMin: number, kind: Pattern['kind'] = 'work'): Pattern => ({
  id,
  name,
  short,
  color,
  start,
  end,
  breakMin,
  kind,
});

const OFF = P('off', '休み', '休', '#e5e7eb', '', '', 0, 'off');
const YUKYU = P('yukyu', '有休', '有', '#d9f99d', '', '', 0, 'off');

export const TEMPLATES: Template[] = [
  {
    id: 'simple',
    name: 'シンプル（早番・遅番）',
    desc: '早番・遅番・休みの 3 つ。小さなお店や事務所の出発点に。',
    patterns: [P('early', '早番', '早', '#bfdbfe', '09:00', '17:00', 60), P('late', '遅番', '遅', '#fed7aa', '13:00', '21:00', 60), OFF, YUKYU],
    req: { early: [2, 2, 2, 2, 2, 2, 2, 2], late: [2, 1, 1, 1, 1, 2, 2, 2] },
    sampleMembers: ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤'],
    maxConsecutive: 5,
  },
  {
    id: 'inshoku',
    name: '飲食店（ランチ・ディナー）',
    desc: 'ランチ・ディナー・通し・休み。週末のディナーを厚めに。',
    patterns: [
      P('lunch', 'ランチ', 'L', '#fde68a', '10:00', '15:00', 0),
      P('dinner', 'ディナー', 'D', '#c7d2fe', '17:00', '23:00', 0),
      P('full', '通し', '通', '#fbcfe8', '10:00', '22:00', 120),
      OFF,
    ],
    req: { lunch: [3, 2, 2, 2, 2, 2, 3, 3], dinner: [3, 2, 2, 2, 3, 4, 4, 3], full: [1, 1, 1, 1, 1, 1, 1, 1] },
    sampleMembers: ['店長', '山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村'],
    maxConsecutive: 5,
  },
  {
    id: 'kaigo',
    name: '介護施設（日勤・早遅・夜勤）',
    desc: '早番・日勤・遅番・夜勤・明け・休み。夜勤の翌日は明けに。',
    patterns: [
      P('early', '早番', '早', '#bfdbfe', '07:00', '16:00', 60),
      P('day', '日勤', '日', '#bbf7d0', '09:00', '18:00', 60),
      P('late', '遅番', '遅', '#fed7aa', '11:00', '20:00', 60),
      P('night', '夜勤', '夜', '#c4b5fd', '16:00', '09:00', 120, 'night'),
      P('ake', '明け', '明', '#ede9fe', '', '', 0, 'ake'),
      OFF,
      YUKYU,
    ],
    req: { early: [1, 1, 1, 1, 1, 1, 1, 1], day: [1, 2, 2, 2, 2, 2, 1, 1], late: [1, 1, 1, 1, 1, 1, 1, 1], night: [1, 1, 1, 1, 1, 1, 1, 1] },
    sampleMembers: ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林', '加藤'],
    maxConsecutive: 5,
  },
  {
    id: 'convenience',
    name: 'コンビニ（3 交代）',
    desc: '朝・昼・夕・深夜の 4 枠。深夜は 22 時から翌 6 時。',
    patterns: [
      P('morning', '朝', '朝', '#fef08a', '06:00', '10:00', 0),
      P('noon', '昼', '昼', '#bbf7d0', '10:00', '17:00', 60),
      P('evening', '夕', '夕', '#fed7aa', '17:00', '22:00', 0),
      P('night', '深夜', '深', '#c4b5fd', '22:00', '06:00', 60, 'night'),
      OFF,
    ],
    req: { morning: [2, 2, 2, 2, 2, 2, 2, 2], noon: [2, 2, 2, 2, 2, 2, 2, 2], evening: [2, 2, 2, 2, 2, 2, 2, 2], night: [1, 1, 1, 1, 1, 1, 1, 1] },
    sampleMembers: ['オーナー', '山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林', '加藤', '吉田'],
    maxConsecutive: 5,
  },
  {
    id: 'clinic',
    name: 'クリニック（全日・午前・午後）',
    desc: '全日・午前のみ・午後のみ・休診。日曜祝日は 0 人。',
    patterns: [
      P('full', '全日', '全', '#bae6fd', '08:30', '18:30', 90),
      P('am', '午前', '前', '#fde68a', '08:30', '12:30', 0),
      P('pm', '午後', '後', '#fbcfe8', '14:30', '18:30', 0),
      OFF,
      YUKYU,
    ],
    req: { full: [0, 2, 2, 2, 0, 2, 0, 0], am: [0, 1, 1, 1, 2, 1, 2, 0], pm: [0, 1, 1, 1, 0, 1, 0, 0] },
    sampleMembers: ['受付 山田', '受付 佐藤', '看護 鈴木', '看護 高橋', '看護 田中', '事務 伊藤'],
    maxConsecutive: 6,
  },
  {
    id: 'kango',
    name: '病棟（2 交代）',
    desc: '日勤・夜勤（16 時間）・明け・休み。看護・病棟の勤務表に。',
    patterns: [
      P('day', '日勤', '日', '#bbf7d0', '08:30', '17:00', 60),
      P('night', '夜勤', '夜', '#c4b5fd', '16:30', '09:00', 120, 'night'),
      P('ake', '明け', '明', '#ede9fe', '', '', 0, 'ake'),
      OFF,
      YUKYU,
    ],
    req: { day: [3, 5, 5, 5, 5, 5, 3, 3], night: [2, 2, 2, 2, 2, 2, 2, 2] },
    sampleMembers: ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林', '加藤', '吉田', '山口', '松本', '井上'],
    maxConsecutive: 5,
  },
  {
    id: 'retail',
    name: '小売・アパレル（A・B・C 番）',
    desc: 'A 番（開店）・B 番（中）・C 番（閉店）・休み。',
    patterns: [
      P('a', 'A番', 'A', '#bfdbfe', '09:30', '18:30', 60),
      P('b', 'B番', 'B', '#bbf7d0', '11:00', '20:00', 60),
      P('c', 'C番', 'C', '#fed7aa', '12:00', '21:00', 60),
      OFF,
    ],
    req: { a: [2, 1, 1, 1, 1, 1, 2, 2], b: [1, 1, 1, 1, 1, 1, 1, 1], c: [2, 1, 1, 1, 1, 2, 2, 2] },
    sampleMembers: ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺'],
    maxConsecutive: 5,
  },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
