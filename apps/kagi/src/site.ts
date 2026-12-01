/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import type { Tool } from './lib/storage.ts';

export const APP_NAME = 'Kagi';
export const APP_NAME_JA = 'かぎ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/kagi/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Kagi';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  path: string;
  /** パンくず・関連リンクでの名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初に開くツール */
  tool: Tool;
  /** ツールへの指定（例: preset=wifi） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const FAQ_SEND: Faq = {
  q: '入力したパスワードや作ったパスワードは、どこかに送信されますか？',
  a: '送信されません。生成・強度チェック・ハッシュの計算はすべてお使いの端末のブラウザの中で行い、外部への通信はしません（一度開けば通信を切っても動きます）。作ったパスワードは既定では保存もしません。',
};
const FAQ_RANDOM: Faq = {
  q: '乱数は安全ですか？ 偏りはありませんか？',
  a: 'ブラウザの暗号用の乱数（Web Crypto API の crypto.getRandomValues）を使っています。Math.random は使いません。文字を選ぶときは、割り算の余りで起きる偏りを「棄却法」で取り除いているので、どの文字も同じ確率で選ばれます。「各文字種を必ず含む」などの条件は、条件を満たすまで作り直す方法で満たすため、条件に合うものの中でも偏りません。',
};
const FAQ_FREE: Faq = {
  q: '無料ですか？ 登録やインストールは必要ですか？',
  a: '無料で、登録・ログイン・インストールは不要です。スマホ・タブレット・パソコンのブラウザで開くだけで使えます。ホーム画面に追加すると、アプリのように開けます。',
};
const FAQ_SAFE: Faq = {
  q: 'パスワードを安全に使うには、ほかに何をすればよいですか？',
  a: '一般的には、サービスごとに別のパスワードにする（使い回さない）、パスワード管理アプリに保存する、二段階認証（二要素認証）をオンにする、の 3 つが基本とされています。パスワードをメールやチャットで送るのも避けましょう。',
};

const COMMON_FAQ = [FAQ_SEND, FAQ_RANDOM, FAQ_FREE];

const HASH_FAQ: Faq[] = [
  { q: '入力した文字列やファイルはアップロードされますか？', a: 'されません。ハッシュはブラウザの中で計算します（SHA 系はブラウザ標準の Web Crypto API、MD5 はこのツールに組みこんだ計算）。外部への通信は 0 件です。' },
  { q: 'ハッシュ値から元の文字列に戻せますか？', a: 'ハッシュは一方向の計算なので、ハッシュ値から元に戻す方法はありません。ただし短い・よくある文字列は「候補を片っ端からハッシュして比べる」方法で見つかることがあるため、パスワードの保存には bcrypt・Argon2 などの専用の方式を使います。' },
  FAQ_FREE,
];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  tool: 'password',
  init: '',
  title: 'パスワード生成・強度チェック｜UUID・ハッシュも｜無料・送信なし｜Kagi',
  description:
    '強いパスワードを無料で生成。長さ・記号の種類・紛らわしい文字の除外・各文字種を必ず含むなどの条件を指定でき、まとめて大量に作れます。覚えやすいパスフレーズ、PIN、パスワードの強度チェック、UUID・ULID、SHA-256・MD5 などのハッシュ、HMAC、Base64 も。入力は外部に送信しません。',
  h1: '強いパスワードを、端末の中だけで。',
  lead: 'パスワード生成・覚えやすいパスフレーズ・PIN・強度チェック。開発者向けの UUID・ULID・ハッシュ・HMAC・Base64 も。外部への通信はゼロです。',
  sections: [
    {
      h: '10 の道具を、ひとつのページに',
      body: [
        'Kagi（かぎ）は、パスワードまわりの「ちょっと作りたい・確かめたい」をまとめた無料のツールです。サイトの条件に合わせたパスワード、覚えやすいパスフレーズ、暗証番号（PIN）を作り、今使っているパスワードの強さを確かめられます。',
        '開発者・情報システム担当の方向けに、UUID（v4・v7）・ULID・API キーなどのランダム文字列、SHA-1／SHA-256／SHA-384／SHA-512・MD5 のハッシュ、ファイルのチェックサムの照合、HMAC、Base64 のエンコード・デコードもそろえました。',
      ],
    },
    {
      h: '送らない・残さない、が初期設定',
      body: [
        '生成も強度チェックもハッシュの計算も、すべてお使いの端末のブラウザの中で行います。外部への通信は一切なく、一度開けばオフラインでも動きます。作ったパスワードは既定では保存せず、履歴を残したいときだけオンにできます（端末の中だけに保存）。',
        'コピーしてから 15 秒〜2 分後にクリップボードを自動で消す設定や、肩越しののぞき見を防ぐ伏せ字表示もあります。',
      ],
    },
  ],
  steps: ['上のタブで使う道具（パスワード・パスフレーズ・PIN・強度チェックなど）を選ぶ', '長さや使う文字などの条件を決める（サイトの条件の例からも選べる）', '「コピー」を押して、サイトの登録画面やパスワード管理アプリに貼りつける', '必要なら「強度チェック」で強さを確かめる'],
  faq: [
    ...COMMON_FAQ,
    FAQ_SAFE,
    { q: 'スマホでも使えますか？', a: 'スマホ・タブレット・パソコンのどれでも使えます。コピーはボタン 1 つで、キーボードの操作（Alt + N でもう一度作る など）にも対応しています。' },
  ],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'password',
    path: 'password/',
    name: 'パスワード生成',
    tool: 'password',
    init: 'preset=standard',
    title: 'パスワード生成ツール｜ランダムで強いパスワードを無料作成｜Kagi',
    description:
      'ランダムで強いパスワードを無料で生成。長さ（4〜128 文字）、英大文字・小文字・数字・記号、記号の種類、紛らわしい文字の除外、各文字種を必ず含む、先頭を英字に、などの条件を指定できます。暗号用の乱数で偏りなし。外部に送信しません。',
    h1: 'パスワード生成（ランダム・無料）',
    lead: '長さと使う文字を選ぶだけ。暗号用の乱数で、偏りのない強いパスワードを作ります。',
    sections: [
      {
        h: '条件を細かく指定できる',
        body: [
          '長さは 4〜128 文字。英大文字・英小文字・数字・記号を選び、記号は 32 種類から 1 つずつ使う・使わないを切りかえられます。「- と _ だけ」「よく使う記号」などのボタンで、サイトが受けつける記号にすぐ合わせられます。',
          '「紛らわしい文字を除く」（0 と O、1 と l と I など）、「選んだ文字の種類を必ず 1 文字以上含む」、「先頭を英字にする」、「同じ文字を続けない」、「使わない文字」の指定にも対応しています。',
        ],
      },
      {
        h: '強さは「この設定で何通り作れるか」で表示',
        body: ['結果の下には、この設定のエントロピー（何ビット分の組み合わせがあるか）と、とても弱い〜とても強いの 5 段階を表示します。一般的に、ランダムに作ったパスワードなら 60 ビット以上で「ふつう」、80 ビット以上で「とても強い」の目安です。英数字と記号の 16 文字なら約 100 ビットになります。'],
      },
    ],
    steps: ['長さ（おすすめは 16 文字以上）を決める', '使う文字の種類と記号を選ぶ', '必要な条件（紛らわしい文字を除く など）にチェック', '気に入ったものの「コピー」を押す'],
    faq: [
      { q: '何文字のパスワードにすればよいですか？', a: 'パスワード管理アプリに保存するなら 16 文字以上がおすすめです。手で入力する必要があるものでも、12 文字以上を目安にしましょう。長さを 1 文字増やすほうが、記号を増やすよりも強さが大きく上がります。' },
      FAQ_RANDOM,
      FAQ_SEND,
      FAQ_SAFE,
    ],
    priority: '0.9',
  },
  {
    id: 'password-check',
    path: 'password-check/',
    name: 'パスワード強度チェック',
    tool: 'check',
    init: '',
    title: 'パスワード強度チェック｜安全性と解読時間の目安を診断｜送信なし｜Kagi',
    description:
      'パスワードの強さを無料でチェック。エントロピー（ビット数）、総当たりで見つかるまでの時間の目安、よく使われるパスワード・キーボード配列・連続・繰り返し・日付などの弱いパターンを指摘し、改善案を出します。入力は送信も保存もしません。',
    h1: 'パスワード強度チェック（送信しない診断）',
    lead: '入れたパスワードは送信も保存もしません。弱いパターンと、見つかるまでの時間の目安がわかります。',
    sections: [
      {
        h: 'よくある弱いパターンを見つける',
        body: [
          '「password」「qwerty」のようなよく使われるパスワード（大文字や @・0 への置きかえも含む）、キーボードの並び（qwer・asdf・1qaz）、連続（abc・123・987）、繰り返し（aaa・abcabc）、日付や西暦（19900101・2024）を見つけて、どこが弱いかを示します。',
          'パターンの部分は「攻撃者が先に試す候補の数」で数え直すので、P@ssw0rd2024! のように記号が入っていても、実際の強さに近い値になります。',
        ],
      },
      {
        h: '見つかるまでの時間の目安（前提つき）',
        body: ['ネット越しのログイン画面への攻撃（回数制限あり・なし）と、流出したデータを手元で解析される場合（遅いハッシュ・速いハッシュ）の 4 つの前提で、平均でどれくらいかかるかを表示します。前提を明記した目安で、保証ではありません。'],
      },
    ],
    steps: ['調べたいパスワードを入れる（入力は送信されない）', '判定・エントロピー・見つかるまでの時間を見る', '指摘されたパターンと改善案を確かめる', '弱ければ「パスワード」タブで新しく作る'],
    faq: [
      { q: '本物のパスワードを入れても大丈夫ですか？', a: 'このページは入力を送信せず、保存もしません（通信を切っても動くことで確かめられます）。それでも心配な場合は、同じ作り方の似たパスワードで試してください。' },
      { q: 'エントロピー（ビット）とは何ですか？', a: '何通りの候補があるかを 2 の何乗かで表した値です。40 ビットなら約 1 兆通り、80 ビットなら約 120 京の 1 万倍通り。1 ビット増えると、見つけるのにかかる時間は 2 倍になります。' },
      { q: '判定が「強い」なら絶対に安全ですか？', a: 'いいえ。どんなに強いパスワードでも、使い回したり、偽サイト（フィッシング）に入力したり、流出したりすれば意味がありません。サービスごとに別のパスワードにして、二段階認証も使いましょう。' },
      FAQ_FREE,
    ],
    priority: '0.9',
  },
  {
    id: 'passphrase',
    path: 'passphrase/',
    name: 'パスフレーズ生成',
    tool: 'passphrase',
    init: 'list=english',
    title: 'パスフレーズ生成｜単語を組み合わせた長くて強いパスワード｜Kagi',
    description:
      'ランダムな単語を組み合わせたパスフレーズを無料で生成。英単語・ローマ字の日本語から選べ、単語数・区切り文字・大文字・数字や記号の追加を指定できます。暗号用の乱数で単語を選び、強さ（ビット数）も表示。外部に送信しません。',
    h1: 'パスフレーズ生成（単語を組み合わせる）',
    lead: 'ランダムに選んだ単語をつなげて、長くて覚えやすい合言葉を作ります。',
    sections: [
      {
        h: '長さで強くする、覚えやすいパスワード',
        body: [
          'パスフレーズは、ランダムに選んだ単語をいくつかつなげたパスワードです。たとえば 5 語なら 30 文字前後になり、記号だらけの短いパスワードより覚えやすく、しかも強くできます。パソコンのログインやパスワード管理アプリのマスターパスワードなど、手で入力するものに向いています。',
          '自分で単語を考えると偏るので、必ずランダムに選ぶことが大切です。Kagi は暗号用の乱数で、自作の単語リストから 1 語ずつ選びます。',
        ],
      },
      {
        h: '単語・区切り・大文字・数字を選べる',
        body: ['単語はやさしい英単語、ローマ字の日本語、または両方から。区切りはハイフン・ドット・アンダーバー・空白・なし などから選べます。「数字を必ず含む」「記号を含む」といったサイトの条件に合わせて、数字や記号を 1 つ足すこともできます。'],
      },
    ],
    steps: ['単語の数（5 語以上がおすすめ）を決める', '単語の種類と区切り文字を選ぶ', '必要なら大文字・数字・記号を足す', '「コピー」して使う'],
    faq: [
      { q: '何語つなげれば安全ですか？', a: 'このツールの単語リストでは 1 語あたり約 8.5 ビットです。5 語で約 42 ビット、6 語で約 51 ビット、8 語で約 68 ビット。大切なアカウントのマスターパスワードには 7 語以上をおすすめします。' },
      { q: '単語リストはどこから持ってきたものですか？', a: 'このツールのために、身近でやさしい言葉を選んで作った独自のリストです。リストが公開されていても、ランダムに選べば強さは単語数で決まります（強さの計算はリストが知られている前提です）。' },
      ...COMMON_FAQ.slice(0, 2),
    ],
    priority: '0.8',
  },
  {
    id: 'oboeyasui',
    path: 'oboeyasui/',
    name: '覚えやすいパスワード',
    tool: 'passphrase',
    init: 'list=romaji',
    title: '覚えやすいパスワードの作り方と生成ツール｜ローマ字の単語で｜Kagi',
    description:
      '覚えやすくて強いパスワードを無料で作成。ローマ字の日本語（sakura・tamago など）をランダムに組み合わせたパスフレーズで、長くても覚えやすく入力しやすいパスワードになります。作り方のコツと注意点も解説。外部に送信しません。',
    h1: '覚えやすいパスワード（ローマ字の単語で作る）',
    lead: 'なじみのあるローマ字の言葉をランダムにつなげて、覚えやすくて強いパスワードに。',
    sections: [
      {
        h: '覚えやすさと強さを両立するコツ',
        body: [
          '覚えやすいパスワードを自分で考えると、名前・誕生日・好きな言葉など、他人にも推測しやすいものになりがちです。おすすめは「意味のつながらない言葉を、ランダムに 5 つ以上つなげる」こと。たとえば kitsune-tatami-ringo-kaze-hanabi のような並びは、場面を想像すると覚えやすく、総当たりでは見つかりにくくなります。',
          'Kagi はローマ字の日本語（ヘボン式・長音なし）の単語リストから、暗号用の乱数で選びます。数字や記号を足して「英数字記号を含む」条件に合わせることもできます。',
        ],
      },
      {
        h: '覚えたあとの使い方',
        body: ['覚えやすいパスワードは、パソコンやスマホのログイン、パスワード管理アプリのマスターパスワードなど「どうしても覚えておく必要があるもの」に使い、ほかのサイトのパスワードは管理アプリに作らせて保存するのが一般的な使い分けです。'],
      },
    ],
    steps: ['単語の種類で「ローマ字の日本語」を選ぶ', '単語の数を 5〜7 語にする', '区切り（ハイフンなど）と、必要なら数字・記号を選ぶ', '覚えやすいものを選んで「コピー」'],
    faq: [
      { q: '好きな言葉を自分で選んでもいいですか？', a: '自分で選ぶと推測されやすくなるため、おすすめしません。気に入らないものは「もう一度作る」で作り直し、ランダムに出たものから選んでください（選び直す回数が少しなら、強さはほとんど変わりません）。' },
      { q: '日本語（ひらがな）のパスワードは使えますか？', a: '多くのサイトは英数字と記号しか受けつけないため、ローマ字にしています。ローマ字なら英字キーボードでそのまま入力できます。' },
      FAQ_SEND,
      FAQ_SAFE,
    ],
    priority: '0.8',
  },
  {
    id: 'pin',
    path: 'pin/',
    name: 'PIN（暗証番号）生成',
    tool: 'pin',
    init: '',
    title: '暗証番号（PIN）生成｜4〜8 桁・連番やゾロ目を避けてランダムに｜Kagi',
    description:
      '4〜8 桁の暗証番号（PIN コード）をランダムに生成。1234 のような連番、1111・1212 のような同じ数字の連続やくり返し、よく使われる番号、誕生日や西暦に見える番号を避ける設定ができます。暗号用の乱数で作り、外部に送信しません。',
    h1: '暗証番号（PIN）生成（4〜8 桁）',
    lead: '連番・ゾロ目・誕生日のような推測されやすい番号を避けて、ランダムに作ります。',
    sections: [
      {
        h: '推測されやすい番号を避ける',
        body: [
          '暗証番号は桁数が少ないぶん、選び方の偏りがそのまま弱さになります。1234・0000・1111・1212 や、誕生日・西暦（0315・1990 など）、キーパッドの縦一列（2580）は、最初に試される代表的な番号です。',
          'Kagi では「3 桁以上の連番」「同じ数字が 3 つ続く・2 桁のくり返し」「よく使われる番号・月日や西暦に見える番号」をそれぞれ避けられます。避けた結果の中では、どの番号も同じ確率で選ばれます。',
        ],
      },
    ],
    steps: ['桁数（4〜8 桁）を選ぶ', '避けたい番号の種類にチェック（すべておすすめ）', '「コピー」してメモせずに覚える'],
    faq: [
      { q: '銀行のキャッシュカードの暗証番号にも使えますか？', a: '番号の候補として使えます。変更の手続きは、各金融機関の窓口・ATM・公式アプリの手順に従ってください。生年月日・電話番号・住所の番地・車のナンバーなど、本人に関係する数字は避けましょう。' },
      { q: '6 桁と 4 桁ではどれくらい違いますか？', a: '4 桁は 1 万通り、6 桁は 100 万通りで、6 桁のほうが 100 倍見つかりにくくなります。選べるなら長いほうがおすすめです。' },
      ...COMMON_FAQ.slice(0, 2),
    ],
    priority: '0.8',
  },
  {
    id: 'kigou-nashi',
    path: 'kigou-nashi/',
    name: '記号なしパスワード',
    tool: 'password',
    init: 'preset=nosymbol',
    title: '記号なしパスワード生成｜英数字だけで強いパスワードを作る｜Kagi',
    description:
      '記号が使えないサイト向けに、英大文字・英小文字・数字だけのランダムなパスワードを無料で生成。紛らわしい文字（0 と O、1 と l）を除き、英字と数字を必ず含めます。長さで強さを補う目安も表示。外部に送信しません。',
    h1: '記号なしパスワード（英数字だけ）',
    lead: '記号が使えないサイトでも、長さを足せば十分に強くできます。',
    sections: [
      {
        h: '記号なしでも長さで強くなる',
        body: [
          '英大文字・英小文字・数字の 62 種類で作ると、1 文字あたり約 5.95 ビット。記号を含む 94 種類（約 6.55 ビット）との差は 1 文字あたり 0.6 ビットほどなので、2〜3 文字長くすれば同じ強さになります。たとえば英数字 16 文字は約 95 ビットで、十分に強いパスワードです。',
          '既定では紛らわしい文字（0・O・o・1・l・I）を除き、英大文字・英小文字・数字を必ず 1 文字以上含めます。',
        ],
      },
    ],
    steps: ['「記号なし」の条件で開く（記号のチェックが外れている）', '長さを決める（16 文字以上がおすすめ）', '「コピー」して使う'],
    faq: [
      { q: '「英字と数字を両方含む」条件にも合いますか？', a: '「選んだ文字の種類を必ず 1 文字以上含む」がオンなので、英大文字・英小文字・数字が必ず入ります。大文字が使えないサイトは英大文字のチェックを外してください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'wifi-password',
    path: 'wifi-password/',
    name: 'Wi-Fi パスワード生成',
    tool: 'password',
    init: 'preset=wifi',
    title: 'Wi-Fi パスワード生成｜WPA2・WPA3 用の強いキーを作る｜Kagi',
    description:
      'Wi-Fi ルーター（WPA2・WPA3）のパスワード（暗号化キー）を無料で生成。入力しやすいよう紛らわしい文字と記号を除いた 20 文字が初期設定。8〜63 文字の範囲で長さを変えられ、来客用の印刷カードも作れます。外部に送信しません。',
    h1: 'Wi-Fi パスワード生成（WPA2・WPA3）',
    lead: '手で入力しやすく、総当たりに強い Wi-Fi のパスワードを作ります。',
    sections: [
      {
        h: 'Wi-Fi のパスワードは長めに',
        body: [
          'Wi-Fi のパスワード（WPA2・WPA3 の事前共有キー）は 8〜63 文字です。電波の届く範囲の人が通信を記録して手元で総当たりできるため、ふだんのパスワードより長めの 16〜20 文字以上がおすすめです。ルーターに最初から書かれている初期のパスワードも、変更しておくとより安心です。',
          'スマホやテレビで手入力することが多いので、既定では記号と紛らわしい文字（0 と O、1 と l など）を除いています。',
        ],
      },
      {
        h: '来客用に印刷して渡せる',
        body: ['「印刷用カード」で、パスワードを大きな文字で並べたカードを印刷できます。QR コードで接続してもらいたいときは、関連ツールの Qrin（QR コードの作成）で Wi-Fi の QR コードも作れます。'],
      },
    ],
    steps: ['Wi-Fi の条件（20 文字・記号なし）で開く', '必要なら長さ（8〜63 文字）を変える', '「コピー」してルーターの設定画面に貼りつける', '来客用に「印刷用カード」で印刷する'],
    faq: [
      { q: 'ルーターでパスワードを変えるにはどうすればいいですか？', a: 'ルーターの設定画面（多くはブラウザから開く管理画面や専用アプリ）で、無線 LAN の「暗号化キー」「パスワード」「事前共有キー」などの欄を変更します。手順は機種ごとに違うため、取扱説明書やメーカーの案内をご確認ください。' },
      { q: '記号を入れたほうがいいですか？', a: '入れると 1 文字あたりの強さは上がりますが、Wi-Fi は長さを 63 文字まで伸ばせるので、記号なしで長くするほうが入力しやすく十分に強くできます。' },
      ...COMMON_FAQ.slice(0, 2),
    ],
    priority: '0.7',
  },
  {
    id: 'password-tairyou',
    path: 'password-tairyou/',
    name: 'パスワードの一括生成',
    tool: 'password',
    init: 'preset=office&count=100',
    title: 'パスワード一括生成｜まとめて大量に作成・テキスト保存｜Kagi',
    description:
      'ランダムなパスワードを最大 500 個まで一括で生成。社員・生徒用の初期パスワードやテスト用アカウントの準備に。条件（長さ・文字種・紛らわしい文字の除外・必ず含む）を指定でき、すべてコピーやテキストファイルで保存できます。外部に送信しません。',
    h1: 'パスワードの一括生成（最大 500 個）',
    lead: '同じ条件のパスワードをまとめて作り、一覧でコピー・保存できます。',
    sections: [
      {
        h: '初期パスワードの配布準備に',
        body: [
          '新入社員や生徒のアカウント、イベントの臨時アカウント、テスト環境のユーザーなど、パスワードをまとめて用意したいときに。「作る数」を変えるだけで、最大 500 個を一度に作れます。',
          '結果は「すべてコピー」で表計算ソフトに貼りつけたり、「テキストで保存」で 1 行 1 つのファイルにしたりできます。初期パスワードは、最初のログインで本人に変更してもらう運用が一般的です。',
        ],
      },
    ],
    steps: ['条件（長さ・文字の種類）を決める', '「作る数」を入れる（最大 500）', '「すべてコピー」または「テキストで保存」', '配布後は、本人に変更してもらう'],
    faq: [
      { q: '作ったパスワードが重複することはありますか？', a: '16 文字の英数字記号なら組み合わせが非常に多いため、重複は現実的には起こりません。短い設定でまとめて作るときは、念のため表計算ソフトで重複を確かめてください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'uuid',
    path: 'uuid/',
    name: 'UUID 生成',
    tool: 'ids',
    init: 'kind=uuid4',
    title: 'UUID 生成ツール｜v4・v7 をまとめて作成・読み取り｜Kagi',
    description:
      'UUID（v4・v7）を無料でまとめて生成。大文字・ハイフンなし・波かっこ付きの書式に対応し、最大 1000 個を一度に作れます。UUID を貼るとバージョンと作成時刻（v1・v6・v7）を読み取れます。暗号用の乱数で作り、外部に送信しません。',
    h1: 'UUID 生成（v4・v7）',
    lead: 'ランダムな v4 と、時刻順に並ぶ v7（RFC 9562）を、書式を選んでまとめて作れます。',
    sections: [
      {
        h: 'v4 と v7 の違い',
        body: [
          'UUID v4 は 122 ビットの乱数でできた、もっとも広く使われている形式です。v7 は先頭 48 ビットに作成時刻（ミリ秒）を入れた新しい形式で、作った順に並ぶため、データベースの主キーにしたときに索引が散らばりにくいという利点があります。',
          'Kagi の v7 は、同じミリ秒の中で作ったものも生成順に並ぶよう、12 ビットのカウンターを使っています。',
        ],
      },
      {
        h: '書式の変更と読み取り',
        body: ['大文字・ハイフンなし・{ } で囲む、を切りかえられます。「UUID・ULID を読み取る」に貼りつけると、バージョン・バリアント・作成時刻（v1・v6・v7）を表示します。'],
      },
    ],
    steps: ['v4 か v7 を選ぶ', '書式（大文字・ハイフン）と作る数を決める', '「すべてコピー」または 1 つずつコピー'],
    faq: [
      { q: 'UUID が重複することはありますか？', a: 'v4 は 2 の 122 乗通りあり、10 億個作っても重複する確率は事実上ゼロです。ただし乱数の質が悪いと重複しうるため、Kagi は暗号用の乱数を使っています。' },
      { q: 'GUID と UUID は同じですか？', a: 'GUID は Microsoft の呼び方で、書式は同じです。{ } で囲む書式にもできます。' },
      ...HASH_FAQ.slice(2),
    ],
    priority: '0.8',
  },
  {
    id: 'ulid',
    path: 'ulid/',
    name: 'ULID 生成',
    tool: 'ids',
    init: 'kind=ulid',
    title: 'ULID 生成ツール｜時刻順に並ぶ 26 文字の ID を作成｜Kagi',
    description:
      'ULID（Universally Unique Lexicographically Sortable Identifier）を無料でまとめて生成。同じミリ秒の中でも生成順に並ぶ単調増加に対応し、ULID から作成時刻を読み取れます。大文字・小文字を選べます。外部に送信しません。',
    h1: 'ULID 生成（時刻順に並ぶ ID）',
    lead: '26 文字で、文字列として並べると作った順になる ID を作ります。',
    sections: [
      {
        h: 'ULID とは',
        body: [
          'ULID は、先頭 10 文字が作成時刻（ミリ秒）、残り 16 文字が乱数（80 ビット）の、26 文字の ID です。Crockford の Base32（I・L・O・U を使わない英数字）で表すので、URL にそのまま使え、文字列として並べ替えると作成順になります。',
          '同じミリ秒の中で続けて作ったときは乱数部分を 1 ずつ増やす（単調増加）ので、まとめて作っても順序が崩れません。',
        ],
      },
    ],
    steps: ['種類で「ULID」を選ぶ', '作る数を決める', 'コピーして使う（作成時刻の読み取りも可）'],
    faq: [
      { q: 'UUID v7 と ULID はどちらを使えばいいですか？', a: 'どちらも時刻順に並ぶ ID です。データベースが UUID 型を持っているなら UUID v7、短い文字列で扱いたいなら ULID が便利です。' },
      ...HASH_FAQ.slice(2),
      FAQ_SEND,
    ],
    priority: '0.6',
  },
  {
    id: 'random-string',
    path: 'random-string/',
    name: 'ランダム文字列生成',
    tool: 'random',
    init: '',
    title: 'ランダム文字列生成｜16 進・Base64・英数字・文字指定で作成｜Kagi',
    description:
      'ランダムな文字列を無料で生成。16 進（hex）、Base64、URL セーフな Base64、英数字、英字・数字だけ、使う文字の指定に対応。長さと個数を選べ、強さ（ビット数）も表示します。暗号用の乱数で作り、外部に送信しません。',
    h1: 'ランダム文字列生成',
    lead: 'テスト用のデータ・ID・合言葉などに。形式と長さを選ぶだけです。',
    sections: [
      {
        h: '形式を選べる',
        body: [
          '16 進・Base64・URL セーフな Base64 はバイト数で、英数字・英字だけ・数字だけ・使う文字の指定は文字数で長さを決めます。「使う文字を指定」なら、たとえば ABCDEFGHJKLMNPQRSTUVWXYZ23456789 のように紛らわしい文字を除いたクーポンコード風の文字列も作れます。',
        ],
      },
    ],
    steps: ['文字の種類を選ぶ', '長さと作る数を決める', 'コピーまたはテキストで保存'],
    faq: [{ q: 'クーポンコードや招待コードに使えますか？', a: '使えます。推測されにくくするには、英数字で 12 文字以上（約 70 ビット）を目安にしてください。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'api-key',
    path: 'api-key/',
    name: 'API キー・トークン生成',
    tool: 'random',
    init: 'preset=api',
    title: 'API キー・シークレット・トークン生成｜安全な乱数で作成｜Kagi',
    description:
      'API キー、シークレット、セッショントークン、署名用の秘密鍵などに使うランダムな値を無料で生成。16 進 32 バイト（256 ビット）、URL セーフな Base64、Base64 64 バイトなどの定番の形式をワンタップで。外部に送信しません。',
    h1: 'API キー・トークン生成',
    lead: '256 ビットの乱数を、16 進・Base64・URL セーフな形で。',
    sections: [
      {
        h: '定番の形式をワンタップで',
        body: [
          '「API キー（16 進 32 バイト）」は 64 文字の 16 進、「トークン（URL セーフ Base64・32 バイト）」は 43 文字、「秘密鍵・ソルト（Base64・64 バイト）」は 88 文字になります。いずれも暗号用の乱数から作るので、アプリの設定ファイルの SECRET_KEY や、Webhook の署名用シークレットにそのまま使えます。',
          '作った値はこの端末の中だけで作られ、どこにも送信・保存されません。',
        ],
      },
    ],
    steps: ['よく使う形式のボタンを押す（または形式と長さを指定）', 'コピーして設定ファイルや管理画面に貼りつける', '値はリポジトリに書かず、環境変数などで管理する'],
    faq: [
      { q: '何ビットあれば十分ですか？', a: '一般的に、秘密鍵やトークンには 128 ビット以上、できれば 256 ビット（16 進 64 文字）が使われます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.6',
  },
  {
    id: 'sha256',
    path: 'sha256/',
    name: 'SHA-256 ハッシュ計算',
    tool: 'hash',
    init: 'algo=SHA-256',
    title: 'SHA-256 ハッシュ計算｜文字列のハッシュ値を生成・照合｜Kagi',
    description:
      '文字列の SHA-256 ハッシュ値をブラウザで無料計算。SHA-1・SHA-384・SHA-512・MD5 も同時に表示し、16 進（小文字・大文字）と Base64 で出力できます。期待値を貼りつけて一致を確かめる照合も。入力は送信しません。',
    h1: 'SHA-256 ハッシュ計算（文字列）',
    lead: '入力するそばから SHA-256 を計算します。ほかのハッシュも一度に表示。',
    sections: [
      {
        h: '文字列のハッシュ値を一度に',
        body: [
          '入力した文字列を UTF-8 のバイト列にして、SHA-256 をはじめ SHA-1・SHA-384・SHA-512・MD5 を同時に計算します。SHA 系はブラウザ標準の Web Crypto API で計算するので正確で速く、外部への通信もありません。',
          '改行や末尾の空白も含めて計算するので、コマンドの結果と合わないときは、改行（echo の末尾の改行など）の有無を確かめてください。',
        ],
      },
    ],
    steps: ['文字列を入力する', 'SHA-256 の行の「コピー」を押す', '比べたい値があれば「照合する値」に貼る'],
    faq: [
      { q: 'コマンド（sha256sum）の結果と違うのはなぜですか？', a: 'echo "abc" | sha256sum のように echo を使うと、末尾に改行が付いた "abc\\n" を計算します。echo -n を使うか、このページで末尾に改行を入れて比べてください。' },
      ...HASH_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'md5',
    path: 'md5/',
    name: 'MD5 ハッシュ計算',
    tool: 'hash',
    init: 'algo=MD5',
    title: 'MD5 ハッシュ計算｜文字列の MD5 値を生成（安全性の注意つき）｜Kagi',
    description:
      '文字列の MD5 ハッシュ値をブラウザで無料計算。SHA-1・SHA-256・SHA-512 も同時に表示します。MD5 は衝突が見つかっており安全性がないため、照合や互換用にとどめる注意点も解説。入力は送信しません。',
    h1: 'MD5 ハッシュ計算（文字列）',
    lead: '古いシステムとの照合や互換用に。安全性が必要な用途には SHA-256 以上を。',
    sections: [
      {
        h: 'MD5 には安全性がありません',
        body: [
          'MD5 は 128 ビットのハッシュ関数ですが、同じハッシュ値になる別のデータ（衝突）を簡単に作れることがわかっています。改ざんの検知・電子署名・パスワードの保存には使わないでください。ファイルの破損チェックや、古いシステムとの照合・互換用にとどめるのが一般的です。',
          'ブラウザ標準の Web Crypto API は MD5 に対応していないため、Kagi では RFC 1321 にもとづく計算をこのページの中に組みこんでいます（RFC のテスト値で確認済み）。',
        ],
      },
    ],
    steps: ['文字列を入力する', 'MD5 の行の「コピー」を押す', '比べたい値は「照合する値」に貼る'],
    faq: [
      { q: 'パスワードを MD5 で保存してもいいですか？', a: 'いいえ。MD5 や SHA-256 のような速いハッシュは、流出すると総当たりで元のパスワードを見つけられやすいため、パスワードの保存には bcrypt・scrypt・Argon2 などの「わざと遅い」専用の方式を使います。' },
      ...HASH_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'hash-file',
    path: 'hash-file/',
    name: 'ファイルのハッシュ値・チェックサム',
    tool: 'file',
    init: '',
    title: 'ファイルのハッシュ値を計算・チェックサム照合｜SHA-256・MD5｜Kagi',
    description:
      'ファイルの SHA-256・SHA-1・SHA-384・SHA-512・MD5 ハッシュ値（チェックサム）をブラウザで計算。ファイルはアップロードせず端末の中で読みこみます。配布元のチェックサムを貼りつけて一致を確かめられます。ドラッグ＆ドロップ対応。',
    h1: 'ファイルのハッシュ値・チェックサム照合',
    lead: 'ダウンロードしたファイルが壊れていないか、配布元の値と照らし合わせて確かめます。',
    sections: [
      {
        h: 'アップロードせずに計算',
        body: [
          'ファイルをドラッグ＆ドロップするか選ぶだけで、SHA-256 をはじめ 5 種類のハッシュ値を計算します。ファイルはこの端末の中で読みこむだけで、どこにもアップロードしません。大きなファイルは少しずつ読みこみ、進み具合を表示します（2 GB まで）。',
        ],
      },
      {
        h: 'チェックサムの照合',
        body: ['配布サイトに載っている SHA-256 などの値を「照合する値」に貼りつけると、長さから種類を判断して一致・不一致を表示します。sha256sum の出力のように「ハッシュ値＋ファイル名」の形のまま貼っても読み取れます。'],
      },
    ],
    steps: ['ファイルをドロップする（または「ファイルを選ぶ」）', 'ハッシュ値が出るのを待つ', '配布元のチェックサムを「照合する値」に貼る', '「一致しました」を確かめる'],
    faq: [
      { q: '一致しないときはどうすればいいですか？', a: 'ダウンロードが途中で切れたか、別の版のファイルの可能性があります。公式サイトからもう一度ダウンロードし、チェックサムの種類（SHA-256 か SHA-512 か など）と対象のファイル名が合っているか確かめてください。' },
      ...HASH_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'hmac',
    path: 'hmac/',
    name: 'HMAC 計算',
    tool: 'hmac',
    init: '',
    title: 'HMAC 計算ツール｜HMAC-SHA256・SHA512 の署名を生成｜Kagi',
    description:
      'HMAC（鍵つきハッシュ）をブラウザで無料計算。HMAC-SHA1・SHA256・SHA384・SHA512 に対応し、鍵は文字列または 16 進で入力、結果は 16 進・Base64 で出力できます。Webhook の署名確認や API 認証の動作確認に。鍵も入力も送信・保存しません。',
    h1: 'HMAC 計算（HMAC-SHA256 など）',
    lead: 'メッセージと秘密鍵から署名（HMAC）を計算します。鍵は保存しません。',
    sections: [
      {
        h: 'Webhook の署名や API 認証の確認に',
        body: [
          'HMAC は、秘密鍵とメッセージから作る「鍵つきのハッシュ」です。外部サービスからの Webhook が本物かどうかの確認（署名の検証）や、署名つきの API リクエストの作成で使われます。自分のプログラムの結果と比べて、計算が正しいかを確かめるのに便利です。',
          '計算はブラウザ標準の Web Crypto API で行い、RFC 4231 のテスト値で確かめています。',
        ],
      },
    ],
    steps: ['メッセージを入れる', '秘密鍵を入れる（16 進の鍵ならチェック）', 'ハッシュ関数と表示形式を選ぶ', '結果をコピーして比べる'],
    faq: [
      { q: '本番の秘密鍵を入れても大丈夫ですか？', a: '鍵も入力も送信・保存しませんが、本番の鍵の扱いは組織のルールに従ってください。動作確認にはテスト用の鍵の利用をおすすめします。' },
      ...HASH_FAQ.slice(1),
    ],
    priority: '0.6',
  },
  {
    id: 'base64',
    path: 'base64/',
    name: 'Base64 エンコード・デコード',
    tool: 'base64',
    init: '',
    title: 'Base64 エンコード・デコード｜日本語（UTF-8）・URL セーフ対応｜Kagi',
    description:
      '文字列を Base64 にエンコード、Base64 を文字列にデコードする無料ツール。日本語（UTF-8）、URL セーフな Base64、改行や = の省略された Base64 に対応。読めない文字や長さの誤りは理由を表示します。入力は送信しません。',
    h1: 'Base64 エンコード・デコード',
    lead: '日本語もそのまま。URL セーフ形式や、改行入り・= なしの Base64 も読めます。',
    sections: [
      {
        h: 'UTF-8 と URL セーフに対応',
        body: [
          '文字列は UTF-8 のバイト列として Base64 にします。デコードでは、通常の Base64 と URL セーフ（- と _）のどちらも、改行・空白・末尾の = の省略・data: の前置きがあっても読み取ります。文字として読めないバイナリのときは、16 進でバイト列を表示します。',
          'Base64 は暗号ではなく、だれでも元に戻せる「書き方の変換」です。秘密の情報を隠す目的には使えません。',
        ],
      },
    ],
    steps: ['エンコードかデコードかを選ぶ', '文字列を入れる', '「結果をコピー」（⇅ で入れかえて続けて変換）'],
    faq: [
      { q: 'JWT の中身を見られますか？', a: 'JWT のドット（.）で区切られた 1 つ目・2 つ目の部分は URL セーフな Base64 なので、それぞれを貼りつけてデコードすると中身（JSON）を読めます。署名の検証はできません。' },
      FAQ_SEND,
      FAQ_FREE,
    ],
    priority: '0.6',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力内容はサーバーに送信せず、端末のブラウザ内でのみ処理します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} パスワード生成・強度チェック・UUID・ハッシュ">`,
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
        applicationCategory: 'SecurityApplication',
        operatingSystem: 'Web ブラウザ（iOS・Android・PC）',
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
      name: `${p.id === 'top' ? 'パスワード生成' : p.name}の使い方`,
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

/** パスワードを安全に使うための一般的な説明（全ページ共通） */
export const SAFETY: { h: string; p: string }[] = [
  { h: '使い回さない', p: '1 つのサイトから流出したパスワードは、ほかのサイトでも試されます（パスワードリスト攻撃）。サービスごとに別のパスワードにするのが基本です。' },
  { h: 'パスワード管理アプリに任せる', p: '長くてランダムなパスワードをいくつも覚えるのは困難です。ブラウザや OS に付いている機能、または専用のパスワード管理アプリに保存し、覚えるのはマスターパスワード 1 つにするのが一般的な方法です。' },
  { h: '二段階認証（二要素認証）をオンに', p: 'パスワードに加えて、確認コードや認証アプリ・生体認証を使う設定にすると、パスワードが漏れても不正ログインを防ぎやすくなります。' },
  { h: '偽サイトに入力しない', p: 'メールや SMS のリンクから開いたログイン画面は、偽サイト（フィッシング）のことがあります。ブックマークや公式アプリから開きましょう。' },
];

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const safety = SAFETY.map((x) => `<li><strong>${esc(x.h)}</strong>${esc(x.p)}</li>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'パスワード生成ツール（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="safety-h">
  <h2 id="safety-h">パスワードを安全に使うために</h2>
  <ul class="safety">${safety}</ul>
  <p class="small">一般的な説明です。各サービスの案内や、組織のセキュリティのルールがある場合はそちらに従ってください。</p>
</section>
<section class="seo-block" aria-labelledby="fair-h">
  <h2 id="fair-h">乱数と、入力内容の扱い</h2>
  <p>乱数はブラウザの暗号用の乱数（Web Crypto API の crypto.getRandomValues）から作り、文字を選ぶときは割り算の余りによる偏りを棄却法で取り除いています。生成・強度チェック・ハッシュの計算はすべてお使いの端末の中で行い、外部には送信しません。作ったパスワードは既定では保存せず、履歴をオンにしたときだけ端末のブラウザ（localStorage）に保存します。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別の使い方</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

/** 全ページ共通のフッター */
export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(
    `<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li><a href="${base}password-check/">強度チェック</a></li>
      <li><a href="${base}uuid/">UUID 生成</a></li>
      <li><a href="${base}sha256/">SHA-256</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">入力した内容は外部に送信しません。強さの判定と時間は目安です。</p>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`,
    appsRoot,
  );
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tool="${p.tool}" data-init="${esc(p.init)}"`);
}
