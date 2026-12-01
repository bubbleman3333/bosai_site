/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）とアプリから使う。
 * DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
export const APP_NAME = 'Qrin';
export const APP_NAME_JA = 'きゅーりん';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/qrin/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Qrin';
export const TRADEMARK_NOTE = '「QR コード」は株式会社デンソーウェーブの登録商標です。';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

/** ページを開いたときのアプリの初期状態 */
export type PageInit = {
  mode: 'create' | 'read' | 'batch';
  kind?: 'url' | 'text' | 'wifi' | 'vcard' | 'email' | 'tel' | 'sms' | 'geo' | 'event' | 'sns';
  sns?: 'line-official' | 'instagram';
  /** デザインのどの項目を開いておくか */
  open?: 'logo' | 'frame' | 'export';
};

export type Page = {
  id: string;
  /** サイト内のパス（'' はトップ、'wifi/' など） */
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
};

const PRIVACY_FAQ: Faq = {
  q: '入力した内容や画像はどこかに送信されますか？',
  a: '送信されません。QR コードの作成も読み取りも、すべてお使いのブラウザの中で処理しています。入力した URL・Wi-Fi のパスワード・連絡先や、読み込んだ画像・カメラの映像が運営者のサーバーや第三者に送られることはありません。',
};

const COMMON_FAQ: Faq[] = [
  PRIVACY_FAQ,
  {
    q: '無料で使えますか？ 商用利用はできますか？',
    a: '無料で、登録やログインも不要です。作った QR コードはチラシ・名刺・店頭 POP・商品パッケージなど、商用でも自由に使えます。作成数の上限やウォーターマーク（透かし）もありません。',
  },
  {
    q: '作った QR コードに有効期限はありますか？',
    a: 'ありません。Qrin の QR コードは URL や文字をそのまま埋め込む「静的 QR コード」なので、中継サーバーを通らず、サービスが終了しても読み取れなくなることはありません。そのかわり、印刷後に中身を差し替えることはできません。',
  },
  {
    q: 'デザインを変えた QR コードは、ちゃんと読み取れますか？',
    a: '作成するたびに、出来上がった画像を別の読み取りプログラムで自動的にデコードし、元の内容と一致するかを確かめています。読み取れないデザインや、色のコントラストが低いデザインには警告を表示します。印刷前には、実際にスマホのカメラでも確認してください。',
  },
  {
    q: 'どんな形式で保存できますか？',
    a: 'PNG（256〜4096 px、または印刷サイズと解像度を指定）、拡大しても荒れない SVG、A4 に並べた PDF で保存できます。画像をクリップボードにコピーして、Word・PowerPoint・Canva などに直接貼り付けることもできます。',
  },
  {
    q: 'スマホでも使えますか？',
    a: '使えます。iPhone・Android のブラウザで開くだけで、パソコンと同じように作成・保存できます。読み取りでは、スマホのカメラやスクリーンショットの画像から QR コードを読み取れます。',
  },
];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  title: 'QR コード作成・読み取り（無料・登録不要）｜Qrin（きゅーりん）ロゴ入り・Wi-Fi・名刺にも',
  description:
    'URL・Wi-Fi・名刺（連絡先）・LINE・地図・予定の QR コードを無料で作成。色やドットの形、中央のロゴ、枠と「スマホで読み取ってください」のラベルも自由に。PNG・SVG・PDF で保存、CSV から一括作成、画像やカメラからの読み取りにも対応。入力内容は外部に送信しません。',
  h1: 'QR コードを作る・読み取る',
  lead: 'URL・Wi-Fi・名刺・LINE の QR コードを、入力しながらすぐ作成。ロゴ入りや色のデザインも、読み取れるかを自動で確認します。画像やカメラからの読み取りもこのページで。すべてブラウザの中で処理し、外部には送信しません。',
  sections: [
    {
      h: 'Qrin でできること',
      body: [
        'URL、テキスト、Wi-Fi（SSID・暗号化方式・パスワード）、連絡先（vCard。日本語の氏名・ふりがな・会社名・住所）、メール、電話、SMS、地図（住所や緯度経度）、カレンダーの予定、LINE・Instagram・X などの SNS の QR コードを作れます。入力するとすぐプレビューに反映されます。',
        'デザインは、前景・背景の色、ドットの形（四角・角丸・丸・ひし形・線）、角の形、中央のロゴ画像やアイコン、余白、枠と下のラベル文字まで変えられます。ロゴを入れると誤り訂正レベルを自動で上げ、作るたびに読み取れるかを自動で確認します。',
        '保存は PNG・SVG・PDF（A4 に複数枚を並べて印刷）・クリップボードへのコピーに対応。CSV から何百枚もまとめて作って ZIP や PDF にすることもできます。画像ファイルや貼り付け、カメラから QR コードを読み取って、中身に合わせて「URL を安全確認してから開く」「Wi-Fi のパスワードをコピー」「連絡先を保存」もできます。',
      ],
    },
  ],
  steps: ['作りたい種類（URL・Wi-Fi・連絡先など）を選ぶ', '内容を入力する（プレビューがすぐ変わります）', '色・形・ロゴ・ラベルを好みで変える', '「読み取り OK」を確認して PNG・SVG・PDF で保存、またはコピー'],
  faq: COMMON_FAQ,
  priority: '1.0',
  init: { mode: 'create' },
};

