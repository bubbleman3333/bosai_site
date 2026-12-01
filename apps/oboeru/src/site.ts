/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { plain } from './core/markup.ts';
import { SIZES } from './core/print.ts';
import { sampleById, sampleRows } from './core/samples.ts';
import { newSrs, review } from './core/srs.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Oboeru';
export const APP_NAME_JA = 'おぼえる';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/oboeru/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Oboeru';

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
  /** 最初の画面（v=画面&sample=サンプル&mode=学習の形式&s=場所。? なし） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  priority: string;
};

// ---- よく出る質問 ----

const FAQ_FREE: Faq = { q: '無料ですか？ 登録やログインは必要ですか？', a: '無料で、会員登録・ログイン・メールアドレスの入力もいりません。ページを開いたらすぐにカードを作って覚えはじめられます。インストールも不要で、ホーム画面に追加すればアプリのように開けます。' };
const FAQ_DATA: Faq = { q: '作ったカードはどこに保存されますか？ 外部に送信されませんか？', a: 'カード・画像・学習の記録はこの端末のブラウザの中（localStorage）だけに保存し、外部には一切送信しません。運営者のサーバーにも残りません。ブラウザのデータを消すと消えるので、ときどき「設定」→「バックアップを書き出す」で保存してください。' };
const FAQ_MOVE: Faq = { q: '機種変更・パソコンとスマホで使い分けるには？', a: '「設定」→「バックアップを書き出す」でできたファイル（.json）を、新しい端末で「復元する」から選ぶと、デッキ・カード・復習の予定・記録がそのまま移ります。自動では同期しません。カードだけなら CSV の書き出しと取り込みでも移せます。' };
const FAQ_SRS: Faq = { q: '次に復習する日はどう決まりますか？', a: '答えを見たあと「もう一度・難しい・普通・簡単」の 4 段階で自己評価すると、覚えている度合いに合わせて次の復習日を決めます（間隔反復）。はじめは 1 日後、次は 3 日後、その次は 1 週間後…と、覚えているカードほど間隔がのび、忘れたカードは今日もう一度出ます。ボタンに次の復習日の目安が出ます。' };
const FAQ_LIMIT: Faq = { q: '1 日に何枚くらい学習すればいいですか？', a: 'はじめは新しいカードを 1 日 10〜20 枚がおすすめです（設定で変えられます）。新しいカードを増やしすぎると、数日後の復習が多くなって続きにくくなります。復習の予定はカレンダーで確かめられます。' };
const FAQ_CSV: Faq = { q: 'Excel やスプレッドシートの単語リストを取り込めますか？', a: 'できます。表・裏（・メモ・タグ）の列を選んでコピーし、「カード」→「まとめて登録」に貼り付けるだけです。CSV・TSV ファイルも読めます。セルの中の改行やカンマもそのまま取り込み、すでにある表と同じカードは「重複」と表示して外せます。' };
const FAQ_OFFLINE: Faq = { q: '電波がないところでも使えますか？', a: '一度開いたあとは、オフラインでも開いて学習できます（ホーム画面に追加しておくと便利です）。通学の電車の中でも使えます。' };
const FAQ_KEYS: Faq = { q: 'キーボードやスワイプで操作できますか？', a: 'パソコンではスペースキーで答えを見て、1〜4 キーで評価できます。スマホではカードを左にスワイプで「もう一度」、右にスワイプで「普通」です。' };

const BASE_FAQ = [FAQ_FREE, FAQ_DATA, FAQ_MOVE];

// ---- 表 ----

/** 「普通」で答え続けたときの復習の間隔 */
function goodChain(): string[][] {
  let s = newSrs();
  let day = '2027-01-01';
  const rows: string[][] = [];
  for (let i = 1; i <= 7; i++) {
    const next = review(s, 3, day);
    rows.push([`${i} 回目`, `${next.interval} 日後`, `${Number(next.due.slice(5, 7))}/${Number(next.due.slice(8))}`]);
    s = next;
    day = next.due;
  }
  return rows;
}

const chainTable = (): QuickTable => ({
  caption: '1/1 に覚えたカードを毎回「普通」で答えたときの復習の予定',
  head: ['復習', '間隔', '次の復習日'],
  rows: goodChain(),
  note: '「難しい」なら短く、「簡単」なら長くなります。忘れた（もう一度）ときは今日もう一度出て、そこから数え直します。',
});

const syntaxTable: QuickTable = {
  caption: 'カードに使える書き方',
  head: ['書き方', '例', '表示'],
  rows: [
    ['ふりがな', '漢字《かんじ》', '漢字の上に「かんじ」'],
    ['ふりがな（範囲）', '｜東京都《とうきょうと》', '東京都の上に「とうきょうと」'],
    ['穴埋め（赤シート）', '日本の首都は{{東京}}', '「東京」を隠して出題'],
    ['穴埋めのヒント', '{{沸騰::ふっとう}}', '隠したところに「ふっとう」'],
    ['上つき', 'x^2・10^{-3}', 'x²・10⁻³'],
    ['下つき', 'H_2O・a_{n}', 'H₂O・aₙ'],
    ['ルート・不等号', 'sqrt(2)・<=・>=・!=', '√2・≤・≥・≠'],
    ['答えが複数', '始める；始まる', '入力モードでどちらも正解'],
  ],
};

