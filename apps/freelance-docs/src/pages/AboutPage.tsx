import { ALL_SOURCES } from '../config/rules'
import { PreRegister } from '../components/PreRegister'
import { SourceNote } from '../components/SourceNote'

export function AboutPage() {
  return (
    <div className="page page--narrow">
      <h1>このツールについて</h1>
      <section className="card">
        <h2>できること</h2>
        <ul className="plain">
          <li><a href="#/terms">取引条件明示書</a>: フリーランス法3条の明示事項を入力し、漏れと支払期日（60日・再委託30日）をチェックして印刷・PDF化。</li>
          <li><a href="#/invoice">適格請求書</a>: 6つの記載事項をチェックし、税率ごとの合計と消費税額（税率ごとに1回の端数処理）を自動計算。</li>
          <li><a href="#/regnum">登録番号チェック</a>: 「T＋13桁」の形式と法人番号のチェックデジットを確認。</li>
          <li><a href="#/transitional">経過措置の計算機</a>: 免税事業者等からの仕入れで控除できる額の目安（80%→70%→50%→30%）。</li>
        </ul>
      </section>
      <section className="card">
        <h2>使い方</h2>
        <ol>
          <li>上のタブから書類を選び、左のフォームに入力します（スマホでは上から順に）。</li>
          <li>「チェック結果」の赤（必須漏れ）と橙（要確認）をなくします。項目名を押すと入力欄へ移動します。</li>
          <li>「印刷・PDFで保存」を押し、印刷ダイアログで「PDFに保存」を選びます。</li>
          <li>入力は自動でこの端末のブラウザに下書き保存されます。「下書きを消す」で消せます。</li>
        </ol>
      </section>
      <section className="card">
        <h2>データの扱い</h2>
        <p>入力内容はこの端末のブラウザの中だけで処理・保存し、外部に送信しません。登録番号の実在確認や国税庁への照会もしません。共用のパソコンでは使用後に「下書きを消す」を押してください。</p>
      </section>
      <section className="card">
        <h2>対象外のこと</h2>
        <ul className="plain">
          <li>中小受託取引適正化法（取適法）の明示事項、共通事項の事前明示、源泉徴収の計算。</li>
          <li>2割特例（令和8年9月30日までの日の属する課税期間で終了）や、個人事業者向けの3割特例（令和9年・10年分）の計算。概要は国税庁 No.6498 を参照してください。</li>
          <li>令和9年4月からの飲食料品の税率引下げ（未対応）。</li>
          <li>経過措置の年1億円上限の判定、会計ソフト連携、電子帳簿保存。</li>
        </ul>
      </section>
      <section className="card">
        <h2>免責</h2>
        <p>このツールは参考情報を提供するもので、税務・法律上の助言ではありません。制度の数値は下記の出典で確認した時点のものです。最終的な判断は税理士・弁護士や所管官庁に確認してください。</p>
      </section>
      <PreRegister />
      <h2>出典の詳細</h2>
      {ALL_SOURCES.map(({ topic, meta }) => (
        <SourceNote key={topic} meta={meta} title={topic} />
      ))}
    </div>
  )
}
