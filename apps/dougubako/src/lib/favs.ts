/** お気に入り（ツールの id の並び）。端末のブラウザ（localStorage）にだけ保存する */
import { TOOLS } from '../data/tools.ts';

export const FAV_KEY = 'dougubako:v1:favs';

/** 保存値を読み取る。壊れた値・知らない id・重複は捨てる */
export function parseFavs(raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? '[]');
    if (!Array.isArray(v)) return [];
    const known = new Set(TOOLS.map((t) => t.id));
    return [...new Set(v.filter((x): x is string => typeof x === 'string' && known.has(x)))];
  } catch {
    return [];
  }
}

export function toggled(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

type Listener = () => void;

function createStore() {
  let cache: string[] | null = null;
  const listeners = new Set<Listener>();
  const read = () => {
    if (cache) return cache;
    try {
      cache = parseFavs(localStorage.getItem(FAV_KEY));
    } catch {
      cache = [];
    }
    return cache;
  };
  const write = (v: string[]) => {
    cache = v;
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(v));
    } catch {
      /* 保存できない環境（プライベートモードなど）では、このページを開いている間だけ覚える */
    }
    listeners.forEach((l) => l());
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== FAV_KEY) return;
      cache = null;
      listeners.forEach((l) => l());
    });
  }
  return {
    get: read,
    toggle: (id: string) => write(toggled(read(), id)),
    remove: (id: string) => write(read().filter((x) => x !== id)),
    subscribe: (l: Listener) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export const favs = createStore();
