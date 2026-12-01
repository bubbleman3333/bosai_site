/** 設定（何を・何問・どの紙に）と、共有 URL・お気に入りへの保存の形 */
import { TOPICS, topicById, type Layout, type TopicId } from '../gen/topics.ts';
import { cleanSeed } from './rng.ts';

export type Paper = 'A4' | 'B5';
export type Orient = 'portrait' | 'landscape';

export type MasuOpts = {
  text: string;
  /** マスの一辺（mm） */
  size: number;
  /** なぞり書き（薄い字）の数 */
  traces: number;
  /** 十字の補助線 */
  guide: boolean;
  dir: 'tate' | 'yoko';
};

export type Settings = {
  topic: TopicId;
  /** 単元ごとの細かい設定 */
  opts: Record<string, Record<string, unknown>>;
  /** 単元ごとの式／筆算 */
  layout: Record<string, Layout>;
  count: number;
  seed: string;
  answers: boolean;
  nameDate: boolean;
  paper: Paper;
  orient: Orient;
  /** 空なら自動（単元とレベルの名前） */
  title: string;
  masu: MasuOpts;
};

export const COUNT_CHOICES = [5, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100];
export const MAX_COUNT = 200;

export function defaultOpts(): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const t of TOPICS) if (t.levels[0]) out[t.id] = structuredClone(t.levels[0].opts);
  return out;
}

export function defaultLayout(): Record<string, Layout> {
  const out: Record<string, Layout> = {};
  for (const t of TOPICS) if (t.hissan) out[t.id] = t.hissanDefault ? 'hissan' : 'expr';
  return out;
}

export const DEFAULT_MASU: MasuOpts = { text: 'あいうえお', size: 18, traces: 3, guide: true, dir: 'tate' };

export function defaultSettings(seed = 'a2b3c4'): Settings {
  return {
    topic: 'add',
    opts: defaultOpts(),
    layout: defaultLayout(),
    count: 20,
    seed,
    answers: true,
    nameDate: true,
    paper: 'A4',
    orient: 'portrait',
    title: '',
    masu: { ...DEFAULT_MASU },
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 外から来た値（保存・共有 URL）を安全な形にそろえる。知らない値は既定に戻す */
export function sanitize(raw: unknown, seedFallback = 'a2b3c4'): Settings {
  const d = defaultSettings(seedFallback);
  if (!isObj(raw)) return d;
  const s = { ...d };
  if (typeof raw.topic === 'string' && TOPICS.some((t) => t.id === raw.topic)) s.topic = raw.topic as TopicId;
  if (isObj(raw.opts)) {
    for (const t of TOPICS) {
      const o = raw.opts[t.id];
      if (!isObj(o) || !d.opts[t.id]) continue;
      const base = d.opts[t.id];
      const merged: Record<string, unknown> = { ...base };
      for (const k of Object.keys(base)) {
        const v = o[k];
        const bv = base[k];
        if (Array.isArray(bv)) {
          if (Array.isArray(v)) {
            const allowed = t.controls.find((c) => c.key === k);
            const ok = allowed && 'options' in allowed ? allowed.options.map((x) => String(x[0])) : null;
            merged[k] = v.filter((x) => (typeof x === 'string' || typeof x === 'number') && (!ok || ok.includes(String(x)))).slice(0, 20);
          }
        } else if (typeof v === typeof bv || (typeof bv === 'number' && typeof v === 'string') || (typeof bv === 'string' && typeof v === 'number')) {
          const c = t.controls.find((x) => x.key === k);
          if (c && 'options' in c && !c.options.some((x) => String(x[0]) === String(v))) continue;
          merged[k] = typeof bv === 'number' ? Number(v) : typeof bv === 'string' ? String(v) : v;
        }
      }
      s.opts = { ...s.opts, [t.id]: merged };
    }
  }
  if (isObj(raw.layout)) {
    const l = { ...d.layout };
    for (const k of Object.keys(l)) if (raw.layout[k] === 'expr' || raw.layout[k] === 'hissan') l[k] = raw.layout[k] as Layout;
    s.layout = l;
  }
  const c = Number(raw.count);
  if (Number.isFinite(c)) s.count = Math.max(1, Math.min(MAX_COUNT, Math.round(c)));
  if (typeof raw.seed === 'string' && cleanSeed(raw.seed)) s.seed = cleanSeed(raw.seed);
  if (typeof raw.answers === 'boolean') s.answers = raw.answers;
  if (typeof raw.nameDate === 'boolean') s.nameDate = raw.nameDate;
  if (raw.paper === 'A4' || raw.paper === 'B5') s.paper = raw.paper;
  if (raw.orient === 'portrait' || raw.orient === 'landscape') s.orient = raw.orient;
  if (typeof raw.title === 'string') s.title = raw.title.slice(0, 40);
  if (isObj(raw.masu)) {
    const m = raw.masu;
    s.masu = {
      text: typeof m.text === 'string' ? m.text.slice(0, 200) : d.masu.text,
      size: [12, 15, 18, 20, 25, 30].includes(Number(m.size)) ? Number(m.size) : d.masu.size,
      traces: Math.max(0, Math.min(8, Math.round(Number(m.traces)) || 0)),
      guide: typeof m.guide === 'boolean' ? m.guide : d.masu.guide,
      dir: m.dir === 'yoko' ? 'yoko' : 'tate',
    };
  }
  return s;
}

/** 共有 URL（#s=...）。サーバーには届かない「#」より後ろに入れる */
export function encodeShare(s: Settings): string {
  const json = JSON.stringify({ ...s, opts: { [s.topic]: s.opts[s.topic] }, layout: { [s.topic]: s.layout[s.topic] } });
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShare(code: string): Settings | null {
  try {
    const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    return sanitize(JSON.parse(json));
  } catch {
    return null;
  }
}

/** プリントの題名（自動） */
export function autoTitle(s: Settings, levelName?: string): string {
  const t = topicById(s.topic);
  if (s.topic === 'masu') return 'かきかたれんしゅう';
  const lay = t.hissan && s.layout[s.topic] === 'hissan' ? '（ひっ算）' : '';
  return levelName ? `${t.name}　${levelName}${lay}` : `${t.name}${lay}`;
}
