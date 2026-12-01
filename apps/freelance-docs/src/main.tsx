import './zodConfig'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './retention/index.ts'
import App from './App.tsx'
import { runMigrations } from './lib/migrate'

// 旧版の保存データ（履歴・請求書の下書き）を書類一覧へ移す。元のデータは消さない
runMigrations()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
