import { PLANNED_PRICING } from '../../config/rules'
import { SITE, orPlaceholder } from '../../config/site'
import { DraftBanner } from './LegalCommon'

export function Tokushoho() {
  const op = SITE.operator
  const rows: [string, string][] = [
    ['販売事業者', orPlaceholder(op.name)],
    ['所在地', orPlaceholder(op.address)],
    ['電話番号', orPlaceholder(op.phone)],
    ['連絡先', orPlaceholder(op.email)],
    ['販売価格', `${PLANNED_PRICING.pro}。現在、有料での販売は行っていません（事前登録のみ）。`],
    ['対価以外の費用', 'インターネット接続にかかる通信料は利用者の負担です。'],
    ['支払時期・方法', '有料プランの提供開始時に定めます（現在は決済を行いません）。'],
    ['提供時期', '有料プランの提供開始時に定めます。'],
    ['申込みの撤回・解約', '有料プランの提供開始時に定めます。'],
    ['動作環境', '最新版の Chrome・Edge・Safari・Firefox（JavaScript と localStorage が有効なこと）'],
  ]
  return (
    <>
      <h1>特定商取引法に基づく表記</h1>
      <DraftBanner />
      <table className="table legal-table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="card small">
        <p>
          記載の注意（消費者庁の通達で確認）: 個人事業者の氏名は戸籍上の氏名または登記された商号を書きます。屋号やサイト名だけでは足りません。住所・電話番号は、現に活動していて確実に連絡が取れるものを書きます。一定の条件のもとで、バーチャルオフィス等の住所でもよいとされています。
        </p>
        <p>
          「請求があれば遅滞なく開示する」として氏名・住所・電話番号の記載を省略する方式があることは確認しましたが、対象となる項目の条文は未確認です。この雛形ではその方式を既定にしていません。
        </p>
      </div>
    </>
  )
}
