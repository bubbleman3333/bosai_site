import { SITE, orPlaceholder } from '../../config/site'
import { STORED_KEYS_DESCRIPTION } from '../../lib/store'
import { DraftBanner, Section } from './LegalCommon'

const PROVIDER_NAME = { plausible: 'Plausible Analytics', cloudflare: 'Cloudflare Web Analytics', ga4: 'Google アナリティクス 4' } as const

export function PrivacyPolicy() {
  const a = SITE.analytics
  return (
    <>
      <h1>プライバシーポリシー</h1>
      <DraftBanner />
      <p>{orPlaceholder(SITE.operator.name)}（以下「運営者」）は、「フリーランス取引書類キット」（以下「本サービス」）における利用者の情報の扱いを次のとおり定めます。</p>
      <Section title="1. 入力内容の扱い">
        <p>本サービスで入力した書類の内容・取引先・品目・入金の状態・画像は、利用者の端末のブラウザの中だけで処理・保存し、運営者のサーバーやその他の外部に送信しません。</p>
      </Section>
      <Section title="2. 端末に保存する情報">
        <p>ブラウザの localStorage に次の情報を保存します。ブラウザの設定や本サービスの「すべてのデータを消す」で削除できます。</p>
        <table className="table">
          <thead>
            <tr>
              <th>保存キー</th>
              <th>内容</th>
            </tr>
          </thead>
          <tbody>
            {STORED_KEYS_DESCRIPTION.map(([k, v]) => (
              <tr key={k}>
                <td>
                  <code>{k}</code>
                </td>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <Section title="3. アクセス解析">
        {a ? (
          <p>
            本サービスは {PROVIDER_NAME[a.provider]} を利用して、ページの閲覧状況と、特定の操作（事前登録ボタン・印刷・明示書からの請求書作成・CSV保存）の回数を計測しています。書類の入力内容は送信しません。
          </p>
        ) : (
          <p>本サービスは、ページごとの閲覧数を知るためにアクセス解析ツール GoatCounter を使っています。送られるのは表示したページの URL、参照元、画面の大きさ、ブラウザの種類などで、Cookie は使わず、書類の入力内容は送信しません。</p>
        )}
      </Section>
      <Section title="4. 事前登録フォーム">
        <p>
          {SITE.preregisterUrl
            ? '有料プランの事前登録は外部のフォームサービスで受け付けます。フォームに入力された情報の扱いは、そのフォームに記載された内容と、そのサービスの方針に従います。'
            : '有料プランの事前登録は現在受け付けていません。受付を始める際は、本ポリシーを更新します。'}
        </p>
      </Section>
      <Section title="5. お問い合わせ">
        <p>連絡先: {orPlaceholder(SITE.operator.email)}</p>
      </Section>
      <p className="muted small">制定日: {orPlaceholder('')}</p>
    </>
  )
}
