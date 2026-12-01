import { track } from '../lib/analytics'

/** ブラウザの印刷ダイアログを開く（「PDFに保存」でPDF化） */
export function PrintButton({ errorCount, label = '印刷・PDFで保存' }: { errorCount: number; label?: string }) {
  return (
    <div className="print-bar no-print">
      <button type="button" className="btn btn--primary" onClick={() => {
          track('print_click')
          window.print()
        }}>
        {label}
      </button>
      {errorCount > 0 && <span className="msg msg--error">未記入の必須項目が {errorCount} 件あります</span>}
      <p className="hint">
        印刷ダイアログで送信先を「PDFに保存」にするとPDFになります。URLや日付が入る場合は「ヘッダーとフッター」をオフにしてください。
      </p>
    </div>
  )
}
