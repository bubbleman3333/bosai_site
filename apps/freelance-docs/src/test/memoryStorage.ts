/** テスト用の localStorage 偽物 */
export class MemoryStorage implements Storage {
  private m = new Map<string, string>()
  failOnSet = false
  get length() {
    return this.m.size
  }
  clear() {
    this.m.clear()
  }
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  setItem(k: string, v: string) {
    if (this.failOnSet) throw new Error('QuotaExceededError')
    this.m.set(k, String(v))
  }
}

export function installMemoryStorage(): MemoryStorage {
  const s = new MemoryStorage()
  Object.defineProperty(globalThis, 'localStorage', { value: s, configurable: true, writable: true })
  return s
}
