/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { BUDGET_GUIDE, SAVING_GUIDE_RATE } from './core/defaults.ts';
import { sakidori } from './core/stats.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Kakeibo';
export const APP_NAME_JA = 'かけいぼ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/kakeibo/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Kakeibo';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type QuickTable = { caption: string; head: string[]; rows: string[][]; note?: string };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初の画面（v=画面&s=場所。? なし） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  priority: string;
};

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

// ---- よく出る質問 ----

const FAQ_FREE: Faq = { q: '無料ですか？ 登録やログインは必要ですか？', a: '無料で、会員登録・ログイン・メールアドレスの入力もいりません。ページを開いたらすぐに記帳できます。アプリのインストールも不要で、ホーム画面に追加すればアプリのように使えます。' };
const FAQ_DATA: Faq = { q: 'データはどこに保存されますか？ 外部に送信されませんか？', a: 'データはこの端末のブラウザの中（localStorage）だけに保存し、外部には一切送信しません。運営者のサーバーにも残りません。そのぶん、ブラウザのデータを消したり端末を変えたりすると消えるので、ときどき「設定」→「バックアップを書き出す」で保存してください。' };
const FAQ_MOVE: Faq = { q: '機種変更・端末を変えるときは？', a: '古い端末で「設定」→「バックアップを書き出す」を押し、できたファイル（.json）をメール・AirDrop・クラウドのドライブなどで新しい端末に送ります。新しい端末で Kakeibo を開き、「設定」→「復元する」からそのファイルを選ぶと、記録・予算・定期・カテゴリがそのまま移ります。自動では同期しません。' };
const FAQ_OFFLINE: Faq = { q: '電波がないところでも使えますか？', a: '一度開いたあとは、オフラインでも開いて記帳できます（ホーム画面に追加しておくと便利です）。データは端末の中にあるので、通信量もほとんどかかりません。' };
const FAQ_3TAP: Faq = { q: 'いちばん早い記帳のしかたは？', a: '金額を入れて、カテゴリを押すだけです。たとえば 500 円の食費なら「5」「00」「食費」の 3 タップで記録できます。よく使う項目（毎朝のコーヒーなど）や「前回と同じ」なら 1 タップです。' };
const FAQ_LOCK: Faq = { q: 'パスコードをかけられますか？', a: '「設定」→「パスコード」で 4〜8 桁の数字を設定すると、開くときに聞かれます。家族にちらっと見られないための簡易ロックで、データの暗号化はしていません。忘れるとデータごと消すしかないので、先にバックアップを。' };
const FAQ_PAYDAY: Faq = { q: '給料日（25 日など）から月を始められますか？', a: 'できます。「予算」の「月の始まり（給料日）」を 25 日にすると、11/25〜12/24 のように給料日から次の給料日の前日までを 1 か月として、予算の残り・グラフ・ふりかえりを数えます。' };
const FAQ_CSV: Faq = { q: '銀行やクレジットカードの明細を取り込めますか？', a: '取り込めます。ネットバンキングやカード会社のサイトから明細を CSV で保存し、「設定」→「CSV を読み込む」で選びます。日付・摘要・金額の列を自動で見つけ、店名からカテゴリを推測します。Shift_JIS の CSV も読めます。取り込む前に一覧で確認・修正でき、同じ日・同じ金額の記録がすでにあるものは外しておきます。' };
const FAQ_FORGET: Faq = { q: 'つけ忘れた日があっても大丈夫ですか？', a: '大丈夫です。日付を「昨日」「おととい」や好きな日にして、あとからつけられます。支出がなかった日は「今日は支出なし」を押すと、連続記録が途切れません。何日か空いても責めずに「おかえりなさい」と案内します。' };
const FAQ_FAMILY: Faq = { q: '夫婦・家族で使えますか？', a: '「自分のおこづかい」「家族の生活費」のように家計簿を複数作って切り替えられます。2 人の端末で同じ家計簿を見るには、バックアップを書き出して相手の端末で復元します（自動同期はしません）。' };

const BASE_FAQ = [FAQ_FREE, FAQ_DATA, FAQ_MOVE];

// ---- 表 ----

const guideTable = (take: number): QuickTable => ({
  caption: `手取り ${yen(take)} の予算の目安`,
  head: ['カテゴリ', '割合', '目安'],
  rows: [...BUDGET_GUIDE.map((g) => [g.name, `${Math.round(g.rate * 100)}%`, yen(Math.round((take * g.rate) / 1000) * 1000)]), ['先取り貯金', `${Math.round(SAVING_GUIDE_RATE * 100)}%`, yen(Math.round((take * SAVING_GUIDE_RATE) / 1000) * 1000)]],
  note: '一般的な割合の目安です。住んでいる地域・家族の人数・暮らし方で変わります。アプリの「予算」→「予算の目安」で手取りを入れると、その額で計算してそのまま予算に入れられます。',
});

