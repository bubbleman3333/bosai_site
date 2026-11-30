/** 下書きを localStorage に保存する。使えない環境（プライベートモード等）では黙って何もしない */
const PREFIX = 'freelance-docs:draft:'

export function loadDraft<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    if (!raw) return fallback
    return { ...fallback, ...JSON.parse(raw) } as T
  } catch {
    return fallback
  }
}

export function saveDraft<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function clearDraft(key: string): void {
  try {
    window.localStorage.removeItem(PREFIX + key)
  } catch {
    /* noop */
  }
}
