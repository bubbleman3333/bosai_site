/**
 * 1 回の練習（セッション）の進み方。時刻は呼び出し側から渡す（テストしやすいように）。
 * - 時間制（測定）: 最初の打鍵から計り、時間になったら終わり。お題が尽きたらもう一周
 * - 回数制（練習・文章）: 決めた行数を打ち終えたら終わり
 * - ミスした打鍵は進めない（正しいキーを押すまでその場にとどまる）
 */
import type { Course, Item } from './courses.ts';
import { Matcher, type RomajiStyle } from './romaji.ts';
import { accuracy, kpm, score, wpm, type RecordItem } from './stats.ts';

export type KeyStats = Record<string, [number, number]>;
export type Outcome = 'ok' | 'miss' | 'line' | 'finish' | 'ignored';

export type SessionResult = RecordItem & { lines: number; keyStats: KeyStats; learned: Record<string, string>; missKeys: { key: string; n: number }[] };

/** キーの名前を集計用にそろえる（英字は小文字。Shift つきの記号はそのまま） */
export const keyId = (k: string) => (k.length === 1 ? k.toLowerCase() : k);

export class Session {
  readonly course: Course;
  private items: Item[];
  private style: RomajiStyle;
  learned: Record<string, string>;
  /** いまの行 */
  line = 0;
  /** 打ち終えた行の数 */
  linesDone = 0;
  m: Matcher;
  correct = 0;
  miss = 0;
  /** いまの行でのミス */
  lineMiss = 0;
  startAt: number | null = null;
  endAt: number | null = null;
  keyStats: KeyStats = {};
  /** 直前の打鍵がミスだったか（画面の赤い表示） */
  lastMiss = false;

  constructor(course: Course, items: Item[], opt: { style?: RomajiStyle; learned?: Record<string, string> } = {}) {
    this.course = course;
    this.items = items.length ? items : [{ text: ' ', reading: ' ', kana: false }];
    this.style = opt.style ?? 'kunrei';
    this.learned = { ...(opt.learned ?? {}) };
    this.m = this.make(0);
  }

  private make(i: number): Matcher {
    const it = this.items[i % this.items.length];
    return new Matcher(it.reading, { style: this.style, learned: this.learned, caseSensitive: !it.kana });
  }

  get item(): Item {
    return this.items[this.line % this.items.length];
  }

  /** 次の行（プレビュー用） */
  get nextItem(): Item | null {
    const n = this.line + 1;
    if ('count' in this.course.limit && n >= Math.min(this.course.limit.count, this.items.length)) return null;
    return this.items[n % this.items.length];
  }

  get totalLines(): number | null {
    return 'count' in this.course.limit ? Math.min(this.course.limit.count, this.items.length) : null;
  }

  get limitMs(): number | null {
    return 'sec' in this.course.limit ? this.course.limit.sec * 1000 : null;
  }

  get started(): boolean {
    return this.startAt !== null;
  }

  get finished(): boolean {
    return this.endAt !== null;
  }

  elapsed(now: number): number {
    if (this.startAt === null) return 0;
    const end = this.endAt ?? now;
    const e = Math.max(0, end - this.startAt);
    return this.limitMs !== null ? Math.min(e, this.limitMs) : e;
  }

  /** 残り時間（時間制のみ） */
  remaining(now: number): number | null {
    return this.limitMs === null ? null : Math.max(0, this.limitMs - this.elapsed(now));
  }

  /** 時間切れを確かめる（タイマーから呼ぶ）。終わったら true */
  tick(now: number): boolean {
    if (this.finished || this.startAt === null || this.limitMs === null) return this.finished;
    if (now - this.startAt >= this.limitMs) this.endAt = this.startAt + this.limitMs;
    return this.finished;
  }

  /** 1 打。key は KeyboardEvent.key（1 文字） */
  key(key: string, now: number): Outcome {
    if (this.finished || key.length !== 1) return 'ignored';
    if (this.tick(now)) return 'ignored';
    if (this.startAt === null) {
      this.startAt = now;
      // 最初のスペースは「開始」の合図（お題がスペースで始まるとき以外）
      if (key === ' ' && this.m.nextKey() !== ' ') return 'ignored';
    }
    const expected = this.m.nextKey();
    const r = this.m.input(key);
    if (r === 'miss') {
      this.miss++;
      this.lineMiss++;
      this.lastMiss = true;
      const id = keyId(expected || key);
      (this.keyStats[id] ??= [0, 0])[1]++;
      return 'miss';
    }
    this.correct++;
    this.lastMiss = false;
    (this.keyStats[keyId(key)] ??= [0, 0])[0]++;
    if (r === 'done') {
      Object.assign(this.learned, this.m.learnedFromTyped());
      this.linesDone++;
      this.line++;
      this.lineMiss = 0;
      const total = this.totalLines;
      if (total !== null && this.linesDone >= total) {
        this.endAt = now;
        return 'finish';
      }
      this.m = this.make(this.line);
      return 'line';
    }
    return 'ok';
  }

  /** 途中でやめる */
  stop(now: number) {
    if (!this.finished) this.endAt = this.startAt === null ? now : now;
  }

  /** いまの行を飛ばす（打てない文字があったとき用） */
  skip() {
    this.line++;
    this.lineMiss = 0;
    this.m = this.make(this.line);
  }

  result(now: number): SessionResult {
    const ms = this.elapsed(now);
    const k = kpm(this.correct, ms);
    const acc = accuracy(this.correct, this.miss);
    const missKeys = Object.entries(this.keyStats)
      .filter(([, [, m]]) => m > 0)
      .map(([key, [, n]]) => ({ key, n }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 5);
    return {
      at: this.endAt ?? now,
      mode: this.course.mode,
      course: this.course.id,
      label: this.course.label,
      ms,
      correct: this.correct,
      miss: this.miss,
      kpm: k,
      wpm: wpm(this.correct, ms),
      acc,
      score: score(k, acc),
      lines: this.linesDone,
      keyStats: this.keyStats,
      learned: this.learned,
      missKeys,
    };
  }
}
