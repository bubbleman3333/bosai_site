/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { KYUJI_PAIRS } from './lib/kyuji.ts';
import { kanaToRomaji } from './lib/romaji.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Kawaru';
export const APP_NAME_JA = 'かわる';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/kawaru/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Kawaru';
/** 文字数を数えたい人の案内先 */
export const MOJIKAZOE_PATH = 'mojikazoe/';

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
  /** 最初に選ぶ変換（ops.ts の id） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  priority: string;
};

// ---- よく出る質問 ----

const FAQ_PRIVACY: Faq = {
  q: '入力した文章はどこかに送信されますか？',
  a: '送信しません。変換はすべてお使いの端末のブラウザの中で行い、文章を外部のサーバーに送ることはありません。社外秘の文書や個人情報を含む名簿でも安心してお使いいただけます。入力内容は、設定でオンにしたときだけこの端末のブラウザに一時保存されます。',
};
const FAQ_FREE: Faq = { q: '無料ですか？ 登録やインストールは必要ですか？', a: '無料で、登録もインストールもいりません。パソコン・スマホ・タブレットのブラウザで開くだけで使えます。一度開いたあとは、電波の弱い場所でも開けます。' };
const FAQ_RECIPE: Faq = {
  q: 'いくつかの変換をまとめて行えますか？',
  a: 'できます。「組み合わせる」をオンにしてボタンを押すと、変換が上から順に足されていきます（例: 全角→半角 → 空白を削除 → 重複行を削除）。この手順は「レシピとして保存」しておけば、次からワンタップで同じ変換ができます。',
};
const FAQ_COUNT: Faq = {
  q: '文字数も数えられますか？',
  a: '変換の前後の文字数は画面に表示します。原稿用紙の枚数・SNS の残り文字数・行数など、くわしく数えたいときは姉妹ツールの「文字数カウント＆文章チェック（Mojikazoe）」をお使いください。',
};
const FAQ_UNDO: Faq = { q: '間違えて変換してしまいました。元に戻せますか？', a: '元の文章は入力欄にそのまま残り、結果は別の欄に出るので、何度でもやり直せます。「結果を入力へ」で上書きしたあとも「元に戻す」（Alt + Z）で戻せます。「差分」タブで変わったところを確かめられます。' };
const FAQ_FILE: Faq = {
  q: 'テキストファイルや CSV をそのまま変換できますか？',
  a: 'できます。「ファイルを開く」かドラッグ＆ドロップで読みこみ、結果は「ファイルに保存」で書き出せます。Shift_JIS・EUC-JP のファイルも文字コードを自動で見分けて読み、保存のときも UTF-8・Shift_JIS・改行コード（CRLF・LF）を選べます。',
};

const COMMON = [FAQ_PRIVACY, FAQ_RECIPE, FAQ_FREE];

// ---- 早見表 ----

const romajiTable = (): QuickTable => {
  const words = ['し', 'ち', 'つ', 'ふ', 'じ', 'しゃ', 'ちゃ', 'じゃ', 'を', 'しんばし', 'とうきょう', 'がっこう'];
  const r = (s: string, style: 'hepburn' | 'kunrei' | 'passport' | 'wapuro') => kanaToRomaji(s, { style, long: 'keep', case: style === 'passport' ? 'upper' : 'lower' });
  return {
    caption: 'ローマ字の方式による違い',
    head: ['かな', 'ヘボン式', '訓令式', 'パスポート', 'ワープロ式'],
    rows: words.map((w) => [w, r(w, 'hepburn'), r(w, 'kunrei'), r(w, 'passport'), r(w, 'wapuro')]),
    note: 'パスポート（外務省ヘボン式）は、長音（おう・うう）を書かず、b・m・p の前の「ん」を m にします。',
  };
};

const kyujiTable = (): QuickTable => {
  const pick = ['國', '學', '體', '舊', '櫻', '廣', '澤', '邊', '齋', '濱', '圖', '戰', '發', '藝', '讀', '縣', '區', '傳', '萬', '龍'];
  const map = new Map(KYUJI_PAIRS);
  return { caption: '旧字体と新字体の例', head: ['旧字体', '新字体'], rows: pick.filter((o) => map.has(o)).map((o) => [o, map.get(o)!]), note: `ほかにも ${KYUJI_PAIRS.length} 組ほどの旧字体と、人名でよく見る異体字（髙・﨑・邉 など）に対応しています。` };
};

const widthTable: QuickTable = {
  caption: '全角と半角の例',
  head: ['種類', '全角', '半角'],
  rows: [
    ['英字', 'ＡＢＣ ａｂｃ', 'ABC abc'],
    ['数字', '０１２３', '0123'],
    ['記号', '！＃（）－：＠', '!#()-:@'],
    ['カタカナ', 'カタカナ ガ パ', 'ｶﾀｶﾅ ｶﾞ ﾊﾟ'],
    ['スペース', '「　」（全角）', '「 」（半角）'],
  ],
  note: '半角カナの濁点（ｶﾞ）は 2 文字ですが、全角にすると 1 文字（ガ）にまとめます。',
};

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: '文字の変換・整形',
  title: '文字変換・テキスト整形ツール｜全角半角・改行削除・重複削除・一括置換・URLエンコード｜Kawaru（かわる）',
  description:
    '全角⇔半角、ひらがな⇔カタカナ、大文字⇔小文字、ローマ字、旧字体、改行・空白・重複行の削除、並べ替え、一括置換（正規表現）、URL エンコード・Base64・文字化けの復元まで。変換を組み合わせるレシピと差分表示つき。入力は外部に送信しない無料ツール。',
  h1: '文字の変換・整形ツール',
  lead: '貼りつけてボタンを押すだけ。全角・半角、改行や空白の削除、重複行の削除、一括置換、URL エンコード、文字化けの復元まで、40 種類以上の変換を組み合わせて使えます。',
  init: '',
  sections: [
    {
      h: 'できること',
      body: [
        '変換: 全角⇔半角（英数字・記号・カナ・スペースを別々に選べる）、ひらがな⇔カタカナ、大文字⇔小文字、camelCase・snake_case、ローマ字⇔かな（ヘボン式・パスポート・訓令式）、旧字体⇔新字体、漢数字⇔算用数字、機種依存文字（①・㈱）の置きかえ。',
        '整形: 改行の削除（段落は残すことも）、文末での改行、文字数での折り返し、空白・タブ・空行の削除、重複行の削除、行の並べ替え（あいうえお順・数の順・逆順・シャッフル）、行頭・行末に文字や番号を付ける。',
        '置換: 複数の置換ルールを一度に。正規表現も使え、遅くなる書き方は実行前に止めます。ルールは名前をつけて保存できます。',
        'エンコード: URL エンコード・デコード、Base64、HTML エスケープ、Unicode エスケープ、UTF-8・Shift_JIS のバイト列の表示。「縺ゅ」「ã‚¢」のような文字化けの推定と復元も試せます。',
      ],
    },
    {
      h: '使いやすさのくふう',
      body: [
        '入力はそのまま残り、結果は別の欄に出ます。「差分」で変わったところに色がつくので、置換のしすぎもすぐわかります。',
        '変換を組み合わせた手順は「レシピ」として保存でき、次からワンタップ。結果はワンクリックでコピー、ファイルの読みこみ・保存（Shift_JIS も）にも対応。ダークモード・キーボード操作・スマホにも対応しています。',
      ],
    },
  ],
  steps: ['上の入力欄に文章を貼りつける（ファイルを開いても OK）', '「変換」「整形」などのタブから、したい変換のボタンを押す', '結果を確かめて「コピー」。続けて変換するなら「結果を入力へ」'],
  faq: [FAQ_PRIVACY, FAQ_RECIPE, FAQ_UNDO, FAQ_FILE, FAQ_COUNT, FAQ_FREE],
  tables: [],
  priority: '1.0',
};

type L = Omit<Page, 'path' | 'tables' | 'priority'> & { tables?: QuickTable[]; priority?: string };
const landing = (l: L): Page => ({ ...l, path: `${l.id}/`, tables: l.tables ?? [], priority: l.priority ?? '0.8' });

export const LANDINGS: Page[] = [
  landing({
    id: 'zenkaku-hankaku',
    name: '全角・半角変換',
    init: 'hankaku',
    title: '全角半角変換ツール｜英数字・記号・カタカナ・スペースを個別に変換（無料）｜Kawaru',
    description: '全角⇔半角をワンクリックで変換。英数字だけ、カタカナだけ、スペースだけなど種類を選べ、半角カナの濁点（ｶﾞ）もまとめます。Excel やフォームの入力をそろえるのに。入力は外部に送信しません。',
    h1: '全角・半角変換',
    lead: '全角の英数字・記号・カタカナ・スペースを半角に（または逆に）。種類ごとにオン・オフできるので「数字だけ半角」「カナは全角のまま」も簡単です。',
    sections: [
      {
        h: '種類ごとに選んで変換',
        body: [
          '「英数字」「記号」「カタカナ」「スペース」のチェックで、変換する文字を選べます。たとえば住所録で「数字とハイフンだけ半角にして、カタカナは全角のまま」といった整え方ができます。',
          '半角カナの濁点・半濁点（ｶﾞ・ﾊﾟ）は全角にすると 1 文字（ガ・パ）にまとめ、全角から半角にすると 2 文字に分けます。漢字・ひらがな・絵文字はそのままです。',
        ],
      },
      { h: 'よくある使い方', body: ['Web フォームで「半角数字で入力してください」と言われたとき、電話番号や郵便番号を半角にそろえる。Excel・CSV の全角と半角が混ざった列をそろえて、並べ替えや検索を正しく効かせる。半角カナのデータを全角カナに直す。'] },
    ],
    steps: ['入力欄に文章を貼りつける', '「全角→半角」か「半角→全角」を押し、変換する種類（英数字・記号・カタカナ・スペース）を選ぶ', '結果をコピーする'],
    faq: [
      { q: '「～」や「￥」はどうなりますか？', a: '全角のチルダ（～）は半角の ~ に、全角の円記号（￥）はそのまま残します。波ダッシュ（〜）は全角の記号ではないので変換しません。必要なら「一括置換」で好きな文字に置きかえられます。' },
      { q: 'ひらがなを半角にできますか？', a: '半角のひらがなは文字として存在しないため、ひらがなはそのままです。半角カナにしたいときは、先に「ひらがな→カタカナ」をしてから「全角→半角」を組み合わせてください。' },
      ...COMMON,
    ],
    tables: [widthTable],
    priority: '0.9',
  }),
  landing({
    id: 'hiragana-katakana',
    name: 'ひらがな・カタカナ変換',
    init: 'katakana',
    title: 'ひらがなカタカナ変換｜一瞬で一括変換・半角カナにも対応（無料）｜Kawaru',
    description: 'ひらがな⇔カタカナを一括変換。フリガナ欄のそろえ、名簿の読みの統一に。半角カナもひらがなにでき、漢字や英数字はそのまま。入力は外部に送信しません。',
    h1: 'ひらがな・カタカナ変換',
    lead: 'ひらがなをカタカナに、カタカナをひらがなに一括で。名簿のフリガナの表記ゆれもまとめて直せます。',
    sections: [
      { h: '変換のしかた', body: ['ひらがな（ぁ〜ゖ、ゝゞ）をカタカナに、カタカナ（ァ〜ヶ、ヽヾ）をひらがなにします。長音「ー」、中黒「・」、漢字・英数字・記号はそのままです。「ヷ」のようにひらがなに無い文字は残します。', '「カタカナ→ひらがな」では半角カナ（ﾔﾏﾀﾞ）もいっしょにひらがなにできます。'] },
    ],
    steps: ['入力欄にひらがな・カタカナを含む文章を貼りつける', '「ひらがな→カタカナ」か「カタカナ→ひらがな」を押す', '結果をコピーする'],
    faq: [{ q: '漢字にふりがなを付けられますか？', a: '漢字の読みは自動では付けられません（読みの辞書を使わないため）。読みのわかっているひらがな・カタカナの表記をそろえる用途でお使いください。' }, ...COMMON],
  }),
  landing({
    id: 'oomoji-komoji',
    name: '大文字・小文字変換',
    init: 'upper',
    title: '大文字小文字変換｜英字を一括で大文字・小文字・先頭だけ大文字に（無料）｜Kawaru',
    description: '英字を一括で大文字・小文字に変換。単語の先頭だけ大文字、文の先頭だけ大文字、入れかえ、camelCase・snake_case・kebab-case にも。全角の英字にも対応。',
    h1: '大文字・小文字変換',
    lead: '英字をまとめて大文字・小文字に。タイトルの「単語の先頭だけ大文字」や、プログラムの camelCase・snake_case の書きかえもできます。',
    sections: [
      { h: '変換の種類', body: ['大文字に（HELLO）・小文字に（hello）・単語の先頭だけ大文字（Hello World）・文の先頭だけ大文字（Hello world.）・大文字と小文字の入れかえ（hELLO）。全角の英字（ＡＢＣ）も変換します。', 'プログラム向けに、camelCase・PascalCase・snake_case・CONSTANT_CASE・kebab-case の相互変換もできます（1 行ずつ）。'] },
    ],
    steps: ['入力欄に英文を貼りつける', '「大文字に」「小文字に」「先頭だけ大文字」などを押す', '結果をコピーする'],
    faq: [{ q: 'Caps Lock のまま打ってしまった文を直せますか？', a: '「先頭だけ大文字」の「入れかえ（hELLO）」で、大文字と小文字を入れかえられます。' }, ...COMMON],
  }),
  landing({
    id: 'kaigyou-sakujo',
    name: '改行削除',
    init: 'join-para',
    title: '改行削除ツール｜PDF コピーの余計な改行を消す・段落は残せる（無料）｜Kawaru',
    description: 'テキストの改行を一括削除。PDF やメールからコピーした文の途中の改行だけ消して段落は残す、英単語のあいだには自動で空白を入れる、文末で改行し直すことも。入力は外部に送信しません。',
    h1: '改行削除（文中の改行だけ消す）',
    lead: 'PDF やメールからコピーすると入る、文の途中の余計な改行をまとめて削除。空行で区切った段落はそのまま残せます。',
    sections: [
      { h: '3 つの消し方', body: ['「文中の改行だけ削除」: 段落（空行で区切ったまとまり）は残し、段落の中の改行だけ消します。PDF の文章をきれいにするのに。', '「改行を削除」: すべての改行を消して 1 行にします。', 'つなぎ方は「自動」がおすすめ。日本語はそのままつなぎ、英単語どうしのあいだにだけ半角スペースを入れます。'] },
      { h: '逆に改行を入れたいとき', body: ['「文末で改行」で「。」「！」「？」のあとに改行を入れ、「文字数で折り返す」で 20 文字ごとなどに改行できます。'] },
    ],
    steps: ['入力欄に改行の多い文章を貼りつける', '「文中の改行だけ削除」か「改行を削除」を押す', '結果をコピーする'],
    faq: [{ q: 'Excel のセルの中の改行も消せますか？', a: 'セルをコピーして貼りつけると、セル内の改行は「"」で囲まれた中の改行になります。「改行を削除」で消してから、「一括置換」で「"」を消すと整います。' }, ...COMMON],
    priority: '0.9',
  }),
  landing({
    id: 'kuuhaku-sakujo',
    name: '空白削除',
    init: 'spaces',
    title: '空白削除ツール｜全角・半角スペース・タブを一括削除・行頭行末だけも（無料）｜Kawaru',
    description: 'テキストの空白（全角・半角スペース・タブ）を一括削除。行頭・行末だけ消す、続いた空白を 1 つにまとめる、日本語のあいだの空白だけ消す、空行の削除も。',
    h1: '空白削除（スペース・タブ）',
    lead: '全角・半角のスペースやタブをまとめて削除。行頭・行末だけ、続いた空白だけ、日本語のあいだだけ、といった消し方も選べます。',
    sections: [
      { h: '消し方を選べる', body: ['すべて消す / 行頭・行末だけ消す（トリム）/ 続いた空白を 1 つにまとめる / 日本語の文字のあいだだけ消す（英文の単語のあいだの空白は残る）。消す空白の種類（半角・全角・タブ）も選べます。', '空行を消したいときは「空行を削除」、タブを空白にしたいときは「タブ⇔空白」を組み合わせてください。'] },
    ],
    steps: ['入力欄に文章を貼りつける', '「空白を削除」を押し、どこを・どの空白を消すかを選ぶ', '結果をコピーする'],
    faq: [{ q: '名前の「山田　太郎」の空白だけ残したいです', a: '「行頭・行末だけ消す」を選ぶと、前後の余計な空白だけ消えて、姓と名のあいだの空白は残ります。全角スペースを半角にそろえたいときは「タブ⇔空白」の「全角スペース → 半角」を使います。' }, ...COMMON],
  }),
  landing({
    id: 'chouhuku-sakujo',
    name: '重複行の削除',
    init: 'dedupe',
    title: '重複行削除ツール｜同じ行を一括で削除・1 回だけの行を抽出（無料）｜Kawaru',
    description: 'テキストの重複した行を一括削除。前後の空白・大文字小文字を無視して比べる、1 回しか出ない行だけ残す、重複していた行だけ取り出すことも。リストや名簿の整理に。',
    h1: '重複行の削除',
    lead: 'メールアドレスや商品名のリストから、同じ行をまとめて削除。順番は最初に出た行のまま残ります。',
    sections: [
      { h: '比べ方と残し方', body: ['「前後の空白を無視」「大文字・小文字を区別しない」で、見た目がほぼ同じ行もまとめられます。', '残し方は 3 通り: 重複は最初の 1 行だけ残す / 1 回しか出ない行だけ残す / 重複していた行だけ取り出す。消した行の数も表示します。'] },
    ],
    steps: ['入力欄に 1 行 1 項目のリストを貼りつける', '「重複行を削除」を押し、比べ方と残し方を選ぶ', '結果をコピーする（並べ替えたいときは「行を並べ替え」を組み合わせる）'],
    faq: [{ q: '何行まで扱えますか？', a: '数万行のリストでもすぐに処理できます（端末の性能によります）。' }, ...COMMON],
  }),
  landing({
    id: 'narabekae',
    name: '行の並べ替え',
    init: 'sort',
    title: '行の並べ替えツール｜あいうえお順・数字順・逆順・シャッフル（無料）｜Kawaru',
    description: 'テキストの行を並べ替え。あいうえお順（ひらがな・カタカナを同じに）、数の大きさ順、文字数順、逆順、ランダムなシャッフルに対応。名簿やリストの整理に。',
    h1: '行の並べ替え（ソート）',
    lead: '1 行ずつのリストを、あいうえお順・数の大きさ順・文字数順に並べ替え。逆順やシャッフル（ランダム）もできます。',
    sections: [
      { h: '並べ方', body: ['あいうえお順: ひらがなとカタカナを同じに扱い、「item2」と「item10」のような数字は数の大きさで並べます。数の大きさ順: 行の中の最初の数（1,234 や －5 も）で並べ、数の無い行は最後にします。', '文字数順・文字コード順・今の順番の逆・シャッフルも選べます。降順のチェックで大きい順にできます。'] },
    ],
    steps: ['入力欄に 1 行 1 項目のリストを貼りつける', '「行を並べ替え」を押し、順番を選ぶ', '結果をコピーする'],
    faq: [{ q: '漢字の名前を読みの順に並べられますか？', a: '漢字の読みはわからないため、漢字は文字コードに近い順になります。読み（ふりがな）の列を先頭にした行にしてから並べ替えると、あいうえお順になります。' }, ...COMMON],
  }),
  landing({
    id: 'ikkatsu-chikan',
    name: '一括置換',
    init: 'replace',
    title: '文字の一括置換ツール｜複数のルールをまとめて置換・正規表現対応（無料）｜Kawaru',
    description: '複数の置換ルールを一度に適用。正規表現（グループの $1 も）に対応し、遅くなる危ない書き方は実行前に止めます。ルールは保存して何度でも。CSV からのルール作成も。',
    h1: '文字の一括置換',
    lead: '「(株)→株式会社」「下さい→ください」のような置換ルールをいくつでも並べて、まとめて置換。表記ゆれの統一に。',
    sections: [
      { h: '置換ルール', body: ['ルールは上から順に当てます。各ルールで「大文字・小文字を区別しない」「正規表現」を選べます。置換後の文字に \\n と書くと改行、\\t と書くとタブになります。', 'よく使うルールは名前をつけて保存でき、「検索,置換」の CSV を貼りつけてまとめて作ることもできます。'] },
      { h: '正規表現も安全に', body: ['正規表現では $1・$<名前> でグループを使えます。書き間違いは理由を表示し、(a+)+ のように極端に遅くなる書き方は実行せずにお知らせするので、ブラウザが固まりません。'] },
    ],
    steps: ['入力欄に文章を貼りつける', '「一括置換」を押し、「検索」と「置換後」を入れる（＋ルールを追加で増やす）', '結果と置換の数を確かめてコピーする'],
    faq: [
      { q: '置換した場所を確かめられますか？', a: '「差分」タブで、置換で変わった文字に色がつきます。ルールごとの置換の数も表示します。' },
      { q: '正規表現の例を教えてください', a: '数字の並び: \\d+、日付の 2026-12-01 を 2026年12月01日 に: 検索 (\\d{4})-(\\d{2})-(\\d{2})、置換後 $1年$2月$3日。行頭の空白: ^\\s+ 。' },
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'url-encode',
    name: 'URL エンコード・デコード',
    init: 'url-dec',
    title: 'URLエンコード・デコード｜日本語の %E3%81%82 を変換（UTF-8・Shift_JIS）｜Kawaru',
    description: '日本語や記号を URL エンコード（%E3%81%82 の形）に、エンコードされた URL を読める日本語にデコード。UTF-8・Shift_JIS・EUC-JP、+ と空白、壊れた並びにも対応。',
    h1: 'URL エンコード・デコード',
    lead: '「%E6%9D%B1%E4%BA%AC」のような URL を読める日本語に戻したり、日本語を URL に使える形にしたり。',
    sections: [
      { h: 'デコード（%XX → 文字）', body: ['UTF-8 のほか、古いサイトで使われる Shift_JIS・EUC-JP でも読めます。+ を空白として読むかを選べます。読めない並びがあっても全体を捨てず、読めるところだけ戻してお知らせします。'] },
      { h: 'エンコード（文字 → %XX）', body: ['「記号も変換」はクエリの値（?q= のあと）に、「URL の形は残す」は URL 全体に使います。空白を + にすることもできます。'] },
    ],
    steps: ['入力欄に URL か文章を貼りつける', '「URL デコード」か「URL エンコード」を押す', '結果をコピーする'],
    faq: [{ q: 'デコードしても文字化けします', a: '文字コードが UTF-8 でない可能性があります。「文字コード」を Shift_JIS や EUC-JP に変えて試してください。' }, ...COMMON],
  }),
  landing({
    id: 'base64',
    name: 'Base64 エンコード・デコード',
    init: 'b64-dec',
    title: 'Base64エンコード・デコード｜日本語（UTF-8）対応・URL セーフも（無料）｜Kawaru',
    description: '文字列を Base64 にエンコード、Base64 を文字にデコード。日本語（UTF-8・Shift_JIS）、URL セーフ（- _）、改行入り、data: URL にも対応。入力は外部に送信しません。',
    h1: 'Base64 エンコード・デコード',
    lead: '日本語を含む文字列を Base64 に、Base64 を読める文字に。メールのヘッダーや API の値、設定ファイルの確認に。',
    sections: [
      { h: '日本語も正しく', body: ['文字を UTF-8（または Shift_JIS・EUC-JP）のバイト列にしてから Base64 にします。デコードで UTF-8 として読めないときは Shift_JIS も試します。', 'URL 用（- と _ を使い = を省く形）、76 文字ごとの折り返し、改行や空白の混ざった入力、data:...;base64, の形にも対応しています。'] },
    ],
    steps: ['入力欄に文字か Base64 を貼りつける', '「Base64 エンコード」か「Base64 デコード」を押す', '結果をコピーする'],
    faq: [{ q: '画像の Base64 を画像に戻せますか？', a: 'このツールは文字のためのものなので、画像などの文字でないデータは正しく表示できません（そのときはお知らせします）。' }, { q: 'パスワードや秘密の値を入れても大丈夫ですか？', a: '変換は端末の中だけで行い、外部に送信しません。ただし Base64 は暗号ではなく、だれでも元に戻せる形なのでご注意ください。' }, FAQ_FREE],
  }),
  landing({
    id: 'mojibake',
    name: '文字化けの復元',
    init: 'mojibake',
    title: '文字化け復元ツール｜縺・ã‚・‚± などを元の日本語に戻す（無料）｜Kawaru',
    description: '「縺ゅ」「ã‚¢」「‚±‚ñ」のような文字化けを、元の文字コード（UTF-8・Shift_JIS・EUC-JP）を推定して日本語に戻すことを試みます。%E3 や \\u3042 のままの文字も復元。',
    h1: '文字化けの復元',
    lead: '化けてしまった文字を貼りつけると、どの文字コードの読み違いかを推定して、元の日本語に戻すことを試みます。',
    sections: [
      { h: '文字化けのしくみ', body: ['文字化けの多くは、ある文字コードで書いたデータを、別の文字コードで読んでしまったものです。たとえば UTF-8 の「こんにちは」を Shift_JIS として読むと「縺薙ｓ縺ｫ縺｡縺ｯ」になります。', 'Kawaru は、化けた文字を「読み間違えた文字コード」でバイト列に戻し、「本来の文字コード」で読み直して、日本語として自然な候補を並べます。'] },
      { h: '戻せないもの', body: ['「�」（四角に ?）になった部分は、元のデータが失われているので文字列からは戻せません。元のファイルがあるときは「ファイルを開く」で読み直してください（文字コードを自動で見分けます）。'] },
    ],
    steps: ['入力欄に文字化けした文字を貼りつける', '「文字化けを直す」を押す（候補が表示されます）', '一番自然な候補を選んでコピーする'],
    faq: [
      { q: 'CSV を Excel で開くと文字化けします', a: 'UTF-8 の CSV を Excel が Shift_JIS として開くと化けます。CSV を「ファイルを開く」で読みこみ、「ファイルに保存」で Shift_JIS を選んで保存し直すと、Excel で正しく開けます。' },
      { q: 'メールの文字化けも直せますか？', a: '本文をコピーして貼りつければ試せます。=?UTF-8?B?...?= のような形のときは、? と ? のあいだを「Base64 デコード」にかけてください。' },
      FAQ_PRIVACY,
      FAQ_FREE,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'romaji-henkan',
    name: 'ローマ字変換',
    init: 'romaji',
    title: 'ローマ字変換ツール｜ヘボン式・パスポート・訓令式でかなをローマ字に（無料）｜Kawaru',
    description: 'ひらがな・カタカナをローマ字に変換。ヘボン式・パスポート（外務省ヘボン式）・訓令式・ワープロ式に対応し、長音や「ん」の書き方も選べます。ローマ字からかなへの変換も。',
    h1: 'ローマ字変換（かな⇔ローマ字）',
    lead: '名前や住所のかなを、ヘボン式・パスポート式・訓令式のローマ字に。ローマ字をひらがな・カタカナに戻すこともできます。',
    sections: [
      { h: '方式を選べる', body: ['ヘボン式（shi・chi・tsu・fu・ji）、パスポート（外務省ヘボン式。長音を書かず、b・m・p の前の「ん」は m）、訓令式（si・ti・tu・hu・zi）、ワープロ式（キーボードで打つ形）を選べます。', '長音（おう・うう・ー）は「そのまま」「マクロン（ō）」「書かない」から、大文字は「単語の先頭」「すべて小文字」「すべて大文字」から選べます。'] },
      { h: 'ローマ字 → かな', body: ['shi と si、tsu と tu、shimbun（m）と shinbun（n）など、どの書き方で書かれていても読みます。ra-men のハイフンは長音「ー」になります。'] },
    ],
    steps: ['入力欄にひらがな・カタカナを貼りつける', '「かな→ローマ字」を押し、方式・長音・大文字を選ぶ', '結果をコピーする'],
    faq: [
      { q: '漢字の名前をローマ字にできますか？', a: '漢字の読みはわからないため、先に読みをひらがなかカタカナで入力してください。' },
      { q: '「おう」がいつも長音になってしまいます', a: '「思う（omou）」のように長音でない「おう」もあり、文字だけでは見分けられません。長音を「そのまま（ou）」にしておくと、元のかなのとおりに書きます。' },
      ...COMMON,
    ],
    tables: [romajiTable()],
  }),
  landing({
    id: 'kyuujitai',
    name: '旧字体・新字体変換',
    init: 'shinjitai',
    title: '旧字体新字体変換｜國→国・學→学など一括変換・人名の異体字も（無料）｜Kawaru',
    description: '旧字体（國・學・體・櫻 など）を新字体に、新字体を旧字体に一括変換。髙・﨑・邉 など人名でよく見る異体字にも対応。古い文書のデータ化や表記の統一に。',
    h1: '旧字体・新字体変換',
    lead: '古い文書の旧字体（國・學・體）を新字体（国・学・体）に一括で。新字体を旧字体にすることもできます。',
    sections: [
      { h: '対応している字', body: [`常用漢字で字体が変わった代表的な旧字体（約 ${KYUJI_PAIRS.length} 組）と、人名でよく見る異体字（髙→高・﨑→崎・邉→辺 など）を変換します。`, '1 つの新字体に複数の旧字体がある字（弁 → 辨・瓣・辯）は、新字体→旧字体では最初のものにします。人名の異体字は、新字体→旧字体では変えません。'] },
    ],
    steps: ['入力欄に文章を貼りつける', '「旧字体→新字体」か「新字体→旧字体」を押す', '結果をコピーする'],
    faq: [{ q: '表示されない旧字体があります', a: 'お使いの端末のフォントに無い字は、四角や別の字で表示されることがあります。変換の結果の文字自体は正しく入っています。' }, ...COMMON],
    tables: [kyujiTable()],
  }),
  landing({
    id: 'kansuji',
    name: '漢数字・算用数字変換',
    init: 'kansuji2num',
    title: '漢数字変換ツール｜二千二十六⇔2026 を一括変換・縦書きの数字に（無料）｜Kawaru',
    description: '漢数字（二千二十六・二〇二六・3万5千）を算用数字に、算用数字を漢数字（位取り・1 けたずつ）に一括変換。縦書きの原稿や契約書、日付の表記の統一に。',
    h1: '漢数字・算用数字変換',
    lead: '「令和八年十二月一日」を「令和8年12月1日」に、または逆に。縦書きの原稿・公文書の数字をまとめて書きかえられます。',
    sections: [
      { h: '読める形・書ける形', body: ['漢数字 → 数字: 位取りの「二千二十六」も、1 けたずつの「二〇二六」も、「3万5千」のような混在も読みます。大きな数（億・兆）も正確です。', '数字 → 漢数字: 「二千二十六」（位取り）か「二〇二六」（1 けたずつ）を選べます。小数は「三・一四」のようにします。'] },
    ],
    steps: ['入力欄に文章を貼りつける', '「漢数字→数字」か「数字→漢数字」を押す', '結果をコピーする'],
    faq: [{ q: '「一人」「十分」まで数字になってしまいます', a: '文字だけでは数か言葉かを見分けられないため、漢数字はすべて変換します。必要なところだけ結果を直すか、「一括置換」で戻してください。' }, ...COMMON],
  }),
  landing({
    id: 'gyou-bangou',
    name: '行頭に番号・文字を付ける',
    init: 'number',
    title: '行頭に番号・文字を一括で付ける｜連番・箇条書き・引用（無料）｜Kawaru',
    description: '各行の行頭に連番（1. 2. 3.・(1)・第1条）や「・」「> 」などの文字を一括で付ける・外す。0 埋め、開始番号、増分、空行を飛ばすことも。',
    h1: '行頭に番号・文字を付ける',
    lead: '箇条書きの「・」、連番の「1. 2. 3.」、メールの引用「> 」を、全部の行にまとめて付けたり外したり。',
    sections: [
      { h: '番号の付け方', body: ['形の {n} のところに番号が入ります（例:「{n}. 」「({n}) 」「第{n}条 」「No.{n} 」）。最初の番号・増やす数・0 で埋めるけた数（001）を選べ、空行は飛ばせます。', '「行頭・行末に文字を付ける」で同じ文字を付け、「番号・記号を外す」「行頭・行末の文字を外す」で元に戻せます。'] },
    ],
    steps: ['入力欄に 1 行 1 項目の文章を貼りつける', '「番号を付ける」を押し、形と最初の番号を決める', '結果をコピーする'],
    faq: [{ q: 'CSV のように各行を " で囲めますか？', a: '「行頭・行末に文字を付ける」で行頭に "、行末に ", を入れると "りんご", の形になります。最後に「行をつなげる」と 1 行にできます。' }, ...COMMON],
  }),
  landing({
    id: 'furigana',
    name: 'ふりがな・フリガナの表記変換',
    init: 'hiragana',
    title: 'ふりがな・フリガナ変換｜カタカナ⇔ひらがな・半角カナを全角に（無料）｜Kawaru',
    description: '名簿や申込書のふりがな（ひらがな）とフリガナ（カタカナ）を一括でそろえる。半角カナを全角に、カタカナをひらがなに、ローマ字にも。表記ゆれの統一に。',
    h1: 'ふりがな・フリガナの表記変換',
    lead: '「ふりがな」欄と「フリガナ」欄の書き方をまとめてそろえます。半角カナ（ﾔﾏﾀﾞ）を全角に、カタカナをひらがなに。',
    sections: [
      { h: 'そろえ方', body: ['ひらがなで書く欄には「カタカナ→ひらがな」、カタカナで書く欄には「ひらがな→カタカナ」。半角カナは「半角→全角」で全角にできます。', '「組み合わせる」で「半角→全角」→「ひらがな→カタカナ」→「空白を削除（行頭・行末）」のように続けると、名簿のフリガナ列を一度に整えられます。'] },
    ],
    steps: ['入力欄にふりがな・フリガナの列を貼りつける', '「カタカナ→ひらがな」などを押す', '結果をコピーして名簿に戻す'],
    faq: [{ q: '漢字の名前から自動でふりがなを付けられますか？', a: '付けられません。人名の読みは同じ漢字でもさまざまで、辞書だけでは正しく決められないためです。読みのわかっているかなの表記をそろえる用途でお使いください。' }, ...COMMON],
    priority: '0.7',
  }),
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した文章はサーバーに送信せず、変換は端末のブラウザの中だけで行います。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 文字の変換・整形ツール">`,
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
      name: `${p.id === 'top' ? '文字の変換・整形' : p.name}の使い方`,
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
  const rows = t.rows.map((r) => `<tr>${r.map((c, j) => (j === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('');
  return `<div class="quick-wrap" role="region" aria-labelledby="qt-${i}" tabindex="0"><table class="quick"><caption id="qt-${i}">${esc(t.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>${t.note ? `<p class="quick-note">${esc(t.note)}</p>` : ''}`;
}

/** 説明・表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '文字の変換・整形（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">入力した文章は送信しません</h2>
  <p>変換はすべてお使いの端末のブラウザの中で行い、入力した文章を外部のサーバーに送ることはありません。設定でオンにしたときだけ、入力中の文章をこの端末のブラウザ（localStorage）に一時保存します。</p>
  <p>文字数・原稿用紙の枚数・SNS の残り文字数をくわしく数えたいときは、<a href="${appsRoot}${MOJIKAZOE_PATH}">文字数カウント＆文章チェック（Mojikazoe）</a>をどうぞ。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別の変換・整形</h2>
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
      <li><a href="${base}zenkaku-hankaku/">全角・半角変換</a></li>
      <li><a href="${base}kaigyou-sakujo/">改行削除</a></li>
      <li><a href="${base}ikkatsu-chikan/">一括置換</a></li>
      <li><a href="${base}mojibake/">文字化けの復元</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">入力した文章は外部に送信しません。変換の結果は、大切な文書ではお使いの前にお確かめください。</p>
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
