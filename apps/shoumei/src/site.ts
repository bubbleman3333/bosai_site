/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）とアプリから使う。
 * DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import { SPECS, SPEC_DISCLAIMER, fmt } from './lib/specs.ts';

export const APP_NAME = 'Shoumei';
export const APP_NAME_JA = 'しょうめい';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/shoumei/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Shoumei';
export const NOT_SENT = '写真は外部に送信しません';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

/** ページを開いたときのアプリの初期状態 */
export type PageInit = {
  spec?: string;
  paper?: string;
  /** 写真を読み込んだあとに開くパネル */
  tab?: 'size' | 'adjust' | 'bg' | 'print';
};

export type Page = {
  id: string;
  /** サイト内のパス（'' はトップ、'passport/' など） */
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
  init: PageInit;
  /** サイズ一覧の表を出す */
  table?: boolean;
};

const PRIVACY_FAQ: Faq = {
  q: '写真はどこかに送信・保存されますか？',
  a: '送信されません。写真の読み込み・切り抜き・色の調整・背景の処理・面付け・印刷用の画像づくりは、すべてお使いのブラウザの中で行います。写真が運営者のサーバーや第三者に送られることはありません。写真は既定では保存せず、「写真もこの端末に保存する」をオンにしたときだけ、この端末のブラウザの中に保存します。',
};

const ACCEPT_FAQ: Faq = {
  q: 'ここで作った写真は、申請や応募で必ず受け付けられますか？',
  a: '受け付けられるかどうかは、申請先・提出先の基準で決まります。Shoumei のサイズや顔の大きさのガイドは、各機関が公表している規格を参考にした目安です。撮影からの期間・背景・影・眼鏡・加工の可否などにも基準があるので、申請先の最新の案内を必ず確認してください。',
};

const PRINT_FAQ: Faq = {
  q: '印刷すると大きさがずれます。',
  a: '印刷の設定で「拡大・縮小しない（実際のサイズ・100%）」を選び、「フチなし」や「用紙に合わせる」をオフにしてください。フチなし印刷は画像を少し拡大するため、写真がわずかに大きくなります。印刷したら定規で写真の縦横を測って確かめるのがおすすめです。',
};

const COMMON_FAQ: Faq[] = [
  PRIVACY_FAQ,
  ACCEPT_FAQ,
  {
    q: '無料で使えますか？ 登録は必要ですか？',
    a: '無料で、登録やログインも不要です。作れる枚数の上限やウォーターマーク（透かし）もありません。',
  },
  PRINT_FAQ,
  {
    q: 'スマホだけで作れますか？',
    a: '作れます。スマホのカメラで撮影するか、撮った写真を選び、指で位置と大きさを合わせて、L 判の画像として保存できます。保存した画像は、コンビニのプリントサービスや家庭のプリンターで L 判に印刷できます。',
  },
];

const howtoBase = ['写真を選ぶ（ドラッグ・カメラ撮影も可）', 'サイズを選ぶ', '頭頂とあごのガイドに合わせて、位置・大きさ・傾きを調整する', '必要なら明るさや背景の色を整える', 'L 判などの用紙に面付けして、画像の保存・印刷・PDF に'];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  title: '証明写真を自分で作成（無料）L 判に面付け印刷｜Shoumei（しょうめい）履歴書・パスポート・マイナンバー',
  description:
    '証明写真を無料で自分で作成。履歴書（30×40）・パスポート・マイナンバーカード・運転免許・在留カード・受験票・ビザのサイズに切り抜き、L 判・2L 判・A4 に並べて保存・印刷。コンビニ印刷用の JPEG も。写真は外部に送信しません。',
  h1: '証明写真を作って、L 判に並べて印刷',
  lead: 'スマホやデジカメの写真を、履歴書・パスポート・マイナンバーカードなどのサイズに切り抜き、L 判・2L 判に何枚も並べて保存・印刷できます。写真はすべて端末の中で処理し、外部に送信しません。',
  sections: [
    {
      h: 'Shoumei でできること',
      body: [
        '写真の読み込みはファイル選択・ドラッグ＆ドロップ・カメラ撮影（ガイド枠とタイマーつき）に対応。履歴書（縦 40 × 横 30 mm）、パスポート・マイナンバーカード（縦 45 × 横 35 mm）、運転免許（縦 30 × 横 24 mm）、在留カード、受験票、ビザ、自由サイズ（mm）を選べます。',
        'ドラッグ・ピンチで位置と大きさを合わせ、傾きを直し、頭頂とあごの位置ガイドで顔の大きさをそろえられます。明るさ・コントラスト・色味の調整、モノクロ、背景を白・青・グレーに近づける簡易処理（色の近さによる塗りつぶしと手動のブラシ）もあります。',
        '仕上がった写真は L 判（89 × 127 mm）・2L 判・はがき・A4 に、切り取り線つきで並べられます。違うサイズを 1 枚に混ぜることもできます。JPEG・PNG の保存、そのままの印刷、PDF の保存に対応し、画像の解像度（dpi）が足りないときは警告します。',
      ],
    },
    {
      h: '証明写真機や写真店との違い',
      body: [
        'L 判 1 枚に何枚も並べて印刷すれば、1 枚あたりの費用を抑えられます。撮り直しも自宅で何度でもできます。',
        'ただし、パスポートなど規格の細かい申請では、影・明るさ・背景・表情などの基準を満たす必要があります。不安なときは、申請先の案内をよく読み、写真店などの利用も検討してください。',
      ],
    },
  ],
  steps: howtoBase,
  faq: COMMON_FAQ,
  priority: '1.0',
  init: {},
};

