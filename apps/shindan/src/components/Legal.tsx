import { useEffect } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { LegalPage } from '../lib/route';
import { LEGAL_DATE, LEGAL_PAGES } from '../data/legal';
import { hasPlaceholders, SITE, SITE_NAME } from '../data/site';
import { track } from '../lib/analytics';
import { Link } from './Link';
import { useQuiz } from './QuizContext';

function Contact() {
  const c = SITE.contactUrl;
  if (/^(https?:|mailto:)/.test(c)) {
    return (
      <a href={c} rel="noopener" target={c.startsWith('http') ? '_blank' : undefined}>
        {c.replace(/^mailto:/, '').replace(/\?.*$/, '')}
      </a>
    );
  }
  return <>{c}</>;
}

/** 外部送信の一覧（環境変数で有効になっているサービスだけ行が出る） */
export function externalServices() {
  const rows: { name: string; to: string; info: string; purpose: string }[] = [];
  rows.push({ name: 'GoatCounter', to: 'GoatCounter（Arp242）', info: '表示したページの URL、参照元、画面の大きさ、ブラウザの種類・言語（Cookie は使わず、診断の回答は送らない）', purpose: 'ページごとの閲覧数の把握とサイトの改善' });
  if (SITE.gaId) rows.push({ name: 'Google アナリティクス 4', to: 'Google LLC', info: '閲覧したページ、操作したイベント（診断の開始・完了、シェアボタンの押下など）、端末・ブラウザの情報、Cookie 等の識別子', purpose: 'アクセス状況の分析とサイトの改善' });
  if (SITE.plausibleDomain) rows.push({ name: 'Plausible Analytics', to: 'Plausible Insights OÜ', info: '閲覧したページ、操作したイベント、参照元、端末・ブラウザの種類（Cookie は使わない）', purpose: 'アクセス状況の分析とサイトの改善' });
  if (SITE.adsenseClient) rows.push({ name: 'Google AdSense', to: 'Google LLC および第三者配信事業者', info: '閲覧したページ、Cookie 等の識別子、端末・ブラウザの情報', purpose: '広告の配信と効果の測定' });
  if (SITE.amazonTag) rows.push({ name: 'Amazon アソシエイト', to: 'アマゾンジャパン合同会社', info: 'リンクをクリックしたときの参照元（当サイトの紹介であること）', purpose: '紹介料の計算' });
  if (SITE.rakutenAffId) rows.push({ name: '楽天アフィリエイト', to: '楽天グループ株式会社', info: 'リンクをクリックしたときの参照元', purpose: '紹介料の計算' });
  return rows;
}

function Shell({ page, children }: { page: LegalPage; children: ComponentChildren }) {
  const { base } = useQuiz();
  useEffect(() => track('view_legal', { page }), [page]);
  return (
    <div class="wrap legal">
      {hasPlaceholders() && (
        <p class="legal-draft" role="note" data-testid="legal-draft">
          このページは雛形です。公開前に運営者が内容を確認してください。
        </p>
      )}
      <section class="panel">
        <h1>{LEGAL_PAGES[page].title}</h1>
        {children}
      </section>
      <nav class="legal-nav" aria-label="サイト情報">
        <Link href={`${base}about/`}>運営者情報</Link>
        <Link href={`${base}terms/`}>利用規約</Link>
        <Link href={`${base}privacy/`}>プライバシーポリシー</Link>
        <Link href={base}>トップへ戻る</Link>
      </nav>
    </div>
  );
}

function Terms() {
  return (
    <Shell page="terms">
      <p>この利用規約（以下「本規約」）は、{SITE.operatorName}（以下「運営者」）が提供する「{SITE_NAME}」（以下「本サービス」）の利用条件を定めるものです。利用者は、本サービスを利用することで本規約に同意したものとみなします。</p>
      <h2>第 1 条（サービスの内容）</h2>
      <p>本サービスは、質問への回答から推し活の傾向をいきものに例えて表示する娯楽目的のコンテンツです。性格・適性・能力などを判定・診断するものではなく、医療・心理の検査とも関係ありません。</p>
      <h2>第 2 条（禁止事項）</h2>
      <ul>
        <li>法令または公序良俗に反する行為</li>
        <li>本サービスのサーバーやネットワークに過度な負荷をかける行為、運営を妨げる行為</li>
        <li>本サービスの内容を改ざんし、運営者が作成したものと誤認させる行為</li>
        <li>他者を誹謗中傷する目的で診断結果を利用する行為</li>
        <li>その他、運営者が不適切と判断する行為</li>
      </ul>
      <h2>第 3 条（知的財産）</h2>
      <p>本サービスの文章・デザイン・プログラム等の権利は、運営者または正当な権利者に帰属します。いきものの絵には Twemoji（CC-BY 4.0）を使用しています。</p>
      <p>診断結果の画面や結果カード画像は、個人の SNS 投稿・プロフィール等に自由に使えます。商用利用、本サービスの文章・画像をまとめた再配布、他のサービスへの転載はできません。</p>
      <h2>第 4 条（免責）</h2>
      <p>運営者は、本サービスの内容の正確性・有用性を保証しません。本サービスの利用により生じた損害について、運営者の故意または重大な過失による場合を除き、責任を負いません。本サービスは予告なく変更・停止・終了することがあります。</p>
      <h2>第 5 条（広告・アフィリエイト）</h2>
      <p>本サービスには広告およびアフィリエイトリンク（商品紹介のリンク）がふくまれる場合があります。これらは「広告」「PR」の表示で本文と区別しています。リンク先での購入・契約は、利用者とリンク先の事業者との間で行われます。</p>
      <h2>第 6 条（規約の変更）</h2>
      <p>運営者は、必要に応じて本規約を変更できます。変更後の規約は、本ページに掲載した時点から効力を生じます。</p>
      <h2>第 7 条（準拠法・管轄）</h2>
      <p>本規約は日本法に準拠します。本サービスに関して紛争が生じた場合は、運営者の所在地を管轄する裁判所を第一審の専属的合意管轄裁判所とします。</p>
      <p class="legal-date">制定日: {LEGAL_DATE}</p>
    </Shell>
  );
}

