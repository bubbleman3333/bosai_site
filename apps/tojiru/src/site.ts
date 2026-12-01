/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）とテストから使う。
 * DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
export const APP_NAME = 'Tojiru';
export const APP_NAME_JA = 'とじる';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/tojiru/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Tojiru';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  /** サイト内のパス（'' はトップ、'ketsugou/' など） */
  path: string;
  /** パンくず・リンクで使う短い名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const FAQ_PRIVACY: Faq = {
  q: 'PDF はどこかにアップロードされますか？',
  a: 'されません。結合・分割・ページの削除や回転・画像との変換・ページ番号・軽量化は、すべてお使いのブラウザの中（端末の中）で処理します。契約書や見積書、確定申告の書類のような人に見せられない PDF も、運営者のサーバーや第三者に送られることはありません。',
};
const FAQ_FREE: Faq = {
  q: '無料ですか？ ファイルの数やページ数の制限はありますか？',
  a: '無料で、登録やログインも不要です。ファイルの数・ページ数・ファイルサイズに上限は設けていませんが、処理は端末のメモリを使うため、数百 MB の PDF や数千ページになると時間がかかったり、スマホでは途中で止まったりすることがあります。大きいファイルを読み込むと注意を表示します。',
};
const FAQ_PHONE: Faq = {
  q: 'スマホ（iPhone・Android）でも使えますか？',
  a: '使えます。Safari や Chrome でこのページを開き、「ファイルを選ぶ」から「ファイル」アプリやダウンロードした PDF を選びます。ページの並べ替えは、ページの右上のつまみを押したまま動かします。保存した PDF は「ファイル」アプリやダウンロードフォルダに入ります。',
};
const FAQ_PASSWORD: Faq = {
  q: 'パスワード付きの PDF は使えますか？',
  a: '開くためのパスワードを知っている PDF は、パスワードを入れて表示し、「PDF→画像」で画像にできます。ただし、パスワードや編集の制限（保護）を外す機能はありません。結合や分割をしたいときは、PDF を作ったアプリで保護を外して保存し直してから読み込んでください。パスワードは端末の中で開くためだけに使い、保存も送信もしません。',
};
const FAQ_QUALITY: Faq = {
  q: '結合や分割で画質や文字は劣化しますか？',
  a: '劣化しません。ページの中身（文字・図形・画像）はそのまま新しい PDF にコピーするため、文字の検索や選択もそのままできます。画質が変わるのは「軽量化」で画像を圧縮し直したときだけです。なお、しおり（目次）とフォームの入力欄の一部は引き継がれないことがあります。',
};
const FAQ_UNDO: Faq = {
  q: '操作を間違えたら元に戻せますか？',
  a: 'ページの削除・回転・並べ替え・複製などは「元に戻す」（Ctrl+Z）・「やり直す」（Ctrl+Shift+Z）で何度でも戻せます。読み込んだ元の PDF ファイル自体は変更しないので、保存し直すまでは何度でもやり直せます。',
};

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  title: 'PDF 結合・分割・ページ編集｜Tojiru（とじる）無料・アップロード不要',
  description:
    'PDF の結合・分割・ページ削除・回転・並べ替え・抽出、画像⇔PDF 変換、ページ番号、透かし、軽量化がブラウザだけでできる無料ツール。ドラッグで並べ替え、元に戻すも OK。ファイルは外部に送信せず端末の中で処理します。',
  h1: 'PDF の結合・分割・ページ編集',
  lead: 'PDF をドロップすると全ページがサムネイルで並びます。ドラッグで並べ替え、いらないページを削除、横向きのページを回転、複数の PDF を 1 つに結合、範囲ごとに分割。画像から PDF、PDF から画像への変換や、ページ番号・透かし・軽量化までまとめてできます。ファイルはアップロードされません。',
  sections: [
    {
      h: 'Tojiru でできること',
      body: [
        '結合: 複数の PDF や画像を 1 つの PDF にまとめます。ファイルの順番はドラッグか ↑↓ で、ページの順番はサムネイルをドラッグして変えられます。「1-3,5」のように、ファイルごとに使うページを指定することもできます。',
        '分割・抽出: ◯ページごと、1 ページずつ、「1-3,4-6,7-」のような範囲ごと、しおり（目次）ごと、一覧で選んだ位置で区切る、の 5 通り。分けた PDF は ZIP でまとめて保存します。選んだページだけを取り出す「抽出」もワンクリックです。',
        'ページ編集: 削除・回転（1 ページずつ／全体）・複製・空白ページの挿入・並べ替え。どの操作も元に戻せます。',
        '変換: JPEG・PNG の画像を PDF に（A4 などの用紙サイズ・余白・向き・1 枚に複数を並べる）。PDF を PNG・JPEG の画像に（解像度を指定、ZIP で一括保存）。',
        '仕上げ: ページ番号（位置・書式・開始番号・表紙を除く）、日本語も使える透かし文字、タイトルや作成者などの情報の編集と削除、画像を圧縮し直す軽量化。',
      ],
    },
  ],
  steps: ['PDF や画像をドロップする（「ファイルを選ぶ」でも可）', 'サムネイルを見ながら、ページの並べ替え・削除・回転をする', '右の「結合・保存」「分割」「PDF→画像」などから目的の機能を選ぶ', '「PDF を保存」を押すと、端末にダウンロードされる'],
  faq: [FAQ_PRIVACY, FAQ_FREE, FAQ_QUALITY, FAQ_PHONE, FAQ_PASSWORD, FAQ_UNDO],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'ketsugou',
    path: 'ketsugou/',
    name: 'PDF 結合',
    title: 'PDF 結合ツール｜複数の PDF を 1 つにまとめる（無料・アップロード不要）',
    description:
      '複数の PDF を 1 つのファイルに結合する無料ツール。ファイル順・ページ順をドラッグで並べ替え、「1-3,5」でページ範囲を指定、画像も一緒にまとめられます。ファイルは外部に送信せず、ブラウザの中で処理します。',
    h1: 'PDF 結合（複数の PDF を 1 つに）',
    lead: '請求書と領収書、申請書と添付資料など、ばらばらの PDF を 1 つにまとめます。並べたい順にドラッグして「PDF を保存」を押すだけ。スキャンした画像（JPEG・PNG）も一緒に結合できます。',
    sections: [
      {
        h: 'PDF をつなげる手順のポイント',
        body: [
          '結合する順番は、右の「ファイル（結合する順）」の一覧をドラッグするか ↑↓ ボタンで変えられます。「名前順」で、ファイル名（01_、02_ などの番号）の順にまとめて並べることもできます。',
          'ファイルの一部のページだけを使いたいときは、ファイルごとの「使うページ」に「1-3,5」のように入れます。「5-1」と書けば逆順になります。ページ一覧ではページ単位で自由に並べ替え・削除ができます。',
          '結合した PDF のページの中身（文字・画像）は劣化しません。文字の検索・コピーも元の PDF と同じようにできます。',
        ],
      },
      {
        h: 'こんなときに',
        body: ['確定申告やふるさと納税の書類をひとつにまとめて提出したい', '見積書・注文書・請求書を 1 ファイルにして送りたい', 'スキャンした写真と PDF を混ぜて 1 冊の資料にしたい', '会社や学校の提出フォームが「PDF 1 ファイルのみ」になっている'],
      },
    ],
    steps: ['結合したい PDF（画像も可）をまとめてドロップする', 'ファイルの順番・ページの順番をドラッグで整える', '必要ならファイルごとに「使うページ」を指定する', '「PDF を保存」を押す'],
    faq: [
      FAQ_PRIVACY,
      { q: '何個まで結合できますか？', a: '個数の上限はありません。ただし処理は端末のメモリで行うため、合計で数百 MB を超えるようなときはパソコンでの利用をおすすめします。' },
      { q: '結合した PDF のファイル名は変えられますか？', a: '右下の「保存するファイル名」に入れた名前で保存します。空欄のときは、1 つ目のファイル名に「_ほか◯件」を付けた名前になります。' },
      FAQ_QUALITY,
      FAQ_PASSWORD,
    ],
    priority: '0.9',
  },
  {
    id: 'bunkatsu',
    path: 'bunkatsu/',
    name: 'PDF 分割',
    title: 'PDF 分割ツール｜ページごと・範囲・しおりで分ける（無料・ZIP で保存）',
    description:
      'PDF を分割する無料ツール。◯ページごと、1 ページずつ、「1-3,4-6」の範囲ごと、しおり（目次）ごと、一覧で選んだ位置で区切って、分けた PDF を ZIP でまとめて保存。ファイルはアップロードされません。',
    h1: 'PDF 分割（ページごと・範囲ごと）',
    lead: '1 つの PDF を、決まったページ数ごと、1 ページずつ、指定した範囲ごと、目次（しおり）の章ごとに分けます。分けたファイルは連番の名前を付けて ZIP でまとめてダウンロードします。',
    sections: [
      {
        h: '5 つの分け方',
        body: [
          '◯ページごと: 「2」なら 1-2・3-4・5-6 …。両面スキャンした書類を 1 人分ずつに分けるときに便利です。',
          '1 ページずつ: すべてのページを別々の PDF にします。',
          '範囲を指定: 「1-3,4-6,7-」のようにカンマで区切った 1 つずつが 1 つの PDF になります。「7-」は 7 ページ目から最後まで。',
          'しおり（目次）ごと: PDF に目次がある場合、章の始まりで分け、見出しをファイル名に付けます。',
          '一覧で区切る: ページ一覧のハサミのボタンで、区切りたい位置を直接選びます。',
        ],
      },
    ],
    steps: ['分けたい PDF をドロップする', '「分割」で分け方を選ぶ（分け方の結果がすぐに一覧で表示されます）', '「分割して保存」を押すと、ZIP でダウンロードされる'],
    faq: [
      FAQ_PRIVACY,
      { q: '分けたファイルの名前はどうなりますか？', a: '「元の名前_01.pdf」「元の名前_02.pdf」…のような連番になります。範囲を指定したときはページ範囲（_p1-3 など）、しおりで分けたときは見出しが名前に付きます。' },
      { q: 'ZIP ではなく 1 つずつ保存できますか？', a: '分けた結果が 1 つのときは PDF をそのまま保存します。特定のページだけがほしいときは、ページを選んで「抽出」を押すと 1 つの PDF として保存できます。' },
      { q: '分割する前にページを回転・削除できますか？', a: 'できます。ページ一覧で回転・削除・並べ替えをしたあとの順番で分割します。' },
      FAQ_PHONE,
    ],
    priority: '0.9',
  },
  {
    id: 'page-sakujo',
    path: 'page-sakujo/',
    name: 'PDF ページ削除',
    title: 'PDF のページ削除｜いらないページだけ消して保存（無料・アップロード不要）',
    description:
      'PDF から不要なページを削除する無料ツール。サムネイルでページを見ながら選んで削除、複数ページもまとめて消せます。間違えても元に戻せます。ファイルは外部に送信せず、ブラウザの中で処理します。',
    h1: 'PDF のページ削除',
    lead: '白紙のページ、広告のページ、提出に不要なページを PDF から取りのぞきます。サムネイルで中身を確かめながら選べるので、消したいページを間違えません。',
    sections: [
      {
        h: 'ページを消す方法',
        body: [
          'サムネイルをクリック（タップ）して選び、上の「削除」かキーボードの Delete キーを押します。Shift を押しながらクリックすると、間のページをまとめて選べます。',
          'ページ番号で指定したいときは、右の「結合・保存」のファイルごとの「使うページ」に、残したいページを「1-3,6-」のように入れて「適用」します。',
          '消しすぎたときは「元に戻す」（Ctrl+Z）で戻せます。元の PDF ファイルは変わらないので、安心して試せます。',
        ],
      },
    ],
    steps: ['PDF をドロップする', '消したいページのサムネイルをクリックして選ぶ', '「削除」を押す（Delete キーでも可）', '「PDF を保存」を押す'],
    faq: [
      FAQ_PRIVACY,
      { q: '逆に、必要なページだけ取り出せますか？', a: 'できます。残したいページを選んで「抽出」を押すと、そのページだけの PDF を保存します。' },
      FAQ_UNDO,
      FAQ_QUALITY,
      FAQ_PHONE,
    ],
    priority: '0.8',
  },
  {
    id: 'kaiten',
    path: 'kaiten/',
    name: 'PDF 回転',
    title: 'PDF 回転｜横向き・逆さまのページを回転して保存（1 ページだけも可・無料）',
    description:
      'PDF のページを 90 度・180 度回転して保存する無料ツール。横向きや逆さまにスキャンしたページだけを直したり、全ページをまとめて回転したり。ファイルはアップロードされず、端末の中で処理します。',
    h1: 'PDF のページを回転',
    lead: 'スキャナーで横向き・逆さまになってしまったページを、正しい向きに直して保存します。1 ページだけ回すことも、全ページをまとめて回すこともできます。',
    sections: [
      {
        h: '回転のしかた',
        body: [
          '1 ページだけ: サムネイルの下の回転ボタン（左回り・右回り）を押します。',
          '選んだページ: ページを選んで上の「左に回転」「右に回転」（キーボードは R・L）。',
          '全ページ: 何も選ばずに「右に回転」を押すと、すべてのページが回転します。',
          '回転は PDF のページの向きの情報を変えるだけなので、文字や画像の画質は変わりません。保存した PDF は、どのビューアーでも回転した向きで表示されます。',
        ],
      },
    ],
    steps: ['PDF をドロップする', '向きを直したいページの回転ボタンを押す（まとめてなら選んでから「右に回転」）', 'サムネイルで向きを確かめる', '「PDF を保存」を押す'],
    faq: [
      FAQ_PRIVACY,
      { q: '回転すると画質が落ちますか？', a: '落ちません。ページの向き（/Rotate）を変えるだけで、中身は作り直さないためです。' },
      { q: 'ページ番号を入れると、回転したページではどうなりますか？', a: '回転したあとの見た目の向きに合わせて、正しい位置・向きに入ります。' },
      FAQ_UNDO,
      FAQ_PHONE,
    ],
    priority: '0.8',
  },
  {
    id: 'narabekae',
    path: 'narabekae/',
    name: 'PDF 並べ替え',
    title: 'PDF のページ並べ替え｜ドラッグで順番を入れ替えて保存（無料・スマホ対応）',
    description:
      'PDF のページの順番をドラッグで並べ替える無料ツール。複数ページをまとめて移動、キーボード（Alt+矢印）、ページ番号での並べ替えにも対応。ファイルは外部に送信せず、ブラウザの中で処理します。',
    h1: 'PDF のページ並べ替え',
    lead: 'スキャンの順番がばらばらになった PDF や、資料の章の順番を入れ替えたいときに。サムネイルをドラッグして好きな順番に並べ、そのまま保存できます。',
    sections: [
      {
        h: '並べ替えのしかた',
        body: [
          'サムネイルをつかんで、入れたい位置まで動かします（スマホはページ右上のつまみを長押ししたまま）。複数のページを選んでからドラッグすると、まとめて移動します。',
          'キーボードでは、ページを選んで Alt+← / Alt+→ で 1 つずつ前後に動かせます。',
          'ページ番号で一気に並べたいときは、「使うページ」に「3,1,2,4-」のように順番どおりに書いて「適用」します。「10-1」で逆順にもできます。',
          '両面スキャンで表面と裏面が別々になったときは、2 つのファイルを読み込んでからページを並べ替えて 1 つにまとめられます。',
        ],
      },
    ],
    steps: ['PDF をドロップする', 'サムネイルをドラッグして順番を変える', '必要なら回転・削除もする', '「PDF を保存」を押す'],
    faq: [
      FAQ_PRIVACY,
      { q: '複数の PDF のページを混ぜて並べられますか？', a: 'できます。読み込んだすべての PDF のページが 1 つの一覧に並ぶので、ファイルをまたいで自由に並べ替えられます。' },
      FAQ_UNDO,
      FAQ_PHONE,
      FAQ_QUALITY,
    ],
    priority: '0.8',
  },
  {
    id: 'chuushutsu',
    path: 'chuushutsu/',
    name: 'PDF ページ抽出',
    title: 'PDF のページ抽出｜必要なページだけ取り出して新しい PDF に（無料）',
    description:
      'PDF から必要なページだけを取り出して新しい PDF にする無料ツール。サムネイルで選んで「抽出」、または「2-4,8」のように範囲を入れて保存。ファイルは外部に送信せず端末の中で処理します。',
    h1: 'PDF のページ抽出（取り出し）',
    lead: '数十ページの資料から、提出に必要なページだけを取り出して新しい PDF にします。元のファイルはそのまま残ります。',
    sections: [
      {
        h: '取り出し方は 2 通り',
        body: [
          'サムネイルで選ぶ: 取り出したいページをクリックして選び、上の「抽出」（キーボードは E）を押すと、選んだページだけの PDF を保存します。',
          '範囲で指定する: 「分割」の「範囲を指定」に「2-4,8」のように 1 つだけ書くと、その範囲だけの PDF になります。「1-3,4-6」のように複数書けば、範囲ごとに別の PDF に分けます。',
        ],
      },
    ],
    steps: ['PDF をドロップする', '取り出したいページを選ぶ（または「範囲を指定」に入れる）', '「抽出」（または「分割して保存」）を押す'],
    faq: [
      FAQ_PRIVACY,
      { q: '取り出したページの画質は落ちますか？', a: '落ちません。ページの中身をそのままコピーするため、文字の検索やコピーもできます。' },
      { q: '取り出したページを回転してから保存できますか？', a: 'できます。回転・並べ替えをしたあとの状態で取り出します。' },
      FAQ_PHONE,
    ],
    priority: '0.7',
  },
  {
    id: 'gazou-pdf',
    path: 'gazou-pdf/',
    name: '画像を PDF に変換',
    title: '画像を PDF に変換｜JPG・PNG を A4 の PDF に（複数枚・1 枚に複数も・無料）',
    description:
      'JPEG・PNG などの画像を PDF に変換する無料ツール。A4・B5・はがきなどの用紙サイズ、余白、向き、1 枚に 2〜9 枚並べる配置を選べます。スマホの写真の向きも自動で補正。画像はアップロードされません。',
    h1: '画像を PDF に変換（JPG・PNG → PDF）',
    lead: 'スマホで撮った書類の写真や、スキャンした JPEG・PNG を、A4 などの用紙に収めた PDF にします。何枚でもまとめて 1 つの PDF にでき、1 枚の用紙に 2 枚・4 枚と並べることもできます。',
    sections: [
      {
        h: '設定できること',
        body: [
          '用紙サイズ: A4・A3・A5・B4・B5（JIS）・レター・リーガル・はがき・L 判、または画像と同じ大きさ。',
          '向き: 自動（横長の写真は横向きの用紙に）・縦・横。余白: なし・5mm・10mm・20mm。',
          '1 枚に並べる数: 1・2・4・6・9。身分証の表と裏を 1 枚にまとめるときは「2」が便利です。',
          '画質: JPEG・PNG はそのまま埋めこむので劣化しません。iPhone などの写真の向き（EXIF）は自動で正しい向きにします。WebP・GIF・BMP も読み込めます。',
        ],
      },
    ],
    steps: ['画像をまとめてドロップする', '「画像→PDF」で用紙サイズ・向き・余白・並べる数を選ぶ', 'サムネイルで順番を整える', '「PDF を保存」を押す'],
    faq: [
      { q: '画像はどこかにアップロードされますか？', a: 'されません。画像の読み込みから PDF の作成まで、すべてお使いのブラウザの中で行います。身分証や書類の写真も安心して使えます。' },
      { q: 'iPhone の HEIC 写真は使えますか？', a: 'HEIC にはまだ対応していません。iPhone の「設定」→「カメラ」→「フォーマット」で「互換性優先」にすると JPEG で保存されます。' },
      { q: 'PDF と画像を混ぜられますか？', a: 'できます。PDF と画像を一緒に読み込むと、同じ一覧に並び、1 つの PDF にまとめて保存できます。' },
      { q: '画像が大きくて PDF が重くなります', a: '「情報・軽量化」で軽量化をオンにすると、画像を圧縮し直して小さくします。' },
      FAQ_PHONE,
    ],
    priority: '0.9',
  },
  {
    id: 'pdf-gazou',
    path: 'pdf-gazou/',
    name: 'PDF を画像に変換',
    title: 'PDF を画像に変換｜PNG・JPEG でページごとに保存（解像度指定・ZIP・無料）',
    description:
      'PDF をページごとに PNG・JPEG の画像に変換する無料ツール。72〜300dpi の解像度、選んだページだけの書き出し、ZIP での一括保存に対応。ファイルは外部に送信せず、ブラウザの中で変換します。',
    h1: 'PDF を画像に変換（PDF → PNG・JPG）',
    lead: 'PDF のページを画像にして、SNS やスライド、画像しか受け付けないフォームに使えるようにします。解像度を選んで、全ページまたは選んだページだけを書き出します。',
    sections: [
      {
        h: '形式と解像度の選び方',
        body: [
          'PNG: 文字や線がくっきり。資料・図面・スクリーンショットの代わりに。',
          'JPEG: 写真の多いページ向き。ファイルが小さくなります。画質も選べます。',
          '解像度: 画面で見るなら 96〜150dpi、印刷するなら 300dpi が目安です。A4 のページは 150dpi で 1240×1754px、300dpi で 2480×3508px になります。',
          '回転したページは回転したまま画像になります。2 ページ以上は ZIP にまとめて保存します。',
        ],
      },
    ],
    steps: ['PDF をドロップする', '「PDF→画像」で形式（PNG/JPEG）と解像度を選ぶ', '必要ならページを選んで「選んだページ」にする', '「画像を保存」を押す'],
    faq: [
      FAQ_PRIVACY,
      { q: 'パスワード付きの PDF も画像にできますか？', a: '開くためのパスワードを知っていれば、パスワードを入れて開き、画像にできます。編集が制限された PDF は画像にできません。' },
      { q: '画像のファイル名はどうなりますか？', a: '「元の名前_01.png」のように、ページの順の連番になります。' },
      { q: '文字がぼやけます', a: '解像度を 200dpi か 300dpi に上げてください。形式は PNG がおすすめです。' },
      FAQ_PHONE,
    ],
    priority: '0.8',
  },
  {
    id: 'page-bangou',
    path: 'page-bangou/',
    name: 'PDF ページ番号',
    title: 'PDF にページ番号を追加｜位置・書式・開始番号・表紙なしを選べる（無料）',
    description:
      'PDF にページ番号を入れる無料ツール。下中央・右下などの位置、「1」「1 / 10」「- 1 -」などの書式、開始番号、表紙を除く設定に対応。回転したページにも正しい向きで入ります。ファイルはアップロードされません。',
    h1: 'PDF にページ番号を追加',
    lead: '資料・論文・会議資料にページ番号を入れます。結合や並べ替えをしたあとの順番で通し番号を振るので、複数の PDF をまとめた資料にもきれいに番号が入ります。',
    sections: [
      {
        h: '選べる設定',
        body: [
          '位置: 左上・上中央・右上・左下・下中央・右下。端からの距離（mm）と文字の大きさも変えられます。',
          '書式: 「1」「1 / 10」「- 1 -」「(1)」「p. 1」「Page 1」。',
          '開始番号と表紙: 「1 ページ目（表紙）には入れない」をオンにすると、2 ページ目から 1 を振ります（表紙も数えて 2 から始めることもできます）。',
          'サムネイルに番号の位置が表示されるので、保存する前に確かめられます。',
        ],
      },
    ],
    steps: ['PDF をドロップする（複数なら結合の順に並べる）', '「番号・透かし」でページ番号をオンにし、位置と書式を選ぶ', 'サムネイルで位置を確かめる', '「PDF を保存」を押す'],
    faq: [
      FAQ_PRIVACY,
      { q: '「1 ページ」のような日本語の書式は使えますか？', a: 'ページ番号は PDF 標準のフォントで入れるため、数字と英字の書式だけです（フォントを埋めこまないので、ファイルがほとんど重くなりません）。' },
      { q: 'すでにページ番号がある PDF に入れるとどうなりますか？', a: '元の番号は消えずに、上に重ねて入ります。位置を変えて重ならないようにしてください。' },
      { q: '分割したファイルにも番号を入れられますか？', a: 'できます。ページ番号をオンにしたまま分割すると、分けたそれぞれの PDF に 1 から番号が入ります。' },
      FAQ_PHONE,
    ],
    priority: '0.7',
  },
  {
    id: 'sukashi',
    path: 'sukashi/',
    name: 'PDF 透かし',
    title: 'PDF に透かし文字を入れる｜「社外秘」「コピー禁止」など日本語も OK（無料）',
    description:
      'PDF に透かし（ウォーターマーク）の文字を入れる無料ツール。「社外秘」「見本」「コピー禁止」など日本語も使え、大きさ・角度・色・濃さ・タイル状の配置を選べます。ファイルは外部に送信せず端末の中で処理します。',
    h1: 'PDF に透かし文字を入れる',
    lead: '社外に出す資料に「社外秘」、見積書に「見本」、配布資料に「コピー禁止」などの透かしを入れます。ページの中央に斜めに 1 つ、またはページ全体にタイル状に並べられます。',
    sections: [
      {
        h: '透かしの設定',
        body: [
          '文字: 日本語・英数字とも自由に入力できます。よく使う文字（社外秘・コピー禁止・見本・複製厳禁・CONFIDENTIAL・DRAFT）はボタンで選べます。',
          '見た目: 大きさ（pt）・角度・色・濃さ。ページからはみ出す大きさのときは、自動で収まるように縮めます。',
          '透かしの文字は端末のフォントで画像として描いて入れます。フォントを埋めこまないので PDF が重くならず、日本語の文字化けもしません（PDF の中で文字として検索はできません）。',
        ],
      },
    ],
    steps: ['PDF をドロップする', '「番号・透かし」で透かしをオンにし、文字を入れる', '大きさ・角度・濃さを調整する（サムネイルで位置を確認）', '「PDF を保存」を押す'],
    faq: [
      FAQ_PRIVACY,
      { q: '透かしを入れた PDF から透かしを消せますか？', a: 'このツールで入れた透かしは、ページの上に重ねた画像です。元に戻したいときは、透かしを入れる前の PDF を使ってください（元のファイルは変更しません）。' },
      { q: '画像の透かし（ロゴ）は入れられますか？', a: 'いまは文字の透かしだけに対応しています。' },
      FAQ_PHONE,
    ],
    priority: '0.7',
  },
  {
    id: 'keiryouka',
    path: 'keiryouka/',
    name: 'PDF 軽量化',
    title: 'PDF 軽量化・圧縮｜スキャンした PDF の容量を小さく（無料・アップロード不要）',
    description:
      'PDF の容量を小さくする無料の圧縮ツール。PDF の中の画像を JPEG で圧縮し直し、大きすぎる画像を縮小します。圧縮前後のサイズを表示し、効果がないときはそう知らせます。ファイルは外部に送信しません。',
    h1: 'PDF 軽量化（容量を小さく）',
    lead: 'スキャンした書類や写真の多い PDF は、メールに添付できないほど大きくなりがちです。PDF の中の画像を圧縮し直して、見た目をなるべく保ったまま容量を小さくします。',
    sections: [
      {
        h: '軽量化のしくみ',
        body: [
          'PDF の中の写真・スキャン画像を JPEG で圧縮し直し、必要以上に大きい画像は縮小します。強さは「弱（画質優先）」「中（おすすめ）」「強（容量優先）」の 3 段階です。',
          '文字や図形（ベクター）はそのままなので、文字がにじむことはありません。使われていないデータも取りのぞきます。',
          '圧縮前と後のサイズ、何 % 小さくなったかを表示します。文字だけの PDF やすでに圧縮された PDF など、小さくならなかったときは「効果がありませんでした」と表示し、保存しません（それでも保存することもできます）。',
          'CMYK の画像など、色が変わるおそれのある画像は圧縮しません。',
        ],
      },
    ],
    steps: ['PDF をドロップする', '「情報・軽量化」で強さを選ぶ', '「軽量化して保存」を押す', '結果のサイズを確かめる'],
    faq: [
      FAQ_PRIVACY,
      { q: 'どのくらい小さくなりますか？', a: 'スキャンした PDF や写真の多い PDF なら、半分〜10 分の 1 程度になることがあります。文字だけの PDF はほとんど小さくなりません。' },
      { q: '画質が心配です', a: 'まず「弱（画質優先）」か「中」で試し、保存した PDF を拡大して確かめてください。元の PDF は変更しないので、何度でもやり直せます。' },
      { q: '結合やページ削除と一緒にできますか？', a: 'できます。軽量化をオンにしておくと、結合・分割・抽出で保存する PDF もすべて軽量化します。' },
      FAQ_PHONE,
    ],
    priority: '0.8',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。PDF や画像は外部に送信されず、端末のブラウザ内でのみ処理されます。`, priority: '0.3' },
];

export function normalizeSiteUrl(url: string | undefined): string {
  const u = (url || DEFAULT_SITE_URL).trim();
  return u.endsWith('/') ? u : `${u}/`;
}

export function normalizeBase(base: string): string {
  if (base === '') return '/';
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

/** JSON を <script> に安全に埋めこむ */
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
    `<meta property="og:image:alt" content="${SITE_NAME} PDF の結合・分割・ページ編集">`,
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
      '@type': 'FAQPage',
      mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
    for (const x of ld) tags.push(`<script type="application/ld+json">${jsonLd(x)}</script>`);
  }
  return tags.join('\n    ');
}

