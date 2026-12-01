/**
 * 速さ・正確さ・段位・連続日数・バッジの計算。DOM に触れない純粋な関数だけ。
 * - KPM: 1 分あたりの正しい打鍵数（Keys Per Minute）
 * - WPM: 1 分あたりの語数。慣例どおり 5 打鍵を 1 語として数える（Words Per Minute）
 * - 正確さ: 正しい打鍵 ÷（正しい打鍵 + ミス）
 */

export function kpm(correct: number, ms: number): number {
  if (ms <= 0 || correct <= 0) return 0;
  return Math.round((correct / (ms / 60000)) * 10) / 10;
}

export function wpm(correct: number, ms: number): number {
  if (ms <= 0 || correct <= 0) return 0;
  return Math.round((correct / 5 / (ms / 60000)) * 10) / 10;
}

/** 正確さ（%、小数 1 桁）。1 打もなければ 0 */
export function accuracy(correct: number, miss: number): number {
  const all = correct + miss;
  if (all <= 0) return 0;
  return Math.round((correct / all) * 1000) / 10;
}

/** 段位を決めるスコア: KPM × 正確さ²（ミスが多いほど下がる） */
export function score(k: number, acc: number): number {
  return Math.round(k * (acc / 100) ** 2);
}

export type Rank = { lv: number; name: string; group: string; min: number; next: number | null };

/** Tatan 独自の段位（鳥の名前。速く正確になるほど高く飛ぶ） */
export const RANKS: { min: number; name: string; group: string }[] = [
  { min: 0, name: 'たまご', group: '初心者' },
  { min: 40, name: 'ひよこ', group: '初心者' },
  { min: 80, name: 'すずめ', group: '初級' },
  { min: 120, name: 'めじろ', group: '初級' },
  { min: 160, name: 'つばめ', group: '中級' },
  { min: 200, name: 'かもめ', group: '中級' },
  { min: 250, name: 'はやぶさ', group: '上級' },
  { min: 300, name: 'おおたか', group: '上級' },
  { min: 360, name: 'いぬわし', group: '達人' },
  { min: 430, name: 'あまつばめ', group: '達人' },
];

export function rankOf(s: number): Rank {
  let i = 0;
  for (let j = 0; j < RANKS.length; j++) if (s >= RANKS[j].min) i = j;
  const r = RANKS[i];
  return { lv: i + 1, name: r.name, group: r.group, min: r.min, next: RANKS[i + 1]?.min ?? null };
}

/** YYYY-MM-DD（端末の時刻） */
export const ymd = (t: number | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** YYYY-MM-DD の日を足し引きする */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + n));
}

/**
 * 連続練習日数。今日まだ練習していなくても、昨日まで続いていれば途切れていない（今日やれば続く）。
 * best は過去を含めた最長。
 */
export function streak(days: Iterable<string>, today: string): { current: number; best: number; today: boolean } {
  const set = new Set([...days].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today));
  const has = set.has(today);
  let cur = 0;
  let d = has ? today : addDays(today, -1);
  while (set.has(d)) {
    cur++;
    d = addDays(d, -1);
  }
  let best = 0;
  for (const x of set) {
    if (set.has(addDays(x, -1))) continue;
    let n = 0;
    let y = x;
    while (set.has(y)) {
      n++;
      y = addDays(y, 1);
    }
    best = Math.max(best, n);
  }
  return { current: cur, best: Math.max(best, cur), today: has };
}

export type Mode = 'test' | 'practice' | 'text' | 'english' | 'custom';

export type RecordItem = {
  /** 終了時刻（ms） */
  at: number;
  mode: Mode;
  /** コースの id（例: test-60-ja、kotowaza、home） */
  course: string;
  label: string;
  /** 練習した時間（ms） */
  ms: number;
  correct: number;
  miss: number;
  kpm: number;
  wpm: number;
  acc: number;
  score: number;
};

/** 今日の目標（分）に対する進み具合 */
export function goalProgress(msToday: number, goalMin: number): { min: number; pct: number; done: boolean } {
  const min = Math.floor(msToday / 60000);
  const pct = goalMin > 0 ? Math.min(100, Math.round((msToday / (goalMin * 60000)) * 100)) : 0;
  return { min, pct, done: goalMin > 0 && msToday >= goalMin * 60000 };
}

export type BadgeCtx = { history: RecordItem[]; streakBest: number; totalKeys: number };
export type Badge = { id: string; name: string; desc: string; test: (c: BadgeCtx) => boolean };

const hourOf = (t: number) => new Date(t).getHours();
const anyR = (c: BadgeCtx, f: (r: RecordItem) => boolean) => c.history.some(f);

