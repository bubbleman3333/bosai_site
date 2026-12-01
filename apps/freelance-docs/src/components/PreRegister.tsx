import { useState } from 'react'
import { PLANNED_PRICING } from '../config/rules'
import { SITE } from '../config/site'
import { track } from '../lib/analytics'

const CLICK_KEY = 'freelance-docs:prereg-clicks'
const PREREGISTER_URL = SITE.preregisterUrl

function countClick() {
  try {
    const n = Number(window.localStorage.getItem(CLICK_KEY) ?? '0') + 1
    window.localStorage.setItem(CLICK_KEY, String(n))
  } catch {
    /* 保存できない環境では数えない */
  }
}

/** 価格つきの事前登録ボタン。決済はしない・個人情報は集めない */
export function PreRegister() {
  const [open, setOpen] = useState(false)
  return (
    <section className="prereg no-print" aria-labelledby="prereg-title">
      <div className="prereg__body">
        <h2 id="prereg-title">有料プラン（準備中）</h2>
        <p>
          <strong>{PLANNED_PRICING.free}</strong>。{PLANNED_PRICING.pro}で、次の機能を予定しています。
        </p>
        <ul>
          {PLANNED_PRICING.proFeatures.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <button
          type="button"
          className="btn btn--gold"
          aria-expanded={open}
          onClick={() => {
            if (!open) {
              countClick()
              track('prereg_click')
            }
            setOpen(!open)
          }}
        >
          {PLANNED_PRICING.pro}を事前登録する
        </button>
        {open && (
          <div className="prereg__panel" role="status">
            <p>
              ありがとうございます。<strong>この操作で決済は発生しません。</strong>有料プランはまだ受付の準備中です。
            </p>
            {PREREGISTER_URL ? (
              <p>
                <a href={PREREGISTER_URL} target="_blank" rel="noopener noreferrer">
                  事前登録フォームを開く（外部サイト）
                </a>
              </p>
            ) : (
              <p>公開時に受付を開始します。</p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