const sakidoriTable = (): QuickTable => ({
  caption: '先取り貯金の早見表（毎月の額 → 1年・5年・10年）',
  head: ['手取り × 割合', '毎月', '1年', '5年', '10年'],
  rows: (
    [
      [180000, 10],
      [200000, 10],
      [200000, 15],
      [250000, 15],
      [250000, 20],
      [300000, 20],
      [400000, 25],
    ] as const
  ).map(([t, r]) => {
    const s = sakidori(t, r);
    return [`${yen(t)} × ${r}%`, yen(s.perMonth), yen(s.yearly), yen(s.fiveYears), yen(s.tenYears)];
  }),
  note: '賞与と利息は含めていません。100 円単位で丸めています。',
});

const koteihiTable: QuickTable = {
  caption: '固定費を月 3,000 円下げると',
  head: ['期間', '浮くお金'],
  rows: [
    ['1年', yen(36000)],
    ['5年', yen(180000)],
    ['10年', yen(360000)],
    ['30年', yen(1080000)],
  ],
  note: '一度見直せば、何もしなくても毎月効きます。',
};

const cardTable: QuickTable = {
  caption: '締め日と引き落とし日の例（使った日 → 引き落とされる日）',
  head: ['締め・支払い', '11/10 に使った', '11/20 に使った'],
  rows: [
    ['末締め・翌月 27 日払い', '12/27', '12/27'],
    ['15 日締め・翌月 10 日払い', '12/10', '1/10'],
    ['5 日締め・当月 27 日払い', '11/27（12/5 締め分は 12/27）', '12/27'],
  ],
  note: 'カード会社・カードの種類によって違います。引き落とし日が土日祝なら翌営業日のことが多いです。',
};

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: '家計簿',
  title: '家計簿｜無料・登録なしですぐ使える、続けやすい家計簿アプリ｜Kakeibo（かけいぼ）',
  description: '登録なし・無料の家計簿。金額とカテゴリの 3 タップで記帳、予算の残りと 1 日あたり使える額、給料日始まり、グラフ・カレンダー、定期の自動追加、カードの引き落とし日、CSV 取り込み、バックアップ。データは端末の中だけ。オフライン対応。',
  h1: '無料・登録なしの家計簿',
  lead: '金額を入れてカテゴリを押すだけ。予算の残りと「1日あたり使える額」がすぐわかります。データはこの端末の中だけに保存し、外部に送りません。',
  init: '',
  sections: [
    {
      h: 'できること',
      body: [
        '記帳: 金額 → カテゴリのワンタップで記録（3 タップ）。電卓で「300+450」も。よく使う項目・前回と同じ・メモ・支払方法（現金・カード・電子マネー・口座）・日付（昨日・おととい・好きな日）。',
        '予算: 月の予算とカテゴリ別の予算。残り・1 日あたり使える額・このペースだと月末にいくらになるか。80% を超えると「注意」、超えたら「使いすぎ」と色と文字で知らせます。給料日（25 日など）から始まる月にもできます。',
        '見える化: カテゴリ別の円グラフと前月比、6 か月・1 年の収入と支出、固定費と変動費、貯金率、日ごとの支出がわかるカレンダー。',
        '続ける工夫: 連続記録日数、支出がない日の「今日は支出なし」、つけ忘れのやさしい案内、月末のふりかえりと来月の予算の提案、12 種類の達成バッジ。',
        '便利機能: 家賃・通信費・給料などの定期の自動追加、クレジットカードの締め日と引き落とし額、銀行・カードの明細 CSV の読み込みと書き出し、バックアップと復元、家計簿の切り替え（自分・家族）、ホーム画面に追加・オフライン、ダークモード、パスコード。',
      ],
    },
    {
      h: 'データは端末の中だけ',
      body: [
        'Kakeibo はサーバーを持たない家計簿です。記録はこの端末のブラウザの中だけに保存し、金額やメモが外部に送られることはありません。会員登録もないので、メールアドレスやパスワードを預けることもありません。',
        'そのかわり、端末を変えるときはバックアップのファイルで移します。「設定」→「バックアップを書き出す」で保存し、新しい端末で「復元する」から選んでください。',
      ],
    },
  ],
  steps: ['金額を電卓で入れる（例: 5 → 00）', 'カテゴリ（食費など）を押すと、その場で記録される', '「予算」で月の予算を決めると、残りと 1 日あたり使える額が出る'],
  faq: [...BASE_FAQ, FAQ_3TAP, FAQ_PAYDAY, FAQ_CSV, FAQ_OFFLINE, FAQ_LOCK],
  tables: [],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'muryou-touroku-nashi',
    path: 'muryou-touroku-nashi/',
    name: '無料・登録なしの家計簿',
    title: '家計簿アプリ 無料・登録なし｜ログイン不要、開いてすぐ記帳｜Kakeibo',
    description: '会員登録・ログイン・メールアドレスなしで使える無料の家計簿。インストール不要でブラウザからすぐ記帳。データは端末の中だけで外部に送信しません。広告もなく、オフラインでも使えます。',
    h1: '登録なしで使える無料の家計簿',
    lead: '会員登録もログインもいりません。このページの下で、今すぐ記帳を始められます。',
    init: 'v=home',
    sections: [
      {
        h: '登録なしでも安心な理由',
        body: [
          '家計簿アプリの多くは、記録をサーバーに保存するために会員登録が必要です。Kakeibo は記録を端末のブラウザの中だけに保存するので、登録がいりません。金額・メモ・カードの名前などが外部に送られることもありません。',
          '銀行口座やカードとの連携もしないので、ID やパスワードを預ける必要もありません。明細を取り込みたいときは、CSV ファイルを自分で読み込みます。',
        ],
      },
      {
        h: '無料で使える範囲',
        body: ['記帳・予算・グラフ・カレンダー・定期の自動追加・カードの引き落とし・CSV の読み込みと書き出し・バックアップ・複数の家計簿・パスコード、すべて無料です。回数や件数の制限もありません。'],
      },
    ],
    steps: ['このページの「記帳する」で金額を入れる', 'カテゴリを押して記録する', 'ホーム画面に追加すると、次からアプリのように開ける'],
    faq: [FAQ_FREE, FAQ_DATA, FAQ_MOVE, FAQ_OFFLINE, { q: 'どのくらいの件数まで記録できますか？', a: 'ブラウザの保存容量（多くは 5MB 程度）の範囲で、数万件は記録できます。毎日 5 件つけても 10 年以上もつ目安です。' }],
    tables: [],
    priority: '0.9',
  },
  {
    id: 'tsukekata',
    path: 'tsukekata/',
    name: '家計簿のつけ方',
    title: '家計簿のつけ方｜初心者でも続く 5 つのコツと、カテゴリの分け方｜Kakeibo',
    description: '家計簿のつけ方を初心者向けに。まず 1 か月は全部つける、カテゴリは 10 個まで、細かい金額は気にしない、固定費は自動に、月末に 5 分ふりかえる。無料・登録なしの家計簿ですぐ始められます。',
    h1: '家計簿のつけ方（初心者向け）',
    lead: 'きっちりより「続く」が大事。下の家計簿で、今日の分からつけてみましょう。',
    init: 'v=home',
    sections: [
      {
        h: 'はじめての家計簿、5 つのコツ',
        body: [
          '1. まず 1 か月は、予算を決めずに全部つけてみる。何にいくら使っているかがわかると、予算が決めやすくなります。',
          '2. カテゴリは 10 個くらいまで。食費・外食・日用品・交通・趣味・交際費・住居・光熱費・通信費・その他、で十分です。迷ったら「その他」で OK。',
          '3. 1 円単位で合わなくても気にしない。財布の残りと合わせるより、毎日続けるほうが大切です。',
          '4. 家賃・通信費・サブスク・給料は「定期」に登録して自動に。手でつけるのは毎日の買い物だけになります。',
          '5. 月末に 5 分だけふりかえる。使いすぎたカテゴリを 1 つ選んで、来月の予算を少しだけ下げます。',
        ],
      },
      {
        h: 'いつつける？',
        body: ['おすすめは「買ったその場」か「夜寝る前」。Kakeibo は金額とカテゴリの 3 タップなので、レジを離れてすぐつけられます。レシートをまとめてつけるときは、日付を選んで「記録したあとも日付を変えない」をオンにすると速くなります。'],
      },
    ],
    steps: ['金額を入れて、カテゴリを押す（3 タップ）', '支出がなかった日は「今日は支出なし」', '月末に「予算」のふりかえりで、来月の予算を決める'],
    faq: [FAQ_3TAP, FAQ_FORGET, { q: 'レシートは取っておくべき？', a: 'つけ終わったら捨ててかまいません。返品や保証に必要なものだけ残しましょう。メモ欄に店名を入れておくと、あとで「さがす」で見つけられます。' }, FAQ_FREE, FAQ_DATA],
    tables: [],
    priority: '0.9',
  },
  {
    id: 'kantan',
    path: 'kantan/',
    name: '簡単な家計簿',
    title: '簡単な家計簿｜3 タップで記帳、ずぼらでも続く｜Kakeibo（無料・登録なし）',
    description: 'とにかく簡単な家計簿。金額を入れてカテゴリを押すだけの 3 タップ、よく使う項目と前回と同じは 1 タップ。電卓つき。定期は自動で記録。登録なし・無料ですぐ使えます。',
    h1: '簡単な家計簿（3 タップで記帳）',
    lead: '「5」「00」「食費」で 500 円。いちばん少ない手数で記録できるように作りました。',
    init: 'v=home',
    sections: [
      {
        h: '手数を減らすしかけ',
        body: [
          '金額 → カテゴリの順に押すだけ。カテゴリを押した瞬間に記録されるので、「保存」ボタンを探す必要がありません。間違えたらすぐ「取り消す」。',
          'よく使うカテゴリは自動で前に並びます。毎朝のコーヒーのように同じ金額をくり返すものは「よく使う」に出て、1 タップで記録できます。',
          '電卓つきなので「198×3」「300+450」もそのまま入れられます。家賃や給料は「定期」に入れておけば、毎月自動で記録されます。',
        ],
      },
    ],
    steps: ['電卓で金額を入れる', 'カテゴリを押す（これで記録完了）', '同じものは「よく使う」「前回と同じ」から 1 タップ'],
    faq: [FAQ_3TAP, FAQ_FORGET, FAQ_FREE, FAQ_DATA, FAQ_OFFLINE],
    tables: [],
    priority: '0.9',
  },
  {
    id: 'yosan',
    path: 'yosan/',
    name: '予算管理',
    title: '予算管理の家計簿｜月の残りと「1日あたり使える額」がひと目で｜Kakeibo',
    description: '月の予算とカテゴリ別の予算を決めて、残り・1日あたり使える額・月末の見込みを表示。使いすぎは色と文字で注意。給料日始まりの月、来月の予算の提案も。無料・登録なしの家計簿。',
    h1: '予算管理（月の残り・1日あたり）',
    lead: '月の予算を入れると、残りと「今日から毎日いくらまで使えるか」がすぐわかります。',
    init: 'v=budget',
    sections: [
      {
        h: '1 日あたり使える額の計算',
        body: [
          '「予算の残り ÷ 今日を含めた残りの日数」で計算します。たとえば予算 15 万円で、12 月 11 日までに 5 万円使ったら、残り 10 万円 ÷ 21 日 = 1 日あたり 4,761 円です。毎日これを下回れば、月末に予算内におさまります。',
          '使ったペースのまま続けると月末にいくらになるか（見込み）も出します。予算の 80% を超えると「注意」、超えると「使いすぎ」になり、カテゴリ別でも同じように知らせます。',
        ],
      },
      {
        h: '予算の決め方',
        body: [
          'はじめは「手取り − 先取り貯金」を月の予算にして、カテゴリ別は使いすぎやすい食費・外食・趣味だけ決めるのがおすすめです。1 か月記録すると、月末のふりかえりで「直近 3 か月の平均」をもとに来月の予算を提案します。',
        ],
      },
    ],
    steps: ['「予算」で月の予算を入れる', '使いすぎやすいカテゴリにだけ予算を入れる', '毎日「1日あたり使える」を見て、月末にふりかえる'],
    faq: [FAQ_PAYDAY, { q: '予算を超えたらどうなりますか？', a: '残りがマイナスで表示され、「使いすぎ」と出ます。責める表示はしません。月末のふりかえりで、使いすぎたカテゴリと来月の予算の提案を見て、少しずつ近づけていきましょう。' }, { q: '固定費も予算に入れますか？', a: '月の予算は「支出の合計」なので、家賃などの固定費も含めた額にします。固定費を定期に登録しておくと、残りの額が実際に自由に使える額に近づきます。' }, ...BASE_FAQ],
    tables: [guideTable(200000)],
    priority: '0.9',
  },
  {
    id: 'kyuuryoubi',
    path: 'kyuuryoubi/',
    name: '給料日から始まる家計簿',
    title: '給料日から始まる家計簿｜25日始まりの月で予算を管理｜Kakeibo（無料）',
    description: '月の始まりを給料日（25日・20日・10日・月末など）に設定できる家計簿。給料日から次の給料日の前日までを 1 か月として、予算の残り・1日あたり・グラフ・ふりかえりを計算。無料・登録なし。',
    h1: '給料日から始まる家計簿',
    lead: '月の始まりを給料日にすると、「給料が入ってから次の給料まで」でやりくりできます。',
    init: 'v=budget&s=start',
    sections: [
      {
        h: '給料日始まりがいい理由',
        body: [
          '25 日が給料日なのに 1 日始まりの家計簿だと、月の前半はお金があり、後半に足りなくなりがちです。給料日始まりにすると、手元のお金と予算の期間がそろうので、「1 日あたり使える額」がそのまま実感に合います。',
          '設定は「予算」→「月の始まり（給料日）」で 1〜28 日か月末を選ぶだけ。31 日（月末）を選ぶと、2 月は 28 日（うるう年は 29 日）から始まります。',
        ],
      },
    ],
    steps: ['「予算」→「月の始まり」で給料日を選ぶ', '給料を「定期」の収入に登録する', '給料日から次の給料日の前日まででやりくりする'],
    faq: [FAQ_PAYDAY, { q: '給料日が土日で前倒しになる月は？', a: '月の区切りは設定した日のままです。給料が 23 日に入った月は、給料の記録の日付を 25 日にしておくと、その月の収入として数えられます。' }, { q: 'グラフの「年」は給料日始まりになりますか？', a: '年のグラフは暦の月（1 日〜月末）で集計します。月のグラフ・予算・ふりかえりは給料日始まりの月で数えます。' }, ...BASE_FAQ],
    tables: [
      {
        caption: '25 日始まりにしたときの 1 か月',
        head: ['月の名前', '期間'],
        rows: [
          ['11 月 25 日からの月', '11/25〜12/24'],
          ['12 月 25 日からの月', '12/25〜1/24'],
          ['1 月 25 日からの月', '1/25〜2/24'],
        ],
      },
    ],
    priority: '0.8',
  },
  {
    id: 'sakidori-chokin',
    path: 'sakidori-chokin/',
    name: '先取り貯金の計算',
    title: '先取り貯金の計算｜手取りの何%を貯める？ 1年・5年・10年の早見表｜Kakeibo',
    description: '先取り貯金の額を計算。手取りと割合（10%・15%・20%）から毎月・1年・5年・10年の貯金額と、残りで使えるお金・1日あたりを表示。そのまま家計簿の予算に。無料・登録なし。',
    h1: '先取り貯金の計算',
    lead: '手取りと貯金の割合を入れると、毎月の額と、残りで使えるお金がわかります。',
    init: 'v=budget&s=saving',
    sections: [
      {
        h: '先取り貯金とは',
        body: [
          '給料が入ったらすぐ、決めた額を貯金用の口座へ移し、残りのお金で暮らす方法です。「余ったら貯金」だと月末に残らないことが多いですが、先に取り分けると確実に貯まります。銀行の自動積立や定額自動入金を使うと手間がかかりません。',
          '割合の目安は手取りの 10〜20%。はじめは無理のない 10% から始めて、家計簿で使いすぎのカテゴリが見つかったら少しずつ上げていくのがおすすめです。',
        ],
      },
      {
        h: '家計簿とあわせて使う',
        body: ['計算した結果は「この内容で月の予算を決める」で、そのまま家計簿の月の予算（使えるお金）にできます。毎日「1日あたり使える額」を見ながら暮らせば、先取りした分に手をつけずにすみます。'],
      },
    ],
    steps: ['毎月の手取りを入れる', '貯金にまわす割合を選ぶ（10〜20%）', '「この内容で月の予算を決める」で予算にする'],
    faq: [
      { q: '先取り貯金はいくらが目安？', a: '手取りの 10〜20% がよく言われる目安です。手取り 20 万円なら 2〜4 万円。家賃が高い・子育て中などで難しいときは 5% からでも、毎月続けることが大切です。' },
      { q: 'ボーナスはどうしますか？', a: '賞与の手取りと、そこから貯金する割合（30% など）を入れると、年 2 回ぶんを 1 年の額に足して計算します。' },
      { q: '利息は入っていますか？', a: '入っていません。預金の利息や投資の運用益は含めず、積み立てた額の合計だけを出しています。' },
      ...BASE_FAQ,
    ],
    tables: [sakidoriTable()],
    priority: '0.8',
  },
  {
    id: 'koteihi',
    path: 'koteihi/',
    name: '固定費の見直し',
    title: '固定費の見直し｜家計簿で毎月の固定費と1年の額をチェック｜Kakeibo',
    description: '家賃・通信費・保険・サブスク・光熱費などの固定費を家計簿で一覧に。月と1年の額、固定費と変動費の割合をグラフで。見直しのポイントつき。定期の自動追加で手間なし。無料・登録なし。',
    h1: '固定費の見直し',
    lead: '毎月かならず出ていくお金を一覧にして、1 年でいくらになるかを見てみましょう。',
    init: 'v=graph&s=fixed',
    sections: [
      {
        h: '固定費から見直すのがいい理由',
        body: [
          '食費などの変動費は毎日のがまんが必要ですが、固定費は一度見直せば、あとは何もしなくても毎月効きます。月 3,000 円下げると 1 年で 36,000 円、10 年で 36 万円です。',
          'Kakeibo では、カテゴリごとに「固定費」の印をつけられます（住居・水道光熱費・通信費・サブスク・保険がはじめから固定費）。グラフの画面で固定費と変動費の割合、固定費の一覧と 1 年の額がわかります。',
        ],
      },
      {
        h: '見直しのチェックリスト',
        body: ['通信費: 格安プラン・家族割・光回線とのセット。サブスク: この 1 か月で使ったか。保険: 保障の重なり（共済・勤務先・カードの付帯保険）。電気・ガス: 契約アンペア・料金プラン。住居: 更新のときの家賃交渉、住宅ローンの借り換え。'],
      },
    ],
    steps: ['家賃・通信費・サブスクなどを「定期」に登録する', '「グラフ」で固定費の一覧と 1 年の額を見る', '大きいものから 1 つずつ見直す'],
    faq: [{ q: '固定費と変動費の違いは？', a: '固定費は毎月ほぼ同じ額が出ていくもの（家賃・通信費・保険・サブスクなど）、変動費は月によって変わるもの（食費・外食・日用品・趣味など）です。電気代は季節で変わりますが、Kakeibo では固定費として数えています（カテゴリの設定で変えられます）。' }, { q: '固定費の割合はどのくらいが目安？', a: '手取りの 50% 以下がひとつの目安と言われます。家賃が手取りの 25〜30% を超えていると、ほかを削っても苦しくなりがちです。' }, ...BASE_FAQ],
    tables: [koteihiTable],
    priority: '0.8',
  },
  {
    id: 'hitorigurashi',
    path: 'hitorigurashi/',
    name: '一人暮らしの家計簿',
    title: '一人暮らしの家計簿｜手取り別の予算の目安（食費・家賃・光熱費）｜Kakeibo',
    description: '一人暮らしの家計簿と予算の目安。手取りから家賃・食費・光熱費・通信費などの目安を計算して、そのまま予算に。3 タップで記帳、1日あたり使える額も。無料・登録なし。',
    h1: '一人暮らしの家計簿と予算の目安',
    lead: '手取りを入れると、カテゴリ別の予算の目安がわかり、そのまま家計簿の予算にできます。',
    init: 'v=budget&s=guide',
    sections: [
      {
        h: '一人暮らしの予算の考え方',
        body: [
          '家賃は手取りの 25〜30% 以内、食費（自炊）は 15% くらい、先取り貯金は 10〜15% が目安です。はじめての一人暮らしは、思ったより日用品と光熱費がかかります。最初の 1〜2 か月は記録して、自分の実際の額を知るのがおすすめです。',
          '下の早見表は手取り 18 万円の例です。アプリの「予算の目安」で自分の手取りを入れると、その額で計算して、ボタン 1 つでカテゴリ別の予算に入れられます。',
        ],
      },
    ],
    steps: ['「予算の目安」に毎月の手取りを入れる', '「この目安を予算に入れる」を押す', '1〜2 か月記録して、実際に合わせて直す'],
    faq: [{ q: '一人暮らしの食費はいくらが目安？', a: '自炊中心なら月 3〜4 万円、外食が多いと 5〜6 万円が目安です。Kakeibo では「食費」と「外食」を分けて記録できるので、どちらが多いかがわかります。' }, FAQ_3TAP, ...BASE_FAQ],
    tables: [guideTable(180000)],
    priority: '0.8',
  },
  {
    id: 'fuufu',
    path: 'fuufu/',
    name: '夫婦・家族の家計簿',
    title: '夫婦・家族の家計簿｜自分用と家族用を分けて記録、バックアップで共有｜Kakeibo',
    description: '夫婦・家族で使える家計簿。「家族の生活費」「自分のおこづかい」のように家計簿を複数作って切り替え。カテゴリ・予算・定期は家計簿ごと。登録なし・無料。データは端末の中だけ。',
    h1: '夫婦・家族の家計簿',
    lead: '家計簿をいくつでも作って切り替えられます。生活費とおこづかいを分けて記録しましょう。',
    init: 'v=settings&s=books',
    sections: [
      {
        h: '分けると続けやすい',
        body: [
          '家族の生活費と自分のおこづかいを 1 つにまとめると、どちらの予算も見えにくくなります。Kakeibo では家計簿を分けて、上の切り替えでいつでも行き来できます。カテゴリ・予算・定期・カードは家計簿ごとに持てます。',
          '夫婦で同じ家計簿を見たいときは、片方の端末で「バックアップを書き出す」、もう片方で「復元する」。データはサーバーを通らないので、家計の情報が外に出ません（そのかわり自動の同期はしません）。',
        ],
      },
      {
        h: '夫婦の家計管理のパターン',
        body: ['共通口座型: 2 人が毎月決まった額を共通口座に入れ、生活費はそこから。家計簿は「生活費」を 1 つ。おこづかい制: 収入を 1 か所に集め、それぞれに決まった額のおこづかい。家計簿は「家族」と「自分」。'],
      },
    ],
    steps: ['「設定」→「家計簿の切り替え」で新しい家計簿を作る', '上の切り替えで家計簿を選んで記帳する', '共有したいときはバックアップを書き出して、相手の端末で復元する'],
    faq: [FAQ_FAMILY, { q: '家計簿を消すとどうなりますか？', a: 'その家計簿の記録・予算・定期・カードが消えます。ほかの家計簿には影響しません。元に戻せないので、心配なら先にバックアップを書き出してください。' }, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
  {
    id: 'csv-torikomi',
    path: 'csv-torikomi/',
    name: 'CSV で明細を取り込む家計簿',
    title: '家計簿に CSV を取り込む｜銀行・クレジットカードの明細を自動で分類｜Kakeibo',
    description: '銀行・クレジットカードの明細 CSV を家計簿に取り込み。日付・摘要・金額の列を自動で判定し、店名からカテゴリを推測。Shift_JIS 対応、重複チェック、取り込む前に確認・修正。CSV の書き出しも。無料・登録なし。',
    h1: 'CSV で明細を取り込む',
    lead: '銀行やカードの明細の CSV ファイルを選ぶだけ。ファイルはこの端末の中で読み、送信しません。',
    init: 'v=settings&s=data',
    sections: [
      {
        h: '読み込める形式',
        body: [
          '見出しの行に「日付・ご利用日・取引日」「摘要・ご利用店名・内容」「お引出し・お預入れ・ご利用金額・出金・入金・金額」などがある CSV を自動で判定します。見出しの前に口座番号などの行があっても、見出しを探して読みます。見出しのない CSV も、日付と金額の列を推測します。',
          '文字コードは UTF-8 と Shift_JIS（多くの銀行・カード会社の形式）に対応。金額の「1,200」「¥1,200」、日付の「2026/12/01」「2026年12月1日」「20261201」も読めます。',
        ],
      },
      {
        h: '取り込みの流れ',
        body: ['明細の種類（カード・口座など）を選んで CSV を選ぶと、取り込む前に一覧で確認できます。店名から推測したカテゴリはその場で直せます。すでに同じ日・同じ金額の記録があるものは、はじめからチェックを外しています。Kakeibo で書き出した CSV もそのまま読み戻せます。'],
      },
    ],
    steps: ['ネットバンキング・カード会社のサイトで明細を CSV で保存する', '「設定」→「CSV を読み込む」でファイルを選ぶ', '一覧でカテゴリを確かめて「取り込む」'],
    faq: [FAQ_CSV, { q: '銀行やカードと自動で連携できますか？', a: '自動連携はしません。ID・パスワードを預けずにすむかわりに、CSV を自分で保存して読み込みます。月に 1 回まとめて取り込むと手間が少なくなります。' }, { q: 'Excel で開ける CSV を書き出せますか？', a: '「設定」→「CSV を書き出す」で、日付・種類・カテゴリ・金額・支払方法・カード・メモの CSV を書き出せます。Excel で文字化けしないよう BOM つき UTF-8 にしています。' }, ...BASE_FAQ],
    tables: [
      {
        caption: '自動で判定する列の名前（例）',
        head: ['項目', '列の名前'],
        rows: [
          ['日付', '日付・ご利用日・取引日・お取引日・年月日'],
          ['内容', '摘要・ご利用店名・内容・取引内容・メモ'],
          ['支出', 'お引出し・出金・ご利用金額・お支払金額'],
          ['収入', 'お預入れ・入金'],
          ['符号つき', '金額（マイナスは支出、プラスは収入）'],
        ],
      },
    ],
    priority: '0.8',
  },
  {
    id: 'kurejitto',
    path: 'kurejitto/',
    name: 'クレジットカードの家計簿',
    title: 'クレジットカードの家計簿｜締め日・引き落とし日と金額がわかる｜Kakeibo',
    description: 'クレジットカード払いを家計簿に。締め日と引き落とし日を登録すると、次の引き落とし額と利用期間を表示。使った日に記録するので予算は使った月で管理。カード明細の CSV 取り込みも。無料・登録なし。',
    h1: 'クレジットカードの家計簿（引き落とし日と金額）',
    lead: 'カードの締め日と引き落とし日を登録すると、次にいくら引き落とされるかがわかります。',
    init: 'v=settings&s=cards',
    sections: [
      {
        h: 'カード払いのつけ方',
        body: [
          'カードで買ったものは、使った日に「カード」として記録します。家計簿の予算は使った月で数えるので、使いすぎにすぐ気づけます。引き落としの日に同じ額をもう一度つける必要はありません（二重になります）。',
          'カードを登録すると、締め日で区切った利用分の合計と引き落とし日を表示します。口座に足りるかの確認に使えます。カード番号は入れないでください。名前（例: いつものカード）だけで大丈夫です。',
        ],
      },
    ],
    steps: ['「設定」→「クレジットカード」で締め日と引き落とし日を登録', '記帳で支払方法を「カード」にして記録', '「次の引き落とし」で金額と日付を確かめる'],
    faq: [{ q: '分割払い・リボ払いには対応していますか？', a: '分割・リボの手数料や回数の計算はしていません。買ったときに総額を記録するか、毎月の支払額を「定期」に登録してください。' }, { q: 'カードの明細を取り込めますか？', a: 'カード会社のサイトから明細を CSV で保存して、「設定」→「CSV を読み込む」で取り込めます。明細の種類を「カード」にすると、カード払いとして記録します。' }, ...BASE_FAQ],
    tables: [cardTable],
    priority: '0.7',
  },
  {
    id: 'tsuzukeru-kotsu',
    path: 'tsuzukeru-kotsu/',
    name: '家計簿を続けるコツ',
    title: '家計簿が続かない人へ｜続けるコツ 7 つと、三日坊主にならないしかけ｜Kakeibo',
    description: '家計簿が続かない理由と続けるコツ。完璧を目指さない、つける場所とタイミングを決める、支出なしの日も記録、固定費は自動に。連続記録日数・バッジ・やさしいつけ忘れ案内つきの無料家計簿。',
    h1: '家計簿を続けるコツ',
    lead: '続かないのは意志が弱いからではなく、手間が多いから。手間を減らすしかけを使いましょう。',
    init: 'v=home&s=habit',
    sections: [
      {
        h: '続けるコツ 7 つ',
        body: [
          '1. 完璧を目指さない。1 円単位で合わなくても、つけ忘れがあっても OK。',
          '2. つけるタイミングを決める。「レジを離れたら」「夜、歯をみがく前」など。',
          '3. 手間を減らす。3 タップで記帳、よく使う項目は 1 タップ、固定費と給料は定期で自動に。',
          '4. 支出がない日も記録する。「今日は支出なし」を押すと連続記録が続き、習慣になります。',
          '5. 空いても気にしない。何日か空いたら、覚えている分だけつけて再開。',
          '6. 月末に 5 分だけふりかえる。数字を見るのが楽しみになると続きます。',
          '7. ホーム画面に置く。開くまでの手間がいちばんのハードルです。',
        ],
      },
      {
        h: '続けたくなるしかけ',
        body: ['Kakeibo には、連続記録日数（今日まだでも昨日まで続いていれば途切れません）、12 種類の達成バッジ（三日坊主こえ・一週間つづいた・予算内でやりくり など）、責めないつけ忘れの案内、月末のふりかえりがあります。'],
      },
    ],
    steps: ['ホーム画面に追加する', '毎日決まったタイミングで 3 タップ記帳', '支出なしの日は「今日は支出なし」、月末にふりかえり'],
    faq: [FAQ_FORGET, { q: '連続記録はどう数えますか？', a: '記帳した日、または「今日は支出なし」を押した日を数えます。今日まだつけていなくても、昨日まで続いていれば途切れていない扱いです。いちばん長い記録も残ります。' }, FAQ_3TAP, ...BASE_FAQ],
    tables: [],
    priority: '0.8',
  },
  {
    id: 'calendar',
    path: 'calendar/',
    name: 'カレンダーの家計簿',
    title: 'カレンダーで見る家計簿｜日ごとの支出が色でわかる｜Kakeibo（無料・登録なし）',
    description: 'カレンダー表示の家計簿。日ごとの支出額と、使った日ほど濃くなる色で、お金を使う日のくせがわかる。日付を押すとその日の記録、検索も。無料・登録なし、データは端末の中だけ。',
    h1: 'カレンダーで見る家計簿',
    lead: '日ごとの支出をカレンダーで。多く使った日ほど色が濃くなります。',
    init: 'v=list',
    sections: [
      {
        h: 'カレンダーでわかること',
        body: [
          '週末にまとめて使っている、給料日のあとに多い、など自分のお金のくせが見えてきます。日付を押すとその日の記録だけを表示し、記録を押すと金額・日付・カテゴリを直せます。',
          'メモ・カテゴリ・金額で「さがす」こともできます。「先月のあのお店、いくらだった？」がすぐわかります。',
        ],
      },
    ],
    steps: ['「カレンダー」を開く', '色の濃い日を押して、何に使ったかを見る', '‹ › で前後の月へ'],
    faq: [{ q: 'カレンダーは給料日始まりになりますか？', a: 'カレンダーは暦の月（1 日〜月末）で表示します。予算・月のグラフ・ふりかえりは給料日始まりの設定に合わせます。' }, FAQ_FORGET, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。家計簿のデータはサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image" content="${esc(o.siteUrl)}og.png">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${SITE_NAME} 無料・登録なしの家計簿">`,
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
        applicationCategory: 'FinanceApplication',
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
      name: `${p.id === 'top' ? '家計簿' : p.name}の使い方`,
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
    p.id === 'top' ? '' : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>`;
  return `${crumb}<h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p>`;
}

function tableHtml(t: QuickTable, i: number): string {
  const head = t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('');
  const rows = t.rows
    .filter((r) => r.length)
    .map((r) => `<tr>${r.map((c, j) => (j === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`)
    .join('');
  return `<div class="quick-wrap" role="region" aria-labelledby="qt-${i}" tabindex="0"><table class="quick"><caption id="qt-${i}">${esc(t.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>${t.note ? `<p class="quick-note">${esc(t.note)}</p>` : ''}`;
}

/** 説明・表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表・目安</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '家計簿（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（データは端末の中だけ・送信しません）</h2>
  <p>記録した金額・メモ・予算などは、この端末のブラウザ（localStorage）にだけ保存し、外部には一切送信しません。運営者のサーバーにも残りません。ブラウザのデータを消したり、端末を変えたりすると消えるので、ときどき「設定」→「バックアップを書き出す」で保存してください。端末を変えるときは、そのファイルを新しい端末で「復元する」から選びます。</p>
  <p>計算はブラウザの中だけで行い、入力した時間・名前・記録は外部に送信しません。設定や記録は端末のブラウザ（localStorage）にだけ保存されます。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別の家計簿の使い方</h2>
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
      <li><a href="${base}yosan/">予算管理</a></li>
      <li><a href="${base}tsukekata/">家計簿のつけ方</a></li>
      <li><a href="${base}csv-torikomi/">CSV の取り込み</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">データはこの端末の中だけに保存し、外部に送信しません。端末を変えるときはバックアップで移してください。</p>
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-init="${esc(p.init)}"`);
}
