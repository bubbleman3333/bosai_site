/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。
 * DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
export const APP_NAME = 'Chijimi';
export const APP_NAME_JA = 'ちぢみ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/chijimi/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Chijimi';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  /** サイト内のパス（'' はトップ、'asshuku/' など） */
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

const PRIVACY_FAQ: Faq = {
  q: '画像はどこかにアップロードされますか？',
  a: 'されません。圧縮・リサイズ・変換はすべてお使いのブラウザの中（端末の中）で処理しています。画像が運営者のサーバーや第三者に送られることはないので、人の写った写真や書類の画像も安心して使えます。',
};

const COMMON_FAQ: Faq[] = [
  PRIVACY_FAQ,
  { q: '無料で使えますか？ 枚数の制限はありますか？', a: '無料で、登録やログインも不要です。枚数の制限はありませんが、一度にたくさん（目安として 100 枚以上）や非常に大きな画像を入れると、端末のメモリによっては処理が遅くなります。' },
  { q: 'どの形式の画像に対応していますか？', a: 'JPEG・PNG・WebP・GIF（1 枚目）・BMP・AVIF・HEIC（iPhone の写真）を読み込めます。書き出しは JPEG・PNG・WebP と、ブラウザが対応していれば AVIF です。' },
  { q: 'スマホでも使えますか？', a: '使えます。iPhone・Android のブラウザで開き、「画像を選ぶ」から写真を選ぶだけです。処理した画像は 1 枚ずつ、またはまとめて ZIP で保存できます。' },
  { q: '位置情報（EXIF）は消えますか？', a: '既定で、撮影場所の位置情報・カメラの機種・撮影日時などの EXIF 情報はすべて取り除いて保存します。設定で「位置情報だけ消す」「残す」も選べます（残せるのは JPEG で保存するときです）。' },
  { q: '「200KB 以下」のように容量を指定できますか？', a: 'できます。「目標サイズ」をオンにして KB を入れると、収まる範囲でいちばんきれいな画質を自動で探します。画質を下げても収まらないときは、少しずつ縮小して収めます。' },
];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  title: '画像圧縮・リサイズ・形式変換｜Chijimi（ちぢみ）無料・アップロード不要',
  description:
    '画像の圧縮・リサイズ・JPG/PNG/WebP 変換・HEIC 変換がブラウザだけでできる無料ツール。「200KB 以下」の容量指定、メルカリや証明写真のサイズのプリセット、切り抜き・回転、EXIF（位置情報）の削除、ZIP で一括保存。画像は外部に送信しません。',
  h1: '画像の圧縮・リサイズ・変換',
  lead: '写真をドロップするだけで、軽く・小さく・使いたい形式に。容量指定、SNS やメルカリ・証明写真のサイズ、位置情報の削除までまとめてできます。画像はアップロードされず、端末の中だけで処理します。',
  sections: [
    {
      h: 'Chijimi でできること',
      body: [
        '圧縮: 画質を選ぶだけでなく、「200KB 以下」のように目標のファイルサイズを指定すると、収まるいちばん高い画質を自動で探します。変換前と変換後をスライダーで見比べ、どれだけ小さくなったか（削減率）も表示します。',
        'リサイズ: 幅・高さ・％・長辺の指定、縦横比の固定、SNS・メルカリ・ブログのアイキャッチなどのプリセット、証明写真（縦 4×横 3cm など）の印刷サイズを dpi 指定でピクセルに換算。比率を指定した切り抜き、回転・反転もできます。',
        '形式変換: JPEG・PNG・WebP（ブラウザが対応していれば AVIF）に変換。iPhone の HEIC 写真も読み込めます。透明な PNG を JPEG にするときは背景色を選べます。',
        '便利な機能: 位置情報などの EXIF の削除（既定でオン）、ファイル名の一括変更、まとめて ZIP でダウンロード、よく使う設定の保存、ダークモード、キーボード操作に対応しています。',
      ],
    },
  ],
  steps: ['画像をドロップする（「画像を選ぶ」・貼り付けも可）', 'プリセットを選ぶか、圧縮・サイズ・形式を設定する', '変換前と変換後を見比べて確認する', '1 枚ずつ、または「まとめて ZIP」で保存する'],
  faq: COMMON_FAQ,
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'asshuku',
    path: 'asshuku/',
    name: '画像圧縮',
    title: '画像圧縮ツール｜JPG・PNG・WebP の容量を画質を保って小さく（無料）',
    description:
      'JPG・PNG・WebP・HEIC の画像の容量を、見た目をほとんど変えずに小さくする無料の画像圧縮ツール。画質スライダーと変換前後の比較で確認しながら、まとめて圧縮・ZIP 保存。画像はアップロードされずブラウザ内で処理します。',
    h1: '画像圧縮（容量を小さく）',
    lead: '画質を選んで、写真の容量を小さく。変換前と変換後をスライダーで見比べながら、何％軽くなったかを確認できます。',
    sections: [
      {
        h: '画像の容量を小さくするコツ',
        body: [
          '写真は JPEG か WebP の画質 70〜85 くらいにすると、見た目をほとんど変えずに容量を大きく減らせます。スマホで撮った 3〜5MB の写真なら、数百 KB になることがほとんどです。',
          '容量にいちばん効くのは「画素数」です。ブログや SNS に載せる写真は、長辺 1,920px 程度に縮小するだけで容量が数分の 1 になります。「サイズ」タブで長辺を指定してください。',
          'スクリーンショットやイラストなど色の少ない画像は PNG のままのほうが小さくきれいなことがあります。写真を PNG で保存している場合は、JPEG か WebP に変えると大きく軽くなります。',
        ],
      },
    ],
    steps: ['圧縮したい画像をドロップする', '「圧縮」の画質スライダーを動かす（目安は 70〜85）', '比較スライダーで画質を確認する', '保存する（複数なら「まとめて ZIP」）'],
    faq: [
      { q: '画質はいくつにすればいいですか？', a: '写真なら 75〜85 がおすすめです。60 を下回ると、空や肌のなめらかな部分にブロック状のノイズが見えやすくなります。比較スライダーで確認しながら決めてください。' },
      { q: 'PNG は圧縮できますか？', a: 'PNG は画質を落とさない形式なので、画質スライダーでは小さくなりません。縮小するか、写真なら JPEG・WebP に変えると小さくなります。透明を残したいときは WebP がおすすめです。' },
      { q: '圧縮すると元の画像は変わりますか？', a: '変わりません。元のファイルはそのままで、圧縮した画像を新しいファイルとして保存します。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'resize',
    path: 'resize/',
    name: '画像リサイズ',
    title: '画像リサイズ｜幅・高さ・％・長辺を指定して縮小・拡大（一括・無料）',
    description:
      '画像のサイズ（ピクセル数）を幅・高さ・パーセント・長辺で指定してリサイズ。縦横比の固定、枠に収める／切り抜いてぴったりの切り替え、SNS やブログ用のプリセット、まとめて一括リサイズと ZIP 保存に対応。ブラウザ内で処理します。',
    h1: '画像リサイズ（サイズ変更）',
    lead: '幅・高さ・％・長辺のどれかを指定するだけ。何枚でもまとめて同じルールでリサイズできます。',
    sections: [
      {
        h: 'リサイズの指定方法',
        body: [
          '「長辺」は、縦長・横長の写真が混ざっていても、長いほうの辺をそろえて縮小します。ブログや資料にまとめて載せるときに便利です。',
          '「幅と高さ」では、合わせ方を選べます。「枠に収める」は縦横比を保ったまま枠の中に収め、「切り抜いてぴったり」ははみ出す部分を切り抜いて指定どおりの大きさに、「引き伸ばす」は縦横比を無視して合わせます。',
          '「元より大きくしない」をオンにすると、指定より小さい画像は拡大せずにそのまま残します。拡大は画質が荒くなるため、必要なときだけオフにしてください。',
        ],
      },
    ],
    steps: ['画像をドロップする', '「サイズ」タブで指定方法（幅・高さ・長辺・％など）を選ぶ', '数値を入れる（プリセットからも選べる）', '仕上がりのサイズを確認して保存する'],
    faq: [
      { q: '縦横比を保ったままリサイズできますか？', a: 'できます。幅・高さ・長辺・％の指定は、いつも縦横比を保ちます。「幅と高さ」では「枠に収める」を選ぶと縦横比を保ちます。' },
      { q: '複数の画像を同じサイズにそろえられますか？', a: '「幅と高さ」で「切り抜いてぴったり」を選ぶと、元の縦横比に関係なくすべて同じ大きさになります。切り抜く位置は 1 枚ずつ調整できます。' },
      { q: 'リサイズで画質は落ちますか？', a: '縮小はなめらかに縮める処理をしているので、見た目の劣化はほとんどありません。拡大は情報が増えないため、ぼやけた感じになります。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'jpg-png',
    path: 'jpg-png/',
    name: 'JPG・PNG 変換',
    title: 'JPG PNG 変換｜JPEG→PNG・PNG→JPEG を一括で（透過の背景色も指定）',
    description:
      'JPG（JPEG）を PNG に、PNG を JPG に一括変換。透明な PNG を JPEG にするときの背景色を指定でき、画質も選べます。WebP・HEIC の変換にも対応。画像はアップロードされず、ブラウザの中で変換します。',
    h1: 'JPG・PNG 変換',
    lead: 'JPEG と PNG を相互に変換。複数枚まとめて変換して ZIP で保存できます。',
    sections: [
      {
        h: 'JPEG と PNG の違い',
        body: [
          'JPEG（.jpg）は写真向けの形式で、画質を少し落とす代わりに容量をとても小さくできます。透明は使えません。',
          'PNG（.png）は画質を落とさない形式で、文字の入った画像・イラスト・スクリーンショット・透明な画像に向いています。写真を PNG にすると容量が大きくなります。',
          '透明な部分がある PNG を JPEG に変換すると、透明な部分は背景色で塗られます。白・黒・好きな色を選べます。',
        ],
      },
    ],
    steps: ['画像をドロップする', '「形式」タブで JPEG か PNG を選ぶ', '透明な部分の背景色を選ぶ（JPEG のとき）', '保存する'],
    faq: [
      { q: 'PNG を JPG にすると容量はどうなりますか？', a: '写真の PNG なら、多くの場合 5 分の 1 以下になります。文字やイラストの PNG は JPEG にすると文字のまわりがにじむことがあるので、比較で確認してください。' },
      { q: '透明な背景を残したまま変換できますか？', a: 'JPEG は透明を使えません。透明を残したいときは PNG か WebP を選んでください。' },
      { q: '拡張子を .jpeg にできますか？', a: 'このツールでは .jpg で保存します。.jpg と .jpeg は同じ形式なので、どちらでも同じように使えます。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'webp',
    path: 'webp/',
    name: 'WebP 変換',
    title: 'WebP 変換｜JPG・PNG を WebP に、WebP を JPG・PNG に一括変換',
    description:
      'JPG・PNG を軽い WebP に変換してサイトを高速化。WebP を JPG・PNG に戻す変換にも対応。画質指定・リサイズ・一括変換・ZIP 保存ができる無料ツールです。画像はアップロードされずブラウザ内で処理します。',
    h1: 'WebP 変換',
    lead: 'ブログやサイトの画像を WebP にすると、同じ見た目で JPEG より 2〜3 割軽くなるのが目安です。WebP の画像を JPG・PNG に戻すこともできます。',
    sections: [
      {
        h: 'WebP とは',
        body: [
          'WebP（ウェッピー）は Google が開発した画像形式です。写真では JPEG より小さく、透明も使えるので PNG の代わりにもなります。現在の主なブラウザ（Chrome・Safari・Edge・Firefox）はすべて表示できます。',
          'ページの表示速度は検索順位にも影響するといわれています。ブログ本文の画像は「幅 1200・WebP・画質 80」くらいがおすすめです（プリセット「ブログ本文」）。',
          '一部の古いソフトや、WebP をアップロードできないサービスでは使えないことがあります。そのときは JPEG・PNG に変換してください。',
        ],
      },
    ],
    steps: ['画像をドロップする', '「形式」タブで WebP を選ぶ（WebP を戻すときは JPEG・PNG）', '画質とサイズを確認する', '保存する'],
    faq: [
      { q: 'WebP はどれくらい軽くなりますか？', a: '写真の場合、同じくらいの見た目の JPEG より 2〜3 割ほど小さくなるのが目安です。PNG の画像なら大きく小さくなることがあります。' },
      { q: 'WebP の画像が開けません。', a: '古いソフトでは WebP を開けないことがあります。このツールに WebP をドロップし、形式で JPEG か PNG を選ぶと変換できます。' },
      { q: 'AVIF には変換できますか？', a: 'お使いのブラウザが AVIF の書き出しに対応している場合だけ選べます。対応していないブラウザでは、WebP が同じように軽くて表示できる環境も広いのでおすすめです。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'heic',
    path: 'heic-jpg/',
    name: 'HEIC を JPG に変換',
    title: 'HEIC JPG 変換｜iPhone の写真を JPG・PNG に一括変換（無料・アップロード不要）',
    description:
      'iPhone で撮った HEIC（HEIF）の写真を JPG・PNG・WebP に変換。Windows や Web サービスで開けない HEIC をまとめて変換し、ZIP で保存できます。写真はアップロードされず、ブラウザの中で変換します。',
    h1: 'HEIC を JPG に変換',
    lead: 'iPhone の写真（.heic）をドロップするだけで JPG に。位置情報も既定で取り除くので、そのまま人に送れます。',
    sections: [
      {
        h: 'HEIC とは',
        body: [
          'HEIC（HEIF）は iPhone の標準の写真形式です。JPEG より容量が小さい一方、Windows・一部の Web サービス・古いソフトでは開けなかったりアップロードできなかったりします。',
          'このツールは HEIC を読み込むための部品（libheif）をこのサイトから読み込み、端末の中で変換します。写真が外部に送られることはありません。',
          'iPhone の設定（カメラ → フォーマット →「互換性優先」）にすると、最初から JPEG で撮影されます。',
        ],
      },
    ],
    steps: ['HEIC の写真をドロップする（「画像を選ぶ」から複数選択も可）', '形式が JPEG になっていることを確認する', '必要なら画質やサイズを調整する', '「まとめて ZIP」で保存する'],
    faq: [
      { q: 'HEIC の変換に時間がかかります。', a: '初めての HEIC の読み込みでは、変換用の部品（約 2MB）を読み込むため数秒かかります。2 枚目からは速くなります。' },
      { q: '変換すると画質は落ちますか？', a: 'JPEG の画質 90 前後なら、見た目の違いはほとんどわかりません。容量を優先するなら 80 前後がおすすめです。' },
      { q: 'Live Photos や連写の HEIC は？', a: '1 枚目（代表の写真）を変換します。動画の部分は変換しません。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'kb200',
    path: '200kb/',
    name: '画像を 200KB 以下にする',
    title: '画像を 200KB 以下に圧縮｜容量を指定して自動で画質を調整（100KB・500KB・1MB も）',
    description:
      '「200KB 以下」「100KB 以下」「1MB 以下」など、ファイルサイズを指定して画像を自動で圧縮。収まるいちばん高い画質を探し、足りなければ縮小します。応募フォーム・申請・ES の写真のアップロードに。ブラウザ内で処理します。',
    h1: '画像を 200KB 以下にする',
    lead: '容量を指定するだけで、収まる範囲でいちばんきれいな画質を自動で探します。100KB・500KB・1MB など好きな値にもできます。',
    sections: [
      {
        h: '容量指定の仕組み',
        body: [
          '指定した容量に収まるまで、画質を少しずつ変えて実際に書き出して確かめます（二分探索）。収まった中でいちばん高い画質を選ぶので、必要以上に画質を落としません。',
          '画質をいちばん下げても収まらないときは、画素数を少しずつ減らして収めます（「収まらないときは縮小する」がオンのとき）。',
          'このツールの「200KB」は 200,000 バイトとして計算しています。アップロード先が 1KB を 1,024 バイトで数える場合でも超えないためです。',
        ],
      },
    ],
    steps: ['画像をドロップする', '「圧縮」の目標サイズに KB を入れる（初めは 200KB）', '収まったか（✓）と画質を確認する', '保存する'],
    faq: [
      { q: '画質を落としたくありません。', a: '先に「サイズ」タブで長辺を小さくする（例: 1,600px）と、画質を高く保ったまま容量に収まりやすくなります。' },
      { q: 'PNG でも容量を指定できますか？', a: 'PNG は画質を調整できない形式なので、縮小して収めます。写真なら形式を JPEG にすると、画質の調整で収まりやすくなります。' },
      { q: '証明写真を 200KB 以下にしたい。', a: 'プリセット「Web 提出用の証明写真」で大きさをそろえてから、目標サイズを指定してください。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'mercari',
    path: 'mercari/',
    name: 'メルカリの画像サイズ',
    title: 'メルカリ 画像サイズ｜出品写真を正方形 1080×1080 に一括で切り抜き・圧縮',
    description:
      'メルカリ・ラクマ・PayPay フリマの出品写真を、一覧で見やすい正方形（1080×1080）にまとめて切り抜き・リサイズ。切り抜く位置は 1 枚ずつ調整でき、位置情報も削除します。写真はアップロードされずブラウザ内で処理します。',
    h1: 'メルカリの出品写真を正方形にそろえる',
    lead: '一覧で正方形に表示されるフリマアプリ向けに、写真をまとめて 1080×1080 に。切り抜く位置はドラッグで調整できます。',
    sections: [
      {
        h: 'フリマの写真を正方形にするメリット',
        body: [
          'メルカリなどのフリマアプリは、商品の一覧で写真を正方形に表示します。縦長・横長の写真は端が切れて表示されるため、最初から正方形にしておくと、見せたい部分を確実に見せられます。',
          '自宅で撮った写真には、位置情報（自宅の場所）が含まれていることがあります。このツールは既定で位置情報などの EXIF を取り除いて保存します。',
          '写真の推奨サイズや枚数の上限はアプリの更新で変わることがあります。1080×1080 は SNS でも使われる、扱いやすい大きさの目安です。',
        ],
      },
    ],
    steps: ['出品する写真をまとめてドロップする', 'プリセット「メルカリ」になっていることを確認する', '一覧で写真を選び、切り抜く位置をドラッグで調整する', '保存してアプリから出品する'],
    faq: [
      { q: '写真の大事な部分が切れてしまいます。', a: '一覧で写真を選び、「切り抜き・回転」の枠をドラッグして位置を変えてください。枠の大きさも変えられます。切り抜きたくないときは、サイズの合わせ方を「枠に収める」にしてください。' },
      { q: '写真を横向きに直せますか？', a: '「切り抜き・回転」タブの回転ボタンで 90 度ずつ回せます。左右・上下の反転もできます。' },
      { q: '位置情報は消えていますか？', a: '既定で、位置情報を含む EXIF はすべて取り除いて保存します。「その他」タブで確認できます。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'shomei',
    path: 'shomei-shashin/',
    name: '証明写真のサイズ変更',
    title: '証明写真 サイズ変更｜3×4cm・パスポートを dpi 指定でピクセル換算・切り抜き',
    description:
      '証明写真を履歴書の縦 4×横 3cm、パスポート・マイナンバーカードの縦 4.5×横 3.5cm などに、dpi を指定して正確なピクセル数に変換。比率どおりに切り抜き、印刷用の解像度も書き込みます。Web エントリー用の 450×600px にも。写真はアップロードされません。',
    h1: '証明写真のサイズ変更（cm・dpi 指定）',
    lead: '縦 4×横 3cm などの印刷サイズを、dpi からピクセル数に換算して切り抜き。印刷用の解像度（dpi）もファイルに書き込みます。',
    sections: [
      {
        h: 'cm と dpi とピクセルの関係',
        body: [
          'ピクセル数 ＝ cm ÷ 2.54 × dpi です。縦 4×横 3cm を 350dpi で印刷するなら、413×551 ピクセルが必要です。コンビニのプリントや写真店では 300〜350dpi がよく使われます。',
          'このツールは指定した比率（3:4 など）で切り抜いてからリサイズするので、顔が縦長に伸びたりしません。切り抜く位置と大きさはドラッグで調整できます。',
          'JPEG・PNG には指定した dpi を書き込むので、印刷ソフトで開くと指定の大きさになります。パスポートなど公的な申請の写真は、顔の大きさや背景などの規格もあるので、各窓口の案内を確認してください。',
        ],
      },
    ],
    steps: ['正面を向いて撮った写真をドロップする', 'プリセット（縦 4×横 3cm など）と dpi を選ぶ', '顔が枠の中央に来るように切り抜く位置を調整する', '保存して印刷・提出する'],
    faq: [
      { q: '履歴書の写真は何ピクセルですか？', a: '縦 4×横 3cm を 350dpi にすると 551×413 ピクセル（縦×横）、300dpi なら 472×354 ピクセルです。' },
      { q: 'Web のエントリーシートで使う写真は？', a: '企業の指定（ピクセル数・容量）がある場合はそれに合わせてください。指定がなければ、プリセット「Web 提出用の証明写真 450×600px」が使いやすい大きさです。容量の上限があれば目標サイズも指定してください。' },
      { q: 'L 判に複数枚並べて印刷できますか？', a: 'このツールは 1 枚ずつのサイズ変更です。L 判への面付けは、コンビニのプリント機の証明写真メニューなどを使ってください。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'exif',
    path: 'exif-sakujo/',
    name: 'EXIF・位置情報の削除',
    title: 'EXIF 削除｜写真の位置情報（GPS）を確認して消す（一括・アップロード不要）',
    description:
      '写真に含まれる EXIF 情報（撮影場所の位置情報・カメラの機種・撮影日時）を確認して削除。位置情報だけ消すこともできます。SNS・フリマ・ブログに載せる前のプライバシー対策に。写真はアップロードされずブラウザ内で処理します。',
    h1: 'EXIF・位置情報の削除',
    lead: '写真に位置情報が入っているかを確認し、まとめて取り除きます。写真は端末の外に出ないので、安心して使えます。',
    sections: [
      {
        h: 'EXIF と位置情報のリスク',
        body: [
          'スマホやデジカメの写真には、EXIF という撮影情報が入っています。位置情報（GPS）がオンだと、撮影した場所の緯度・経度が記録され、自宅や行動範囲が特定されるおそれがあります。',
          'X・Instagram など多くの SNS はアップロード時に位置情報を消しますが、ブログ・メール・フリマ・ファイル共有などでは元のファイルのまま届くことがあります。',
          'このツールは画像を描き直して保存するため、EXIF・XMP などのメタデータはすべて取り除かれます。撮影日時やカメラの情報を残したいときは「位置情報だけ消す」を選んでください（JPEG で保存するとき）。',
        ],
      },
    ],
    steps: ['写真をドロップする', '一覧の「位置情報あり」の表示と、詳しい EXIF の中身を確認する', '「その他」タブで消し方（すべて／位置情報だけ）を選ぶ', '保存する'],
    faq: [
      { q: '画質を変えずに EXIF だけ消せますか？', a: '形式を「元の形式のまま」、画質を 95 以上にすると、見た目をほぼ変えずに EXIF を消せます。描き直して保存するので、ファイルの中身はわずかに変わります。' },
      { q: '写真の向きがおかしくなりませんか？', a: 'EXIF の「向き」の情報は、画像そのものの向きに反映してから消すので、どのソフトで開いても正しい向きになります。' },
      { q: '本当に消えたか確かめられますか？', a: '保存した画像をもう一度このツールにドロップすると、EXIF の有無が表示されます。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'sns',
    path: 'sns-size/',
    name: 'SNS の画像サイズ',
    title: 'SNS 画像サイズ一覧と一括リサイズ｜Instagram・X・YouTube・ストーリーズ',
    description:
      'Instagram（正方形 1080×1080・縦長 1080×1350・ストーリーズ 1080×1920）、X の投稿・ヘッダー、YouTube サムネイル、アイコンなど SNS ごとの推奨サイズにワンタップでリサイズ・切り抜き。ブラウザ内で処理する無料ツールです。',
    h1: 'SNS の画像サイズにリサイズ',
    lead: 'Instagram・X・YouTube・ストーリーズの定番サイズを選ぶだけ。比率に合わせて切り抜き、位置はドラッグで調整できます。',
    sections: [
      {
        h: 'SNS ごとの定番サイズ',
        body: [
          'Instagram のフィードは正方形 1080×1080 か縦長 1080×1350（4:5）、ストーリーズ・リール・TikTok は 1080×1920（9:16）が定番です。',
          'X（旧Twitter）の投稿画像は 16:9（1600×900 など）だとタイムラインで切れにくく、ヘッダーは 1500×500 です。YouTube のサムネイルは 1280×720 です。',
          '各サービスの推奨サイズは変わることがあります。プリセットの数値は目安として使い、必要なら「サイズ」タブで直接指定してください。',
        ],
      },
    ],
    steps: ['画像をドロップする', 'プリセットから SNS の種類を選ぶ', '切り抜く位置を調整する', '保存して投稿する'],
    faq: [
      { q: 'Instagram で画像が切れないようにするには？', a: '縦長なら 4:5（1080×1350）、横長なら 1.91:1 より横長にならないようにします。プリセットで比率を選ぶと、その比率で切り抜けます。' },
      { q: '画像が粗くなるのを防ぐには？', a: 'SNS は大きすぎる画像を自動で圧縮します。推奨サイズにそろえ、画質 85 前後で保存すると、SNS 側での再圧縮による劣化を抑えやすくなります。' },
      { q: 'アイコンを丸く切り抜けますか？', a: '丸い形での保存はできません。正方形で保存すれば、各 SNS が丸く表示します。' },
      PRIVACY_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'blog',
    path: 'blog-gazou/',
    name: 'ブログ画像の軽量化',
    title: 'ブログ画像の軽量化｜アイキャッチ 1200×630・WebP 変換で表示を高速に',
    description:
      'ブログ・WordPress・note の画像をまとめて軽量化。アイキャッチ（OGP）1200×630、note の見出し画像 1280×670、本文画像の幅そろえと WebP 変換、ファイル名の一括変更。表示速度の改善に。画像はアップロードされません。',
    h1: 'ブログ画像の軽量化・アイキャッチ作成',
    lead: 'アイキャッチは 1200×630 に、本文の画像は幅をそろえて WebP に。ファイル名もまとめて付け直せます。',
    sections: [
      {
        h: 'ブログ画像を軽くする手順',
        body: [
          '本文の画像は、表示される幅（多くのテーマで 700〜1,200px）より大きくても見た目は変わらず、読み込みが遅くなるだけです。幅 1,200px にそろえるのが目安です。',
          'WebP にすると、同じ見た目で JPEG より軽くなるのが目安です。WordPress は 5.8 以降で WebP をアップロードできます。',
          'ファイル名は「{name}_{w}x{h}」や「記事名_連番」のように付けておくと、メディアライブラリで探しやすくなります。日本語を避けたいときは英数字のテンプレートにしてください。',
        ],
      },
    ],
    steps: ['記事で使う画像をまとめてドロップする', 'プリセット「アイキャッチ」か「ブログ本文」を選ぶ', '「その他」でファイル名のルールを決める', '「まとめて ZIP」で保存してアップロードする'],
    faq: [
      { q: 'アイキャッチのおすすめサイズは？', a: 'SNS でシェアされたときの表示（OGP）に合わせた 1200×630（1.91:1）が定番です。note の見出し画像は 1280×670 です。' },
      { q: 'WordPress のプラグインと何が違いますか？', a: 'アップロードする前に端末の中で軽くするので、サーバーの容量や処理の負担が減ります。プラグインと併用もできます。' },
      { q: 'ファイル名に日本語を使っても大丈夫？', a: '多くのブログでは使えますが、URL が長くなったり文字化けしたりすることがあります。「image_連番」などの英数字がおすすめです。' },
      PRIVACY_FAQ,
    ],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。画像は外部に送信されず、端末のブラウザ内でのみ処理されます。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 画像の圧縮・リサイズ・変換">`,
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
        applicationCategory: 'MultimediaApplication',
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
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '画像の圧縮・リサイズ・変換（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">画像は外部に送信しません</h2>
  <p>画像の読み込み・圧縮・リサイズ・形式変換・EXIF の削除・ZIP の作成は、すべてお使いのブラウザの中で行います。画像が運営者のサーバーや第三者に送られることはありません。処理中の画像はページを閉じると消え、保存されるのは設定（画質やサイズなど）だけです。</p>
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
