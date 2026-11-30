import type { ReactNode } from 'react'
import { SITE } from '../../config/site'

export function DraftBanner() {
  return (
    <div className="draft-banner" role="note">
      <strong>このページは雛形です。</strong>公開前に専門家の確認が必要です。
      {SITE.operatorIncomplete && '運営者情報が未設定のため「【要記入】」と表示しています。'}
    </div>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="legal-section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}
