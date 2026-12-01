/**
 * コース（何を、どれだけ打つか）と、お題の並びを作る。
 */
import { BUSINESS, DAILY, EN_SENTENCES, EN_WORDS, KEIGO, KIGOU, KODOMO, KOTOWAZA, ROWS, SHUKATSU, TENKEY, type Phrase } from '../data/phrases.ts';
import type { Mode } from './stats.ts';

/** 1 行のお題。kana: true ならよみをローマ字で打つ。false なら文字そのまま（大文字小文字を区別） */
export type Item = { text: string; reading: string; kana: boolean };

export type Limit = { sec: number } | { count: number };

export type Course = {
  id: string;
  mode: Mode;
  label: string;
  /** 選ぶ画面の短い説明 */
  desc: string;
  limit: Limit;
  /** 画面のキーボード（tenkey はテンキーも出す） */
  keyboard: 'main' | 'tenkey';
};

export type Rng = () => number;

export function shuffle<T>(xs: T[], rng: Rng = Math.random): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const jp = (p: Phrase): Item => ({ text: p.t, reading: p.r ?? p.t, kana: true });
const raw = (s: string): Item => ({ text: s, reading: s, kana: false });

export const DURATIONS = [60, 180, 300] as const;
export type Lang = 'ja' | 'en';

export function testCourse(sec: number, lang: Lang): Course {
  const min = sec / 60;
  return {
    id: `test-${sec}-${lang}`,
    mode: 'test',
    label: `${min} 分測定（${lang === 'ja' ? '日本語' : '英語'}）`,
    desc: '時間内にどれだけ正確に速く打てるか',
    limit: { sec },
    keyboard: 'main',
  };
}

export const PRACTICE: Course[] = [
  { id: 'home', mode: 'practice', label: 'ホームポジション', desc: 'A S D F ／ J K L ; の 8 本の指から', limit: { count: 10 }, keyboard: 'main' },
  { id: 'home-all', mode: 'practice', label: '中段ぜんぶ', desc: 'G と H も入れて中段を往復', limit: { count: 10 }, keyboard: 'main' },
  { id: 'top', mode: 'practice', label: '上の段', desc: 'Q W E R T Y U I O P', limit: { count: 10 }, keyboard: 'main' },
  { id: 'bottom', mode: 'practice', label: '下の段', desc: 'Z X C V B N M , . /', limit: { count: 10 }, keyboard: 'main' },
  { id: 'number', mode: 'practice', label: '数字の段', desc: '1〜0 を上の段から', limit: { count: 10 }, keyboard: 'main' },
  { id: 'left', mode: 'practice', label: '左手だけ', desc: '左手のキーを集中して', limit: { count: 10 }, keyboard: 'main' },
  { id: 'right', mode: 'practice', label: '右手だけ', desc: '右手のキーを集中して', limit: { count: 10 }, keyboard: 'main' },
  { id: 'weak', mode: 'practice', label: '苦手キー集中', desc: 'ミスの多いキーを多めに', limit: { count: 10 }, keyboard: 'main' },
];

export const TEXTS: Course[] = [
  { id: 'kotowaza', mode: 'text', label: 'ことわざ', desc: '昔から伝わる短い言い回し', limit: { count: 10 }, keyboard: 'main' },
  { id: 'daily', mode: 'text', label: '日常の短文', desc: 'ふだんの暮らしの短い文', limit: { count: 10 }, keyboard: 'main' },
  { id: 'business', mode: 'text', label: 'ビジネスメール', desc: 'メールでよく使う言い回し', limit: { count: 8 }, keyboard: 'main' },
  { id: 'keigo', mode: 'text', label: '敬語', desc: '尊敬語・謙譲語・丁寧語', limit: { count: 10 }, keyboard: 'main' },
  { id: 'shukatsu', mode: 'text', label: '就活', desc: 'エントリーシートや面接の文', limit: { count: 8 }, keyboard: 'main' },
  { id: 'kodomo', mode: 'text', label: '子ども向け', desc: 'ひらがなの短いことば', limit: { count: 12 }, keyboard: 'main' },
  { id: 'kigou', mode: 'text', label: 'プログラミング記号', desc: '( ) { } [ ] ; = " などを含むコード', limit: { count: 8 }, keyboard: 'main' },
  { id: 'tenkey', mode: 'text', label: '数字・テンキー', desc: '金額・日付・計算式の数字', limit: { count: 15 }, keyboard: 'tenkey' },
];

export const ENGLISH: Course[] = [
  { id: 'en-words', mode: 'english', label: '英単語', desc: 'よく使う英単語を 3 つずつ', limit: { count: 10 }, keyboard: 'main' },
  { id: 'en-sentences', mode: 'english', label: '英語の短い文', desc: '大文字・句読点も正しく', limit: { count: 8 }, keyboard: 'main' },
];

export const CUSTOM: Course = { id: 'custom', mode: 'custom', label: '自分の文章', desc: '貼り付けた文章で練習', limit: { count: 999 }, keyboard: 'main' };

