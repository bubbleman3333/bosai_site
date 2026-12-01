import { ALL_SOURCES } from '../config/rules'
import { formatDateJa } from '../lib/text'
import { HUB_DIR, OTHER_TOOLS, normalizeAppsRoot } from '../config/otherTools'

/** 全ツールの入口（Dougubako）と関連ツールの置き場所（ビルド時の VITE_APPS_ROOT、既定 /bosai_site/） */
const APPS_ROOT = normalizeAppsRoot(import.meta.env.VITE_APPS_ROOT)

export function Footer() {
  return (
    <footer className="site-footer no-print">
      <div className="container">
        <p className="disclaimer">
          このツールは参考情報を提供するもので、税務・法律上の助言ではありません。最終的な判断は税理士・弁護士や所管官庁に確認してください。入力内容はこの端末の中だけで処理し、外部に送信しません。
        </p>
        <details className="footer-sources" open>
          <summary>各規定の出典と最終確認日</summary>
          <dl>
            {ALL_SOURCES.map(({ topic, meta }) => (
              <div key={topic} className="footer-sources__row">
                <dt>
                  {topic}
                  <span className="muted">（確認日 {formatDateJa(meta.checkedOn)}）</span>
                  {!meta.verified && <span className="badge badge--warning">未確認</span>}
                </dt>
                <dd>
                  {meta.sources.map((s, i) => (
                    <span key={s.url}>
                      {i > 0 && ' / '}
                      <a href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.label}
                      </a>
                      {s.unread && <span className="muted">（未読）</span>}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </details>
        <nav className="footer-links footer-other" aria-label="ほかの無料ツール（フッター）">
          <span className="footer-other__h">ほかの無料ツール</span>
          <a href={`${APPS_ROOT}${HUB_DIR}`}>すべての無料ツール（Dougubako）</a>
          {OTHER_TOOLS.map((t) => (
            <a key={t.id} href={`${APPS_ROOT}${t.id}/`}>
              {t.label}
            </a>
          ))}
        </nav>
        <nav className="footer-links" aria-label="規約など">
          <a href="#/about">このツールについて</a>
          <a href="#/legal/terms">利用規約</a>
          <a href="#/legal/privacy">プライバシーポリシー</a>
          <a href="#/legal/tokushoho">特定商取引法に基づく表記</a>
        </nav>
        <p className="muted small">フリーランス取引書類キット（試作版）</p>
      </div>
    </footer>
  )
}
