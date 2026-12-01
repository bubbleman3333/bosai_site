// 検索エンジン向けのタイトル・説明・トップの説明文と FAQ（ビルド時に index.html へ書き出す）。
// 画面の中身は JS で描くので、ここで「何ができるか・使い方・よくある質問」を静的な HTML として持つ。
// 事実だけを書く（46 種・6 カテゴリ・7 言語・最大 80 品・QR 最大 6 枚は README と src/data・config の値）。

/** <title>・og:title・作成画面の document.title */
export const SEO_TITLE = '多言語の貼り紙・メニューを無料作成（英語・中国語・韓国語）｜多言語掲示物メーカー';

export const SEO_DESCRIPTION =
  '「土足厳禁」「現金のみ」「写真撮影禁止」など 46 種の貼り紙を、英語・中国語（簡体字・繁体字）・韓国語・タイ語・ベトナム語で作成。アレルゲン表示つきメニューの QR コードも無料で作れます。入力内容はサーバーに送られません。';

export const FAQ: { q: string; a: string }[] = [
  {
    q: '無料で使えますか？ 登録は必要ですか？',
    a: '貼り紙・メニューの作成、QR コード、印刷はすべて無料で、会員登録もいりません。有料プランは事前登録の受付だけで、決済はありません。',
  },
  {
    q: '翻訳は機械翻訳ですか？',
    a: '翻訳 API は使わず、あらかじめ用意した定型文の訳を組み合わせています。訳文はまだネイティブスピーカーの確認前（試作版）です。とくにタイ語・ベトナム語は、掲示する前に話者に確認することをおすすめします。自由記入の文は翻訳されず、入力した言語だけが表示されます。',
  },
  {
    q: '入力した店舗情報やメニューはサーバーに送られますか？',
    a: '送られません。入力内容はお使いのブラウザ（localStorage）にだけ保存されます。メニューの QR コードは、メニューの内容を URL の中に入れる方式なので、サーバーに保存する必要がありません。',
  },
  {
    q: 'お客様はアプリを入れる必要がありますか？',
    a: 'いりません。QR コードをスマホのカメラで読み取るとブラウザでメニューが開き、日本語・英語・簡体字・繁体字・韓国語・タイ語・ベトナム語の 7 言語を切り替えて見られます。',
  },
  {
    q: 'アレルゲン表示はどの品目に対応していますか？',
    a: '令和 8 年 4 月 1 日施行の改正後の品目（特定原材料 9 品目と、特定原材料に準ずるもの 20 品目）です。外食のメニューにアレルゲン表示の法令上の義務はなく、このツールは店舗の自主的な情報提供を補助するものです。表示は店舗が入力した情報で、最終確認は店舗の責任になります。',
  },
  {
    q: 'どんな貼り紙が作れますか？',
    a: '入店・マナー、支払い、注文・営業、設備・安全、宿・温泉、小売の 6 カテゴリ・46 種です。たとえば「土足厳禁」「店内禁煙」「お支払いは現金のみです」「チップは不要です」「ラストオーダーは○時です」「湯船に入る前に体を洗ってください」「商品に手を触れないでください」など。1 枚に最大 4 つまで組み合わせられます。',
  },
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 作成画面の下に出す説明（index.html の <!--seo-about--> に入る） */
export function aboutHtml(): string {
  const faq = FAQ.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  return `<div class="seo" id="about">
  <section class="seo-block" aria-labelledby="about-what"><h2 id="about-what">飲食店・宿・お店の多言語表示を、無料でまとめて</h2>
    <p>外国人のお客様向けの<b>貼り紙</b>と、<b>アレルゲン表示つきのメニュー</b>を作るツールです。「土足厳禁」「現金のみ」「写真撮影禁止」「お通し代」など、お店でよく使う 46 種の定型文を選ぶだけで、英語・中国語（簡体字・繁体字）・韓国語を並べた貼り紙ができます。タイ語・ベトナム語も選べます。</p>
    <p>営業時間・ラストオーダー・Wi-Fi のパスワードなどは店舗情報に一度入れておけば、貼り紙に自動で入ります。Wi-Fi の接続用 QR コードも入れられます。用紙は A4・A5（縦・横）で、A4 に 2 面・4 面で並べて印刷することもできます。</p>
    <p>メニューは最大 80 品まで、料理ごとにアレルゲン（特定原材料と準ずるもの）と「豚肉」「アルコール」「肉魚不使用」などの表示を付けられます。お客様は QR コードを読むだけで、自分の言語でメニューを見られます。</p>
  </section>
  <section class="seo-block" aria-labelledby="about-howto"><h2 id="about-howto">使い方</h2>
    <ol class="howto">
      <li>「店舗情報」に店名・営業時間・Wi-Fi などを入れる</li>
      <li>「掲示物」でテンプレートを選び、言語と用紙を決めて印刷する</li>
      <li>「メニュー・アレルゲン」で料理とアレルゲンを入れ、QR コードを印刷してテーブルやレジに置く</li>
    </ol>
  </section>
  <section class="seo-block" aria-labelledby="about-faq"><h2 id="about-faq">よくある質問</h2>
    <div class="faq">${faq}</div>
  </section>
</div>`;
}

/** 構造化データ（WebApplication・FAQPage）。url は公開 URL（末尾スラッシュあり） */
export function jsonLd(url: string): object[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: '多言語掲示物メーカー',
      url,
      description: SEO_DESCRIPTION,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web ブラウザ（iOS・Android・PC）',
      inLanguage: 'ja',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];
}
