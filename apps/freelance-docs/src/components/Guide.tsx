import { navigate } from '../hooks/useHashRoute'
import { SHORTCUT_HELP } from '../hooks/useShortcuts'
import { notify } from '../hooks/useStore'
import { installSample } from '../lib/sample'
import { Dialog } from './Dialog'

export function GuideDialog({ open, onClose }: { open: boolean; onClose: (sample: boolean) => void }) {
  return (
    <Dialog open={open} onClose={() => onClose(false)} title="はじめての方へ" id="guide">
      <ol className="guide-steps">
        <li>
          <strong>書類を選んで入力</strong>
          <span>見積書・請求書・領収書などを選び、左の欄に入力すると、右に A4 の印刷イメージが出ます。入力は自動で保存されます。</span>
        </li>
        <li>
          <strong>見積書 → 請求書 → 領収書を1クリックで</strong>
          <span>「この内容で作る」を押すと、宛先や明細を引き継いだ書類ができます。番号と支払期日は自動で入ります。</span>
        </li>
        <li>
          <strong>印刷・PDFで保存して送る</strong>
          <span>「印刷・PDFで保存」から PDF にできます。適格請求書（インボイス）の記載事項もチェックします。</span>
        </li>
        <li>
          <strong>一覧で入金を管理</strong>
          <span>未入金・入金済みを切り替え、期日が近いものはホームに出ます。月別の売上グラフや、会計ソフト向けの CSV もあります。</span>
        </li>
      </ol>
      <p className="small muted">入力した内容はこの端末のブラウザの中だけに保存し、外部には送信しません。ときどき「設定」からバックアップを書き出してください。</p>
      <div className="btn-row">
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            installSample()
            notify()
            onClose(true)
            navigate('list')
          }}
        >
          サンプルを入れて試す
        </button>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => {
            onClose(false)
            navigate('new/invoice')
          }}
        >
          請求書を作ってみる
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => onClose(false)}>
          閉じる
        </button>
      </div>
    </Dialog>
  )
}

export function ShortcutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="キーボード操作" id="keys">
      <table className="data-table">
        <tbody>
          {SHORTCUT_HELP.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">
                <kbd>{k}</kbd>
              </th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  )
}