export const ALL_COURSES: Course[] = [
  ...DURATIONS.flatMap((s) => [testCourse(s, 'ja'), testCourse(s, 'en')]),
  ...PRACTICE,
  ...TEXTS,
  ...ENGLISH,
  CUSTOM,
];

export function courseById(id: string): Course | undefined {
  return ALL_COURSES.find((c) => c.id === id);
}

/** 文字の集まりから、3〜5 文字のかたまりを 4 つ並べた 1 行を作る */
export function drillLine(chars: string, rng: Rng = Math.random, groups = 4): string {
  const pool = [...chars];
  const out: string[] = [];
  for (let g = 0; g < groups; g++) {
    const len = 3 + Math.floor(rng() * 3);
    let w = '';
    for (let i = 0; i < len; i++) w += pool[Math.floor(rng() * pool.length)];
    out.push(w);
  }
  return out.join(' ');
}

/** ホームポジションの最初は、左右の人さし指から外へ広げる */
const HOME_STEPS = ['fj', 'fjdk', 'fjdksl', 'fjdksla;'];

/** コースのお題を作る。weak は苦手キー（多い順）、custom は自分の文章 */
export function buildItems(course: Course, opt: { rng?: Rng; weak?: string[]; custom?: Item[] } = {}): Item[] {
  const rng = opt.rng ?? Math.random;
  const take = <T>(xs: T[], n: number) => {
    const out: T[] = [];
    while (out.length < n) out.push(...shuffle(xs, rng));
    return out.slice(0, n);
  };
  const n = 'count' in course.limit ? course.limit.count : 60;
  switch (course.id) {
    case 'home':
      return Array.from({ length: n }, (_, i) => raw(drillLine(HOME_STEPS[Math.min(HOME_STEPS.length - 1, Math.floor(i / 2.5))], rng)));
    case 'home-all':
      return Array.from({ length: n }, () => raw(drillLine(ROWS.home, rng)));
    case 'top':
      return Array.from({ length: n }, () => raw(drillLine(ROWS.top + 'fj', rng)));
    case 'bottom':
      return Array.from({ length: n }, () => raw(drillLine(ROWS.bottom + 'fj', rng)));
    case 'number':
      return Array.from({ length: n }, () => raw(drillLine(ROWS.number, rng)));
    case 'left':
      return Array.from({ length: n }, () => raw(drillLine(ROWS.left, rng)));
    case 'right':
      return Array.from({ length: n }, () => raw(drillLine(ROWS.right, rng)));
    case 'weak': {
      const keys = (opt.weak ?? []).filter((k) => /^[a-z0-9;,./\-]$/.test(k)).slice(0, 5);
      const base = keys.length ? keys.join('').repeat(3) + 'fj' : ROWS.home;
      return Array.from({ length: n }, () => raw(drillLine(base, rng)));
    }
    case 'kotowaza':
      return take(KOTOWAZA, n).map(jp);
    case 'daily':
      return take(DAILY, n).map(jp);
    case 'business':
      return take(BUSINESS, n).map(jp);
    case 'keigo':
      return take(KEIGO, n).map(jp);
    case 'shukatsu':
      return take(SHUKATSU, n).map(jp);
    case 'kodomo':
      return take(KODOMO, n).map(jp);
    case 'kigou':
      return take(KIGOU, n).map(raw);
    case 'tenkey':
      return take(TENKEY, n).map(raw);
    case 'en-words':
      return Array.from({ length: n }, () => raw(take(EN_WORDS, 3).join(' ')));
    case 'en-sentences':
      return take(EN_SENTENCES, n).map(raw);
    case 'custom':
      return opt.custom?.length ? opt.custom : [jp({ t: 'じぶんのぶんしょう' })];
    default:
      if (course.mode === 'test') {
        // 時間いっぱいまで足りるように多めに作る（足りなければ Session がもう一周する）
        if (course.id.endsWith('-en')) return take(EN_SENTENCES, EN_SENTENCES.length).map(raw);
        return shuffle([...DAILY, ...KOTOWAZA, ...KEIGO], rng).map(jp);
      }
      return [];
  }
}

/**
 * 自分の文章を、1 行ずつのお題にする。
 * かな・カタカナ・英数字・記号は打てる。漢字はよみがわからないので「打てない文字」として返す。
 * 「表示する文｜よみ」と縦線で区切ると、漢字の文によみをつけられる。
 */
export function parseCustom(text: string, maxLines = 50): { items: Item[]; skipped: string[] } {
  const items: Item[] = [];
  const skipped: string[] = [];
  for (const line0 of text.split(/\r?\n/)) {
    const line = line0.trim();
    if (!line) continue;
    const [shown, reading] = line.includes('｜') ? line.split('｜') : line.includes('|') && /[぀-ヿ]/.test(line) ? line.split('|') : [line, line];
    const r = (reading ?? shown).trim();
    const bad = [...r].filter((c) => /[一-鿿㐀-䶿々〆]/.test(c));
    if (bad.length) {
      skipped.push(line);
      continue;
    }
    const hasKana = /[぀-ヿ]/.test(r);
    items.push({ text: shown.trim(), reading: r, kana: hasKana });
    if (items.length >= maxLines) break;
  }
  return { items, skipped };
}
