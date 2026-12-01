/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import type { Tool } from './lib/state.ts';

export const APP_NAME = 'Kujibiki';
export const APP_NAME_JA = 'くじびき';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/kujibiki/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Kujibiki';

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
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const COMMON_FAQ: Faq[] = [
  {
    q: '無料で使えますか？ 登録は必要ですか？',
    a: '無料で使えます。会員登録・ログイン・アプリのインストールは不要で、スマホ・タブレット・パソコンのブラウザで開くだけです。',
  },
  {
    q: '結果は本当にランダムですか？ 公平ですか？',
    a: '乱数はすべてブラウザの暗号用の乱数（Web Crypto API の crypto.getRandomValues）から作り、範囲をそろえるときも余りの偏りが出ない方法（棄却法）を使っています。ルーレットの回転は演出で、当たりは回す前に重みどおりの確率で決まります。結果は「抽選の記録」として日時・方式・名簿の指紋つきでテキストや画像に保存できます。',
  },
  {
    q: '入力した名前はサーバーに送信されますか？',
    a: '送信されません。抽選やチーム分けはすべてお使いの端末の中で計算し、名簿や履歴は端末のブラウザ（localStorage）にだけ保存されます。共有 URL も名簿を「#」より後ろに入れているので、ページを開いてもサーバーには届きません。',
  },
  {
    q: 'プロジェクターや大きな画面に映せますか？',
    a: '「全画面」ボタン（キーボードの F）で、結果を大きな文字で表示する全画面表示になります。教室・会場のスクリーンや配信画面にそのまま映せます。ダークモードにも対応しています。',
  },
];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  tool: 'roulette',
  title: '抽選・ルーレット・チーム分け・あみだくじ｜無料のくじ引きツール｜Kujibiki',
  description:
    'ルーレット作成、名前の抽選、チーム分け、あみだくじ、順番決め、席替え、ビンゴ、サイコロまで、無料・登録なしで使えるくじ引きツール。暗号用の乱数で公平に、結果は記録として保存。名簿の保存と URL 共有、全画面表示に対応。入力内容は外部に送信しません。',
  h1: '抽選・ルーレット・チーム分け、ぜんぶここで。',
  lead: 'ルーレット、名前の抽選、チーム分け、あみだくじ、順番決め、席替え、ビンゴ、サイコロ。公平な乱数で、教室でも宴会でも配信でも。',
  sections: [
    {
      h: '8 つのくじ引きを、ひとつの名簿で',
      body: [
        'Kujibiki（くじびき）は、ルーレット・抽選・チーム分け・あみだくじ・順番決め・席替え・ビンゴ・サイコロ／コイン／数字の乱数をまとめた無料のツールです。名簿を一度入れれば、どのくじにもそのまま使えます。Excel やスプレッドシートからの貼り付け（CSV・タブ区切り）にも対応しています。',
        '名簿は名前をつけて端末に保存でき、クラス・部署・サークルごとにすぐ呼び出せます。共有 URL を送れば、同じ名簿と設定をほかの人の端末でも開けます。',
      ],
    },
    {
      h: '公平さを「記録」で残せる',
      body: [
        '乱数は暗号用の乱数（crypto.getRandomValues）から作り、偏りが出ない方法で整数にしています。抽選するたびに、日時・方式・入力した名簿の要約と指紋（SHA-256）・結果を「抽選の記録」として残し、テキストや画像で保存できます。景品の抽選会や席替えのように「本当にランダム？」と聞かれる場面でも安心です。',
      ],
    },
  ],
  steps: ['上のタブで使うくじ（ルーレット・抽選・チーム分けなど）を選ぶ', '名簿や項目を入れる（貼り付け・保存した名簿の呼び出しも可）', 'ボタン（またはスペースキー）で実行する', '結果を全画面で発表し、抽選の記録を保存・共有する'],
  faq: [
    ...COMMON_FAQ,
    { q: 'どんな場面で使えますか？', a: '授業での指名や班分け・席替え、忘年会やイベントの景品抽選・ビンゴ大会、部活やサークルのチーム分け、配信での視聴者プレゼントやルーレット企画、職場の当番や発表順決めなどに使えます。' },
    { q: 'スマホでも使えますか？', a: 'スマホ・タブレット・パソコンのどれでも使えます。ホーム画面に追加すると、アプリのようにワンタップで開け、電波の弱い場所でも開けます。' },
  ],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'roulette',
    path: 'roulette/',
    name: 'ルーレット作成',
    tool: 'roulette',
    title: 'ルーレット作成ツール｜無料・項目と確率を自由に・効果音つき｜Kujibiki',
    description:
      '無料でルーレットを作成。項目・重み（確率）・色を自由に設定して、回転の演出と効果音つきで回せます。当たった項目を除外して続ける、結果の履歴、全画面表示、URL 共有にも対応。登録不要です。',
    h1: 'ルーレット作成（無料・登録なし）',
    lead: '項目と確率（重み）と色を決めて、効果音つきで回すだけ。当たりを除外して続けることもできます。',
    sections: [
      {
        h: '項目・確率・色を自由に決めて回す',
        body: [
          '項目は 1 行ずつ入れるだけ。それぞれに重み（2 にすると 2 倍当たりやすい）と色をつけられます。ルーレットの扇形の大きさは重みに比例するので、当たりやすさが見た目でもわかります。',
          '回すと「カチカチ」という音とともに減速して止まり、当たりでファンファーレが鳴ります。音はブラウザの中で作っているので、通信量もかかりません。音を消すこともできます。',
        ],
      },
      {
        h: '当たったものを除いて、続けて回せる',
        body: ['「当たった項目を除外する」をオンにすると、出た項目は次から外れます。順番決めや景品の割り当て、発表する人を 1 人ずつ決めるときに便利です。除外は「すべて戻す」で元に戻せます。'],
      },
    ],
    steps: ['項目を入れる（重みと色は自由に）', '「回す」を押す（スペースキーでも可）', '止まった項目と履歴を確認', '必要なら当たりを除外して続ける'],
    faq: [
      { q: '確率（当たりやすさ）を変えられますか？', a: '各項目の「重み」で変えられます。重み 2 の項目は重み 1 の項目の 2 倍当たりやすくなり、扇形も 2 倍の大きさで表示されます。0 にすると当たらなくなります。' },
      { q: '何項目まで入れられますか？', a: '100 項目まで入れられます。多いときは「まとめて入力」に 1 行ずつ貼り付けると早いです。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'chusen',
    path: 'chusen/',
    name: '抽選ツール',
    tool: 'chusen',
    title: '抽選ツール｜名前の一覧から当選者を公平に選ぶ・補欠も｜Kujibiki',
    description:
      '名前の一覧から N 人を重複なしで抽選する無料ツール。当選者の発表演出、補欠、景品ごとの抽選、応募口数（重み）、前回の当選者の除外に対応。暗号用の乱数で公平に、抽選の記録を画像・テキストで保存できます。',
    h1: '抽選ツール（名前から当選者を選ぶ）',
    lead: '名簿を貼って人数を決めるだけ。ドラムロールで 1 人ずつ発表し、補欠も同時に決められます。',
    sections: [
      {
        h: '当選者も補欠も、重複なしで',
        body: [
          '名簿から当選者を N 人、続けて補欠を M 人、重複なしで選びます。発表は 1 人ずつドラムロールで盛り上げるか、まとめて表示するかを選べます。当選した人を次の抽選から外す設定もあります。',
          '応募口数がちがう抽選（例: 3 口応募した人は当たりやすい）には、名簿の 4 列目に口数を入れて「口数（重み）を使う」をオンにします。',
        ],
      },
      {
        h: '公平に行ったことを記録で残す',
        body: ['抽選のたびに、日時・方式・名簿の要約と指紋（名簿から計算した SHA-256 の値）・結果を記録します。画像やテキストで保存して掲示・共有すれば、あとから「同じ名簿で行った」ことを確かめられます。'],
      },
    ],
    steps: ['名簿を貼り付ける（または保存した名簿を呼び出す）', '当選人数と補欠の人数を決める', '「抽選する」で 1 人ずつ発表', '抽選の記録を画像・テキストで保存'],
    faq: [
      { q: '同じ人が 2 回当たることはありますか？', a: 'ありません。1 回の抽選の中では重複なしで選びます。「前回までの当選者を除く」をオンにすると、続けて行う抽選でも当選済みの人を外します。' },
      { q: '名簿に同じ名前の人がいたら？', a: '2 人目以降に (2) のような番号をつけて別の人として扱い、画面でお知らせします。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'team-wake',
    path: 'team-wake/',
    name: 'チーム分けツール',
    tool: 'team',
    title: 'チーム分けツール｜男女・経験者を均等に・組み合わせ指定も｜Kujibiki',
    description:
      '無料のチーム分け・グループ分けツール。人数かチーム数を指定してランダムに分け、男女や経験者を均等に、一緒にしたくない組み合わせを別のチームに、リーダーを各チームに 1 人ずつ配置できます。',
    h1: 'チーム分けツール（男女・経験者も均等に）',
    lead: 'チーム数か 1 チームの人数を決めるだけ。男女・経験者のバランスや「この 2 人は別に」も指定できます。',
    sections: [
      {
        h: 'ただのランダムではなく、バランスよく',
        body: [
          '名簿の 2 列目に男女やクラスなどのグループ、3 列目に経験（○ や 1〜5 のレベル）を入れると、それぞれが各チームに均等になるように分けます。チームの人数の差は最大 1 人です。',
          '「一緒にしたくない組み合わせ」に「佐藤-鈴木」のように書くと、その 2 人は別々のチームになります。リーダーを指定すると、各チームに 1 人ずつ入ります。',
        ],
      },
    ],
    steps: ['名簿を入れる（グループ・経験は任意）', 'チーム数か 1 チームの人数を決める', '均等にしたい条件・組み合わせ・リーダーを指定', '「チームに分ける」で発表。気に入らなければもう一度'],
    faq: [
      { q: '男女を均等に分けられますか？', a: '名簿の 2 列目に「男」「女」と入れて「グループを均等に」をオンにすると、各チームの男女の人数がそろうように分けます。クラス・学年・部署などでも同じように使えます。' },
      { q: '条件を全部は守れないときは？', a: '一緒にしたくない組み合わせが多すぎてどうしても守れないときは、守れなかった組み合わせを画面に表示します。チーム数を増やすか、条件を減らしてください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'amidakuji',
    path: 'amidakuji/',
    name: 'あみだくじ作成',
    tool: 'amida',
    title: 'あみだくじ作成｜横線の自動生成とたどる演出・結果一覧｜Kujibiki',
    description:
      'あみだくじを無料で作成。参加者と結果（当たり・役割・景品）を入れると横線を自動で引き、1 人ずつたどるアニメーションで結果を発表。横線を足す、結果の一覧、全画面表示にも対応しています。',
    h1: 'あみだくじ作成（たどる演出つき）',
    lead: '名前と結果を入れると横線を自動で引きます。名前をタップすると、線をたどって結果へ。',
    sections: [
      {
        h: '紙のあみだくじを、そのまま画面で',
        body: [
          '上に参加者、下に結果（当たり・はずれ、役割、景品など）を並べ、横線は自動で引きます。結果は最初は隠してあり、名前をタップするとその人の線が色つきでたどられ、行き先の結果が開きます。',
          '「横線を足す」で参加者が 1 本ずつ線を足す演出もできます。結果の数が人数より少ないときは「はずれ」で埋めます。',
        ],
      },
    ],
    steps: ['参加者（名簿）を入れる', '結果を 1 行ずつ入れる（空なら番号）', '「あみだくじを作る」で横線を自動生成', '名前をタップしてたどる／「全員の結果」で一覧'],
    faq: [
      { q: '2 人が同じ結果になることはありますか？', a: 'ありません。あみだくじは横線をどう引いても、全員が別々の結果にたどり着く仕組みです（同じ高さで横線が続かないように引いています）。' },
      { q: '何人まで作れますか？', a: '30 人まで作れます。人数が多いときは、全画面表示にすると見やすくなります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'junban',
    path: 'junban/',
    name: '順番決め',
    tool: 'junban',
    title: '順番決めツール｜発表順・当番・試合順をランダムに｜Kujibiki',
    description:
      '発表の順番、当番の順、試合や演奏の順番をランダムに決める無料ツール。名簿をシャッフルして 1 番から並べ、1 人ずつ発表する演出、結果のコピーと記録の保存ができます。',
    h1: '順番決め（シャッフル）',
    lead: '名簿をランダムに並べ替えて 1 番から発表。発表順・当番・試合の順番決めに。',
    sections: [
      {
        h: 'ランダムな順番を、すぐに',
        body: [
          '名簿の全員を偏りなく並べ替えます（Fisher–Yates のシャッフル）。全員の順番を一度に出すほか、1 番から 1 人ずつ発表することもできます。',
          '結果はコピーして LINE やチャットに貼れます。抽選の記録として日時つきで保存すれば、当番表の根拠にもなります。',
        ],
      },
    ],
    steps: ['名簿を入れる', '「順番を決める」を押す', '1 人ずつ、またはまとめて発表', '結果をコピー・記録を保存'],
    faq: [{ q: 'グループの発表順にも使えますか？', a: '名簿に「1 班」「2 班」のようにグループ名を 1 行ずつ入れれば、グループの順番決めになります。' }, ...COMMON_FAQ],
    priority: '0.8',
  },
  {
    id: 'sekigae',
    path: 'sekigae/',
    name: '席替えツール',
    tool: 'seat',
    title: '席替えツール｜座席表の形を指定してランダムに配置｜Kujibiki',
    description:
      '教室の席替えを無料で。座席表の行と列、使わない席を指定して、名簿をランダムに配置します。前の席にしたい人の指定、教卓側・後ろ側からの表示切り替え、印刷、記録の保存に対応。',
    h1: '席替えツール（座席表つき）',
    lead: '行と列を決めて、使わない席をタップで外すだけ。前の席の配慮もできます。',
    sections: [
      {
        h: '教室の形に合わせた座席表',
        body: [
          '縦の列数と横の行数を決め、通路や空き席にしたいマスをタップで「使わない席」にできます。視力や配慮が必要な人は「前の席にしたい人」に入れると、前から 2 行のどこかにランダムで入ります。',
          '座席表は教卓側（先生から見た向き）と後ろ側（生徒から見た向き）を切り替えられ、そのまま印刷やプロジェクターでの発表に使えます。',
        ],
      },
    ],
    steps: ['名簿を入れる', '行と列の数を決め、使わない席をタップ', '前の席にしたい人を指定（任意）', '「席替えする」で発表。印刷・記録の保存も'],
    faq: [
      { q: '男女を交互に並べられますか？', a: '現在は完全なランダムと「前の席にしたい人」の指定に対応しています。男女の人数をそろえたい班分けには、チーム分けの「グループを均等に」をお使いください。' },
      { q: '名簿は学校のパソコンに残りますか？', a: '名簿は使っている端末のブラウザにだけ保存され、外部には送信されません。共用のパソコンでは、使い終わったら「名簿を消す」や保存した名簿の削除で消してください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'bingo-ni-tsukau',
    path: 'bingo-ni-tsukau/',
    name: 'ビンゴに使う',
    tool: 'bingo',
    title: 'ビンゴの番号抽選とカード作成｜忘年会・イベントで使える｜Kujibiki',
    description:
      'ビンゴ大会に使える無料ツール。1〜75 の番号を重複なしで抽選し、出た番号を一覧で大きく表示。ビンゴカード（5×5・FREE つき）を何枚でも作って印刷できます。プロジェクター向けの全画面表示に対応。',
    h1: 'ビンゴに使う（番号抽選とカード作成）',
    lead: 'ビンゴマシンの代わりに番号を引いて、出た番号を一覧で表示。カードの印刷もできます。',
    sections: [
      {
        h: 'ビンゴマシンがなくても大丈夫',
        body: [
          '「番号を引く」を押すたびに、まだ出ていない番号を 1 つ選んで大きく表示します。出た番号は B・I・N・G・O の列ごとの一覧に色がつくので、確認の読み上げも簡単です。75 番のほか、少人数向けの 30・50 番、90 番にも切り替えられます。',
          'ビンゴカードは 1 列目 1〜15、2 列目 16〜30 … のルールどおりに作り、中央は FREE。必要な枚数を作って印刷できます。',
        ],
      },
    ],
    steps: ['必要ならビンゴカードを作って印刷', '全画面にしてプロジェクターに映す', '「番号を引く」（スペースキー）で 1 つずつ', '出た番号の一覧で確認'],
    faq: [
      { q: '途中でページを閉じても続きからできますか？', a: '出た番号は端末に保存されるので、ページを開き直しても続きから引けます。新しいゲームは「リセット」で始めます。' },
      { q: 'カードは何枚作れますか？', a: '1 回に 100 枚まで作れます。1 ページに 4 枚ずつ印刷されます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'saikoro',
    path: 'saikoro/',
    name: 'サイコロ・コイン・乱数',
    tool: 'dice',
    title: 'サイコロ・コイントス・乱数生成｜無料・重複なしの数字も｜Kujibiki',
    description:
      'サイコロ（6 面のほか 4・8・10・12・20・100 面、最大 20 個）、コイントス、範囲を決めた数字の乱数（重複なし・並べ替え）を無料で。暗号用の乱数で偏りなく、結果の記録も残せます。',
    h1: 'サイコロ・コイン・数字の乱数',
    lead: 'サイコロを振る、コインを投げる、好きな範囲の数字を出す。ボードゲームや番号の抽選に。',
    sections: [
      {
        h: 'いろいろな乱数を、ひとつの画面で',
        body: [
          'サイコロは 4・6・8・10・12・20・100 面から選び、20 個まで同時に振れます（合計も表示）。コインは 100 枚まで投げられ、表と裏の数を数えます。',
          '数字の乱数は、最小と最大の間の整数を好きな個数だけ出します。「重複なし」にすると、抽選番号や座席番号のように同じ数が出ません。',
        ],
      },
    ],
    steps: ['サイコロ・コイン・数字を選ぶ', '個数や範囲を決める', '「振る」「投げる」「出す」を押す', '結果をコピー・記録を保存'],
    faq: [{ q: 'サイコロの目に偏りはありませんか？', a: '暗号用の乱数から、余りの偏りが出ない方法で 1〜面の数の整数を作っています。自動テストで、大量に振ったときの目の出方が均等であることを確かめています。' }, ...COMMON_FAQ],
    priority: '0.7',
  },
  {
    id: 'keihin-chusen',
    path: 'keihin-chusen/',
    name: '忘年会・景品の抽選会',
    tool: 'chusen',
    title: '忘年会・新年会の景品抽選会ツール｜景品ごとに抽選・発表演出｜Kujibiki',
    description:
      '忘年会・新年会・結婚式二次会の景品抽選会に。「1等 旅行券 x1」のように景品と数を入れると、下位の賞から順に当選者を発表。ドラムロールと効果音、全画面表示、ビンゴ、抽選の記録まで無料です。',
    h1: '忘年会・景品の抽選会',
    lead: '景品と数を入れると、賞ごとに当選者を抽選。ドラムロールで盛り上げて、全画面で発表。',
    sections: [
      {
        h: '景品ごとの抽選を、司会者ひとりで',
        body: [
          '「景品ごとに抽選」をオンにし、「1等 旅行券 x1」「2等 お米 x2」のように 1 行ずつ景品と数を入れます。下位の賞から順に（または 1 等から）当選者を発表し、同じ人が 2 つの景品に当たらないようにします。',
          '発表はドラムロールの演出つき。全画面表示にすれば会場のスクリーンに大きく映せます。ビンゴ大会をするなら「ビンゴ」タブで番号の抽選とカードの印刷もできます。',
        ],
      },
    ],
    steps: ['参加者の名簿を貼る', '「景品ごとに抽選」で景品と数を入れる', '全画面にして 1 人ずつ発表', '当選者の一覧と記録を保存'],
    faq: [
      { q: '欠席した人が当たったら？', a: '補欠の人数を決めておくと、当選者とは別に補欠も同時に選ばれます。その場で引き直すときは、欠席の人を名簿から消して「もう一度」を押してください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'gakko',
    path: 'gakko/',
    name: '授業・学校で使う',
    tool: 'team',
    title: '授業・学校で使えるくじ引き｜指名・班分け・席替え・順番決め｜Kujibiki',
    description:
      '先生向けの無料ツール。授業での指名（抽選）、班分け（男女・経験を均等に）、席替え（座席表つき）、発表順の順番決めを、クラスの名簿を保存して一度に。プロジェクター向けの全画面表示、外部送信なし。',
    h1: '授業・学校で使うくじ引き',
    lead: 'クラスの名簿を保存して、指名・班分け・席替え・発表順をワンタップで。プロジェクターにも。',
    sections: [
      {
        h: 'クラスの名簿を一度入れれば、全部に使える',
        body: [
          '名簿は「3年1組」のように名前をつけて保存でき、抽選・チーム分け・席替え・順番決めのどれにもそのまま使えます。名簿は先生の端末のブラウザにだけ保存され、外部には送信されません。',
          '授業中の指名は「抽選」で 1 人ずつ。「前回までの当選者を除く」をオンにすると、全員が当たるまで同じ人が続けて当たりません。',
        ],
      },
      {
        h: '班分けと席替えも公平に',
        body: ['班分けは男女や得意・不得意を均等にでき、「一緒にしないほうがよい組み合わせ」も指定できます。席替えは教室の形に合わせた座席表で、前の席への配慮もできます。結果は全画面でプロジェクターに映せます。'],
      },
    ],
    steps: ['クラスの名簿を貼って保存', '使うくじ（抽選・チーム分け・席替え・順番決め）を選ぶ', '全画面にして発表', '記録を保存して、次の席替えに備える'],
    faq: [
      { q: '生徒の名前を入れても大丈夫ですか？', a: '名簿はお使いの端末の中だけで使い、サーバーには送りません。共有 URL には名簿が入るので、送る相手に注意してください。共用の端末では、使い終わったら保存した名簿を削除してください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'haishin',
    path: 'haishin/',
    name: '配信・イベントで使う',
    tool: 'roulette',
    title: '配信で使えるルーレット・抽選｜視聴者プレゼント・企画に｜Kujibiki',
    description:
      '配信者・イベント向けの無料ルーレットと抽選。項目と確率を決めたルーレット、視聴者プレゼントの当選者抽選、罰ゲーム決め、順番決め。全画面・ダークモード・効果音つきで画面にそのまま映せます。',
    h1: '配信・イベントで使うルーレットと抽選',
    lead: '企画のルーレットも、視聴者プレゼントの抽選も。全画面とダークモードで配信画面にそのまま。',
    sections: [
      {
        h: '配信画面に映しやすい表示',
        body: [
          '全画面表示にすると、ルーレットと結果だけが大きく表示されます。ダークモードにも切り替えられ、効果音（回転のカチカチ・当たりのファンファーレ）はブラウザの中で作っているので、配信ソフトでそのまま拾えます。',
          '視聴者プレゼントは、応募者の名前を貼り付けて「抽選」で当選者と補欠を選びます。抽選の記録を画像で保存して、当選発表の投稿に使えます。',
        ],
      },
    ],
    steps: ['ルーレットの項目、または応募者の名簿を入れる', '全画面にして配信画面に映す', '回す・抽選する（スペースキー）', '記録の画像を保存して発表に使う'],
    faq: [{ q: '罰ゲームやお題のルーレットを毎回使いたい', a: 'ルーレットの項目は端末に自動で保存され、次に開いたときもそのまま使えます。共有 URL をブックマークしておけば、別のパソコンでも同じルーレットを開けます。' }, ...COMMON_FAQ],
    priority: '0.7',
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
    `<meta property="og:image:alt" content="${SITE_NAME} 抽選・ルーレット・チーム分け・あみだくじ">`,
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
        applicationCategory: 'UtilitiesApplication',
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
      name: `${p.id === 'top' ? 'くじ引き' : p.name}の使い方`,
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
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'くじ引きツール（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="fair-h">
  <h2 id="fair-h">公平な乱数と、入力内容の扱い</h2>
  <p>乱数はブラウザの暗号用の乱数（Web Crypto API の crypto.getRandomValues）から作り、範囲をそろえるときは余りの偏りが出ない棄却法を使っています。計算はすべてお使いの端末の中で行い、名簿・結果・履歴は端末のブラウザ（localStorage）にだけ保存します。運営者を含む第三者には送信しません。</p>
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tool="${p.tool}"`);
}
