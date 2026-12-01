/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Tatan';
export const APP_NAME_JA = 'たたん';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/tatan/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Tatan';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type Tab = 'test' | 'practice' | 'text' | 'english' | 'custom' | 'growth';

export type Page = {
  id: string;
  path: string;
  /** パンくず・関連リンクでの名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初に開くタブとコース */
  tab: Tab;
  course?: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const COMMON_FAQ: Faq[] = [
  { q: '無料で使えますか？ 登録は必要ですか？', a: '無料で使えます。会員登録・ログイン・アプリのインストールは不要で、パソコンのブラウザで開くだけで練習できます。' },
  {
    q: '入力した文字や記録はどこかに送信されますか？',
    a: '送信されません。打った文字の判定・速さの計算はすべてお使いの端末の中で行い、記録（履歴・苦手キー・連続日数・バッジ）は端末のブラウザ（localStorage）にだけ保存します。',
  },
  {
    q: 'スマホでも使えますか？',
    a: 'タイピング練習はキーボードで打つため、パソコンでの利用をおすすめします。スマホで開いたときは、ページの URL をパソコンに送ったりブックマークしたりする案内が出ます。タブレットに Bluetooth キーボードをつないでも練習できます。',
  },
  { q: '日本語入力（IME）はオフにしますか？', a: 'はい。半角英数の状態で打ってください。日本語入力がオンのまま打つと「日本語入力をオフにしてください」と案内が出ます。Windows は「半角/全角」キー、Mac は「英数」キーで切り替えられます。' },
];

const ROMAJI_FAQ: Faq = {
  q: '「し」は si と shi のどちらで打てばいいですか？',
  a: 'どちらでも正解です。し = si / shi / ci、ち = ti / chi、つ = tu / tsu、ふ = hu / fu、じ = zi / ji、ん = nn / n\' / xn（次が子音なら n 1 つ）、っ = 次の子音を重ねる か xtu / ltu など、一般的な打ち方をすべて受け付けます。画面のローマ字ガイドは、あなたが打った打ち方に自動で合わせます。',
};

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  tab: 'test',
  title: 'タイピング練習（無料）｜ローマ字入力・速度測定・ブラインドタッチ｜Tatan',
  description:
    '無料・登録なしのタイピング練習。ローマ字入力の判定（si/shi、nn など複数の打ち方に対応）、1・3・5 分の速度測定（KPM・WPM・正確さ）、ホームポジション、ことわざ・ビジネス文・英語・記号・テンキー。記録のグラフ、苦手キーのヒートマップ、段位と連続日数で上達が見えます。',
  h1: 'タイピング練習、きょうも「たたん」と。',
  lead: 'ローマ字入力も英語も、1 分の測定からホームポジションの基礎まで。打つたびに上達が記録に残ります。',
  sections: [
    {
      h: '測る・練習する・続ける、がひとつに',
      body: [
        'Tatan（たたん）は、パソコンのキーボードで日本語と英語のタイピングを練習できる無料のサイトです。1 分・3 分・5 分の速度測定、ホームポジションや段ごとの基礎練習、ことわざ・ビジネスメール・敬語・就活・プログラミング記号・数字（テンキー）の文章、英単語と英文、自分で貼り付けた文章まで、目的に合わせて選べます。',
        '画面には、打つ文・よみ（かな）・ローマ字のガイド・次に押すキーを光らせたキーボードが出ます。キーボードはどの指で押すかを色で分けているので、指づかいも自然に身につきます。',
      ],
    },
    {
      h: '上達が見えるから続けられる',
      body: [
        '練習の記録は端末に自動で保存され、KPM（1 分あたりの打鍵数）と正確さのグラフ、ミスの多いキーのヒートマップ、10 段階の段位、連続練習日数、今日の目標、22 種類のバッジで、昨日の自分との差がわかります。苦手なキーだけを集めた練習もワンクリックです。',
      ],
    },
  ],
  steps: ['日本語入力をオフ（半角英数）にする', '上のタブで「測定」「練習」「文章」「英語」などを選ぶ', 'スタートを押し、表示された文をキーボードで打つ', '結果（KPM・WPM・正確さ・段位）を確かめ、記録で上達を見る'],
  faq: [...COMMON_FAQ, ROMAJI_FAQ, { q: 'KPM と WPM の違いは？', a: 'KPM は 1 分あたりに正しく打ったキーの数、WPM は 5 打鍵を 1 語として数えた 1 分あたりの語数です（WPM = KPM ÷ 5）。正確さは、正しい打鍵 ÷（正しい打鍵 + ミス）です。' }],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'romaji',
    path: 'romaji/',
    name: 'ローマ字入力の練習',
    tab: 'text',
    course: 'daily',
    title: 'ローマ字入力の練習（無料）｜si/shi・nn・っ も全部OK｜Tatan',
    description:
      'ローマ字入力を無料で練習。し = si/shi/ci、ん = nn/n\'、っ の重ね打ちなど、いろいろな打ち方をすべて正解にします。かな・ローマ字ガイド・次に押すキーの表示つきで、初めてでも迷いません。',
    h1: 'ローマ字入力の練習',
    lead: 'どの打ち方でも正解。ガイドはあなたの打ち方に合わせて変わります。',
    sections: [
      {
        h: 'いろいろな打ち方を、すべて正解に',
        body: [
          'ローマ字入力には同じかなを打つ方法がいくつもあります。Tatan は、し（si・shi・ci）、ち（ti・chi）、つ（tu・tsu）、ふ（hu・fu）、じゃ（zya・ja・jya）、ん（nn・n\'・xn、次が子音なら n 1 つ）、っ（次の子音を重ねる・xtu・ltu）、小さい文字（x・l）など、ふだん使う打ち方をすべて受け付けます。',
          '打ち始めた打ち方に合わせて、画面のローマ字ガイドも変わります。たとえば「し」を shi と打つ人には、次から shi と表示します。',
        ],
      },
      { h: 'つまずきやすい「ん」と「っ」', body: ['「こんにちは」の「ん」は、次が「に」なので nn と 2 回打ちます。「かんじ」の「ん」は次が子音なので n 1 つで大丈夫です。「きって」の「っ」は、次の「て」の t を重ねて kitte。迷ったら画面のガイドどおりに打てば正解です。'] },
    ],
    steps: ['日本語入力をオフにする', '「文章」タブの「日常の短文」を選んでスタート', 'かなとローマ字のガイドを見ながら打つ', '慣れたらローマ字ガイドを消して、かなだけで打つ'],
    faq: [ROMAJI_FAQ, { q: 'ローマ字ガイドを消せますか？', a: '設定の「ローマ字ガイドを表示」をオフにすると、かなだけを見て打つ練習になります。' }, ...COMMON_FAQ],
    priority: '0.9',
  },
  {
    id: 'sokutei',
    path: 'sokutei/',
    name: 'タイピング速度測定',
    tab: 'test',
    title: 'タイピング速度測定（1分・3分・5分）｜KPM・WPM・正確さ｜Tatan',
    description:
      'タイピングの速さを無料で測定。1 分・3 分・5 分から選び、KPM（1 分あたりの打鍵数）・WPM・正確さ・独自の段位を表示します。日本語と英語に対応。結果は画像で保存して X で共有できます。',
    h1: 'タイピング速度測定',
    lead: '1 分・3 分・5 分。最初のキーを押した瞬間から計ります。',
    sections: [
      { h: '測るのは「速さ」と「正確さ」', body: ['結果には、KPM（1 分あたりに正しく打ったキーの数）、WPM（5 打鍵を 1 語とした 1 分あたりの語数）、正確さ（ミスの少なさ）、スコア（KPM × 正確さ²）と、スコアから決まる 10 段階の段位が出ます。ミスが多いとスコアが下がるので、速さだけでなく正確に打つことが大切です。'] },
      { h: '前回の自分と比べる', body: ['測定のたびに記録が端末に残り、自己ベストとの差、KPM と正確さのグラフで上達がわかります。結果は画像にして保存したり、X（旧 Twitter）に貼る文面をコピーしたりできます。'] },
    ],
    steps: ['時間（1 分・3 分・5 分）と言語（日本語・英語）を選ぶ', 'スタートを押し、最初のキーを打つと計測開始', '時間いっぱい、表示される文を打つ', '結果の KPM・正確さ・段位を確かめる'],
    faq: [
      { q: '平均的なタイピングの速さは？', a: '目安として、KPM 100 前後ならキーを探しながら、200 前後ならホームポジションで安定して打てている、300 以上ならかなり速い方です。Tatan の段位では、スコア 160 から中級、250 から上級、360 から達人です。' },
      { q: '測定の時間はいつから数えますか？', a: 'スタートを押したあと、最初のキーを打った瞬間から数えます。準備ができてから打ち始めてください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'home-position',
    path: 'home-position/',
    name: 'ホームポジション・ブラインドタッチ',
    tab: 'practice',
    course: 'home',
    title: 'ホームポジション・ブラインドタッチの練習（無料）｜指の色分けつき｜Tatan',
    description:
      'ブラインドタッチ（タッチタイピング）をホームポジションから練習。F と J から始めて中段・上の段・下の段・数字の段へ。次に押すキーと使う指を色で表示するので、手元を見ずに打つ感覚が身につきます。',
    h1: 'ホームポジション・ブラインドタッチの練習',
    lead: 'F と J の小さな突起に人さし指。そこから 1 段ずつ広げます。',
    sections: [
      { h: 'ホームポジションとは', body: ['左手の人さし指を F、中指を D、薬指を S、小指を A に、右手の人さし指を J、中指を K、薬指を L、小指を ;（セミコロン）に置いた形がホームポジションです。F と J には小さな突起があり、手元を見なくても指の位置がわかります。打ったら指をこの位置に戻すのが、ブラインドタッチ（手元を見ずに打つこと）の基本です。'] },
      { h: '段ごとに少しずつ', body: ['練習の「ホームポジション」は fj → fjdk → fjdksl → fjdksla; と、人さし指から外へ広げていきます。慣れたら「中段ぜんぶ」「上の段」「下の段」「数字の段」「左手だけ」「右手だけ」へ。画面のキーボードは指ごとに色分けし、次に押すキーを光らせます。'] },
    ],
    steps: ['F と J に人さし指を置く（突起を指で確かめる）', '「練習」タブの「ホームポジション」でスタート', '画面のキーボードを見て、手元を見ずに打つ', '慣れたら上の段・下の段・数字の段へ進む'],
    faq: [
      { q: 'どのくらいでブラインドタッチができるようになりますか？', a: '人によりますが、1 日 10〜15 分の練習を 2〜3 週間続けると、手元を見ずに打てるキーが増えてきます。Tatan の連続日数と今日の目標を使うと、毎日少しずつ続けやすくなります。' },
      { q: '画面のキーボードの色は何ですか？', a: 'キーを押す指ごとの色です。同じ色のキーは同じ指で押します。次に押すキーは枠と色で強調され、文字でも「左手の人さし指で F」のように案内します。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'kodomo',
    path: 'kodomo/',
    name: '子ども向けタイピング',
    tab: 'text',
    course: 'kodomo',
    title: '子ども向けタイピング練習（無料）｜ひらがなの短いことばから｜Tatan',
    description:
      '小学生など子ども向けのタイピング練習。どうぶつ・たべもの・のりものなど、ひらがなの短いことばから始められます。ローマ字のガイドと、次に押すキー・使う指の表示つき。広告なし設定・登録なしで、家庭や学校でもすぐ使えます。',
    h1: '子ども向けタイピング練習',
    lead: 'いぬ、ねこ、りんご。ひらがなの短いことばから、ローマ字に慣れよう。',
    sections: [
      { h: 'みじかいことばから はじめよう', body: ['「子ども向け」の文章は、どうぶつ・たべもの・はな・のりもの・あいさつなど、ひらがなの短いことばです。画面には、ことば・ローマ字・つぎに おす キーと ゆびが でるので、ローマ字を ならいはじめた 子どもでも わかります。'] },
      { h: 'おうちの方・先生へ', body: ['会員登録や個人情報の入力はありません。記録はその端末のブラウザにだけ残ります。学校のパソコンでも、ブラウザで開くだけで使えます。文字の大きさは設定で 4 段階から選べます。ローマ字の打ち方は si・shi のどちらも正解にしています。'] },
    ],
    steps: ['「文章」タブの「子ども向け」をえらぶ', 'スタートをおして、でてきた ことばを うつ', 'わからないときは キーボードの ひかっている キーを みる', 'おわったら きろくで バッジを たしかめる'],
    faq: [
      { q: '何歳から使えますか？', a: 'ローマ字を学ぶ小学 3 年生ごろからがおすすめです。ローマ字ガイドと画面のキーボードを見ながら打てるので、ローマ字表を覚えていなくても練習できます。' },
      { q: '文字を大きくできますか？', a: '設定の「文字の大きさ」で、小・中・大・特大から選べます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'business',
    path: 'business/',
    name: 'ビジネス文・敬語のタイピング',
    tab: 'text',
    course: 'business',
    title: 'ビジネスメール・敬語のタイピング練習（無料）｜社会人・新人研修に｜Tatan',
    description:
      'ビジネスメールでよく使う言い回しと敬語でタイピング練習。「いつもお世話になっております」などの定型文を、読点や長音も含めて正確に打つ練習ができます。新人研修やパソコン操作の練習に。',
    h1: 'ビジネスメール・敬語のタイピング練習',
    lead: 'よく打つ文ほど、速く正確に。定型文と敬語で実務の手を慣らします。',
    sections: [
      { h: '実務でそのまま使う文で', body: ['「ビジネスメール」は、あいさつ・資料の送付・日程の相談・お礼・おわびなど、メールでよく使う言い回しのオリジナル例文です。「、」（カンマのキー）や「ー」（ハイフン）も含めて打つので、実際のメールに近い指の動きになります。'] },
      { h: '敬語の言いかえも一緒に', body: ['「敬語」は、拝見する・伺う・おっしゃる・いらっしゃる・召し上がる・承るなど、尊敬語と謙譲語の言い回しを打ちながら覚えられます。'] },
    ],
    steps: ['「文章」タブで「ビジネスメール」または「敬語」を選ぶ', 'スタートを押して打つ', '結果で正確さとミスの多いキーを確かめる', '苦手キー集中で弱いところを練習する'],
    faq: [{ q: '社内研修で使えますか？', a: '登録不要・無料で、記録は各自の端末に残るので、研修や自主練習にそのまま使えます。結果は画像で保存できます。' }, ...COMMON_FAQ],
    priority: '0.8',
  },
  {
    id: 'eigo',
    path: 'eigo/',
    name: '英語タイピング',
    tab: 'english',
    course: 'en-words',
    title: '英語タイピング練習（無料）｜英単語・英文・WPM 測定｜Tatan',
    description:
      '英語のタイピングを無料で練習。よく使う英単語と短い英文で、大文字・句読点も正確に。WPM（1 分あたりの語数）と正確さを測定できます。キーボードの JIS・US 配列の表示切り替えつき。',
    h1: '英語タイピング練習',
    lead: '英単語から短い英文へ。WPM で速さを確かめます。',
    sections: [
      { h: '英単語と英文の 2 コース', body: ['「英単語」はよく使う英単語を 3 つずつ、「英語の短い文」は日常やメールで使う短い英文（オリジナル）です。英文は大文字と小文字を区別し、Shift キーの使い方も練習できます。'] },
      { h: 'WPM で世界共通の目安', body: ['英語のタイピングでは WPM（Words Per Minute）がよく使われます。Tatan では 5 打鍵を 1 語として数える一般的な方法で計算します。測定タブで「英語」を選ぶと、1・3・5 分の英語の速度測定もできます。'] },
    ],
    steps: ['「英語」タブで英単語か英文を選ぶ', 'スタートを押して打つ（英文は大文字も正確に）', 'WPM と正確さを確かめる', '測定タブの「英語」で時間を決めて測る'],
    faq: [{ q: 'US キーボードでも使えますか？', a: '使えます。入力は押した文字で判定するので、どの配列でも正しく動きます。画面のキーボードの表示は設定で JIS（日本語）と US（英語）を切り替えられます。' }, ...COMMON_FAQ],
    priority: '0.8',
  },
  {
    id: 'kigou',
    path: 'kigou/',
    name: 'プログラミング記号のタイピング',
    tab: 'text',
    course: 'kigou',
    title: 'プログラミング記号のタイピング練習（無料）｜( ) { } [ ] ; = " など｜Tatan',
    description:
      'プログラミングでよく使う記号のタイピング練習。( ) { } [ ] ; : = " \' ` < > | & などを含むコードの 1 行を打って、Shift と記号の位置に慣れます。JIS・US 配列の表示切り替えつき。',
    h1: 'プログラミング記号のタイピング練習',
    lead: 'かっこ、セミコロン、イコール。記号を見ずに打てるとコードが速くなります。',
    sections: [
      { h: 'コードの 1 行で記号に慣れる', body: ['JavaScript・Python・SQL・HTML・シェルなどでよく見る形の短い 1 行（オリジナル）を打ちます。( ) { } [ ] < > のかっこ、; : = + - * / % の演算子、" \' ` の引用符、| & ! ? $ # @ ~ などの記号が入っています。'] },
      { h: 'JIS と US で記号の位置が違う', body: ['日本語キーボード（JIS）と英語キーボード（US）では、記号の位置が違います（例: ( は JIS では Shift + 8、US では Shift + 9）。設定でお使いの配列を選ぶと、画面のキーボードが合わせて表示されます。'] },
    ],
    steps: ['設定でキーボードの配列（JIS・US）を選ぶ', '「文章」タブの「プログラミング記号」でスタート', '記号は画面のキーボードで位置と Shift を確かめる', 'ミスの多い記号を苦手キー集中で練習する'],
    faq: [{ q: '大文字と小文字は区別されますか？', a: 'プログラミング記号と英語のコースでは区別します。日本語（かな）のコースでは区別しません。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'tenkey',
    path: 'tenkey/',
    name: '数字・テンキーのタイピング',
    tab: 'text',
    course: 'tenkey',
    title: '数字・テンキーのタイピング練習（無料）｜金額・日付・計算式｜Tatan',
    description:
      'テンキーと数字の段の入力練習。金額（3,980）・日付（2026/12/01）・小数・計算式など、事務や経理でよく打つ数字で練習できます。テンキーの指づかい（5 に中指）も画面に表示します。',
    h1: '数字・テンキーのタイピング練習',
    lead: '5 に中指を置いて、見ずに数字を。事務・経理の入力が速くなります。',
    sections: [
      { h: 'テンキーのホームポジション', body: ['テンキーは、右手の中指を 5（小さな突起があります）に置き、人さし指で 1・4・7、中指で 2・5・8、薬指で 3・6・9、親指で 0 を押すのが基本です。画面にはテンキーも表示し、次に押すキーと指を案内します。'] },
      { h: '仕事でよく打つ数字で', body: ['金額のカンマ、日付のスラッシュ、時刻のコロン、小数点、計算式の + - * / など、実務でよく打つ形の数字を練習します。テンキーのないノートパソコンでは、キーボード上の数字の段で練習できます。'] },
    ],
    steps: ['右手の中指を 5 に置く', '「文章」タブの「数字・テンキー」でスタート', '画面のテンキーで指を確かめながら打つ', '数字の段も「練習」タブで練習する'],
    faq: [{ q: 'テンキーがないパソコンでも使えますか？', a: '使えます。キーボード上の数字の段で同じように打てます。Num Lock がオフだとテンキーで数字が打てないことがあるので、オンにしてください。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'shukatsu',
    path: 'shukatsu/',
    name: '就活のタイピング',
    tab: 'text',
    course: 'shukatsu',
    title: '就活のタイピング練習（無料）｜エントリーシート・Web テスト前に｜Tatan',
    description:
      '就活生向けのタイピング練習。自己 PR・志望動機・面接のお礼など、エントリーシートやメールでよく書く文で、速く正確に打つ練習ができます。速度測定で KPM と正確さも確認できます。',
    h1: '就活のタイピング練習',
    lead: 'エントリーシートもメールも、打つのが速いと考える時間が増えます。',
    sections: [
      { h: 'エントリーシートやメールの文で', body: ['「就活」の文章は、強み・ガクチカ・志望理由・面接のお礼など、就職活動でよく書く言い回しのオリジナル例文です。何度も書く文を速く打てるようになると、内容を考える時間に余裕ができます。'] },
      { h: '入社後にも役立つ', body: ['社会人になると、メールや資料作成でタイピングの機会が一気に増えます。ビジネスメール・敬語のコースもあわせて練習すると、新人研修の前に準備ができます。'] },
    ],
    steps: ['「文章」タブの「就活」を選ぶ', 'スタートを押して打つ', '速度測定で KPM と正確さを確かめる', 'ビジネスメール・敬語のコースにも挑戦する'],
    faq: [{ q: 'タイピングの速さは就活で見られますか？', a: '職種によってはパソコンのスキルとして入力の速さを確認されることがあります。Tatan の速度測定で、自分の KPM と正確さを把握しておくと安心です。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'kotowaza',
    path: 'kotowaza/',
    name: 'ことわざでタイピング',
    tab: 'text',
    course: 'kotowaza',
    title: 'ことわざでタイピング練習（無料）｜短い文でテンポよく｜Tatan',
    description:
      'ことわざを打ってタイピング練習。「急がば回れ」「石の上にも三年」など、昔から伝わる短い言い回しでテンポよく練習できます。漢字の文とよみ・ローマ字のガイドつき。',
    h1: 'ことわざでタイピング練習',
    lead: '短くてリズムのいい文だから、気持ちよく続けられます。',
    sections: [
      { h: '短い文をテンポよく', body: ['ことわざは短く、言葉のリズムがよいので、タイピングの練習にぴったりです。画面には漢字の文とよみ（かな）、ローマ字のガイドが出るので、意味を思い浮かべながら打てます。'] },
      { h: '続けるコツ', body: ['「継続は力なり」「千里の道も一歩から」のとおり、毎日少しずつが上達の近道です。今日の目標（分）と連続日数を記録タブで確かめながら続けましょう。'] },
    ],
    steps: ['「文章」タブの「ことわざ」を選ぶ', 'スタートを押して打つ', '結果と段位を確かめる', '連続日数を伸ばす'],
    faq: [ROMAJI_FAQ, ...COMMON_FAQ],
    priority: '0.6',
  },
  {
    id: 'nigate-key',
    path: 'nigate-key/',
    name: '苦手キーの練習',
    tab: 'practice',
    course: 'weak',
    title: '苦手キーを集中練習（無料）｜ミスの多いキーをヒートマップで｜Tatan',
    description:
      'タイピングでミスの多いキーを自動で見つけて集中練習。練習の記録からキーごとのミス率をヒートマップで表示し、苦手なキーを多めに入れた練習を作ります。',
    h1: '苦手キーの集中練習',
    lead: 'ミスの多いキーを記録から見つけて、そこだけを練習します。',
    sections: [
      { h: '苦手なキーが一目でわかる', body: ['練習するたびに、どのキーで何回ミスしたかを端末に記録します。「記録」タブのヒートマップでは、ミスの多いキーほど濃い色で表示されます。'] },
      { h: 'ミスの多いキーだけを練習', body: ['「練習」タブの「苦手キー集中」は、ミス率の高いキー（最大 5 つ）を多めに入れた練習を自動で作ります。記録がまだ少ないときは、ホームポジションの練習になります。'] },
    ],
    steps: ['測定や文章の練習を何回かする', '「記録」タブのヒートマップで苦手なキーを確かめる', '「練習」タブの「苦手キー集中」でスタート', 'もう一度測定して、ミスが減ったか確かめる'],
    faq: [{ q: '記録を消せますか？', a: '「記録」タブの「記録をすべて消す」で、履歴・苦手キー・連続日数・バッジを消せます。消す前に JSON で書き出して保存することもできます。' }, ...COMMON_FAQ],
    priority: '0.6',
  },
  {
    id: 'jibun-no-bunsho',
    path: 'jibun-no-bunsho/',
    name: '自分の文章で練習',
    tab: 'custom',
    title: '自分の文章でタイピング練習（無料）｜貼り付けるだけ｜Tatan',
    description:
      '好きな文章を貼り付けてタイピング練習。ひらがな・カタカナ・英語はそのまま、漢字の文は「表示する文｜よみ」で練習できます。文章は端末の中だけで使い、外部に送信しません。',
    h1: '自分の文章でタイピング練習',
    lead: '仕事でよく打つ文、覚えたい英文、好きな歌詞。貼り付けてすぐ練習。',
    sections: [
      { h: '貼り付けるだけで練習に', body: ['「自分の文章」タブに文章を貼り付けると、1 行ずつお題になります。ひらがな・カタカナ・英数字・記号はそのまま打てます。漢字はよみがわからないため、「今日は晴れ｜きょうははれ」のように縦線（｜）のあとによみを書いてください。よみのない漢字の行は飛ばします。'] },
      { h: '文章は外部に送りません', body: ['貼り付けた文章は端末のブラウザの中だけで使い、次に開いたときのために端末に保存します。運営者を含め、外部には送信しません。'] },
    ],
    steps: ['「自分の文章」タブを開く', '練習したい文章を貼り付ける（漢字は「文｜よみ」）', '「この文章で練習」を押して打つ', '結果を確かめ、何度でも練習する'],
    faq: [{ q: '何行まで入れられますか？', a: '1 回の練習で 50 行まで使えます。長い文章は行を分けて貼り付けてください。' }, ...COMMON_FAQ],
    priority: '0.6',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力内容はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
];

export function normalizeSiteUrl(url: string | undefined): string {
  const u = (url || DEFAULT_SITE_URL).trim();
  return u.endsWith('/') ? u : `${u}/`;
}

export function normalizeBase(base: string): string {
  if (base === './' || base === '') return '/';
  let b = base.startsWith('/') ? base : `/${base}`;
  if (!b.endsWith('/')) b += '/';
  return b;
}

export function mailtoHref(email: string, subject: string): string {
  return email ? `mailto:${email}?subject=${encodeURIComponent(subject)}` : '';
}

export function sitemapXml(siteUrl: string, lastmod: string): string {
  const all = [...ALL_PAGES.map((p) => ({ path: p.path, priority: p.priority })), ...LEGAL_PAGES];
  const urls = all.map((p) => `  <url>\n    <loc>${siteUrl}${p.path}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${p.priority}</priority>\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(siteUrl: string, noindex: boolean): string {
  return noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n`;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const jsonLd = (obj: unknown) => JSON.stringify(obj).replace(/</g, '\\u003c');

/** <head> に入れるタグ（title・description・canonical・OGP・構造化データ） */
export function headHtml(o: { siteUrl: string; path: string; title: string; description: string; noindex: boolean; page?: Page }): string {
  const url = o.siteUrl + o.path;
  const og = `${o.siteUrl}og.png`;
  const tags = [
    `<title>${esc(o.title)}</title>`,
    `<meta name="description" content="${esc(o.description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    o.noindex ? '<meta name="robots" content="noindex,nofollow">' : '<meta name="robots" content="index,follow,max-image-preview:large">',
    `<meta property="og:type" content="${o.path ? 'article' : 'website'}">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:locale" content="ja_JP">`,
    `<meta property="og:title" content="${esc(o.title)}">`,
    `<meta property="og:description" content="${esc(o.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(og)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${SITE_NAME} 無料のタイピング練習">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ];
  const p = o.page;
  if (p) {
    const ld: unknown[] = [];
    if (p.id === 'top') {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: SITE_NAME,
        url: o.siteUrl,
        description: p.description,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web ブラウザ（Windows・Mac・Chromebook）',
        inLanguage: 'ja',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
      });
    } else {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: o.siteUrl },
          { '@type': 'ListItem', position: 2, name: p.name, item: url },
        ],
      });
    }
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: `${p.id === 'top' ? 'タイピング練習' : p.name}の使い方`,
      step: p.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })),
    });
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
    for (const x of ld) tags.push(`<script type="application/ld+json">${jsonLd(x)}</script>`);
  }
  return tags.join('\n    ');
}

export function heroHtml(p: Page, base: string): string {
  const crumb =
    p.id === 'top'
      ? ''
      : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>`;
  return `${crumb}<h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p>`;
}

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'タイピング練習（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">打った文字と記録の扱い</h2>
  <p>打った文字の判定、速さ・正確さの計算は、すべてお使いの端末の中で行います。練習の記録（履歴・苦手キー・連続日数・バッジ）と貼り付けた文章は、端末のブラウザ（localStorage）にだけ保存し、運営者を含む第三者には送信しません。効果音もブラウザの中で作っています。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">目的別のタイピング練習</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(`<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`, appsRoot);
}

export function contactHtml(email: string): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  return mail ? `<a href="${esc(mail)}">${esc(email)}</a>（件名「${MAIL_SUBJECT}」）` : CONTACT_PLACEHOLDER;
}

/** ページの HTML（テンプレートのプレースホルダーを埋める） */
export function renderPage(template: string, p: Page, o: { siteUrl: string; base: string; noindex: boolean; appsRoot?: string }): string {
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tab="${p.tab}"${p.course ? ` data-course="${p.course}"` : ''}`);
}