/** ページ上部の見出し（静的 HTML） */
export function heroHtml(p: Page, base: string): string {
  const crumb =
    p.id === 'top'
      ? ''
      : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>`;
  return `${crumb}<h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p>`;
}

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
function seoBodyCore(p: Page, base: string): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.length > 3 && s.body.every((b) => b.length < 60) ? `<ul>${s.body.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'PDF の結合・分割・ページ編集（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">ファイルは外部に送信しません</h2>
  <p>PDF や画像の読み込み・結合・分割・ページ編集・変換・ページ番号・透かし・軽量化は、すべてお使いのブラウザの中で行います。ファイルが運営者のサーバーや第三者に送られることはありません。読み込んだファイルはページを閉じると消え、保存されるのは設定（用紙サイズやページ番号の位置など）だけです。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別のページ</h2>
  <ul>${links}</ul>
</nav>`;
}

/** 全ページ共通のフッター */
function footerCore(base: string, email: string, year: number): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return `<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`;
}

/** 法務ページの連絡先表記 */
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}"`);
}

/** 説明セクション＋ページ下部の「ほかの無料ツール」 */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  return `${seoBodyCore(p, base)}\n${otherToolsSectionHtml(appsRoot)}`;
}

/** 全ページ共通のフッター（先頭に「ほかの無料ツール」） */
export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  return withOtherTools(footerCore(base, email, year), appsRoot);
}
