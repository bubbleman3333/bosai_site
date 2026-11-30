// localStorage の読み書き。プライベートモード等で使えなくても例外を外に出さない。

export function load<T>(key: string, fallback: T, validate: (v: unknown) => T | null): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const v = validate(JSON.parse(raw));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 保存できなくても動作は続ける */
  }
}

export function remove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}

export const KEYS = {
  menu: 'inbound-signs:menu:v1',
  sign: 'inbound-signs:sign:v1',
} as const;

/** 生の文字列を読む（使えない環境では null） */
export function getRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
