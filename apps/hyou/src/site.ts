/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Hyou';
export const APP_NAME_JA = 'ひょう';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/hyou/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Hyou';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初に開くタブと、その中の初期設定（例: export:xlsx・split:address・multi:join） */
  init: string;
  /** 「例を入れる」で読み込む例（app.tsx の SAMPLES のキー） */
  sample: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

// ---- よく出る質問 ----

const FAQ_PRIVACY: Faq = {
  q: '読み込んだファイルはどこかに送信されますか？',
  a: '送信しません。読み込み・編集・書き出しはすべてお使いの端末のブラウザの中で行い、ファイルの中身を外部のサーバーに送ることはありません。顧客名簿や売上データなど社外秘の表でも安心してお使いいただけます。表の中身は端末にも保存しません（設定とレシピだけを保存します）。',
};
const FAQ_FREE: Faq = { q: '無料ですか？ 登録やインストールは必要ですか？', a: '無料で、登録もインストールもいりません。パソコンのブラウザで開くだけで使えます。スマホやタブレットでも表の確認と簡単な変換ができます。一度開いたあとは、電波の弱い場所でも開けます。' };
const FAQ_MOJIBAKE: Faq = {
  q: 'CSV を Excel で開くと文字化けするのはなぜですか？',
  a: 'Excel（Windows）は、BOM（ファイルの先頭の印）の無い CSV を Shift_JIS として読むためです。UTF-8 の CSV をそのまま開くと「縺ゅ」のような文字になります。Hyou で「CSV（Excel 用・UTF-8 BOM 付き）」で保存し直すと、ダブルクリックで開いても文字化けしません。',
};
const FAQ_RECIPE: Faq = {
  q: '毎月同じ整形をしています。手順を覚えさせられますか？',
  a: 'できます。行った操作は「手順・レシピ」タブに残り、「レシピとして保存」すると、次からは新しいファイルを開いて「この表に使う」を押すだけで同じ整形ができます。列は名前で指すので、行数が違うファイルにも使えます。',
};
const FAQ_UNDO: Faq = { q: '間違えて操作してしまいました。元に戻せますか？', a: '「元に戻す」（Ctrl + Z）で 1 つずつ戻せ、「やり直す」（Ctrl + Y）で進められます。「手順・レシピ」タブの「読み込んだときに戻す」で最初の状態にも戻せます。元のファイルは書きかえません。' };
const FAQ_BIG: Faq = { q: '大きなファイルも扱えますか？', a: '数十万行の CSV でも、表示は見えている行だけを描くので軽く動きます。目安として 50 MB ほどまでならパソコンのブラウザで扱えます（端末の性能によります）。' };
const FAQ_XLS: Faq = { q: '古い Excel（.xls）は読めますか？', a: '.xls（Excel 97-2003 形式）は読めません。Excel で「名前を付けて保存」から .xlsx か CSV にしてから読み込んでください。.xlsx は複数のシートがあれば、シートごとに 1 つの表として開きます。' };

const COMMON = [FAQ_PRIVACY, FAQ_RECIPE, FAQ_FREE];

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'CSV・表データの変換と整形',
  title: 'CSV・Excel 変換と表の整形ツール｜文字化け・結合・重複削除・住所分割｜Hyou（ひょう）',
  description:
    'CSV・Excel・JSON を読み込んで、列の並べ替え・重複削除・住所や氏名の分割・全角半角の整形・結合・差分・集計まで。Excel で文字化けしない CSV（BOM 付き）、Shift_JIS、Markdown・HTML・SQL にも書き出せます。ファイルは外部に送信しない無料ツール。',
  h1: 'CSV・表データの変換と整形',
  lead: 'CSV や Excel をドロップするだけ。文字化けの直し、列の並べ替え、重複の削除、住所の分割、2 つの表の結合や差分まで、表の「困った」をブラウザの中で片づけます。',
  init: '',
  sample: 'meibo',
  sections: [
    {
      h: 'できること',
      body: [
        '読み込み: CSV・TSV（UTF-8・BOM 付き・Shift_JIS を自動で見分け、区切りや引用符も自動判定）、Excel（.xlsx、複数シート）、JSON、Excel からのコピー＆貼り付け、Markdown の表。',
        '編集: 列の並べ替え・削除・名前の変更、並べ替え、絞り込み、重複行の削除、空の行の削除、列の分割（住所を都道府県・市区町村・番地に、氏名を姓と名に）と結合、全角半角・前後の空白の一括整形、検索と置換（正規表現も）、セルの直接編集。すべて元に戻せます。',
        '書き出し: CSV（Excel 用の UTF-8 BOM 付き・Shift_JIS・UTF-8）、TSV、Excel（.xlsx）、JSON、Markdown の表、HTML の表、SQL の INSERT 文。',
        '複数の表: 縦に結合（月ごとの CSV をまとめる）、キーで横に結合（VLOOKUP と同じ）、2 つの表の差分。集計（列ごとの件数・合計・平均、ピボット）も。',
      ],
    },
    {
      h: '使いやすさのくふう',
      body: [
        '数十万行でも軽いプレビュー。見出しを押して列を選ぶと、各操作がその列で始まります。',
        '操作は「手順」として残り、レシピとして保存すれば来月のファイルにもワンクリック。ダークモード・キーボード操作（Ctrl + Z で元に戻すなど）にも対応しています。',
      ],
    },
  ],
  steps: ['CSV や Excel のファイルをドロップ（または「ファイルを開く」、Excel のセルを貼り付け）', '「列」「行」「整形」などのタブで、並べ替え・重複削除・分割などをする', '「書き出し」タブで形式を選んで保存（Excel で開くなら「CSV（Excel 用）」）'],
  faq: [FAQ_PRIVACY, FAQ_MOJIBAKE, FAQ_RECIPE, FAQ_UNDO, FAQ_BIG, FAQ_XLS, FAQ_FREE],
  priority: '1.0',
};

