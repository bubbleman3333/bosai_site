import { useEffect, useSyncExternalStore } from 'react'
import { loadDocs, loadSettings, saveSettings, type DocRecord, type Settings } from '../lib/store'

/**
 * 書類一覧と設定を画面間で共有する。保存したら notify() を呼ぶと、読んでいる画面が読み直す。
 * 別のタブでの変更（storage イベント）でも読み直す。
 */
const listeners = new Set<() => void>()
let cache: { docs?: DocRecord[]; settings?: Settings } = {}
export function notify() {
  cache = {}
  for (const l of listeners) l()
}
const docsSnapshot = () => (cache.docs ??= loadDocs())
const settingsSnapshot = () => (cache.settings ??= loadSettings())
function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}
if (typeof window !== 'undefined') window.addEventListener('storage', () => notify())

export function useDocs(): DocRecord[] {
  return useSyncExternalStore(subscribe, docsSnapshot)
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => boolean] {
  const s = useSyncExternalStore(subscribe, settingsSnapshot)
  const update = (patch: Partial<Settings>) => {
    const ok = saveSettings({ ...loadSettings(), ...patch })
    notify()
    return ok
  }
  return [s, update]
}

/** 表示テーマを html 要素に反映する（public/theme-init.js が初回の表示前に同じことをする） */
export function useApplyTheme(theme: Settings['theme']) {
  useEffect(() => {
    const el = document.documentElement
    if (theme === 'system') delete el.dataset.theme
    else el.dataset.theme = theme
  }, [theme])
}