/** Tatan 独自のバッジ */
export const BADGES: Badge[] = [
  { id: 'first', name: 'はじめの一打', desc: '練習を 1 回終える', test: (c) => c.history.length >= 1 },
  { id: 'ten', name: 'こつこつ 10', desc: '練習を 10 回終える', test: (c) => c.history.length >= 10 },
  { id: 'fifty', name: 'こつこつ 50', desc: '練習を 50 回終える', test: (c) => c.history.length >= 50 },
  { id: 'streak3', name: '三日つづいた', desc: '3 日連続で練習する', test: (c) => c.streakBest >= 3 },
  { id: 'streak7', name: '一週間の指', desc: '7 日連続で練習する', test: (c) => c.streakBest >= 7 },
  { id: 'streak30', name: 'ひと月の指', desc: '30 日連続で練習する', test: (c) => c.streakBest >= 30 },
  { id: 'nomiss', name: 'ノーミス', desc: '30 打以上をミスなしで終える', test: (c) => anyR(c, (r) => r.miss === 0 && r.correct >= 30) },
  { id: 'k150', name: '風に乗る', desc: '1 分あたり 150 打（KPM 150）', test: (c) => anyR(c, (r) => r.kpm >= 150 && r.ms >= 20000) },
  { id: 'k250', name: '風を切る', desc: 'KPM 250', test: (c) => anyR(c, (r) => r.kpm >= 250 && r.ms >= 20000) },
  { id: 'k350', name: '雲を抜ける', desc: 'KPM 350', test: (c) => anyR(c, (r) => r.kpm >= 350 && r.ms >= 20000) },
  { id: 'k450', name: '空の上', desc: 'KPM 450', test: (c) => anyR(c, (r) => r.kpm >= 450 && r.ms >= 20000) },
  { id: 'keys10k', name: '一万打', desc: '累計 10,000 打', test: (c) => c.totalKeys >= 10000 },
  { id: 'keys100k', name: '十万打', desc: '累計 100,000 打', test: (c) => c.totalKeys >= 100000 },
  { id: 'long', name: '5 分完走', desc: '5 分の測定を最後まで', test: (c) => anyR(c, (r) => r.course.startsWith('test-300')) },
  { id: 'home', name: '指の定位置', desc: 'ホームポジションの練習をする', test: (c) => anyR(c, (r) => r.course === 'home') },
  { id: 'eigo', name: '英語デビュー', desc: '英語の練習をする', test: (c) => anyR(c, (r) => r.mode === 'english' || r.course.endsWith('-en')) },
  { id: 'kigou', name: '記号つかい', desc: 'プログラミング記号の練習をする', test: (c) => anyR(c, (r) => r.course === 'kigou') },
  { id: 'tenkey', name: '数字のたつじん', desc: '数字・テンキーの練習をする', test: (c) => anyR(c, (r) => r.course === 'tenkey') },
  { id: 'custom', name: 'じぶんの文章', desc: '自分の文章で練習する', test: (c) => anyR(c, (r) => r.mode === 'custom') },
  { id: 'morning', name: '朝練', desc: '朝 5〜8 時に練習する', test: (c) => anyR(c, (r) => hourOf(r.at) >= 5 && hourOf(r.at) < 8) },
  { id: 'night', name: '夜のしずけさ', desc: '夜 22 時〜朝 4 時に練習する', test: (c) => anyR(c, (r) => hourOf(r.at) >= 22 || hourOf(r.at) < 4) },
  {
    id: 'allmodes',
    name: 'ぜんぶ試した',
    desc: '測定・練習・文章・英語・自分の文章をすべて使う',
    test: (c) => (['test', 'practice', 'text', 'english', 'custom'] as Mode[]).every((m) => anyR(c, (r) => r.mode === m)),
  },
];

/** いま持っているバッジの id */
export function earnedBadges(c: BadgeCtx): string[] {
  return BADGES.filter((b) => b.test(c)).map((b) => b.id);
}

/** キーごとの [正しく打った回数, ミス] から、ミスの多いキーを並べる（少なすぎるキーは除く） */
export function weakKeys(stats: Record<string, [number, number]>, n = 6, minTries = 5): { key: string; rate: number; miss: number }[] {
  return Object.entries(stats)
    .map(([key, [hit, miss]]) => ({ key, miss, tries: hit + miss, rate: hit + miss ? miss / (hit + miss) : 0 }))
    .filter((x) => x.tries >= minTries && x.miss > 0 && x.key !== ' ')
    .sort((a, b) => b.rate - a.rate || b.miss - a.miss)
    .slice(0, n)
    .map(({ key, rate, miss }) => ({ key, rate: Math.round(rate * 1000) / 1000, miss }));
}

/** 時間の表示（例: 1:05） */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