const sampleTable = (id: string, caption: string, head: string[], limit = 60, note?: string): QuickTable => {
  const s = sampleById(id)!;
  return { caption, head, rows: sampleRows(s).slice(0, limit).map((r) => [plain(r.front), plain(r.back), ...(head.length > 2 ? [r.note] : [])]), note };
};

const differTable = (): QuickTable => {
  const s = sampleById('todoufuken')!;
  return {
    caption: '県名と県庁所在地の名前がちがう都道府県',
    head: ['都道府県', '県庁所在地'],
    rows: sampleRows(s)
      .filter((r) => r.note.includes('ちがう') || r.front === '東京都' || r.front === '埼玉県' || r.front === '三重県' || r.front === '北海道')
      .map((r) => [r.front, r.back]),
    note: '北海道は「道庁所在地」、東京都は都庁のある新宿区。テストでは「東京」と答える場合もあります。',
  };
};

const sizeTable: QuickTable = {
  caption: '印刷のサイズ（A4 縦 1 枚あたり）',
  head: ['サイズ', '1 枚の大きさ', '枚数'],
  rows: Object.values(SIZES).map((s) => [s.label.replace(/（.*/, ''), `${s.w}×${s.h}mm`, `${s.cols * s.rows} 枚（${s.cols} 列 × ${s.rows} 行）`]),
  note: '両面印刷は「長辺とじ」を選ぶと、裏返したときに表と裏が重なります（裏のページは左右を反転して並べています）。',
};