function Privacy() {
  const services = externalServices();
  return (
    <Shell page="privacy">
      <p>{SITE.operatorName}（以下「運営者」）は、「{SITE_NAME}」（以下「本サービス」）における利用者の情報の取り扱いを次のとおり定めます。</p>
      <h2>1. 取得する情報</h2>
      <p>本サービスは、氏名・メールアドレス・電話番号など、利用者個人を特定する情報を取得しません。診断の回答と結果は、利用者の端末（ブラウザ）の中にだけ保存され、運営者のサーバーには送信されません。</p>
      <h2>2. 端末に保存する情報</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">キー</th><th scope="col">保存先</th><th scope="col">用途</th></tr>
          </thead>
          <tbody>
            <tr><td><code>shindan:last</code></td><td>sessionStorage</td><td>直前の診断結果（結果画面の表示）</td></tr>
            <tr><td><code>shindan:with</code></td><td>sessionStorage</td><td>相性診断のおさそい元のタイプ</td></tr>
            <tr><td><code>shindan:history</code></td><td>localStorage</td><td>これまでの結果（最大 20 件）</td></tr>
            <tr><td><code>shindan:cardTheme</code></td><td>localStorage</td><td>結果カードのデザインの選択</td></tr>
            <tr><td><code>shindan:premium</code></td><td>localStorage</td><td>有料レポートの事前登録ボタンを押したかどうか</td></tr>
          </tbody>
        </table>
      </div>
      <p>これらはブラウザの設定（サイトデータの削除）や、結果画面の「履歴を消す」ボタンでいつでも削除できます。</p>
      <h2>3. アクセス解析</h2>
      <p>本サービスは、ページごとの閲覧数を知るためにアクセス解析ツール GoatCounter を使っています（Cookie は使わず、診断の回答は送りません）。このほか、利用状況を把握してサービスを改善するために、別のアクセス解析ツールを使う場合があります。Google アナリティクスを使う場合、Google が Cookie 等を使って閲覧情報を収集します。収集を止めたい場合は、Google が提供する「Google アナリティクス オプトアウト アドオン」をご利用ください。</p>
      <h2>4. 広告配信</h2>
      <p>本サービスは、第三者配信の広告サービス（Google AdSense など）を使う場合があります。Google などの第三者配信事業者は、Cookie を使って、利用者が本サービスや他のサイトに過去にアクセスした情報にもとづく広告を配信します。利用者は Google の「広告設定」でパーソナライズ広告を無効にできます。</p>
      <h2>5. アフィリエイト</h2>
      <p>本サービスは、商品を紹介するアフィリエイトプログラムに参加する場合があります。</p>
      {SITE.amazonTag && <p>Amazon のアソシエイトとして、当サイトは適格販売により収入を得ています。</p>}
      <h2>6. 外部送信について</h2>
      <p>本サービスが利用者の端末から外部の事業者へ情報を送信する場合、その送信先・情報・目的は次のとおりです。</p>
      {services.length ? (
        <div class="table-wrap">
          <table data-testid="external-table">
            <thead>
              <tr><th scope="col">サービス</th><th scope="col">送信先</th><th scope="col">送信される情報</th><th scope="col">目的</th></tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.name}><td>{s.name}</td><td>{s.to}</td><td>{s.info}</td><td>{s.purpose}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p data-testid="external-none">現在、外部の事業者への情報の送信は行っていません。</p>
      )}
      <h2>7. お問い合わせ</h2>
      <p>本ポリシーに関するお問い合わせは、<Contact />までご連絡ください。</p>
      <h2>8. 改定</h2>
      <p>本ポリシーは、必要に応じて改定することがあります。改定後の内容は本ページに掲載した時点から効力を生じます。</p>
      <p class="legal-date">制定日: {LEGAL_DATE}</p>
    </Shell>
  );
}

function About() {
  return (
    <Shell page="about">
      <dl class="kv">
        <div><dt>サイト名</dt><dd>{SITE_NAME}</dd></div>
        <div><dt>運営者</dt><dd>{SITE.operatorName}</dd></div>
        <div><dt>お問い合わせ</dt><dd><Contact /></dd></div>
      </dl>
      <h2>このサイトについて</h2>
      <p>「{SITE_NAME}」は、推し活の行動を「通う・叫ぶ・掘る・積む」の 4 つの成分に分けて、その配合から 12 種のいきものに例える診断です。特定の作品やジャンルに関係なく、どんな推しを持つ人でも楽しめるように作っています。結果カードや相性診断で、推し友との会話のきっかけにしてもらえたらうれしいです。娯楽目的のコンテンツで、性格や適性を判定するものではありません。</p>
      <h2>クレジット</h2>
      <ul>
        <li>いきものイラスト: <a href="https://github.com/jdecked/twemoji" rel="noopener" target="_blank">Twemoji</a> © Twitter, Inc and other contributors（<a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener" target="_blank">CC-BY 4.0</a>）</li>
        <li>フォント: Zen Maru Gothic（SIL Open Font License 1.1）</li>
      </ul>
    </Shell>
  );
}

export function Legal({ page }: { page: LegalPage }) {
  if (page === 'terms') return <Terms />;
  if (page === 'privacy') return <Privacy />;
  return <About />;
}