type L = Omit<Page, 'path' | 'priority'> & { priority?: string };
const landing = (l: L): Page => ({ ...l, path: `${l.id}/`, priority: l.priority ?? '0.8' });

export const LANDINGS: Page[] = [
  landing({
    id: 'csv-mojibake',
    name: 'CSV の文字化けを直す',
    init: 'export:csv-bom',
    sample: 'meibo',
    title: 'CSV の文字化けを直す｜Excel で開くと文字化けする CSV を BOM 付きに変換（無料）｜Hyou',
    description: 'Excel で CSV を開くと「縺ゅ」「ã‚」のように文字化けするときに。UTF-8・Shift_JIS を自動で見分けて読み、Excel で文字化けしない UTF-8（BOM 付き）の CSV に保存し直します。ファイルは外部に送信しません。',
    h1: 'CSV の文字化けを直す（Excel 用に変換）',
    lead: 'Excel で開くと文字化けする CSV を読み込んで「CSV（Excel 用）で保存」を押すだけ。ダブルクリックで開いても文字化けしない CSV になります。',
    sections: [
      {
        h: 'なぜ文字化けするのか',
        body: [
          'Web サービスやプログラムが出力する CSV の多くは UTF-8 という文字コードです。ところが Windows の Excel は、ファイルの先頭に BOM という印が無い CSV を Shift_JIS として読みます。そのため「山田」が「螻ｱ逕ｰ」のような文字になります。',
          '逆に、Shift_JIS の CSV を Mac の Numbers や Google スプレッドシート、プログラムで読むと「�」や「ŽR“c」のように化けることがあります。',
        ],
      },
      {
        h: 'Hyou での直し方',
        body: [
          '読み込むときに文字コード（UTF-8・BOM 付き UTF-8・Shift_JIS・EUC-JP・UTF-16）を自動で見分けるので、まず画面で正しく読めているか確かめられます。読み違えているときは「読み込みの設定」で文字コードを選んで読み直せます。',
          '保存は「CSV（Excel 用・UTF-8 BOM 付き）」がおすすめです。Excel でも、ほかのソフトでも文字化けしません。古い業務システムが Shift_JIS を指定しているときは「CSV（Shift_JIS）」を選んでください。Shift_JIS で表せない文字（絵文字・一部の旧字体など）は保存前に知らせます。',
        ],
      },
    ],
    steps: ['文字化けする CSV をドロップする（画面では正しく表示されます）', '「書き出し」タブで「CSV（Excel 用・UTF-8 BOM 付き）」を選ぶ', '「CSV（Excel 用）で保存」を押し、保存したファイルを Excel で開く'],
    faq: [
      FAQ_MOJIBAKE,
      { q: 'Excel の「データ」→「テキストまたは CSV から」を使えば直せますか？', a: '直せますが、毎回文字コードを選ぶ手間があります。BOM 付きで保存し直しておけば、ダブルクリックだけで正しく開けるので、ほかの人に渡すときも安心です。' },
      { q: '保存し直した CSV を Excel で編集して上書き保存すると？', a: 'Excel で「CSV UTF-8（コンマ区切り）」を選んで保存すれば BOM 付きのまま残ります。「CSV（コンマ区切り）」を選ぶと Shift_JIS になります。' },
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'csv-excel',
    name: 'CSV を Excel に変換',
    init: 'export:xlsx',
    sample: 'meibo',
    title: 'CSV を Excel（xlsx）に変換｜文字化けなし・先頭の 0 も消えない（無料）｜Hyou',
    description: 'CSV・TSV を Excel（.xlsx）ファイルに変換。文字コードは自動判別で文字化けせず、郵便番号や社員番号の先頭の 0 も消えません。見出しの固定・列幅も自動。ファイルは外部に送信しません。',
    h1: 'CSV を Excel（.xlsx）に変換',
    lead: 'CSV を読み込んで「Excel で保存」を押すだけ。文字化けも、先頭の 0 が消える問題も起きない .xlsx ファイルを作ります。',
    sections: [
      {
        h: 'CSV を Excel で直接開くときの困りごと',
        body: [
          'CSV を Excel でそのまま開くと、文字化けのほかに「0123」が「123」に、「1-2」が「1月2日」に、長い番号が「1.23E+15」に変わってしまうことがあります。',
          'Hyou は数として扱ってよいセルだけを数値にし、先頭が 0 の番号や 16 桁以上の数字、日付に見える文字は文字のまま .xlsx に書き出します。「数字のセルを数値にする」をオフにすれば、すべて文字のままにもできます。',
        ],
      },
      { h: '書き出す Excel ファイル', body: ['1 行目の見出しは太字にして固定（スクロールしても見える）し、列の幅も中身に合わせて広げます。シート名も変えられます。'] },
    ],
    steps: ['CSV をドロップする（複数でも可）', '「書き出し」タブで「Excel（.xlsx）」を選ぶ', '「Excel で保存」を押す'],
    faq: [
      { q: '複数の CSV を 1 つの Excel にまとめられますか？', a: '「複数の表」タブの「縦に結合」で 1 つの表にまとめてから Excel で保存できます。列の順番が違っても、列名で合わせて結合します。' },
      { q: '数式や書式も付けられますか？', a: '値だけの .xlsx を作ります（見出しの太字と固定、列幅は付けます）。数式や色付けは Excel で開いてから行ってください。' },
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'excel-csv',
    name: 'Excel を CSV に変換',
    init: 'export:csv-bom',
    sample: 'meibo',
    title: 'Excel（xlsx）を CSV に変換｜UTF-8・Shift_JIS・シートごとに（無料）｜Hyou',
    description: 'Excel（.xlsx）を CSV に変換。複数シートはシートごとに、日付は 2026/12/01 の形で、UTF-8（BOM 付き・なし）・Shift_JIS・TSV を選べます。Excel が無いパソコンやスマホでも。ファイルは外部に送信しません。',
    h1: 'Excel（.xlsx）を CSV に変換',
    lead: 'Excel ファイルをドロップすると、シートごとに表として開きます。形式を選んで CSV で保存するだけ。Excel が入っていないパソコンでも使えます。',
    sections: [
      {
        h: '読み込みについて',
        body: [
          'セルの値（数式は計算済みの値）を読み、日付の書式のセルは「2026/12/01」の形の文字にします。ふりがな（PHONETIC の情報）は読みません。シートが複数あれば、シートごとに別の表として開き、上のタブで切りかえられます。',
          '結合セルは左上のセルにだけ値が入ります。「行」タブの「空欄を上のセルで埋める」で、空いたセルを埋められます。',
        ],
      },
      { h: '保存できる形式', body: ['CSV（Excel 用・UTF-8 BOM 付き）、CSV（UTF-8・BOM なし。プログラムや Google スプレッドシート向け）、CSV（Shift_JIS。古い業務システム向け）、TSV。改行コード（CRLF・LF）やすべてのセルを引用符で囲むかどうかも選べます。'] },
    ],
    steps: ['Excel（.xlsx）ファイルをドロップする', '必要なら上のタブでシートを選ぶ', '「書き出し」タブで CSV の種類を選んで保存する'],
    faq: [FAQ_XLS, { q: '日付が数字（45658 など）になってしまいます', a: '日付の書式が付いたセルは日付の文字にします。書式の付いていない日付のシリアル値は数のまま読み込みます。' }, ...COMMON],
    priority: '0.9',
  }),
  landing({
    id: 'csv-json',
    name: 'CSV と JSON の変換',
    init: 'export:json',
    sample: 'sales',
    title: 'CSV JSON 変換｜CSV を JSON に・JSON を CSV に（型の変換・入れ子も）｜Hyou',
    description: 'CSV を JSON（オブジェクトの配列・配列の配列）に、JSON を CSV・Excel に変換。数・true/false・null の型変換、入れ子のオブジェクトは「親.子」の列に。ブラウザだけで動き、データは外部に送信しません。',
    h1: 'CSV と JSON の変換',
    lead: 'CSV を JSON に、JSON を CSV や Excel に。API のテストデータ作りや、JSON の中身を表で確かめたいときに。',
    sections: [
      {
        h: 'CSV → JSON',
        body: ['「オブジェクトの配列」（[{"名前": "山田"}]）か「配列の配列」（[["名前"], ["山田"]]）を選べます。「型にする」をオンにすると、数は数値に、true・false は真偽値に、空のセルは null になります。先頭が 0 の番号は文字のままです。'],
      },
      {
        h: 'JSON → CSV',
        body: ['.json ファイルを開くか、JSON を貼り付けると表になります。オブジェクトの配列、配列の配列、{"data": [...]} のように配列を包んだ形、JSON Lines（1 行に 1 つ）を読めます。入れ子のオブジェクトは「user.name」のような列に広げます。'],
      },
    ],
    steps: ['CSV（または JSON）をドロップするか貼り付ける', '「書き出し」タブで「JSON」（または CSV）を選び、形や型を選ぶ', '「コピー」か「保存」を押す'],
    faq: [{ q: '配列が入った JSON はどうなりますか？', a: '配列の値は JSON の文字（["a","b"]）のままセルに入れます。' }, ...COMMON],
  }),
  landing({
    id: 'markdown-table',
    name: 'Excel・CSV を Markdown の表に',
    init: 'export:md',
    sample: 'sales',
    title: 'Excel・CSV を Markdown の表に変換｜コピペで GitHub・Notion 用の表（無料）｜Hyou',
    description: 'Excel のセルをコピーして貼るだけで Markdown の表に変換。CSV ファイルからも。| のエスケープ、セル内改行は <br>、数の列は右寄せ、全角を考えた桁そろえ。GitHub・Qiita・Notion・Zenn の表づくりに。',
    h1: 'Excel・CSV を Markdown の表に変換',
    lead: 'Excel でセルを選んでコピー、ここに貼り付けて「コピー」を押すだけ。GitHub や Qiita にそのまま貼れる Markdown の表になります。',
    sections: [
      {
        h: '変換のくふう',
        body: [
          'セルの中の「|」は「\\|」にエスケープし、セル内の改行は <br> にします。数だけの列は自動で右寄せ（---:）にし、全角文字の幅も考えて列をそろえるので、テキストのままでも読みやすい表になります。',
          '逆に、Markdown の表を貼り付けて読み込み、CSV や Excel に変換することもできます。',
        ],
      },
    ],
    steps: ['Excel でセルを選んでコピーし、「貼り付けて読み込む」に貼る（CSV ファイルでも可）', '「書き出し」タブで「Markdown の表」を選ぶ', '「コピー」を押して、ブログや README に貼る'],
    faq: [{ q: 'HTML の表も作れますか？', a: '「書き出し」で「HTML の表」を選ぶと、thead・tbody 付きの <table> をエスケープ済みで出力します。' }, ...COMMON],
  }),
  landing({
    id: 'html-table',
    name: 'CSV を HTML の表に',
    init: 'export:html',
    sample: 'sales',
    title: 'CSV・Excel を HTML の table タグに変換（無料）｜Hyou',
    description: 'CSV や Excel の表を HTML の <table>（thead・tbody・th scope 付き）に変換。< > & などは自動でエスケープ、セル内改行は <br>。Web ページやメールに表を載せたいときに。',
    h1: 'CSV・Excel を HTML の表に変換',
    lead: 'CSV を読み込むか Excel のセルを貼り付けて、「HTML の表」を選ぶだけ。サイトにそのまま貼れる table タグができます。',
    sections: [{ h: '出力される HTML', body: ['見出しは <thead> の <th scope="col">、データは <tbody> の <td> にします。< > & " はエスケープするので、表の中身がタグとして動くことはありません。CSS はお使いのサイトに合わせて付けてください。'] }],
    steps: ['CSV をドロップするか、Excel のセルを貼り付ける', '「書き出し」タブで「HTML の表」を選ぶ', '「コピー」を押して HTML に貼る'],
    faq: [{ q: 'Web ページの表を CSV にできますか？', a: 'Web ページの表を選んでコピーし、この画面で Ctrl + V（入力欄の外）を押すと表として読み込めます。そこから CSV や Excel で保存できます。' }, ...COMMON],
    priority: '0.7',
  }),
  landing({
    id: 'sql-insert',
    name: 'CSV から SQL の INSERT 文',
    init: 'export:sql',
    sample: 'sales',
    title: 'CSV から SQL の INSERT 文を作成｜MySQL・PostgreSQL 対応（無料）｜Hyou',
    description: 'CSV・Excel から SQL の INSERT 文を生成。引用符のエスケープ、数の列は引用符なし、空欄は NULL、100 行ずつまとめた INSERT、CREATE TABLE も。MySQL・PostgreSQL・SQLite・SQL Server の書き方に対応。',
    h1: 'CSV から SQL の INSERT 文を作る',
    lead: 'テスト用のデータ投入や、表計算ソフトのデータをデータベースに入れたいときに。CSV を読み込んでテーブル名を入れるだけです。',
    sections: [
      {
        h: '生成のルール',
        body: [
          '文字の中の「\'」は「\'\'」に重ねてエスケープします（MySQL では「\\」も）。空でないセルがすべて数の列は引用符なしで書き、空のセルは NULL にできます。',
          '列名は方言に合わせて "列名"・`列名`・[列名] で囲むので、日本語や予約語の列名でも動きます。1 行ずつの INSERT か、100 行・1000 行ずつまとめた INSERT を選べ、CREATE TABLE 文も付けられます。',
        ],
      },
    ],
    steps: ['CSV をドロップする（列名を確かめ、必要なら「列」タブで直す）', '「書き出し」タブで「SQL の INSERT 文」を選び、テーブル名とデータベースを選ぶ', '「コピー」か「SQL で保存」を押す'],
    faq: [{ q: 'UPDATE 文や UPSERT は作れますか？', a: 'いまは INSERT 文（と CREATE TABLE）だけです。読み込み先で ON CONFLICT などを付けてお使いください。' }, ...COMMON],
  }),
  landing({
    id: 'csv-ketsugou',
    name: 'CSV の結合（縦につなげる）',
    init: 'multi:concat',
    sample: 'concat',
    title: 'CSV 結合｜複数の CSV・Excel を 1 つにまとめる（列名で合わせる・無料）｜Hyou',
    description: '月ごと・店舗ごとの CSV や Excel を 1 つの表に結合。列の順番が違っても列名で合わせ、無い列は空欄に。元のファイル名の列も付けられます。文字コードの違う CSV もまとめて。ファイルは外部に送信しません。',
    h1: 'CSV の結合（複数のファイルを 1 つに）',
    lead: '複数の CSV・Excel をまとめてドロップして「縦に結合する」を押すだけ。列の順番が違うファイルも、列名で合わせてつなげます。',
    sections: [
      {
        h: '結合のしかた',
        body: [
          '「列名で合わせる」では、同じ名前の列どうしを重ねます（全角半角や大文字小文字の違いは同じとみなします）。片方にしか無い列は右に足し、無い行は空欄にします。「元のファイル」の列を付けると、どの行がどのファイルから来たかわかります。',
          '列名で合わせない場合は、1 つ目のファイルの見出しを使って、左から順に重ねます。',
        ],
      },
      { h: 'キーで横につなげたいとき', body: ['ID などの共通の列で、もう 1 つの表の列を横に足したいときは「VLOOKUP（キーで横に結合）」をお使いください。'] },
    ],
    steps: ['結合したい CSV・Excel をまとめてドロップする', '「複数の表」タブで「縦に結合」を選び、結合する表にチェックを入れる', '「縦に結合する」を押し、できた表を「書き出し」で保存する'],
    faq: [{ q: 'Shift_JIS と UTF-8 の CSV が混ざっていても大丈夫ですか？', a: '大丈夫です。ファイルごとに文字コードを見分けて読むので、そのまま結合できます。保存はまとめて 1 つの文字コードになります。' }, ...COMMON],
    priority: '0.9',
  }),
  landing({
    id: 'vlookup',
    name: 'VLOOKUP（キーで横に結合）',
    init: 'multi:join',
    sample: 'join',
    title: 'VLOOKUP をブラウザで｜2 つの CSV をキーで結合（関数なし・無料）｜Hyou',
    description: '2 つの CSV・Excel を社員番号や会員 ID などのキーで結合。VLOOKUP や XLOOKUP の関数を書かずに、もう 1 つの表の列を横に足せます。全角半角の違いも吸収、見つからない行の数も表示。',
    h1: 'VLOOKUP（キーで横に結合）',
    lead: '名簿に所属を、注文に商品名を。共通の列（キー）を選ぶだけで、もう 1 つの表の列を横に足します。関数は書きません。',
    sections: [
      {
        h: '結合のしかた',
        body: [
          '左の表（いま開いている表）の各行について、右の表でキーが同じ行を探し、その行の列を右に足します。見つからない行は空欄のまま残ります（VLOOKUP の #N/A の代わり）。右の表にキーが重なる行があるときは、VLOOKUP と同じく最初の行を使い、その数を知らせます。',
          '「両方にある行だけ」（内部結合）や「両方の行をすべて」（完全外部結合）も選べます。キーの全角半角・前後の空白・大文字小文字の違いは無視して比べられます（「Ａ-001」と「A-001」を同じとみなす）。',
        ],
      },
    ],
    steps: ['2 つの CSV・Excel をドロップする（「例を入れる」で試せます）', '「複数の表」タブで「キーで横に結合」を選び、両方のキーの列を選ぶ', '「横に結合する」を押し、できた表を保存する'],
    faq: [
      { q: 'VLOOKUP とどこが違いますか？', a: '結果は同じですが、関数をコピーする手間や、範囲がずれる・列番号を数え間違えるといった失敗がありません。右の表の列をまとめて足せます。' },
      { q: '数万行どうしでも大丈夫ですか？', a: 'キーを索引にして探すので、数万行どうしでも数秒以内に終わります（端末の性能によります）。' },
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'csv-sabun',
    name: 'CSV の差分（比較）',
    init: 'multi:diff',
    sample: 'diff',
    title: 'CSV 差分比較｜2 つの CSV・Excel の違い（追加・削除・変更）を表示（無料）｜Hyou',
    description: '2 つの CSV・Excel を比べて、追加・削除・変更された行を一覧に。キーの列で対応づけて、変わったセルを「古い値 → 新しい値」で表示。名簿や商品マスタの更新確認に。ファイルは外部に送信しません。',
    h1: 'CSV の差分（2 つの表を比較）',
    lead: '古い表と新しい表をドロップして「差分を出す」を押すだけ。増えた行・消えた行・変わったセルが一目でわかります。',
    sections: [
      {
        h: '比べ方は 2 通り',
        body: [
          'キーの列（会員番号・商品コードなど）を選ぶと、同じキーの行どうしを比べ、変わったセルを「古い値 → 新しい値」で示します。「変わった列」の列で、どこが変わったかも絞り込めます。',
          'キーを使わない場合は、行の中身そのものを比べ、片方にしか無い行を「追加」「削除」として出します。並び順の違いは無視します。',
        ],
      },
    ],
    steps: ['古い CSV と新しい CSV をドロップする', '古い方の表を開いた状態で「複数の表」タブの「差分」を選び、相手（新しい方）とキーの列を選ぶ', '「差分を出す」を押す。結果は CSV や Excel で保存できる'],
    faq: [{ q: '列の順番が違う表でも比べられますか？', a: '比べられます。列は名前で対応づけます。片方にしか無い列は、もう片方では空欄として比べます。' }, ...COMMON],
  }),
  landing({
    id: 'chouhuku-sakujo',
    name: 'CSV の重複行を削除',
    init: 'rows:dedupe',
    sample: 'meibo',
    title: 'CSV 重複削除｜重複行をまとめて削除・列を指定・表記ゆれも（無料）｜Hyou',
    description: 'CSV・Excel の重複行を一括削除。すべての列が同じ行、または指定した列（メールアドレス・会員番号など）が同じ行を削除。全角半角・空白の違いを無視した判定や、最後の行を残す設定も。',
    h1: 'CSV の重複行を削除',
    lead: '同じ行が何度も入っている CSV を、ボタン 1 つできれいに。メールアドレスだけ、会員番号だけといった列の指定もできます。',
    sections: [
      {
        h: '重複の判定',
        body: [
          '比べる列を選ばないときは、すべての列が同じ行を重複とみなします。「メールアドレス」など列を選ぶと、その列が同じ行を重複として、最初の 1 行（または最後の 1 行）だけを残します。',
          '「全角半角・大文字小文字・前後の空白の違いを無視」をオンにすると、「ＡＢＣ」と「abc 」も同じとみなします。削除する前に、重複している行の数を表示します。',
        ],
      },
    ],
    steps: ['CSV・Excel をドロップする', '「行」タブの「重複行の削除」で、比べる列と残す行を選ぶ', '「重複行を削除」を押し、保存する'],
    faq: [{ q: '重複している行だけを確かめられますか？', a: '「集計」タブの「多い値」や、ピボットで件数を数えると、2 回以上出てくる値がわかります。' }, ...COMMON],
    priority: '0.9',
  }),
  landing({
    id: 'retsu-narabekae',
    name: 'CSV の列の並べ替え・削除',
    init: 'cols:reorder',
    sample: 'meibo',
    title: 'CSV 列の並べ替え・削除・名前の変更（Excel なしで）｜Hyou（ひょう）',
    description: 'CSV の列の順番を入れ替え、いらない列を削除、列名を変更。システムの取り込み形式に合わせた CSV づくりに。手順をレシピに保存すれば、毎月の CSV も同じ並びにワンクリック。',
    h1: 'CSV の列の並べ替え・削除',
    lead: '取り込み先のシステムが決めた列の順番に合わせたいときに。↑↓ で並べ替え、いらない列はチェックして削除します。',
    sections: [
      {
        h: '列の操作',
        body: [
          '「列」タブで、↑↓ と ⤒（先頭へ）で順番を決めて「この順にする」。チェックした列をまとめて削除したり、チェックした列だけを残したりもできます。列名の変更、空の列の削除、連番の列の追加、行と列の入れ替えもここで。',
          '並べ替えた手順はレシピとして保存できます。列は名前で指すので、来月の CSV にもそのまま使えます。',
        ],
      },
    ],
    steps: ['CSV をドロップする', '「列」タブで ↑↓ を押して順番を決め、「この順にする」', 'いらない列にチェックを入れて「チェックした列を削除」し、保存する'],
    faq: [{ q: '行（データ）の並べ替えもできますか？', a: '「行」タブの「並べ替え」で、列を選んで昇順・降順に並べられます。数の列は数の順に、文字はあいうえお順に並べ、2 つ目の列も指定できます。' }, ...COMMON],
  }),
  landing({
    id: 'juusho-bunkatsu',
    name: '住所の分割（都道府県・市区町村）',
    init: 'split:address',
    sample: 'meibo',
    title: '住所分割ツール｜都道府県・市区町村・番地に CSV で一括分割（無料）｜Hyou',
    description: '住所の列を郵便番号・都道府県・市区町村・町域以降に一括で分割。政令指定都市の区、郡、四日市市・廿日市市のような市名にも対応。判断に迷った行には「要確認」の印。名簿や顧客データの整理に。',
    h1: '住所の分割（都道府県・市区町村・番地）',
    lead: '「東京都千代田区千代田1-1」を「東京都」「千代田区」「千代田1-1」に。CSV や Excel の住所の列を、まとめて分けます。',
    sections: [
      {
        h: '分け方',
        body: [
          '先頭の郵便番号（〒100-0001 など）、47 都道府県、市区町村（政令指定都市は「横浜市中区」のように区まで、郡部は「余市郡余市町」のように町村まで）、それ以降（町域・番地・建物名）に分けます。',
          '「四日市市」「廿日市市」「大町市」「東村山市」のように名前の中に「市」「町」「村」を含む市町村も正しく分けます。都道府県が書かれていない住所など、判断に迷った行は「住所_要確認」の列に印を付けるので、絞り込みで確かめられます。',
        ],
      },
      { h: '分けたあとに', body: ['「整形」タブで番地の全角数字を半角に、「ー」「－」を「-」にそろえられます。逆に、分かれた列をつなげて 1 つの住所にするのは「分割・結合」タブの「列をつなげる」で。'] },
    ],
    steps: ['住所の列がある CSV・Excel をドロップする', '「分割・結合」タブで分ける列を選び、分け方「住所」を選ぶ（結果の例が出ます）', '「分ける」を押し、「要確認」の行を確かめて保存する'],
    faq: [
      { q: '郵便番号から住所を調べられますか？', a: '郵便番号の辞書を持たないため、郵便番号から住所を引くことはできません（外部に問い合わせないためです）。書かれている住所を分けることだけを行います。' },
      { q: '京都の「上る」「下る」のような通り名の住所は？', a: '市区町村（京都市中京区など）までを分け、通り名から先はまとめて「町域・番地」の列に入れます。' },
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'shimei-bunkatsu',
    name: '氏名の分割（姓と名）',
    init: 'split:name',
    sample: 'meibo',
    title: '氏名を姓と名に分割｜CSV・Excel の名前を一括で分ける（無料）｜Hyou',
    description: '氏名の列を姓と名に一括分割。半角・全角スペースがあればそこで、無ければよくある名字の一覧から推定。判断に迷った行には「要確認」の印。名簿の整理、宛名の差し込み印刷の準備に。',
    h1: '氏名の分割（姓と名に分ける）',
    lead: '「山田 太郎」を「山田」と「太郎」に。名簿の氏名の列を、まとめて姓と名の 2 列にします。',
    sections: [
      {
        h: '分け方',
        body: [
          '姓と名のあいだに半角・全角のスペースがあれば、そこで分けます。フリガナ（ヤマダ タロウ）やローマ字も同じです。',
          'スペースが無い漢字の氏名は、よくある名字（佐藤・佐々木・長谷川など数百種類）と照らし合わせて分けます。一覧に無い名字は文字数から推定し「氏名_要確認」の列に印を付けます。',
        ],
      },
      { h: '逆に、姓と名をつなげたいとき', body: ['「分割・結合」タブの「列をつなげる」で、姓と名の列を選び、あいだの文字（スペースなど）を決めてつなげます。「{姓} {名} 様」のような列も「列を追加」で作れます。'] },
    ],
    steps: ['氏名の列がある CSV・Excel をドロップする', '「分割・結合」タブで分ける列を選び、分け方「氏名」を選ぶ', '「分ける」を押し、「要確認」の行を確かめて保存する'],
    faq: [{ q: '先にスペースを入れておくと確実ですか？', a: 'はい。スペースのある氏名は必ずその位置で分けます。「整形」タブの「全角スペースを半角に」でスペースの種類をそろえておくと、あとの作業も楽になります。' }, ...COMMON],
  }),
  landing({
    id: 'meibo-seikei',
    name: '名簿の整形（全角半角・空白）',
    init: 'clean:meibo',
    sample: 'meibo',
    title: '名簿の整形｜全角半角・空白・半角カナを CSV で一括統一（無料）｜Hyou',
    description: '名簿や顧客リストの表記ゆれを一括で整形。前後の空白の削除、全角英数字を半角に、半角カナを全角に、電話番号の「ー」を「-」に。列を選んで、変わるセルを確かめてから実行できます。',
    h1: '名簿の整形（全角半角・空白の統一）',
    lead: 'いろいろな人が入力した名簿は、全角と半角、空白、半角カナが混ざりがち。列を選んでまとめてそろえます。',
    sections: [
      {
        h: '整形できること',
        body: [
          '空白: 前後の空白の削除、続いた空白を 1 つに、空白をすべて削除、全角⇔半角スペース。全角・半角: 英数字と記号、カナ（ｶﾞ→ガ のように濁点もまとめる）、数字のあいだの「ー」「－」を「-」に。かな・英字: ひらがな⇔カタカナ、大文字⇔小文字。セル内の改行の削除も。',
          '「名簿の定番」を押すと、前後の空白・続いた空白・英数字を半角・半角カナを全角・ハイフンの統一をまとめて選びます。実行前に「変わるセルの例」を表示します。',
        ],
      },
      { h: 'あわせて使うと便利', body: ['整えたあとに「重複行の削除」をすると、表記ゆれで見逃していた重複も見つかります。氏名や住所の分割も「分割・結合」タブでできます。'] },
    ],
    steps: ['名簿の CSV・Excel をドロップする', '「整形」タブで整え方（例:「名簿の定番」）と列を選ぶ', '「整える」を押し、続けて重複行の削除をして保存する'],
    faq: [{ q: '文章（表ではないテキスト）の全角半角も変換できますか？', a: '表ではない文章は、姉妹ツールの「文字の変換・整形（Kawaru）」が便利です。改行の削除や一括置換なども 40 種類以上の変換があります。' }, ...COMMON],
  }),
  landing({
    id: 'csv-shukei',
    name: 'CSV の集計（ピボット）',
    init: 'stats:pivot',
    sample: 'sales',
    title: 'CSV 集計｜列ごとの合計・平均とピボット集計をブラウザで（無料）｜Hyou',
    description: 'CSV・Excel を読み込むだけで、列ごとの件数・空欄・種類・合計・平均・最小・最大を一覧に。店舗別・月別の合計などのピボット集計も。結果は新しい表として開いたり、Excel に貼れる形でコピーしたり。',
    h1: 'CSV の集計（合計・平均・ピボット）',
    lead: '売上や回答データの CSV をざっと把握したいときに。列ごとの集計と、グループごとの合計（ピボット）がすぐ出ます。',
    sections: [
      {
        h: '列ごとの集計',
        body: ['すべての列について、件数・空欄の数・種類の数を、数の列なら合計・平均・最小・最大も表示します。「1,200」「¥500」「50%」のような書き方も数として数えます。よく出る値の上位も見られます。'],
      },
      {
        h: 'ピボット（グループごとの集計）',
        body: ['「行に並べる列」（店舗など）と「集計する値」（金額など）、集計のしかた（合計・平均・件数・最小・最大・種類の数）を選ぶだけ。「列に並べる列」（商品など）を選ぶとクロス集計になり、合計の行と列も付きます。'],
      },
    ],
    steps: ['CSV・Excel をドロップする', '「集計」タブで列ごとの集計を確かめる', 'ピボットの行・値・集計のしかたを選び、結果をコピーするか新しい表として開く'],
    faq: [{ q: 'グラフも作れますか？', a: 'グラフは作りません。ピボットの結果を「コピー（Excel に貼れる形）」で Excel やスプレッドシートに貼ってグラフにしてください。' }, ...COMMON],
  }),
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。読み込んだファイルはサーバーに送信せず、処理は端末のブラウザの中だけで行います。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} CSV・表データの変換と整形">`,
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
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web ブラウザ（Windows・Mac・iOS・Android）',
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
      name: `${p.id === 'top' ? 'CSV・表データの変換と整形' : p.name}の使い方`,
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

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'CSV・表データの変換と整形（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ファイルは送信しません</h2>
  <p>読み込み・編集・書き出しはすべてお使いの端末のブラウザの中で行い、ファイルの中身を外部のサーバーに送ることはありません。表の中身は端末にも保存しません。保存するのは画面の設定と、自分で保存したレシピ（操作の手順）だけです。</p>
  <p>表ではない文章の全角半角・改行・一括置換は<a href="${appsRoot}kawaru/">文字の変換・整形（Kawaru）</a>、PDF の結合や分割は<a href="${appsRoot}tojiru/">PDF の結合・分割（Tojiru）</a>が便利です。</p>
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
      <li><a href="${base}csv-mojibake/">CSV の文字化けを直す</a></li>
      <li><a href="${base}csv-excel/">CSV を Excel に変換</a></li>
      <li><a href="${base}vlookup/">VLOOKUP（キーで結合）</a></li>
      <li><a href="${base}juusho-bunkatsu/">住所の分割</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">読み込んだファイルは外部に送信しません。変換の結果は、大切なデータではお使いの前にお確かめください。</p>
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-init="${esc(p.init)}" data-sample="${esc(p.sample)}"`);
}
