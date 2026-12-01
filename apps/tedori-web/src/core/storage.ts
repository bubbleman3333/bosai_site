/** localStorage の読み書き（使えない環境でも画面は動かす） */
export const KEYS = {
  settings: 'tedori-web:settings',
  history: 'tedori-web:history',
  batch: 'tedori-web:batch',
  form: 'tedori-web:form',
  theme: 'tedori-web:theme',
  guide: 'tedori-web:guide-done',
} as const;

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 容量不足・プライベートモードなど */
  }
}

let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
