/**
 * リピーター化の部品（純粋な関数と、localStorage の小さな読み書き）。
 * 全ツールが同じオリジン（bubbleman3333.github.io）にあるので、`dougu:v1:` のキーはツールをまたいで共有される。
 * 外部への通信はしない。この部品は各アプリに同じものを置いている（ビルドが独立しているため）。
 */

export type NextTool = { id: string; name: string; reason: string };

export type RetentionConfig = {
  /** apps/<id>/ のディレクトリ名（公開 URL の末尾） */
  id: string;
  /** 画面に出す名前（例: Mojikazoe（もじかぞえ）） */
  name: string;
  /** このツールの最新の更新日（YYYY-MM-DD）。dougubako の更新情報と同じ値にする */
  latestUpdate: string;
  /** 使い方のヒント（2 回目の訪問から 1 つずつ） */
  tips: string[];
  /** 次に使うと便利なツール（2 つまで表示） */
  next: NextTool[];
};

export type Visit = { n: number; first: string; last: number };
export type Prefs = { tipsOff?: boolean; installDismissed?: boolean };
export type Recent = { id: string; at: number };

export const KEY = {
  recent: 'dougu:v1:recent',
  updatesSeen: 'dougu:v1:updates-seen',
  visit: (id: string) => `dougu:v1:visit:${id}`,
  prefs: (id: string) => `dougu:v1:prefs:${id}`,
};

/** 同じ訪問とみなす間隔（これより短い再読み込みは数えない） */
export const SESSION_GAP_MS = 30 * 60 * 1000;
export const RECENT_MAX = 12;

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw) as unknown;
    return v === null || v === undefined ? fallback : (v as T);
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 保存できなくても画面は動かす */
  }
}

export const ymd = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** 訪問の記録を進める（30 分以内の再読み込みは同じ訪問） */
export function nextVisit(prev: unknown, now: number): Visit {
  const p = prev && typeof prev === 'object' ? (prev as Partial<Visit>) : {};
  const n = typeof p.n === 'number' && p.n >= 1 ? Math.floor(p.n) : 0;
  const last = typeof p.last === 'number' ? p.last : 0;
  const first = typeof p.first === 'string' ? p.first : ymd(now);
  if (n > 0 && now - last < SESSION_GAP_MS) return { n, first, last: now };
  return { n: n + 1, first, last: now };
}

/** 最近使ったツールの先頭に入れる（重複は先頭へ移す） */
export function pushRecent(prev: unknown, id: string, now: number, max = RECENT_MAX): Recent[] {
  const list = Array.isArray(prev) ? prev.filter((x): x is Recent => !!x && typeof x.id === 'string' && typeof x.at === 'number') : [];
  return [{ id, at: now }, ...list.filter((x) => x.id !== id)].slice(0, max);
}

/** 今回出すヒント（初回の訪問と、止めたときは出さない） */
export function pickTip(tips: string[], visit: Visit, prefs: Prefs, offset = 0): string | null {
  if (prefs.tipsOff || visit.n < 2 || tips.length === 0) return null;
  return tips[(visit.n - 2 + offset) % tips.length];
}

/** まだ見ていない更新があるか。初めての人には既読の日を今日にして、古い更新で NEW を出さない */
export function updatesState(latest: string, seen: unknown, today: string): { isNew: boolean; seen: string } {
  const s = typeof seen === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(seen) ? seen : today;
  return { isNew: latest > s, seen: s };
}

/**
 * ご意見の mailto。件名にツール名と画面のパスを入れる。
 * 入力内容や URL の ? 以降（計算の条件などが入ることがある）は入れない。
 */
export function feedbackHref(email: string, name: string, path: string): string {
  if (!email) return '';
  const screen = path.split(/[?#]/)[0] || '/';
  const subject = `【ご意見】${name}（${screen}）`;
  const body = `画面: ${screen}\n\nご意見・ご要望・不具合の内容:\n\n`;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** /bosai_site/mojikazoe/ → /bosai_site/（ツールを並べている場所） */
export function appsRootFrom(base: string): string {
  const b = base.endsWith('/') ? base : `${base}/`;
  if (b === '/' || b === './') return '/';
  return b.replace(/[^/]+\/$/, '');
}

export type InstallMode = 'installed' | 'ios' | 'android' | 'desktop';

/** インストール案内の出し分け（beforeinstallprompt が来たときは画面側でボタンを出す） */
export function installMode(ua: string, standalone: boolean): InstallMode {
  if (standalone) return 'installed';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua))) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

export const isMac = (ua: string) => /Mac OS X|Macintosh/.test(ua) && !/iPhone|iPad|iPod/.test(ua);
