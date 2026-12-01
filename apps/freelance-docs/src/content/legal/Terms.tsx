import { SITE, orPlaceholder } from '../../config/site'
import { DraftBanner, Section } from './LegalCommon'

export function TermsOfService() {
  const op = orPlaceholder(SITE.operator.name)
  return (
    <>
      <h1>利用規約</h1>
      <DraftBanner />
      <p>この利用規約（以下「本規約」）は、{op}（以下「運営者」）が提供する「フリーランス取引書類キット」（以下「本サービス」）の利用条件を定めるものです。</p>
      <Section title="第1条（サービスの内容）">
        <p>本サービスは、取引条件明示書・請求書の作成、登録番号の形式確認、経過措置・特例の目安の計算などを、利用者の端末のブラウザ上で行うための道具です。</p>
      </Section>
      <Section title="第2条（助言ではないこと）">
        <p>本サービスが表示する情報は参考情報であり、税務・法律上の助言ではありません。具体的な判断は、税理士・弁護士または所管官庁に確認してください。</p>
      </Section>
      <Section title="第3条（無保証・免責）">
        <p>運営者は、本サービスの正確性・完全性・有用性・特定目的への適合性を保証しません。制度の数値は画面に表示した確認日時点のものです。本サービスの利用により生じた損害について、運営者の故意または重過失による場合を除き、運営者は責任を負いません。</p>
      </Section>
      <Section title="第4条（禁止事項）">
        <ul>
          <li>法令または公序良俗に違反する行為</li>
          <li>虚偽の書類を作成する目的での利用</li>
          <li>本サービスの運営を妨げる行為（過度な負荷をかける行為を含む）</li>
          <li>他人の権利を侵害する画像等の登録</li>
        </ul>
      </Section>
      <Section title="第5条（データの保存）">
        <p>入力内容・台帳・履歴は利用者の端末のブラウザ（localStorage）にのみ保存され、運営者のサーバーには送信されません。ブラウザのデータ削除や端末の故障等により失われることがあります。利用者は必要に応じてバックアップを書き出してください。</p>
      </Section>
      <Section title="第6条（規約の変更）">
        <p>運営者は、必要に応じて本規約を変更できます。変更後の規約は本ページに掲載した時点から効力を生じます。</p>
      </Section>
      <Section title="第7条（準拠法・管轄）">
        <p>本規約は日本法に準拠します。本サービスに関する紛争は、{orPlaceholder('')}地方裁判所を第一審の専属的合意管轄裁判所とします。</p>
      </Section>
      <p className="muted small">制定日: {orPlaceholder('')}</p>
    </>
  )
}
