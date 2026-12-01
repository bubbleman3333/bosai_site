/** 下書きを localStorage に保存する。使えない環境（プライベートモード等）では黙って何もしない */
export const DRAFT_PREFIX = 'freelance-docs:draft:'

/** localStorage を取得する（テストでは globalThis.localStorage を差し替える） */
export function getLocalStorage(): Storage | undefined {
  try {
    return globalThis.localStorage ?? undefined
  } catch {
    return undefined
  }
}

export function loadDraftRaw(key: string): unknown {
  try {
    const raw = getLocalStorage()?.getItem(DRAFT_PREFIX + key)
    return raw ? JSON.parse(raw) : undefined
  } catch {
    return undefined
  }
}

/** 下書きを読み込み、足りない項目は fallback の既定値で補う */
export function loadDraft<T>(key: string, fallback: T): T {
  const v = loadDraftRaw(key)
  if (!v || typeof v !== 'object' || Array.isArray(v)) return fallback
  return { ...fallback, ...(v as object) } as T
}

export function saveDraft<T>(key: string, value: T): boolean {
  try {
    const ls = getLocalStorage()
    if (!ls) return false
    ls.setItem(DRAFT_PREFIX + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function clearDraft(key: string): void {
  try {
    getLocalStorage()?.removeItem(DRAFT_PREFIX + key)
  } catch {
    /* noop */
  }
}

export function hasDraft(key: string): boolean {
  try {
    return !!getLocalStorage()?.getItem(DRAFT_PREFIX + key)
  } catch {
    return false
  }
}