export const LANDINGS: Page[] = [
  {
    id: 'rirekisho',
    path: 'rirekisho/',
    name: '履歴書の写真（縦 40 × 横 30 mm）',
    title: '履歴書の写真サイズ（縦 40 × 横 30 mm）を自分で作成・L 判に 6 枚印刷｜Shoumei',
    description: '履歴書の証明写真（縦 40 × 横 30 mm）を無料で作成。スマホの写真を切り抜いて、L 判に 6 枚並べて印刷・コンビニ印刷用の JPEG で保存。顔の位置ガイド、背景を白にする処理つき。写真は外部に送信しません。',
    h1: '履歴書の写真（縦 40 × 横 30 mm）を作る',
    lead: '履歴書の写真欄の多くは縦 40 × 横 30 mm です。写真を切り抜いて、L 判 1 枚に 6 枚並べて印刷できます。',
    sections: [
      {
        h: '履歴書の写真のサイズ',
        body: [
          '厚生労働省の履歴書様式例では、写真欄は「縦 36〜40 mm、横 24〜30 mm」とされています。市販の履歴書の多くも縦 40 × 横 30 mm です。お使いの履歴書の写真欄を定規で測り、違う場合は「自由サイズ」で合わせてください。',
          '写真は 3 か月以内に撮影した、正面・上半身・無帽のものが一般的です。服装や髪型、背景の色は応募先の業界の慣習に合わせると安心です。',
        ],
      },
    ],
    steps: ['写真を選ぶ', 'サイズで「履歴書」を選ぶ（このページでは選択済み）', '顔が枠の中央に来るように位置と大きさを合わせる', '必要なら背景を白にする', 'L 判に 6 枚並べて保存・印刷し、切り取り線で切る'],
    faq: [
      { q: '履歴書の写真は L 判に何枚とれますか？', a: '縦 40 × 横 30 mm なら、余白 3 mm・間隔 2 mm の既定の設定で L 判に 6 枚、2L 判に 12 枚並べられます。余白と間隔は変えられます。' },
      { q: 'Web で応募するときの写真データも作れますか？', a: '作れます。「写真 1 枚を保存」で、選んだサイズ・解像度の画像（JPEG・PNG）を 1 枚だけ保存できます。容量の指定があるときは、画像の圧縮ツールで小さくしてください。' },
      { q: '写真の裏に名前を書く必要はありますか？', a: 'はがれたときのために、写真の裏に氏名を書いておくのが一般的です。油性ペンは裏うつりするので、乾きの早いペンで軽く書いてください。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
    init: { spec: 'rirekisho' },
  },
  {
    id: 'passport',
    path: 'passport/',
    name: 'パスポートの写真（縦 45 × 横 35 mm）',
    title: 'パスポート写真のサイズ（縦 45 × 横 35 mm）を自分で作成・顔の大きさガイドつき｜Shoumei',
    description: 'パスポート申請用の写真（縦 45 × 横 35 mm）を自分で作成。頭頂からあごまでの目安線で顔の大きさを合わせ、L 判に 4 枚並べて印刷。外務省の規格を参考にした目安つき。写真は外部に送信しません。',
    h1: 'パスポートの写真（縦 45 × 横 35 mm）を作る',
    lead: '外務省の規格を参考に、頭頂からあごまでの長さと上の余白の目安線を表示します。L 判 1 枚に 4 枚並べて印刷できます。',
    sections: [
      {
        h: 'パスポート写真の規格（目安）',
        body: [
          '外務省の「パスポート申請用写真の規格」では、大きさは縦 45 × 横 35 mm、顔の縦の長さ（頭頂からあごまで）は 34 mm ± 2 mm、頭頂から写真の上の端までは 4 mm ± 2 mm とされています。Shoumei の編集画面では、この範囲を色の帯で表示します。',
          'このほか、6 か月以内の撮影、無帽・正面、無背景（淡い色の無地）、影がないこと、目を開けていること、加工しないことなど、細かい基準があります。基準を満たさない写真は受け付けられないことがあるので、申請先の最新の案内を必ず確認してください。',
        ],
      },
    ],
    steps: ['正面を向き、明るく影のない場所で撮影する', 'サイズで「パスポート」を選ぶ（選択済み）', '頭頂を上の帯、あごを下の帯に合わせる', '傾きを直し、明るさを整える', 'L 判に面付けして印刷する'],
    faq: [
      { q: '頭頂はどこに合わせればいいですか？', a: '髪の毛を含めた頭のいちばん上を「頭頂」の帯に、あごの先を「あご」の帯に合わせます。帯の範囲に入っていれば、規格の顔の大きさ（34 mm ± 2 mm）の目安に収まります。' },
      { q: '背景を白にしてもいいですか？', a: '外務省の規格は「無背景（淡い色の無地）」で、白も使われています。背景を処理するときは、髪や肩の輪郭が不自然にならないよう、仕上がりを拡大して確認してください。加工が基準に反すると判断される場合もあるため、申請先の案内を確認してください。' },
      ACCEPT_FAQ,
      PRINT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
    init: { spec: 'passport' },
  },
  {
    id: 'mynumber',
    path: 'mynumber/',
    name: 'マイナンバーカードの写真',
    title: 'マイナンバーカードの写真サイズ（縦 4.5 × 横 3.5 cm）を自分で作成・印刷｜Shoumei',
    description: 'マイナンバーカードの申請写真（縦 4.5 × 横 3.5 cm）を無料で作成。写真を切り抜いて L 判に並べて印刷、または申請用の画像として保存。顔の位置の目安線つき。写真は外部に送信しません。',
    h1: 'マイナンバーカードの写真（縦 4.5 × 横 3.5 cm）を作る',
    lead: '郵送で申請するときに貼る写真を、L 判に並べて印刷できます。スマホやパソコンからの申請に使う画像も保存できます。',
    sections: [
      {
        h: 'マイナンバーカードの写真のサイズ',
        body: [
          '地方公共団体情報システム機構（J-LIS）のマイナンバーカード総合サイトでは、郵送申請の写真は縦 4.5 × 横 3.5 cm、6 か月以内に撮影、無帽・正面・無背景とされています。顔の大きさの目安線は、同じ大きさのパスポートの規格を参考にしています。',
          'スマホやパソコンからの申請では、写真を紙に印刷せず画像で送ります。その場合は「写真 1 枚を保存」で画像を保存し、申請サイトの案内に従って登録してください。',
        ],
      },
    ],
    steps: ['写真を選ぶ', 'サイズで「マイナンバーカード」を選ぶ（選択済み）', '顔の位置と大きさを目安線に合わせる', '郵送なら L 判に面付けして印刷、オンラインなら写真 1 枚を保存'],
    faq: [
      { q: '申請書に写真を貼るとき、何枚必要ですか？', a: '郵送の申請書には 1 枚貼ります。L 判 1 枚に 4 枚並べられるので、家族の分や予備も一度に印刷できます。' },
      ACCEPT_FAQ,
      PRINT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
    init: { spec: 'mynumber' },
  },
  {
    id: 'menkyo',
    path: 'menkyo/',
    name: '運転免許の写真（縦 30 × 横 24 mm）',
    title: '運転免許の申請写真（縦 3.0 × 横 2.4 cm）を自分で作成・L 判に 9 枚｜Shoumei',
    description: '運転免許の申請・国際免許・再交付などに使う写真（縦 3.0 × 横 2.4 cm）を無料で作成。L 判に 9 枚並べて印刷・保存。写真は外部に送信しません。',
    h1: '運転免許の写真（縦 30 × 横 24 mm）を作る',
    lead: '運転免許の申請写真の多くは縦 3.0 × 横 2.4 cm です。L 判 1 枚に 9 枚並べて印刷できます。',
    sections: [
      {
        h: '運転免許の写真について',
        body: [
          '警察庁や各都道府県警察の案内では、運転免許の申請写真は縦 3.0 × 横 2.4 cm、6 か月以内に撮影、無帽・正面・上三分身・無背景とされています。更新や一部の手続きでは会場で撮影することが多いため、写真の持参が必要かを事前に確認してください。',
          '国際運転免許証の申請では縦 5 × 横 4 cm など、手続きによって大きさが違うことがあります。その場合は「自由サイズ」で mm を入力してください。',
        ],
      },
    ],
    steps: ['写真を選ぶ', 'サイズで「運転免許証」を選ぶ（選択済み）', '肩まで入るように位置と大きさを合わせる', 'L 判に 9 枚並べて印刷する'],
    faq: [
      { q: '国際運転免許証の写真も作れますか？', a: '作れます。「自由サイズ」で申請先の案内にある大きさ（例: 縦 50 × 横 40 mm）を入力してください。' },
      ACCEPT_FAQ,
      PRINT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { spec: 'menkyo' },
  },
  {
    id: 'zairyu-card',
    path: 'zairyu-card/',
    name: '在留カードの写真（縦 40 × 横 30 mm）',
    title: '在留カードの写真サイズ（縦 4 × 横 3 cm）を自分で作成・印刷｜Shoumei',
    description: '在留カード・在留資格の申請に使う写真（縦 4 × 横 3 cm）を無料で作成。出入国在留管理庁の規格を参考にした目安つき。L 判に並べて印刷・保存。写真は外部に送信しません。',
    h1: '在留カードの写真（縦 40 × 横 30 mm）を作る',
    lead: '在留資格の申請や在留カードの更新に使う写真を、L 判に 6 枚並べて印刷できます。',
    sections: [
      {
        h: '在留カードの写真の規格（目安）',
        body: [
          '出入国在留管理庁の「提出写真の規格」では、写真は縦 4 cm × 横 3 cm、申請の 3 か月以内に撮影、無帽・正面・無背景で、鮮明なものとされています。16 歳未満の方は写真の提出が不要な場合があります。',
          '顔の大きさや余白にも目安が示されています。申請の前に、出入国在留管理庁の最新の案内を確認してください。',
        ],
      },
    ],
    steps: ['写真を選ぶ', 'サイズで「在留カード」を選ぶ（選択済み）', '顔の位置と大きさを合わせる', 'L 判に 6 枚並べて印刷する'],
    faq: [
      { q: '申請書に貼る写真の裏には何を書きますか？', a: '写真の裏面に申請人の氏名を記入するよう案内されています。詳しくは申請先の案内を確認してください。' },
      ACCEPT_FAQ,
      PRINT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { spec: 'zairyu' },
  },
  {
    id: 'juken',
    path: 'juken/',
    name: '受験票・資格試験の写真',
    title: '受験票・資格試験・願書の写真（4×3・4.5×3.5・3×2.4 cm）を自分で作成｜Shoumei',
    description: '受験票・資格試験・入試の願書に貼る証明写真を無料で作成。縦 4 × 横 3 cm、4.5 × 3.5 cm、3 × 2.4 cm のほか自由サイズ（mm）にも対応。L 判に並べて印刷。写真は外部に送信しません。',
    h1: '受験票・資格試験の写真を作る',
    lead: '国家試験・検定・入試の願書など、試験ごとに違う写真の大きさに合わせて作れます。違う大きさを 1 枚の L 判にまとめて印刷することもできます。',
    sections: [
      {
        h: '試験ごとに大きさを確認',
        body: [
          '多くの国家試験・検定では縦 4 × 横 3 cm、入試の願書では縦 4.5 × 横 3.5 cm や縦 4 × 横 3 cm、一部の試験では縦 3 × 横 2.4 cm が使われています。受験案内・募集要項に書かれている大きさを選び、合うものが無ければ「自由サイズ」で mm を入力してください。',
          '撮影からの期間（3 か月以内・6 か月以内など）、裏面に氏名や受験番号を書くかどうかも試験ごとに決まっています。',
        ],
      },
    ],
    steps: ['写真を選ぶ', '受験案内の大きさを選ぶ（なければ自由サイズ）', '位置と大きさを合わせる', '「サイズを追加」で別の試験の大きさも同じ用紙に並べられる', 'L 判に面付けして印刷する'],
    faq: [
      { q: '願書と受験票で大きさが違います。1 枚にまとめられますか？', a: '「印刷」の「サイズを追加」で、違う大きさの写真を同じ L 判・2L 判に並べられます。それぞれの大きさごとに位置を合わせ直せます。' },
      ACCEPT_FAQ,
      PRINT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { spec: 'juken-40' },
  },
  {
    id: 'visa',
    path: 'visa/',
    name: 'ビザ（査証）の写真',
    title: 'ビザ（査証）申請の写真（51×51・50×50・48×33 mm）を自分で作成｜Shoumei',
    description: 'ビザ（査証）申請用の写真を無料で作成。2 × 2 インチ（51 × 51 mm）、50 × 50 mm、48 × 33 mm などに対応し、L 判・2L 判に並べて印刷。各国の案内を参考にした目安つき。写真は外部に送信しません。',
    h1: 'ビザ（査証）の写真を作る',
    lead: '国ごとに大きさが違うビザの写真を、正方形の 2 × 2 インチ（51 × 51 mm）などで作れます。',
    sections: [
      {
        h: 'ビザの写真は国ごとに確認',
        body: [
          '米国国務省の査証用写真の規格は 2 × 2 インチ（51 × 51 mm）で、あごから頭頂までが 1〜1⅜ インチ（約 25〜35 mm）とされています。中国のビザでは縦 48 × 横 33 mm の案内があります。ほかの国も、大きさ・背景色・眼鏡の扱いなどが国ごとに違います。',
          'オンライン申請では、画像の画素数や容量の指定があることもあります。大使館・領事館・申請センターの最新の案内を確認してください。',
        ],
      },
    ],
    steps: ['写真を選ぶ', 'ビザの大きさを選ぶ（なければ自由サイズ）', '顔の大きさをガイドに合わせる', '背景の色を申請先の指定に合わせる', '印刷、または写真 1 枚を保存'],
    faq: [
      { q: '2 × 2 インチは何 mm ですか？', a: '1 インチは 25.4 mm なので、2 × 2 インチは 50.8 × 50.8 mm です。Shoumei では 51 × 51 mm として扱います。' },
      ACCEPT_FAQ,
      PRINT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.7',
    init: { spec: 'visa-us' },
  },
  {
    id: 'shuukatsu',
    path: 'shuukatsu/',
    name: '就活・エントリーシートの写真',
    title: '就活・エントリーシートの証明写真を自分で作成（4 × 3 cm・データ保存も）｜Shoumei',
    description: '就活のエントリーシート・履歴書に貼る証明写真（縦 4 × 横 3 cm）を無料で作成。L 判に並べて印刷、Web 提出用に写真 1 枚を JPEG で保存。明るさ・背景の調整つき。写真は外部に送信しません。',
    h1: '就活・エントリーシートの写真を作る',
    lead: 'エントリーシートや履歴書に貼る写真を何枚も印刷でき、Web で提出する写真データも保存できます。',
    sections: [
      {
        h: '就活の写真を自分で用意するときのポイント',
        body: [
          '一般的なエントリーシートの写真欄は縦 4 × 横 3 cm です。企業によって大きさや提出方法（貼付・データ）が違うので、募集要項を確認してください。',
          '明るい窓ぎわなど、顔に影が出ない場所で撮ると仕上がりがよくなります。Shoumei では明るさ・コントラスト・色味を少しずつ整えられます。',
        ],
      },
    ],
    steps: ['写真を選ぶ', 'サイズで「就活・エントリーシート」を選ぶ（選択済み）', '位置・明るさを整える', 'L 判に面付けして印刷、または写真 1 枚を保存'],
    faq: [
      { q: 'Web 提出の写真は何 px にすればいいですか？', a: '企業や応募サイトの指定に従ってください。Shoumei の「写真 1 枚を保存」は、選んだ大きさ（mm）と解像度（dpi）から画素数を決めます。例えば縦 40 × 横 30 mm・300 dpi なら 354 × 472 px です。' },
      ACCEPT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { spec: 'shuukatsu' },
  },
  {
    id: 'l-ban',
    path: 'l-ban/',
    name: '証明写真を L 判に印刷',
    title: '証明写真を L 判に並べて印刷（無料）切り取り線つき・違うサイズも混在OK｜Shoumei',
    description: '証明写真を L 判（89 × 127 mm）に複数枚並べて印刷。履歴書なら 6 枚、パスポートなら 4 枚。切り取り線・サイズ表記つき、違うサイズの混在も。JPEG・PNG 保存、印刷、PDF。写真は外部に送信しません。',
    h1: '証明写真を L 判に並べて印刷する',
    lead: 'L 判（89 × 127 mm）1 枚に同じ写真を何枚も並べます。家庭のプリンターでもコンビニのプリントでも、実寸で印刷できます。',
    sections: [
      {
        h: 'L 判に並ぶ枚数の目安（余白 3 mm・間隔 2 mm）',
        body: [
          '履歴書（縦 40 × 横 30 mm）は 6 枚、パスポート・マイナンバーカード（縦 45 × 横 35 mm）は 4 枚、運転免許（縦 30 × 横 24 mm）は 9 枚です。用紙の向きは、多く並ぶほうを自動で選びます。',
          '切り取り線は、角に付ける「トンボ」と、写真を囲む「枠線」から選べます。用紙の余白には写真の大きさを小さく印字できます（オフにもできます）。',
        ],
      },
    ],
    steps: ['写真を読み込んで、サイズと位置を合わせる', '「印刷・保存」で用紙を L 判にする（このページでは選択済み）', '枚数・余白・切り取り線を選ぶ', '画像を保存してプリント、またはそのまま印刷'],
    faq: [
      { q: 'L 判の画像の大きさ（画素数）は？', a: '300 dpi なら 1051 × 1500 px、350 dpi なら 1226 × 1750 px です。縦横の比率が L 判（89 : 127）と同じなので、L 判で印刷すると写真が実寸になります。' },
      PRINT_FAQ,
      ACCEPT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
    init: { paper: 'l', tab: 'print' },
  },
  {
    id: '2l-ban',
    path: '2l-ban/',
    name: '証明写真を 2L 判に印刷',
    title: '証明写真を 2L 判に並べて印刷（無料）履歴書なら 12 枚｜Shoumei',
    description: '証明写真を 2L 判（127 × 178 mm）に並べて印刷・保存。履歴書サイズなら 12 枚、パスポートサイズなら 9 枚。切り取り線・違うサイズの混在に対応。写真は外部に送信しません。',
    h1: '証明写真を 2L 判に並べて印刷する',
    lead: '2L 判（127 × 178 mm）なら L 判の約 2 倍の枚数を並べられます。家族の分や、いろいろな大きさをまとめて印刷したいときに。',
    sections: [
      {
        h: '2L 判に並ぶ枚数の目安',
        body: [
          '余白 3 mm・間隔 2 mm の既定の設定で、履歴書（縦 40 × 横 30 mm）は 12 枚、パスポート（縦 45 × 横 35 mm）は 9 枚、運転免許（縦 30 × 横 24 mm）は 20 枚です。',
          '「サイズを追加」で、履歴書とパスポートなど違う大きさを 1 枚に混ぜられます。入りきらないときは、何枚入らなかったかを表示します。',
        ],
      },
    ],
    steps: ['写真を読み込んで、サイズと位置を合わせる', '用紙を 2L 判にする（選択済み）', '必要なら「サイズを追加」で別の大きさも並べる', '画像を保存して印刷'],
    faq: [
      { q: '2L 判の画像の大きさ（画素数）は？', a: '300 dpi なら 1500 × 2102 px です。2L 判で、拡大・縮小せずに印刷してください。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { paper: '2l', tab: 'print' },
  },
  {
    id: 'convenience-print',
    path: 'convenience-print/',
    name: 'コンビニ印刷用のデータ',
    title: '証明写真をコンビニで印刷する L 判データを無料で作成（JPEG・実寸）｜Shoumei',
    description: '証明写真をコンビニのプリントサービスで印刷するための L 判の画像（JPEG）を無料で作成。比率が L 判と同じなので実寸で印刷できます。履歴書 6 枚・パスポート 4 枚。写真は外部に送信しません。',
    h1: 'コンビニで印刷する証明写真のデータを作る',
    lead: '証明写真を並べた L 判の画像を JPEG で保存し、コンビニのマルチコピー機の写真プリント（L 判）で印刷できます。',
    sections: [
      {
        h: 'コンビニ印刷で実寸にするには',
        body: [
          'Shoumei が保存する L 判の画像は、縦横の比率が L 判（89 × 127 mm）とぴったり同じです。写真プリントで L 判を選び、トリミングや拡大のない設定で印刷すると、写真が実寸で仕上がります。',
          'プリントサービスによっては「フチなし」の設定や自動補正で、わずかに大きさや色が変わることがあります。印刷した写真を定規で測って確かめてください。スマホから送る方法は、各サービスのアプリや案内を確認してください。',
        ],
      },
    ],
    steps: ['写真を読み込んで、サイズと位置を合わせる', '用紙を L 判にする（選択済み）', '「L 判の画像を保存（JPEG）」を押す', 'コンビニの写真プリントで L 判を選んで印刷する'],
    faq: [
      { q: 'JPEG と PNG のどちらがいいですか？', a: '多くの写真プリントは JPEG に対応しています。迷ったら JPEG（既定）で保存してください。' },
      PRINT_FAQ,
      ACCEPT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
    init: { paper: 'l', tab: 'print' },
  },
  {
    id: 'haikei-shiro',
    path: 'haikei-shiro/',
    name: '証明写真の背景を白にする',
    title: '証明写真の背景を白にする（無料）色の近さで塗りつぶし＋ブラシで仕上げ｜Shoumei',
    description: '証明写真の背景を白・青・グレーの単色に近づける無料ツール。背景の色の近さで自動で塗りつぶし、ブラシで細かく直せます。外部の AI サービスに写真を送らず、端末の中だけで処理します。',
    h1: '証明写真の背景を白にする',
    lead: '壁や部屋が写り込んだ背景を、白・青・グレーの単色に近づけます。写真は外部に送らず、端末の中だけで処理します。',
    sections: [
      {
        h: '背景の処理のしくみ',
        body: [
          '写真の上の端と左右の端の色を背景の基準にし、その色に近い部分をつながっている範囲で選んで塗りつぶします。「色の近さ」を上げると広く、下げると狭く選びます。境目は少しぼかして、髪の輪郭が不自然に切れないようにしています。',
          '自動で選べなかった部分は「ブラシで背景にする」でなぞり、髪や服まで塗ってしまった部分は「ブラシで元に戻す」で戻せます。もともと無地の淡い壁の前で撮ると、きれいに仕上がります。',
          '申請によっては、背景の加工が認められない場合があります。申請先の案内を確認してください。',
        ],
      },
    ],
    steps: ['無地に近い壁の前で撮影した写真を選ぶ', '「背景」を開き、色（白など）を選ぶ', '「背景を自動で選ぶ」を押す', '色の近さを調整し、残りはブラシで直す'],
    faq: [
      { q: 'AI で人物を切り抜いていますか？', a: 'いいえ。機械学習のモデルや外部のサービスは使わず、色の近さによる塗りつぶしと手動のブラシだけで処理しています。そのため写真を外部に送る必要がありません。' },
      { q: '髪の毛のまわりがうまくいきません。', a: '「色の近さ」を少し下げてから、髪のまわりはブラシの大きさを小さくして直してください。背景と髪の色が近いと、自動の選択が髪に入り込むことがあります。' },
      ACCEPT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { tab: 'bg' },
  },
  {
    id: 'size-ichiran',
    path: 'size-ichiran/',
    name: '証明写真のサイズ一覧',
    title: '証明写真のサイズ一覧（履歴書・パスポート・マイナンバー・免許・在留カード・ビザ）｜Shoumei',
    description: '履歴書（縦 40 × 横 30 mm）、パスポート・マイナンバーカード（縦 45 × 横 35 mm）、運転免許（縦 30 × 横 24 mm）、在留カード、受験票、ビザの証明写真のサイズを一覧に。出典つき。そのまま作成・印刷もできます。',
    h1: '証明写真のサイズ一覧',
    lead: 'よく使う証明写真の大きさを、出典の機関名とあわせてまとめました。表のサイズを選んで、そのまま写真を作れます。',
    sections: [
      {
        h: '一覧の見かた',
        body: [
          '寸法は「縦 × 横」の mm です。顔の大きさが定められている規格は、頭頂からあごまでの長さも載せています。どれも各機関が公表している規格を参考にした目安です。',
          SPEC_DISCLAIMER,
        ],
      },
    ],
    steps: ['一覧から使うサイズを確かめる', 'ツールでそのサイズを選ぶ', '写真を合わせて、L 判などに印刷する'],
    faq: [
      { q: 'パスポートとマイナンバーカードの写真は同じものを使えますか？', a: 'どちらも縦 45 × 横 35 mm です。ただし撮影からの期間などの条件はそれぞれの案内に従ってください。同じ大きさなので、L 判 1 枚に 4 枚並べて両方に使うこともできます。' },
      { q: '一覧に無い大きさは作れますか？', a: '「自由サイズ」で横と縦を mm で入力すれば、10〜120 mm の範囲で作れます。' },
      ACCEPT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { tab: 'size' },
    table: true,
  },
  {
    id: 'smartphone',
    path: 'smartphone/',
    name: 'スマホで証明写真を作る',
    title: 'スマホで証明写真を作る（無料・アプリ不要）撮影から L 判の保存まで｜Shoumei',
    description: 'アプリを入れずに、スマホのブラウザで証明写真を作成。カメラで撮影（ガイド枠・タイマーつき）、指で位置と大きさを調整、L 判の画像として保存してコンビニで印刷。写真は外部に送信しません。',
    h1: 'スマホで証明写真を作る',
    lead: 'アプリのインストールは不要です。スマホのブラウザで撮影から L 判の画像の保存までできます。',
    sections: [
      {
        h: 'スマホでうまく撮るコツ',
        body: [
          'カメラ撮影では、顔の位置のガイド枠とタイマー（3・5・10 秒）を使えます。スマホを立てかけるか、家族に撮ってもらうと、ゆがみの少ない写真になります。顔から 1 m ほど離れて、少しズームするくらいがおすすめです。',
          '窓に向かって立つと、顔に影が出にくくなります。背景は無地の明るい壁が理想です。撮った写真は、指でドラッグして位置を、2 本の指で広げ・縮めて大きさを合わせます。',
        ],
      },
    ],
    steps: ['「カメラで撮影」を押し、ガイド枠に顔を合わせる', 'タイマーで撮影する', '指で位置と大きさを合わせる', '「L 判の画像を保存」で保存して、コンビニなどで印刷'],
    faq: [
      { q: 'カメラが使えません。', a: 'ブラウザがカメラへのアクセスを許可しているか確認してください。許可しないときは、スマホのカメラアプリで撮った写真を「写真を選ぶ」から読み込めます。' },
      { q: 'インカメラの写真は左右が反転しますか？', a: '撮影中の画面は鏡のように表示しますが、保存される写真は実際の向き（反転しない向き）です。' },
      ACCEPT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: {},
  },
  {
    id: 'jiyuu-size',
    path: 'jiyuu-size/',
    name: '自由なサイズの証明写真',
    title: '証明写真を自由なサイズ（mm 指定）で作成・印刷（無料）｜Shoumei',
    description: '申請先が指定する大きさに合わせて、証明写真を mm 単位の自由なサイズ（10〜120 mm）で作成。社員証・学生証・各種申請に。L 判・2L 判・A4 に並べて印刷。写真は外部に送信しません。',
    h1: '自由なサイズ（mm 指定）で証明写真を作る',
    lead: '社員証・学生証・会員証・各種申請など、指定された大きさを mm で入力して作れます。',
    sections: [
      {
        h: '自由サイズの使いかた',
        body: [
          '「サイズ」で「自由サイズ」を選び、横と縦を mm で入力します（10〜120 mm、0.1 mm 単位）。cm で書かれているときは 10 倍してください（例: 縦 4.5 cm → 45 mm）。',
          '頭頂とあごのガイドは、写真の高さから計算した目安です。指定がある場合は、申請先の案内に合わせて調整してください。',
        ],
      },
    ],
    steps: ['写真を選ぶ', '「自由サイズ」を選び、横と縦を mm で入力する', '位置と大きさを合わせる', '用紙に面付けして印刷する'],
    faq: [
      { q: 'インチで指定されています。', a: '1 インチ = 25.4 mm です。例えば 2 × 2 インチは 50.8 mm 角です。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.7',
    init: { spec: 'custom', tab: 'size' },
  },
  {
    id: 'a4-insatsu',
    path: 'a4-insatsu/',
    name: 'A4・はがきにまとめて印刷',
    title: '証明写真を A4・はがきにまとめて印刷（無料）家庭のプリンターで｜Shoumei',
    description: '証明写真を A4（210 × 297 mm）やはがきに並べて、家庭のプリンターで印刷。履歴書サイズなら A4 に 36 枚。切り取り線つき、PDF 保存にも対応。写真は外部に送信しません。',
    h1: '証明写真を A4・はがきにまとめて印刷する',
    lead: '写真用紙の A4 やはがきに、証明写真をまとめて並べます。PDF に保存して、別のパソコンから印刷することもできます。',
    sections: [
      {
        h: '家庭のプリンターで印刷するときのポイント',
        body: [
          '余白 3 mm・間隔 2 mm の既定の設定で、A4 には履歴書（縦 40 × 横 30 mm）が 36 枚、はがきには 9 枚並びます。プリンターの印刷できない範囲に写真がかからないよう、必要なら余白を広げてください。',
          '印刷の画面では「実際のサイズ（100%）」を選び、「用紙に合わせる」はオフにします。写真用紙（光沢紙）を使うと、証明写真らしい仕上がりになります。',
        ],
      },
    ],
    steps: ['写真を読み込んで、サイズと位置を合わせる', '用紙を A4 またははがきにする', '枚数と余白を選ぶ', '「印刷」または「PDF を保存」'],
    faq: [
      { q: 'A4 に何枚並びますか？', a: '既定の設定で、履歴書（縦 40 × 横 30 mm）は 36 枚、パスポート（縦 45 × 横 35 mm）は 30 枚です。枚数を指定して、少なく並べることもできます。' },
      PRINT_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.7',
    init: { paper: 'a4', tab: 'print' },
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。写真は外部に送信されず、端末のブラウザ内でのみ処理されます。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 証明写真の作成と L 判への面付け印刷">`,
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
        applicationCategory: 'PhotographyApplication',
        operatingSystem: 'Web ブラウザ（iOS・Android・PC）',
        inLanguage: 'ja',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
        featureList: ['証明写真のサイズへの切り抜き（履歴書・パスポート・マイナンバーカード・運転免許・在留カード・受験票・ビザ・自由サイズ）', 'カメラ撮影（ガイド枠・タイマー）', '明るさ・色味・背景の調整', 'L 判・2L 判・はがき・A4 への面付け', 'JPEG・PNG・PDF 保存と印刷'],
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
        <p class="lead">${esc(p.lead)}</p>
        <p class="local-badge"><span aria-hidden="true">🔒</span> ${NOT_SENT}（すべて端末の中で処理）</p>`;
}

/** サイズ一覧の表 */
export function sizeTableHtml(): string {
  const rows = SPECS.map(
    (s) =>
      `<tr><th scope="row">${esc(s.name)}</th><td>${fmt(s.h)} × ${fmt(s.w)}</td><td>${s.head ? `${fmt(s.head[0])}〜${fmt(s.head[1])} mm` : '—'}</td><td>${esc(s.source)}</td></tr>`,
  ).join('');
  return `<div class="table-wrap" tabindex="0" role="region" aria-label="証明写真のサイズ一覧の表"><table class="size-table"><caption>証明写真のサイズ（目安）</caption><thead><tr><th scope="col">用途</th><th scope="col">縦 × 横（mm）</th><th scope="col">頭頂〜あご</th><th scope="col">参考にした規格</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
function seoBodyCore(p: Page, base: string): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}${i === 0 && p.table ? sizeTableHtml() : ''}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '証明写真の作成（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">${NOT_SENT}</h2>
  <p>写真の読み込み・切り抜き・色や背景の調整・面付け・印刷用の画像づくりは、すべてお使いのブラウザの中で行います。写真やカメラの映像が運営者のサーバーや第三者に送られることはありません。写真は既定では保存せず、設定（サイズ・用紙など）だけをこの端末のブラウザ（localStorage）に記憶します。</p>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">申請の前に確認してください</h2>
  <p>${esc(SPEC_DISCLAIMER)}</p>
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
  <p class="tm">掲載しているサイズは各機関の公表している規格を参考にした目安です。申請先の最新の案内を確認してください。</p>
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

export const findPage = (id: string) => ALL_PAGES.find((p) => p.id === id) ?? TOP;
