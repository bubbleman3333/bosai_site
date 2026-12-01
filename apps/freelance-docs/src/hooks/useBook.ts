import { useCallback, useEffect, useState } from 'react'
import { loadItems, loadParties, loadProfile, type ItemPreset, type Party, type Profile } from '../lib/store'

/** 台帳の内容を読む（他の画面や別タブでの変更は、画面を開き直すかフォーカス時に読み直す） */
export function useBook() {
  const [profile, setProfile] = useState<Profile>(loadProfile)
  const [parties, setParties] = useState<Party[]>(loadParties)
  const [items, setItems] = useState<ItemPreset[]>(loadItems)
  const reload = useCallback(() => {
    setProfile(loadProfile())
    setParties(loadParties())
    setItems(loadItems())
  }, [])
  useEffect(() => {
    window.addEventListener('focus', reload)
    window.addEventListener('storage', reload)
    return () => {
      window.removeEventListener('focus', reload)
      window.removeEventListener('storage', reload)
    }
  }, [reload])
  return { profile, parties, items, reload }
}