const forgetTable: QuickTable = {
  caption: '復習のタイミングの目安（よく言われる考え方）',
  head: ['いつ', '復習のねらい'],
  rows: [
    ['覚えた日', 'その日のうちにもう一度。すぐ忘れる分を拾う'],
    ['翌日', '寝たあとに思い出せるか確かめる'],
    ['3 日後', '思い出せたら次は少し先へ'],
    ['1 週間後', '思い出せれば記憶が安定しはじめる'],
    ['2〜3 週間後', 'ここで覚えていれば「定着」'],
    ['1〜2 か月後', '忘れかけたころに思い出すと、長く残る'],
  ],
  note: '人や内容によってちがいます。Oboeru では、自己評価に合わせて間隔を自動で調整します。',
};

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: '暗記カード',
  title: '暗記カード・単語帳を無料で作成｜忘れる前に復習する間隔反復｜Oboeru（おぼえる）',
  description: '登録なし・無料の暗記カード（単語帳・フラッシュカード）。忘れる前に復習日を自動で決める間隔反復、入力・4択・赤シートの穴埋め、Excel/CSV から一括登録、読み上げ、印刷用の単語カード。データは端末の中だけ。',
  h1: '無料で作れる暗記カード・単語帳',
  lead: '表と裏を書いて、めくって、4 段階で自己評価するだけ。忘れそうなころに復習日がやってくるので、覚えたことが長く残ります。',
  init: '',
  sections: [
    {
      h: 'できること',
      body: [
        'カード: 表・裏・メモ・タグ、デッキ（フォルダ）、画像（端末内）、ふりがな（漢字《かんじ》）、x^2 や H_2O の簡易数式。Excel・スプレッドシートからの貼り付けや CSV/TSV でまとめて登録、CSV の書き出し、重複チェック。',
        '学習: 間隔反復（4 段階の自己評価で次の復習日を自動で決める）、今日の復習と新しいカードの上限、めくる・入力して答える（表記のゆれを許す）・4 択（同じデッキから選択肢を自動で作る）・赤シート（{{ }} で隠した穴埋め）、表裏の入れ替え、シャッフル、苦手だけ。',
        '記録: 連続日数、今日の目標、正答率、習熟度の分布、復習予定のカレンダー、苦手ランキング。',
        '便利機能: 読み上げ（端末の音声）、キーボード操作（スペースでめくる、1〜4 で評価）、スマホのスワイプ、印刷用の単語カード（A4・切り取り線・両面印刷で表裏が合う）、バックアップ、ダークモード、オフライン。',
        'サンプルデッキ: 中学英単語・都道府県と県庁所在地・元素記号・ことわざ・赤シートの例をすぐ試せます。',
      ],
    },
    {
      h: 'なぜ「忘れる前に復習」なのか',
      body: [
        '一度覚えたことも、時間がたつと少しずつ忘れていきます。忘れきる前に思い出すと記憶が強くなり、次に忘れるまでの時間がのびます。Oboeru は、覚えている度合い（自己評価）から「忘れかけるころ」を見積もって復習日を決めるので、全部を毎日くり返すよりずっと少ない時間で覚えられます。',
      ],
    },
  ],
  steps: ['デッキを作って、表と裏を書く（貼り付けでまとめて登録もできる）', '「学習をはじめる」で、めくって答えを確かめる', '「もう一度・難しい・普通・簡単」で評価すると、次の復習日が決まる'],
  faq: [FAQ_SRS, ...BASE_FAQ, FAQ_CSV, FAQ_LIMIT, FAQ_KEYS, FAQ_OFFLINE],
  tables: [syntaxTable],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'anki-card',
    path: 'anki-card/',
    name: '暗記カードの作成',
    title: '暗記カード作成 無料｜Web で作ってすぐ覚えられる、登録なしの暗記カード｜Oboeru',
    description: '暗記カードを無料で作成。表・裏・メモ・タグ・画像・ふりがな、デッキ分け、Excel から貼り付けで一括登録。めくる・入力・4択・赤シートで学習し、復習日は自動。登録なし、データは端末の中だけ。',
    h1: '暗記カードを無料で作成',
    lead: '紙の暗記カードのように表と裏を書くだけ。作ったらその場で覚えはじめられます。',
    init: 'v=cards',
    sections: [
      {
        h: '紙の暗記カードより便利なところ',
        body: [
          '書き直し・並べ替え・シャッフルが一瞬。覚えたカードは出る間隔が自動でのび、苦手なカードだけをくり返せます。リングを外して仕分ける手間がありません。',
          '表に画像を入れたり、漢字にふりがなをつけたり（漢字《かんじ》）、x^2 のような簡単な数式も書けます。紙に印刷して持ち歩くこともできます。',
        ],
      },
      {
        h: 'よいカードの作り方',
        body: ['1 枚に 1 つのことだけ。答えは短く（長い説明はメモ欄へ）。似たもの同士は表に区別のヒントを。自分の言葉で書くと覚えやすくなります。'],
      },
    ],
    steps: ['「カード」でデッキを選ぶ（または新しく作る）', '表と裏を書いて「追加」（Ctrl+Enter でも追加）', '「学習」でめくって評価する'],
    faq: [{ q: '1 つのデッキに何枚まで入れられますか？', a: '枚数の制限はありません。ブラウザの保存容量（多くは 5MB 程度）の範囲で、文字だけのカードなら数万枚入ります。画像は縮小して保存しますが、たくさん入れると容量を使うので、残りの目安を「設定」に表示しています。' }, FAQ_SRS, FAQ_CSV, ...BASE_FAQ],
    tables: [syntaxTable],
    priority: '0.9',
  },
  {
    id: 'tangochou',
    path: 'tangochou/',
    name: '単語帳の作成',
    title: '単語帳 作成 Web｜自分だけの単語帳を無料で、復習日は自動｜Oboeru',
    description: 'Web で単語帳を作成。単語と意味を入れるだけ、Excel の単語リストは貼り付けで一括登録。読み上げ、入力して答える、4 択、印刷用の単語カードも。登録なし・無料で、データは端末の中だけ。',
    h1: '自分だけの単語帳を Web で作成',
    lead: '教科書や問題集で出てきた単語を、その日のうちに単語帳へ。復習の日はアプリが覚えています。',
    init: 'v=cards',
    sections: [
      {
        h: '単語帳を作るコツ',
        body: [
          '単語は「出てきたときに」入れるのがいちばん覚えます。意味は 1〜2 個にしぼり、例文はメモ欄に。タグ（中1・動詞・第3章 など）をつけておくと、あとで探しやすくなります。',
          '単語のリストがすでに Excel やスプレッドシートにあるなら、2 列を選んでコピーし、「まとめて登録」に貼り付けるだけで単語帳になります。',
        ],
      },
    ],
    steps: ['デッキ（例: 英単語 第1章）を作る', '単語と意味を入れる（貼り付けでまとめても OK）', '毎日「今日の復習」をこなす'],
    faq: [FAQ_CSV, { q: '発音を聞けますか？', a: '🔊 ボタンで端末の音声で読み上げます。英単語は英語の音声、日本語は日本語の音声を自動で選びます。外部への通信はしません。' }, FAQ_LIMIT, ...BASE_FAQ],
    tables: [],
    priority: '0.9',
  },
  {
    id: 'flashcard',
    path: 'flashcard/',
    name: 'フラッシュカード',
    title: 'フラッシュカード 無料｜めくって覚える Web のフラッシュカード｜Oboeru',
    description: '無料のフラッシュカード。スペースキーやタップでめくり、4 段階で自己評価。スワイプ操作、表裏の入れ替え、シャッフル、苦手だけの復習。登録なしでブラウザからすぐ使えます。',
    h1: 'めくって覚えるフラッシュカード',
    lead: 'カードをタップ（スペースキー）でめくって、思い出せたかを 4 段階で。テンポよくくり返せます。',
    init: 'v=study&sample=eitango',
    sections: [
      {
        h: 'テンポよく回すしかけ',
        body: [
          'パソコンはスペースでめくって 1〜4 で評価、スマホは左右のスワイプで評価。手を止めずに次のカードへ進めます。評価を間違えたら「1 つ戻す」。',
          '「表裏を入れ替える」で意味から単語を思い出す練習、「シャッフル」で順番の記憶に頼らない練習ができます。',
        ],
      },
    ],
    steps: ['デッキを選んで「めくる」を選ぶ', 'カードをタップしてめくる', '思い出せたかを 4 段階で評価する'],
    faq: [FAQ_KEYS, FAQ_SRS, ...BASE_FAQ],
    tables: [],
    priority: '0.8',
  },
  {
    id: 'eitango',
    path: 'eitango/',
    name: '英単語の暗記',
    title: '英単語 暗記 アプリ 無料｜読み上げ・入力・4択で覚える英単語帳｜Oboeru',
    description: '英単語の暗記に使える無料の単語帳。英語の読み上げ、スペルを入力して答える（1 文字ちがいは「おしい」）、4 択、意味から英語を思い出す表裏の入れ替え。中学英単語のサンプルつき。登録なし。',
    h1: '英単語を覚える（読み上げ・スペル入力・4 択）',
    lead: '中学英単語のサンプル（自作の例文つき）で、すぐに試せます。自分の単語帳も作れます。',
    init: 'v=study&sample=eitango',
    sections: [
      {
        h: '英単語を覚える 3 つの練習',
        body: [
          '1. 見て意味を言う（めくる）。2. 意味を見て英語を書く（表裏を入れ替えて「入力」）。3. 聞いて意味を思い出す（読み上げ）。同じ単語を別の方向から思い出すと、使える語彙になります。',
          'スペルの入力は大文字小文字・前後の空白を気にしません。1 文字だけのまちがいは「おしい」と表示し、評価は自分で選べます。',
        ],
      },
    ],
    steps: ['サンプル「中学英単語」か、自分の単語帳を選ぶ', '「入力」や「4 択」を選んで学習する', '🔊 で発音を確かめる'],
    faq: [{ q: '英語の発音は正確ですか？', a: '端末（OS・ブラウザ）に入っている音声で読み上げます。端末によって声や発音が少しちがいます。速さは設定で変えられます。' }, { q: '中学英単語は全部入っていますか？', a: 'サンプルはよく使う 40 語だけです。教科書や単語集の単語は、自分で追加するか、リストを貼り付けて取り込んでください。' }, FAQ_SRS, ...BASE_FAQ],
    tables: [sampleTable('eitango', 'サンプル「中学英単語（一部）」の単語', ['英語', '意味', '例文（自作）'], 15, '全 40 語。例文はこのアプリのために作った短い文です。')],
    priority: '0.9',
  },
  {
    id: 'shikaku',
    path: 'shikaku/',
    name: '資格試験の暗記',
    title: '資格 暗記 カード｜用語・数字・法令を覚える無料の暗記カード｜Oboeru',
    description: '資格試験の暗記に。用語と定義、数字、条文の穴埋め（赤シート）をカードにして、忘れる前に自動で復習。Excel の一問一答を貼り付けで登録、苦手だけ復習、試験日までの予定をカレンダーで。登録なし・無料。',
    h1: '資格試験の暗記カード',
    lead: '仕事と両立しながらの勉強でも、毎日の復習を少しずつ。覚えたものは出る間隔がのびるので、時間を苦手に使えます。',
    init: 'v=cards&s=import',
    sections: [
      {
        h: '資格の勉強での使い方',
        body: [
          '用語 → 定義、数字（〇日以内・〇%）、条文の穴埋め（{{ }} で隠す）をカードにします。問題集で間違えたところだけをカードにすると、むだがありません。',
          'スキマ時間に「今日の復習」をこなし、週末に「苦手だけ」をまとめて。記録の画面で、正答率と苦手ランキング、この先の復習の予定がわかります。',
        ],
      },
    ],
    steps: ['一問一答の表をコピーして「まとめて登録」に貼り付ける', '数字や用語は {{ }} で穴埋めにする', '毎日「今日の復習」、週末に「苦手だけ」'],
    faq: [{ q: '試験日に合わせて全部を復習できますか？', a: '「期限前のカードも」をオンにすると、復習日が来ていないカードも練習できます（このときは復習の予定を変えません）。試験の直前の総ざらいに使えます。' }, FAQ_CSV, FAQ_LIMIT, ...BASE_FAQ],
    tables: [syntaxTable],
    priority: '0.8',
  },
  {
    id: 'boukyaku-kyokusen',
    path: 'boukyaku-kyokusen/',
    name: '忘却曲線と復習のタイミング',
    title: 'エビングハウスの忘却曲線と復習のタイミング｜忘れる前に復習する方法｜Oboeru',
    description: 'エビングハウスの忘却曲線をもとにした復習のタイミングの考え方（翌日・3日後・1週間後…）と、自己評価で復習日を自動で決める無料の暗記カード。復習予定のカレンダーつき。',
    h1: '忘却曲線と、復習のタイミング',
    lead: '人は覚えたことを時間とともに忘れます。忘れきる前にもう一度思い出すのが、少ない回数で長く覚えるコツです。',
    init: 'v=stats',
    sections: [
      {
        h: '忘却曲線とは',
        body: [
          '19 世紀の心理学者エビングハウスが、意味のない音のつづりを覚えて、時間がたつとどれだけ覚え直しに手間がかかるかを調べた実験がもとになっています。覚えた直後に大きく忘れ、そのあとはゆっくり忘れる、という曲線で知られています。',
          '大切なのは「くり返し思い出すと、忘れるまでの時間がのびる」ことです。毎回ちょうど忘れかけたころに復習すると、少ない回数で長く覚えていられます。',
        ],
      },
      {
        h: 'Oboeru の復習日の決め方',
        body: ['答えたあとの自己評価（もう一度・難しい・普通・簡単）から、次の復習日を自動で決めます。思い出せたカードは間隔がのび、忘れたカードは今日もう一度、そして翌日から数え直します。決まった日に全部をくり返すのではなく、カードごとにちょうどいい日を見積もります。'],
      },
    ],
    steps: ['カードを覚える（はじめて見たら評価する）', '「今日の復習」に出たカードだけを復習する', '記録の画面で、この先の復習の予定を確かめる'],
    faq: [{ q: '忘却曲線の「1 日で 74% 忘れる」は本当ですか？', a: 'よく引用される数字は、意味のないつづりを覚え直すのにかかった手間の節約率をもとにしたもので、「覚えた内容の 74% を忘れる」という意味ではありません。意味のある内容や、理解して覚えたことはもっと残ります。大事なのは、くり返すほど忘れにくくなることです。' }, FAQ_SRS, FAQ_LIMIT, ...BASE_FAQ],
    tables: [forgetTable, chainTable()],
    priority: '0.9',
  },
  {
    id: 'kankaku-hanpuku',
    path: 'kankaku-hanpuku/',
    name: '間隔反復（分散学習）',
    title: '間隔反復とは｜覚えた度合いで復習の間隔をのばす暗記法と無料ツール｜Oboeru',
    description: '間隔反復（分散学習）のしくみ。思い出せたら間隔をのばし、忘れたら短くする。4 段階の自己評価と易しさ係数で次の復習日を決める、無料・登録なしの暗記カード。',
    h1: '間隔反復（分散学習）で覚える',
    lead: '同じ時間でも、まとめて 10 回より、日をあけて 10 回のほうが覚えています。その「日のあけ方」を自動で決めます。',
    init: 'v=home',
    sections: [
      {
        h: 'しくみ',
        body: [
          'カードごとに「間隔」と「易しさ係数」を持っています。普通で答えると、次の間隔は 前回の間隔 × 係数（はじめは 2.5）。難しいと短め（× 1.2）、簡単だと長め（× 係数 × 1.3）。忘れたら今日もう一度出て、間隔は 1 日から数え直し、係数も少し下がります。',
          '係数は 1.3〜3.0 の間で、簡単と答えるたびに上がり、難しい・もう一度で下がります。苦手なカードほど短い間隔で何度も出てきます。',
        ],
      },
    ],
    steps: ['覚えたいカードを作る', '毎日「今日の復習」に出たカードを評価する', '覚えたカードは自然に出なくなり、苦手が残る'],
    faq: [{ q: '毎日やらないとだめですか？', a: '何日か空いても大丈夫です。期限を過ぎたカードは、古いものから順に出ます。たまった復習は 1 日の上限（設定）で区切られるので、少しずつ戻せます。' }, FAQ_SRS, FAQ_LIMIT, ...BASE_FAQ],
    tables: [chainTable()],
    priority: '0.8',
  },
  {
    id: 'aka-sheet',
    path: 'aka-sheet/',
    name: '赤シート（穴埋め）',
    title: '赤シート web｜{{ }} で隠すだけの穴埋め暗記カード｜Oboeru（無料）',
    description: 'Web の赤シート。文の中の覚えたい語を {{ }} で囲むと、その語を隠した穴埋めカードに。タップでひとつずつめくる、ヒントつき、入力して答える。教科書のまとめや資格の条文に。登録なし・無料。',
    h1: 'Web の赤シート（穴埋めで覚える）',
    lead: '覚えたい語を {{ }} で囲むだけ。赤ペンと赤シートの代わりに、スマホで隠して、めくって覚えます。',
    init: 'v=study&sample=akasheet&mode=cloze',
    sections: [
      {
        h: '書き方',
        body: [
          '「日本でいちばん長い川は{{信濃川}}」のように書くと、「信濃川」が隠れて出題されます。1 つの文にいくつでも隠せます。{{沸騰::ふっとう}} と書くと、隠したところにヒントが出ます。',
          '「赤シート」の学習では、隠れたところをタップするとひとつずつめくれます。全部めくったら自己評価。入力モードでは、隠れた語を入力して答えます。',
        ],
      },
    ],
    steps: ['文の中の覚えたい語を {{ }} で囲む', '「赤シート」を選んで学習する', '隠れたところをタップしてめくり、評価する'],
    faq: [{ q: '教科書のまとめをそのまま入れられますか？', a: '文をコピーして表に貼り、覚えたい語を {{ }} で囲んでください。まとめて登録（貼り付け）でも、表の列に {{ }} を含めればそのまま穴埋めになります。著作物の全文を入れて公開することはできませんが、自分の勉強用に端末の中で使う分には問題ありません（外部に送信しません）。' }, FAQ_SRS, ...BASE_FAQ],
    tables: [syntaxTable],
    priority: '0.9',
  },
  {
    id: 'csv-import',
    path: 'csv-import/',
    name: 'CSV・Excel から一括登録',
    title: '暗記カードを CSV・Excel から一括登録｜貼り付けるだけで単語帳に｜Oboeru',
    description: 'Excel・スプレッドシートの表をコピーして貼り付けるだけで暗記カードを一括登録。CSV・TSV ファイルも読み込み、セル内の改行やカンマ、見出しの行も自動で判定。重複チェック、CSV の書き出しも。無料・登録なし。',
    h1: 'CSV・Excel から暗記カードを一括登録',
    lead: '単語リストの 2 列をコピーして貼り付けるだけ。取り込む前に一覧で確かめられます。',
    init: 'v=cards&s=import',
    sections: [
      {
        h: '読み込める形',
        body: [
          'Excel・スプレッドシートからのコピー（タブ区切り）、CSV（カンマ区切り）、TSV。1 列目が表、2 列目が裏、3 列目がメモ、4 列目がタグです。1 行目に「表・裏」「問題・答え」「front・back」などの見出しがあれば、列の順番がちがっても名前で読みます。',
          '"…" で囲まれたセルの中の改行・カンマ・タブもそのまま取り込みます。すでにデッキにある表と同じカードは「重複」と表示し、はじめからチェックを外しています。',
        ],
      },
    ],
    steps: ['Excel で表・裏の列を選んでコピー', '「カード」→「まとめて登録」に貼り付ける（ファイルも選べる）', '一覧で確かめて「取り込む」'],
    faq: [FAQ_CSV, { q: '書き出した CSV は Excel で開けますか？', a: '「CSV を書き出す」で、表・裏・メモ・タグ・デッキ・次の復習日の CSV を書き出します。Excel で文字化けしないよう BOM つき UTF-8 にしています。= や + で始まるセルは数式として動かないようにしています。' }, { q: 'Shift_JIS の CSV は読めますか？', a: 'UTF-8 で読めないファイルは Shift_JIS として読み直します。' }, ...BASE_FAQ],
    tables: [
      {
        caption: '貼り付けの例（タブ区切り）',
        head: ['表', '裏', 'メモ', 'タグ'],
        rows: [
          ['apple', 'りんご', 'I eat an apple.', '英語 名詞'],
          ['日本の首都は{{東京}}', '', '', '社会'],
          ['H_2O', '水', '化学式', '理科'],
        ],
        note: '見出しの行はあってもなくてもかまいません。',
      },
    ],
    priority: '0.8',
  },
  {
    id: 'insatsu',
    path: 'insatsu/',
    name: '印刷用の単語カード',
    title: '単語カードを印刷｜A4 に面付け・切り取り線・両面印刷で表裏が合う｜Oboeru',
    description: '作った暗記カードを A4 に面付けして印刷。名刺サイズ 10 枚・大きめ 8 枚・小さめ 24 枚、切り取り線つき。両面印刷（長辺とじ）で表と裏がぴったり重なる配置。PDF 保存も。無料・登録なし。',
    h1: '印刷用の単語カード（A4・両面）',
    lead: '画面で作ったカードを、紙の単語カードに。切り取り線にそって切るだけです。',
    init: 'v=print&sample=eitango',
    sections: [
      {
        h: '両面印刷で表と裏を合わせる',
        body: [
          '表のページと裏のページを交互に作ります。裏のページは左右を反転して並べてあるので、プリンターの両面印刷で「長辺とじ」を選ぶと、紙を裏返したときに同じカードの表と裏が重なります。',
          '片面のプリンターなら、表のページを印刷したあと紙を裏返して入れ直し、裏のページを印刷します。ずれが気になるときは、まず 1 枚だけ試してください。',
        ],
      },
    ],
    steps: ['「印刷」でデッキとサイズを選ぶ', '「印刷する」から、用紙 A4・倍率 100%・両面（長辺とじ）で印刷', '切り取り線にそって切る'],
    faq: [{ q: '印刷の倍率は？', a: '「100%（実際のサイズ）」で印刷してください。「用紙に合わせる」にすると、カードの大きさと位置が少しずれます。余白は「なし」か「デフォルト」でかまいません（カードは用紙の中央に配置しています）。' }, { q: '広告は印刷されますか？', a: '印刷には広告やボタンは出ません。カードだけが印刷されます。' }, ...BASE_FAQ],
    tables: [sizeTable],
    priority: '0.8',
  },
  {
    id: 'todoufuken',
    path: 'todoufuken/',
    name: '都道府県と県庁所在地',
    title: '都道府県と県庁所在地を覚える｜暗記カード・4択・入力で練習（無料）｜Oboeru',
    description: '47 都道府県の県庁所在地を暗記カードで覚える。めくる・4 択・入力して答える、苦手だけ復習。県名と県庁所在地の名前がちがう都道府県の一覧つき。登録なし・無料。',
    h1: '都道府県と県庁所在地を覚える',
    lead: '47 都道府県の県庁所在地のデッキで、すぐに練習できます。4 択からはじめると覚えやすいです。',
    init: 'v=study&sample=todoufuken&mode=choice',
    sections: [
      {
        h: '覚え方のコツ',
        body: [
          'まずは県名と同じ名前の県庁所在地（青森県 → 青森市 など）を確認し、名前がちがう 18 か所を重点的に。「4 択」で見分けられるようになったら「入力」で書けるか確かめます。',
          '「表裏を入れ替える」と、県庁所在地から県名を答える練習になります。',
        ],
      },
    ],
    steps: ['デッキ「都道府県と県庁所在地」を選ぶ', '「4 択」で練習し、慣れたら「入力」', '苦手ランキングに出た県をくり返す'],
    faq: [{ q: '「市」まで入力しないとだめですか？', a: '「札幌」でも「札幌市」でも正解にしたいときは、カードの裏を「札幌市／札幌」のように ／ で区切ってください。どちらでも正解になります。' }, FAQ_SRS, ...BASE_FAQ],
    tables: [differTable()],
    priority: '0.8',
  },
  {
    id: 'genso-kigou',
    path: 'genso-kigou/',
    name: '元素記号',
    title: '元素記号を覚える｜暗記カードと 4 択で練習、一覧つき（無料）｜Oboeru',
    description: '元素記号 30 種（H・He・Li…Fe・Cu・Ag・Au など）を暗記カードで覚える。記号から名前、名前から記号（入れ替え）、4 択・入力。原子番号と短い説明つき。登録なし・無料。',
    h1: '元素記号を覚える',
    lead: '中学・高校でよく出る元素記号 30 種のデッキです。記号 → 名前、名前 → 記号の両方向で練習できます。',
    init: 'v=study&sample=genso',
    sections: [
      {
        h: '覚え方',
        body: [
          '原子番号 1〜20 は順番に、そのほかはよく出る金属（Fe・Cu・Zn・Ag・Au・Hg・Pb）をまとめて。記号は 1 文字目が大文字、2 文字目が小文字です（入力モードはどちらでも正解。「きびしい」設定にすると大文字小文字も区別します）。',
        ],
      },
    ],
    steps: ['デッキ「元素記号」を選ぶ', '「めくる」で記号 → 名前を覚える', '「表裏を入れ替える」＋「入力」で名前 → 記号を書く'],
    faq: [FAQ_SRS, FAQ_KEYS, ...BASE_FAQ],
    tables: [sampleTable('genso', '元素記号の一覧（サンプルデッキの内容）', ['記号', '名前', 'メモ'])],
    priority: '0.7',
  },
  {
    id: 'kotowaza',
    path: 'kotowaza/',
    name: 'ことわざ',
    title: 'ことわざを覚える｜意味つきの暗記カード（ふりがな・4択）無料｜Oboeru',
    description: 'よく使うことわざ 25 個を暗記カードで。ふりがなつき、意味はわかりやすい自作の説明。めくる・4 択・読み上げで覚える。登録なし・無料。',
    h1: 'ことわざを覚える（意味つき）',
    lead: 'ことわざと意味のデッキです。漢字にはふりがなをつけています。',
    init: 'v=study&sample=kotowaza&mode=choice',
    sections: [
      {
        h: '覚え方',
        body: ['意味を見てことわざを言う（表裏の入れ替え）と、作文や会話で使えるようになります。似た意味・反対の意味のことわざは、メモ欄に書き足しておくと整理できます。'],
      },
    ],
    steps: ['デッキ「ことわざ」を選ぶ', '「4 択」で意味を選ぶ', '「表裏を入れ替える」で、意味からことわざを思い出す'],
    faq: [{ q: 'ふりがなはどう付けますか？', a: '漢字のあとに《》で読みを書きます（例: 猿《さる》）。表示では漢字の上に小さく出ます。範囲を決めたいときは ｜ を前に置きます（例: ｜三日坊主《みっかぼうず》）。' }, FAQ_SRS, ...BASE_FAQ],
    tables: [sampleTable('kotowaza', 'ことわざと意味（サンプルデッキの内容）', ['ことわざ', '意味'], 60, '意味はこのアプリのために書いた短い説明です。')],
    priority: '0.7',
  },
  {
    id: 'yonsentaku',
    path: 'yonsentaku/',
    name: '4択クイズで覚える',
    title: '4択クイズを自動で作る暗記カード｜選択肢は同じデッキから（無料）｜Oboeru',
    description: '暗記カードから 4 択クイズを自動で作成。選択肢は同じデッキのほかのカードの答えから重複なしで選ぶので、作る手間なし。正解・不正解で次の復習日も決まる。登録なし・無料。',
    h1: '4 択クイズで覚える',
    lead: '答えを思い出せないうちは、4 択から。選択肢はアプリが自動で作ります。',
    init: 'v=study&sample=todoufuken&mode=choice',
    sections: [
      {
        h: '4 択のしくみ',
        body: [
          '同じデッキのほかのカードの答えから 3 つを選び、正解とあわせて並べます。同じ答え（表記のゆれも含む）は重ならないようにしています。デッキのカードが 4 枚未満のときは、選択肢が少なくなります。',
          '正解なら「普通」、まちがえたら「もう一度」が選ばれた状態になり、そのまま Enter で次へ。自分で評価を変えることもできます。キーボードは 1〜4 で選べます。',
        ],
      },
    ],
    steps: ['デッキを選んで「4 択」を選ぶ', '正しい答えを選ぶ（1〜4 キーでも）', '評価を確かめて次へ'],
    faq: [{ q: '選択肢がかんたんすぎます', a: '似たカードを同じデッキにまとめると、まぎらわしい選択肢になります。慣れたら「入力」で、選択肢なしで答える練習に進みましょう。' }, FAQ_SRS, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
  {
    id: 'yomiage',
    path: 'yomiage/',
    name: '読み上げで覚える',
    title: '読み上げ機能つきの暗記カード｜英単語の発音を聞いて覚える（無料）｜Oboeru',
    description: '暗記カードを端末の音声で読み上げ。英語は英語、日本語は日本語の声を自動で選択、ふりがなは読みで読み上げ。めくったら自動で読む設定、速さの調整。外部への通信なし。登録なし・無料。',
    h1: '読み上げで覚える（耳で暗記）',
    lead: '🔊 を押すと、端末の音声でカードを読み上げます。めくったら自動で読む設定もあります。',
    init: 'v=study&sample=eitango',
    sections: [
      {
        h: '読み上げのしくみ',
        body: [
          'ブラウザの読み上げ機能（Web Speech API）で、端末に入っている声を使います。文字はどこにも送信しません。アルファベットだけのカードは英語の声、日本語をふくむカードは日本語の声を選びます。ふりがなをつけた漢字は、読みのとおりに読み上げます。',
          '「設定」で、めくったときに自動で読み上げる・読み上げの速さを選べます。',
        ],
      },
    ],
    steps: ['学習中に 🔊 を押す', '「設定」→「読み上げ」で自動・速さを選ぶ', '聞いて思い出してからめくる'],
    faq: [{ q: '音が出ません', a: '端末の消音（マナーモード）と音量を確かめてください。端末やブラウザによっては、日本語・英語の声が入っていないことがあります（OS の設定で追加できます）。' }, FAQ_SRS, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
  {
    id: 'nyuuryoku',
    path: 'nyuuryoku/',
    name: '入力して答える暗記',
    title: '入力して答える暗記カード｜タイピングで書けるまで覚える（ゆれは許容）｜Oboeru',
    description: '答えを入力して覚える暗記カード。全角半角・大文字小文字・カタカナとひらがなのゆれは許し、1 文字ちがいは「おしい」。答えが複数なら ／ で区切ってどれでも正解。英単語のスペルや用語の暗記に。登録なし・無料。',
    h1: '入力して答える（書けるまで覚える）',
    lead: '見てわかるだけでなく、書けるところまで。入力した答えを自動で判定します。',
    init: 'v=study&sample=eitango&mode=type',
    sections: [
      {
        h: '判定のしかた',
        body: [
          '全角と半角、大文字と小文字、カタカナとひらがな、前後の空白、句読点のちがいは気にしません。答えが「始める；始まる」のように ； や ／ で区切ってあれば、どれでも正解です。かっこの中は省いてもかまいません。',
          '4 文字以上の答えで 1 文字だけちがうときは「おしい」と表示します。判定の強さは設定で「ゆるめ（長音・小さい字・濁点も許す）」「きびしい（そのまま）」に変えられます。',
        ],
      },
    ],
    steps: ['「入力」を選んで学習する', '答えを入力して Enter', '判定を見て、評価を選んで次へ'],
    faq: [{ q: 'スマホの予測変換でまちがえたら？', a: '「おしい」や「まちがい」と出ても、評価は自分で選び直せます。打ちまちがいだとわかっているときは「普通」を押して次へ進んでください。' }, FAQ_SRS, ...BASE_FAQ],
    tables: [],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。カードや学習の記録はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 忘れる前に復習する暗記カード">`,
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
      name: `${p.id === 'top' ? '暗記カード' : p.name}の使い方`,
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
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">一覧・早見表</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '暗記カード（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（データは端末の中だけ・送信しません）</h2>
  <p>作ったカード・画像・学習の記録は、この端末のブラウザ（localStorage）にだけ保存し、外部には一切送信しません。読み上げも端末の音声を使います。ブラウザのデータを消したり、端末を変えたりすると消えるので、ときどき「設定」→「バックアップを書き出す」で保存してください。</p>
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
      <li><a href="${base}boukyaku-kyokusen/">忘却曲線と復習</a></li>
      <li><a href="${base}csv-import/">CSV・Excel から登録</a></li>
      <li><a href="${base}insatsu/">単語カードの印刷</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">カードと記録はこの端末の中だけに保存し、外部に送信しません。端末を変えるときはバックアップで移してください。</p>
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
