import { Notice } from '../components/Notice'
import { PageTitle } from '../components/PageTitle'
import type { Route } from '../hooks/useHashRoute'
import { useDocs } from '../hooks/useStore'
import { isBizKind } from '../lib/docKinds'
import { normalizeTerms } from '../lib/docs'
import { saveDraft } from '../lib/storage'
import { BizEditor } from './BizEditor'
import { ContractEditor } from './ContractEditor'
import { navigate } from '../hooks/useHashRoute'
import { useEffect } from 'react'

/** #/new/<種類> と #/doc/<id> の画面 */
export function DocPage({ route }: { route: Extract<Route, { name: 'new' } | { name: 'doc' }> }) {
  const docs = useDocs()
  const rec = route.name === 'doc' ? docs.find((d) => d.id === route.id) ?? null : null
  // 明示書は従来の画面（下書き）で開く
  useEffect(() => {
    if (rec?.kind === 'terms') {
      saveDraft('terms', normalizeTerms(rec.data))
      navigate('terms')
    }
  }, [rec])
  if (route.name === 'doc' && !rec) {
    return (
      <div className="page page--narrow">
        <PageTitle>書類が見つかりません</PageTitle>
        <Notice kind="error">この書類は削除されたか、別の端末・ブラウザで作られたものです。</Notice>
        <p>
          <a href="#/list">書類の一覧へ</a>
        </p>
      </div>
    )
  }
  const kind = route.name === 'new' ? route.kind : rec!.kind
  if (kind === 'contract') return <ContractEditor record={rec} />
  if (isBizKind(kind)) return <BizEditor kind={kind} record={rec} />
  return null
}