export const LANDINGS: Page[] = [
  {
    id: 'url',
    path: 'url/',
    name: 'URL の QR コード作成',
    title: 'URL の QR コード作成（無料）｜ホームページやフォームのリンクを QR に｜Qrin',
    description:
      'ホームページ・予約フォーム・アンケート・Google マップなどの URL を貼り付けるだけで QR コードを作成。https の自動補完、読み取りチェック、PNG・SVG・PDF 保存に対応。期限切れのない静的 QR で、登録不要・無料です。',
    h1: 'URL の QR コードを作成',
    lead: 'URL を貼り付けるだけ。チラシや名刺、店頭 POP に載せる QR コードがすぐ作れます。期限切れのない静的 QR コードです。',
    sections: [
      {
        h: 'URL の QR コードを作るときのポイント',
        body: [
          'URL は短いほど QR コードのマス目が粗くなり、小さく印刷しても読み取りやすくなります。末尾の「?utm_source=…」などの不要なパラメータは消しておくと、QR コードがひと回り小さくなります。',
          '「https://」を省いて入力した場合は自動で補います。http:// のままのページは、読み取ったスマホで「安全ではない」と表示されることがあるため、できれば https:// の URL を使ってください。',
          'Google フォームや予約サイトのように URL が長い場合でも、そのまま入れられます。プレビューの下に表示されるバージョン（マス目の細かさ）が大きいときは、印刷サイズを少し大きめにしてください。',
        ],
      },
    ],
    steps: ['URL を貼り付ける', 'プレビューで「読み取り OK」を確認する', '必要なら色やロゴ、「スマホで読み取ってください」などのラベルを付ける', 'PNG・SVG・PDF で保存する'],
    faq: [
      { q: '短縮 URL を使ったほうがいいですか？', a: '短縮 URL は QR コードを小さくできますが、短縮サービスが終了すると読み取れなくなり、行き先が見えないため警戒されることもあります。長すぎない URL なら、そのまま入れるのがおすすめです。' },
      { q: '印刷した後で、飛び先の URL を変えられますか？', a: '変えられません。Qrin の QR コードは URL をそのまま埋め込む方式です。後から変えたい場合は、自分のサイトに転送用のページを作り、その URL を QR コードにしてください。' },
      { q: 'どのくらいの大きさで印刷すればいいですか？', a: '目安は「読み取る距離の 10 分の 1 以上」です。手に取るチラシや名刺なら 2〜3 cm、壁のポスターなら 5〜10 cm 以上にしてください。「印刷サイズ」で cm と解像度を指定して保存できます。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
    init: { mode: 'create', kind: 'url' },
  },
  {
    id: 'wifi',
    path: 'wifi/',
    name: 'Wi-Fi の QR コード作成',
    title: 'Wi-Fi の QR コード作成（無料）｜読み取るだけで接続・店舗やゲスト用に｜Qrin',
    description:
      'SSID とパスワードを入れるだけで、スマホのカメラで読み取ると Wi-Fi に接続できる QR コードを作成。WPA/WPA2/WPA3・WEP・パスワードなし、ステルス SSID、記号のエスケープに対応。パスワードは外部に送信しません。',
    h1: 'Wi-Fi の QR コードを作成',
    lead: 'お店・オフィス・民泊・自宅のゲスト用に。読み取るだけで Wi-Fi につながる QR コードを作れます。パスワードは端末の外に出ません。',
    sections: [
      {
        h: 'Wi-Fi の QR コードの仕組み',
        body: [
          'Wi-Fi の QR コードには「WIFI:T:WPA;S:ネットワーク名;P:パスワード;;」という決まった形式で接続情報が入っています。iPhone（iOS 11 以降）の標準カメラや、Android のカメラ・Google レンズで読み取ると「ネットワークに接続」のボタンが表示されます。',
          'SSID やパスワードに「; , : \\ "」などの記号が含まれていても、Qrin が自動でエスケープ（前に \\ を付ける処理）をするので、そのまま入力してください。',
          '暗号化方式はルーターの設定や本体のラベルで確認できます。WPA・WPA2・WPA3 はどれも「WPA/WPA2/WPA3」を選びます。',
        ],
      },
      {
        h: '店舗やイベントで掲示するときは',
        body: [
          '「Wi-Fi はこちら」などのラベルを付け、ネットワーク名も文字で併記しておくと、QR コードを読み取れない端末でも手入力できます。お客様用のネットワークは、業務用と分けた「ゲストネットワーク」にしておくと安全です。',
        ],
      },
    ],
    steps: ['ネットワーク名（SSID）を入力する', '暗号化方式を選び、パスワードを入力する', 'ラベル（例:「Wi-Fi はこちら」）や枠を付ける', '印刷用の PDF・PNG で保存して掲示する'],
    faq: [
      { q: 'iPhone でも読み取るだけで接続できますか？', a: 'できます。iOS 11 以降の標準カメラで読み取ると「ネットワーク “〇〇” に接続」と表示され、タップすると接続します。Android は機種によってカメラアプリまたは Google レンズで読み取ります。' },
      { q: 'パスワードを入力して大丈夫ですか？', a: 'QR コードはブラウザの中だけで作っているので、パスワードがインターネットに送られることはありません。ただし、印刷した QR コードを読み取れば誰でもパスワードがわかるため、掲示するのはお客様に使ってもらってよいネットワークにしてください。' },
      { q: 'つながらないときは何を確認すればいいですか？', a: 'SSID とパスワードの大文字・小文字、暗号化方式（WPA と WEP の違い）を確認してください。ステルス（SSID を隠している）ネットワークの場合は「非表示のネットワーク」にチェックを入れます。5GHz 専用のネットワークは古い端末からは見えないことがあります。' },
      { q: 'パスワードなしの Wi-Fi でも作れますか？', a: '作れます。暗号化方式で「なし（パスワードなし）」を選ぶと、パスワード欄は使われません。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
    init: { mode: 'create', kind: 'wifi' },
  },
  {
    id: 'meishi',
    path: 'meishi/',
    name: '名刺の QR コード（連絡先）',
    title: '名刺用 QR コード作成（vCard）｜読み取ると連絡先に登録・ふりがな対応｜Qrin',
    description:
      '氏名・ふりがな・会社名・部署・役職・電話・メール・住所・URL を入れて、読み取るとスマホの連絡先に登録できる名刺用 QR コード（vCard / MECARD）を作成。日本語の氏名やふりがなもそのまま。印刷用 PNG・SVG で保存できます。',
    h1: '名刺用の QR コード（連絡先）を作成',
    lead: '読み取るとそのまま連絡先に登録できる QR コードを、名刺やプロフィールに。日本語の氏名・ふりがなに対応しています。',
    sections: [
      {
        h: 'vCard と MECARD の違い',
        body: [
          'vCard は連絡先の標準的な形式で、iPhone・Android のどちらでも、会社名・部署・役職・ふりがな・住所まで細かく登録できます。迷ったら vCard を選んでください。',
          'MECARD は日本の携帯電話で広く使われてきた短い形式で、同じ内容でも QR コードが小さくなります。名刺の余白が少ないときに向いています（項目は氏名・ふりがな・電話・メール・住所・URL・メモ）。',
          'ふりがなは iPhone の連絡先の「よみがな」に入るため、五十音順の並びが正しくなります。',
        ],
      },
      {
        h: '名刺に載せるときのコツ',
        body: [
          '入れる項目が多いほど QR コードは細かくなります。名刺では 1.5〜2.5 cm 程度に印刷することが多いので、必要な項目にしぼるか、MECARD を使うと読み取りやすくなります。SVG で保存すると、デザインソフトや印刷所の入稿データでも荒れません。',
        ],
      },
    ],
    steps: ['氏名・ふりがなを入力する', '会社名・電話・メールなど、載せたい項目だけ入力する', '形式（vCard か MECARD）を選ぶ', 'SVG または印刷用 PNG で保存して名刺のデータに配置する'],
    faq: [
      { q: '読み取った相手のスマホでは、どう表示されますか？', a: 'iPhone の標準カメラや Android のカメラで読み取ると「連絡先に追加」の表示が出て、タップすると氏名・会社・電話番号などが入った状態で新しい連絡先の画面が開きます。' },
      { q: '日本語の名前が文字化けしませんか？', a: 'UTF-8 で入れているため、最近の iPhone・Android では文字化けしません。古い一部の読み取りアプリで化ける場合は、MECARD 形式も試してください。' },
      { q: '名刺に載せる QR コードの大きさはどのくらいが目安ですか？', a: '1.5〜2.5 cm が目安です。入れる項目が多いとマス目が細かくなるので、小さく載せたい場合は項目を減らすか MECARD を選んでください。保存前のプレビューにマス目の数（バージョン）が表示されます。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
    init: { mode: 'create', kind: 'vcard' },
  },
  {
    id: 'line',
    path: 'line/',
    name: 'LINE の QR コード作成',
    title: 'LINE 友だち追加の QR コード作成｜公式アカウント・ID・招待 URL から｜Qrin',
    description:
      'LINE 公式アカウントの ID（@から始まる）や個人の LINE ID、招待 URL から、読み取ると友だち追加の画面が開く QR コードを作成。色・ロゴ・「LINE で友だち追加」のラベルも付けられます。店舗のチラシや POP に。',
    h1: 'LINE の友だち追加 QR コードを作成',
    lead: 'LINE 公式アカウントの ID や招待 URL から、読み取るとすぐ友だち追加できる QR コードを作れます。デザインやラベルも自由に。',
    sections: [
      {
        h: 'どの方法で作ればいい？',
        body: [
          'お店や会社の LINE 公式アカウントは、「@」から始まるベーシック ID（またはプレミアム ID）を入れると、「https://line.me/R/ti/p/@ID」の友だち追加リンクの QR コードになります。',
          '個人のアカウントは、相手が LINE の設定で「ID による友だち追加を許可」にしている場合だけ、LINE ID で友だち追加できます。確実なのは、LINE アプリの「友だち追加 → 招待 → URL をコピー」で取得した招待 URL を貼り付ける方法です。',
          'LINE アプリが表示する QR コードと同じ行き先の QR コードを、自分の好きな色やラベル付きで作り直せるので、チラシや POP のデザインになじませられます。',
        ],
      },
    ],
    steps: ['種類（公式アカウント・個人の ID・招待 URL）を選ぶ', 'ID または URL を入力する', '「LINE で友だち追加」などのラベルや枠を付ける', 'PNG・PDF で保存してチラシや POP に使う'],
    faq: [
      { q: 'LINE のロゴを QR コードの中に入れられますか？', a: 'LINE のロゴは LINE ヤフー株式会社の商標で、利用にはガイドラインがあるため Qrin には内蔵していません。ロゴ画像の利用が認められている場合は、「ロゴ」から画像を読み込んで入れられます。内蔵の吹き出しアイコンも使えます。' },
      { q: '公式アカウントの ID はどこで確認できますか？', a: 'LINE Official Account Manager の「ホーム」や「設定」に表示される「@」から始まる ID です。@ を付けても付けなくても入力できます。' },
      { q: '読み取ったのに友だち追加の画面が出ません。', a: '個人の LINE ID の場合、相手が「ID による友だち追加を許可」をオフにしていると追加できません。その場合は LINE アプリの招待 URL を使ってください。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { mode: 'create', kind: 'sns', sns: 'line-official' },
  },
  {
    id: 'sns',
    path: 'sns/',
    name: 'SNS の QR コード作成',
    title: 'SNS の QR コード作成｜Instagram・X・TikTok・YouTube のプロフィールへ｜Qrin',
    description:
      'Instagram・X（旧Twitter）・TikTok・YouTube・Facebook・Threads のユーザー名を入れるだけで、プロフィールが開く QR コードを作成。名刺・ショップカード・イベントの掲示に。色やラベルも自由に変えられます。',
    h1: 'SNS のプロフィール QR コードを作成',
    lead: 'ユーザー名を入れるだけで、Instagram・X・TikTok・YouTube などのプロフィールが開く QR コードに。URL を調べる手間はいりません。',
    sections: [
      {
        h: 'ユーザー名から URL を自動で作ります',
        body: [
          '「@」付きでも無しでも入力できます。Instagram なら「https://www.instagram.com/ユーザー名/」、X なら「https://x.com/ユーザー名」、YouTube なら「https://www.youtube.com/@ハンドル」のように、各サービスのプロフィール URL に変換して QR コードにします。',
          'プロフィール以外（特定の投稿や動画など）に飛ばしたいときは、その URL をそのまま貼り付けてください。',
        ],
      },
    ],
    steps: ['SNS の種類を選ぶ', 'ユーザー名（@ID）を入力する', 'ラベル（例:「フォローしてね」）や色を付ける', 'PNG・SVG で保存する'],
    faq: [
      { q: 'Instagram のネームタグ（QR）と何が違いますか？', a: '行き先は同じプロフィールですが、Qrin では色・形・ラベルを自由に変えられ、PNG・SVG・PDF で印刷用に保存できます。複数の SNS の QR コードを並べて作ることもできます。' },
      { q: 'ユーザー名を変えたらどうなりますか？', a: 'QR コードには古いユーザー名の URL が入っているため、変更後は開けなくなります。ユーザー名を変えたら QR コードも作り直してください。' },
      PRIVACY_FAQ,
    ],
    priority: '0.7',
    init: { mode: 'create', kind: 'sns', sns: 'instagram' },
  },
  {
    id: 'yomitori',
    path: 'yomitori/',
    name: 'QR コードの読み取り',
    title: 'QR コード読み取り（画像・スクショ・カメラ）｜パソコンでも無料｜Qrin',
    description:
      'スクリーンショットや写真の画像ファイル、貼り付けた画像、パソコンやスマホのカメラから QR コードを読み取り。URL は開く前に安全確認、Wi-Fi はパスワード表示とコピー、連絡先は .vcf で保存。画像は外部に送信しません。',
    h1: 'QR コードを画像・カメラから読み取る',
    lead: 'スクショや写真の QR コードを、パソコンでもスマホでも読み取れます。URL は開く前に行き先をチェック。画像は端末の外に出ません。',
    sections: [
      {
        h: '読み取り方は 3 通り',
        body: [
          '画像ファイル: 「画像を選ぶ」から選ぶか、この画面にドラッグ＆ドロップします（PNG・JPEG・WebP・GIF など）。複数の画像をまとめて読み取れます。',
          '貼り付け: スクリーンショットをコピーして、このページで Ctrl+V（Mac は ⌘+V）を押すか「貼り付けて読み取る」を押します。',
          'カメラ: 「カメラで読み取る」を押してカメラの使用を許可し、QR コードを枠の中に映します。カメラの映像はどこにも送信・保存されません。',
        ],
      },
      {
        h: '読み取った後の安全確認',
        body: [
          'URL は、開く前にドメインを強調して表示し、http（暗号化なし）・IP アドレス・短縮 URL・よく似た文字の国際化ドメイン・「@」を使った偽装などを警告します。QR コードを悪用した詐欺（クイッシング）対策に役立ちます。',
          'Wi-Fi はネットワーク名とパスワードを表示してコピーでき、連絡先は .vcf ファイル、予定は .ics ファイルで保存できます。',
        ],
      },
    ],
    steps: ['画像を選ぶ・ドラッグする・貼り付ける、またはカメラを起動する', '読み取った内容と種類を確認する', 'URL は安全確認を見てから開く', 'Wi-Fi のパスワードや連絡先はコピー・保存する'],
    faq: [
      { q: 'パソコンで、画面に表示された QR コードを読み取るには？', a: 'Windows は「Windows キー + Shift + S」、Mac は「⌘ + Shift + 4」で QR コードの部分を切り取ってコピーし、このページで Ctrl+V（⌘+V）を押すと読み取れます。' },
      { q: '読み取れないときはどうすればいいですか？', a: 'QR コードが画像の中で小さすぎる、ぼやけている、一部が欠けている場合は読み取れません。QR コードの部分を大きめに切り取った画像や、明るい場所でピントを合わせて撮った写真で試してください。' },
      { q: '読み取った画像はどこかに保存されますか？', a: '保存も送信もされません。画像の読み取りはブラウザの中で行い、ページを閉じると消えます。' },
      { q: '1 枚の画像に複数の QR コードがあるときは？', a: '1 回の読み取りで 1 つの QR コードを読み取ります。複数ある場合は、それぞれを切り取った画像にしてください。' },
    ],
    priority: '0.9',
    init: { mode: 'read' },
  },
  {
    id: 'logo',
    path: 'logo-iri/',
    name: 'ロゴ入り QR コード作成',
    title: 'ロゴ入り QR コード作成（無料）｜中央に画像・色・ドットの形も｜Qrin',
    description:
      'QR コードの中央にお店や会社のロゴ画像を入れて作成。誤り訂正レベルを自動で上げ、生成直後に読み取れるかを自動チェック。色、丸いドット、角の形、枠とラベルも変えられます。ロゴ画像は外部に送信しません。',
    h1: 'ロゴ入りの QR コードを作成',
    lead: 'お店や会社のロゴを真ん中に。誤り訂正レベルを自動で上げ、読み取れるかを毎回チェックするので、安心してデザインできます。',
    sections: [
      {
        h: 'ロゴを入れても読み取れる理由',
        body: [
          'QR コードには、一部が汚れたり隠れたりしても元の内容を復元できる「誤り訂正」の仕組みがあります。訂正できる割合はレベル L（約 7%）・M（約 15%）・Q（約 25%）・H（約 30%）の 4 段階です。',
          'Qrin はロゴの大きさに合わせて誤り訂正レベルを自動で Q や H に上げ、ロゴの下のドットを消して見やすくします。さらに、出来上がった画像を自動で読み取って確認し、読み取れないときは警告を表示します。',
        ],
      },
      {
        h: 'ロゴ画像のコツ',
        body: [
          '背景が透明な PNG や、正方形に近い画像がきれいに収まります。ロゴの大きさは QR コードの幅の 20〜25% くらいがおすすめです。内蔵のアイコン（Wi-Fi・電話・地図・メニューなど）も使えます。',
        ],
      },
    ],
    steps: ['URL などの内容を入力する', '「ロゴ」で画像を選ぶか、内蔵のアイコンを選ぶ', 'ロゴの大きさ・色・ドットの形を整える', '「読み取り OK」を確認して保存する'],
    faq: [
      { q: 'ロゴを大きくしすぎるとどうなりますか？', a: '誤り訂正で補える量を超えると読み取れなくなります。Qrin はロゴの大きさの上限を QR コードの幅の 32% にし、読み取れないときは警告を出します。' },
      { q: 'ロゴ画像はサーバーにアップロードされますか？', a: 'されません。選んだ画像はブラウザの中で読み込んで QR コードに重ねるだけで、どこにも送信されません。' },
      { q: 'カラーの QR コードでも読み取れますか？', a: '前景（ドット）が濃く、背景が明るい組み合わせなら読み取れます。コントラストが低い色を選ぶと警告が表示されます。白黒を反転させたデザインは読み取れないアプリがあるので避けてください。' },
      { q: 'SVG で保存するとロゴも入りますか？', a: '入ります。ロゴ画像は SVG の中に埋め込まれるので、1 つのファイルで完結します。' },
    ],
    priority: '0.8',
    init: { mode: 'create', kind: 'url', open: 'logo' },
  },
  {
    id: 'ikkatsu',
    path: 'ikkatsu/',
    name: 'QR コードの一括作成',
    title: 'QR コード一括作成（CSV から最大 500 件）｜ZIP・PDF でまとめて保存｜Qrin',
    description:
      'CSV や Excel からコピーした一覧から、QR コードをまとめて作成。ラベル付きで A4 の PDF に並べたり、PNG・SVG を ZIP でダウンロードしたり。テーブル番号、商品タグ、社員証、イベントの受付に。データは外部に送信しません。',
    h1: 'QR コードを CSV から一括作成',
    lead: '一覧を貼り付けるだけで、何百枚もの QR コードをまとめて作成。ラベル付きの PDF や、ファイル名をそろえた ZIP で保存できます。',
    sections: [
      {
        h: 'CSV の書き方',
        body: [
          '1 列目に QR コードに入れる内容（URL・文字など）、2 列目に下に印字するラベル、3 列目に保存するファイル名を書きます。2 列目・3 列目は省略できます。1 行目が「内容,ラベル,ファイル名」のような見出しなら自動で読み飛ばします。',
          'Excel やスプレッドシートの範囲をコピーして、そのまま貼り付けることもできます（タブ区切りを自動で判定）。「,」を含む内容は "…" で囲んでください。',
          '色・ドットの形・ロゴ・枠などのデザインは「作る」で設定したものが全件に使われます。作った後、すべての QR コードが読み取れるかを自動で確認します。',
        ],
      },
    ],
    steps: ['「作る」でデザインを決める（任意）', 'CSV ファイルを選ぶか、一覧を貼り付ける', 'プレビューと読み取りチェックの結果を確認する', 'ZIP（PNG・SVG）または A4 の PDF で保存する'],
    faq: [
      { q: '何件まで作れますか？', a: '1 回に 500 件までです。それより多い場合は CSV を分けてください。処理はすべてお使いの端末で行うため、件数が多いと少し時間がかかります。' },
      { q: 'Excel のファイル（.xlsx）は読み込めますか？', a: '.xlsx は直接読み込めません。Excel で「CSV UTF-8」形式で保存するか、セルの範囲をコピーして貼り付けてください。' },
      { q: 'ファイル名を指定しないとどうなりますか？', a: 'ラベルがあればラベル、なければ「qr-001」のような連番になります。同じ名前が重なった場合は番号を付けて区別します。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { mode: 'batch' },
  },
  {
    id: 'insatsu',
    path: 'insatsu/',
    name: '印刷用 QR コード作成',
    title: '印刷用 QR コード作成｜cm と解像度を指定・A4 PDF に複数枚並べる｜Qrin',
    description:
      'チラシ・ポスター・名刺・シール用に、印刷サイズ（cm）と解像度（300〜600 dpi）を指定して高解像度 PNG を作成。拡大しても荒れない SVG、A4 に 1〜40 枚並べた切り取り線つき PDF も。読み取りやすいサイズの目安も紹介します。',
    h1: '印刷用の QR コードを作成',
    lead: '印刷するサイズと解像度を指定して保存。A4 に何枚も並べた PDF もすぐ作れます。印刷所に入稿するなら SVG もどうぞ。',
    sections: [
      {
        h: '印刷サイズの目安',
        body: [
          'QR コードの一辺は「読み取る距離の 10 分の 1」が目安です。名刺やチラシ（20〜30 cm で読む）なら 2〜3 cm、店頭の POP（50 cm）なら 5 cm、壁のポスター（1〜2 m）なら 10〜20 cm を目安にしてください。最小でも 1.5 cm 程度は確保しましょう。',
          'QR コードの周りには、ドット 4 つ分以上の余白（クワイエットゾーン）が必要です。余白を削ると周りの模様と区別できず読み取れなくなります。',
        ],
      },
      {
        h: '保存形式の選び方',
        body: [
          '家庭やオフィスのプリンターでは「PDF（A4）」が手軽です。1 ページに 1〜40 枚並べられ、切り取り線も付けられます。Word や PowerPoint に貼るなら「印刷サイズ」で cm と解像度を指定した PNG、印刷所への入稿やデザインソフトには拡大しても荒れない SVG がおすすめです。',
        ],
      },
    ],
    steps: ['内容を入力してデザインを決める', '「保存」で印刷サイズ（cm）と解像度を指定して PNG を保存する', 'または PDF の並べ方（1〜40 枚）を選んで A4 の PDF を保存する', '印刷したら、スマホで読み取れるか確認する'],
    faq: [
      { q: '解像度（dpi）はいくつにすればいいですか？', a: '一般的な印刷は 300〜350 dpi、細かいドットをくっきり出したいときは 600 dpi がおすすめです。保存する PNG には解像度の情報も書き込むので、Word などに貼ると指定した大きさで配置されます。' },
      { q: 'シールやラベル用紙に印刷できますか？', a: 'PDF の並べ方で、1 ページあたりの枚数（最大 40 枚）を選べます。お使いのラベル用紙とサイズが合わない場合は、PNG を保存してラベル作成ソフトに配置してください。' },
      { q: '色付きの QR コードを印刷しても大丈夫ですか？', a: '濃い色のドットと明るい背景なら大丈夫です。薄い色や、インクがにじみやすい紙では読み取りにくくなるので、印刷後に必ずスマホで確認してください。' },
      PRIVACY_FAQ,
    ],
    priority: '0.8',
    init: { mode: 'create', kind: 'url', open: 'export' },
  },
  {
    id: 'event',
    path: 'event/',
    name: 'イベント・予定の QR コード',
    title: 'イベント・予定の QR コード作成｜読み取るとカレンダーに登録｜Qrin',
    description:
      'イベント名・日時・場所・説明を入れて、読み取るとスマホのカレンダーに予定を追加できる QR コードを作成。終日の予定にも対応。セミナー・説明会・展示会の案内や、受付の URL・Wi-Fi の掲示にも使えます。',
    h1: 'イベント・予定の QR コードを作成',
    lead: '読み取るとカレンダーに予定が入る QR コード。セミナーや説明会の案内状、ポスターに載せて、参加者の「うっかり忘れ」を防げます。',
    sections: [
      {
        h: '予定の QR コードの使いどころ',
        body: [
          'イベントの日時・会場・説明を iCalendar（VEVENT）形式で QR コードに入れます。Android のカメラや多くの読み取りアプリで「カレンダーに追加」が表示されます。iPhone の標準カメラは予定の QR コードに対応していないことがあるため、案内には申込ページや詳細ページの URL の QR コードも並べておくと親切です。',
          'イベント会場では、ほかにも「会場の Wi-Fi」「アンケートフォーム」「資料のダウンロード」「主催者の SNS」などの QR コードがよく使われます。Qrin ならどれも同じデザインでそろえて作れます。',
        ],
      },
    ],
    steps: ['イベント名・開始日時・終了日時を入力する', '場所や説明を入力する（任意）', 'ラベルや枠を付けて保存する', '案内状・ポスター・受付に掲示する'],
    faq: [
      { q: 'iPhone で読み取るとカレンダーに追加されますか？', a: 'iPhone の標準カメラは予定の QR コードを「テキスト」として表示することがあります。確実に登録してもらうには、イベントページの URL や .ics ファイルの URL の QR コードを併記してください。Qrin の「読み取り」では予定の QR コードから .ics ファイルを保存できます。' },
      { q: '時刻のタイムゾーンはどうなりますか？', a: '入力した日時を、読み取った端末の現地時刻として扱う形式で入れます。国内のイベントならそのままで問題ありません。' },
      { q: '受付やアンケート用の QR コードも作れますか？', a: '作れます。Google フォームなどの URL を「URL」で QR コードにしてください。複数の QR コードを同じデザインで作るなら、「テンプレート」にデザインを保存すると便利です。' },
      PRIVACY_FAQ,
    ],
    priority: '0.7',
    init: { mode: 'create', kind: 'event' },
  },
  {
    id: 'chizu',
    path: 'chizu/',
    name: '地図・場所の QR コード',
    title: '地図の QR コード作成｜住所・緯度経度から Google マップを開く｜Qrin',
    description:
      'お店の住所や緯度経度から、読み取ると Google マップなどの地図アプリで場所が開く QR コードを作成。iPhone・Android の両方で開ける形式を選べます。案内状・チラシ・ショップカードのアクセス案内に。',
    h1: '地図・場所の QR コードを作成',
    lead: '住所や緯度経度を入れるだけで、読み取ると地図アプリで場所が開く QR コードに。チラシや案内状のアクセス案内に便利です。',
    sections: [
      {
        h: '形式の選び方',
        body: [
          '「Google マップのリンク」は、iPhone でも Android でもブラウザまたは Google マップアプリで開けるので、迷ったらこちらを選んでください。「geo: 形式」は Android の地図アプリで直接開けますが、iPhone では開けないことがあります。',
          '住所で作ると地図アプリの検索結果が開き、緯度経度で作るとその地点にピンが立ちます。Google マップで地点を長押しすると表示される「35.68123, 139.76712」のような数字を、そのまま貼り付けられます。',
        ],
      },
    ],
    steps: ['住所または緯度経度を入力する', '形式（Google マップのリンク / geo:）を選ぶ', 'ピンのアイコンやラベルを付ける', '保存してチラシや案内状に載せる'],
    faq: [
      { q: 'Google マップの「共有」の URL を使ってもいいですか？', a: '使えます。Google マップの「共有 → リンクをコピー」で取得した URL を、「URL」の種類で QR コードにしてください。' },
      { q: '住所を入れても位置がずれます。', a: '建物名や番地の書き方で検索結果がずれることがあります。正確な位置にしたいときは、地図アプリで地点を長押しして緯度経度をコピーし、「緯度経度」で作ってください。' },
      PRIVACY_FAQ,
    ],
    priority: '0.7',
    init: { mode: 'create', kind: 'geo' },
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した内容や画像は外部に送信されず、端末のブラウザ内でのみ処理されます。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} QR コードの作成と読み取り">`,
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
        featureList: ['URL・Wi-Fi・連絡先・SNS・地図・予定の QR コード作成', 'ロゴ入り・色・ドットの形のデザイン', 'PNG・SVG・PDF 保存', 'CSV からの一括作成', '画像・カメラからの読み取り'],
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
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'QR コード作成・読み取り（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力内容や画像は外部に送信しません</h2>
  <p>QR コードの作成・デザイン・読み取り・一括作成は、すべてお使いのブラウザの中で処理しています。入力した URL・Wi-Fi のパスワード・連絡先、読み込んだロゴや画像、カメラの映像が運営者のサーバーや第三者に送られることはありません。作成履歴とテンプレートは、お使いの端末のブラウザ（localStorage）にだけ保存されます。</p>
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
  <p class="tm">${TRADEMARK_NOTE}</p>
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
