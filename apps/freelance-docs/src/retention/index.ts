/** main から 1 行読み込むだけで「もっと便利に」の欄と Service Worker が動く */
import { RETENTION } from './config.ts'
import { mountRetention } from './mount.ts'

// フッターは React の描画の中にあるので、React が管理しない場所（#root の外、body の末尾）に置く
mountRetention(RETENTION, {
  base: import.meta.env.BASE_URL,
  email: import.meta.env.VITE_CONTACT_EMAIL ?? '',
  before: null,
})
