/** カテゴリ。path はハブ内のページ（/tools/<path>）。表示順はこの配列の順 */
export type CategoryId = 'bunsho' | 'keisan' | 'gazou-pdf' | 'okane' | 'shigoto' | 'kurashi' | 'desktop';

export type Category = {
  id: CategoryId;
  path: string;
  name: string;
  /** 一覧やカードに出す短い説明 */
  short: string;
  /** カテゴリページの title */
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 検索用の言いかえ */
  keywords: string[];
};

export const CATEGORIES: Category[] = [
  {
    id: 'bunsho',
    path: 'bunsho/',
    name: '文章',
    short: '文字数・文章チェック・多言語の掲示',
    title: '文章の無料ツール｜文字数カウント・文章チェック・原稿用紙換算｜Dougubako',
    description:
      '文字数カウント（X・ES・レポート・Instagram）、ら抜き言葉や重複表現の文章チェック、原稿用紙の枚数換算、多言語の貼り紙づくりなど、文章まわりの無料ツールをまとめました。登録不要・ブラウザだけで使えます。',
    h1: '文章のツール',
    lead: '文字数を数える、文章を見直す、外国語の掲示を作る。書く仕事と提出の前に使うツールです。',
    keywords: ['文章', 'ぶんしょう', '文字', 'テキスト', '作文', 'ライティング'],
  },
  {
    id: 'keisan',
    path: 'keisan/',
    name: '計算',
    short: '日付・日数・年齢・％・時間',
    title: '計算の無料ツール｜日数・営業日・年齢・和暦・パーセント計算｜Dougubako',
    description:
      '日数計算・何日後・営業日・期限の計算、年齢・学年・和暦⇔西暦の変換、時間計算、パーセントや単価比較など、毎日の「計算」をまとめた無料ツール集。入力しながら結果が出ます。',
    h1: '計算のツール',
    lead: '日付・年齢・時間・割合。電卓だとまちがえやすい計算を、ルールどおりに計算します。',
    keywords: ['計算', 'けいさん', '電卓', '計算機', 'カリキュレーター'],
  },
  {
    id: 'gazou-pdf',
    path: 'gazou-pdf/',
    name: '画像と PDF',
    short: '画像の圧縮・変換・QR コード・PDF',
    title: '画像と PDF の無料ツール｜画像圧縮・HEIC 変換・QR コード作成｜Dougubako',
    description:
      '画像の圧縮・リサイズ・JPG/PNG/WebP/HEIC 変換、EXIF（位置情報）の削除、QR コードの作成と読み取り、スクリーンショットの整理など、画像と PDF の無料ツールをまとめました。ファイルは外部に送信しません。',
    h1: '画像と PDF のツール',
    lead: '画像を軽くする・形式を変える・QR コードを作る。ファイルはブラウザの中だけで処理します。',
    keywords: ['画像', 'がぞう', '写真', 'PDF', 'ピーディーエフ', 'ファイル', 'イメージ'],
  },
  {
    id: 'okane',
    path: 'okane/',
    name: 'お金',
    short: '消費税・手取り・ローン・精算',
    title: 'お金の無料計算ツール｜消費税・手取り・ローン・割り勘・立替精算｜Dougubako',
    description:
      '消費税（税込・税抜・インボイス）、割引、給与の手取り、ローン返済・繰上げ返済、積立・複利、割り勘・立替精算、源泉徴収など、お金の計算ツールをまとめました。登録不要で無料です。',
    h1: 'お金のツール',
    lead: '税込・税抜から手取り、ローン、立て替えの精算まで。お金の「いくら？」をすぐ出します。',
    keywords: ['お金', 'おかね', '金額', '家計', 'マネー', '税金', '節約'],
  },
  {
    id: 'shigoto',
    path: 'shigoto/',
    name: '仕事の書類',
    short: '請求書・見積書・掲示物・QR',
    title: '仕事の書類を無料で作成｜請求書・見積書・領収書・掲示物｜Dougubako',
    description:
      '請求書（インボイス対応）・見積書・領収書・納品書・業務委託契約書の作成、源泉徴収の計算、多言語の店頭掲示・アレルギー表示、名刺や店舗用の QR コードなど、仕事で使う書類づくりの無料ツールをまとめました。',
    h1: '仕事の書類のツール',
    lead: 'フリーランス・個人事業・小さなお店の「書類を作る」をまとめて。PDF で保存できます。',
    keywords: ['仕事', 'しごと', '書類', 'ビジネス', '事務', 'フリーランス', '個人事業主', '店舗'],
  },
  {
    id: 'kurashi',
    path: 'kurashi/',
    name: '暮らし',
    short: '年齢・祝日・割り勘・診断',
    title: '暮らしの無料ツール｜年齢早見表・祝日カレンダー・割り勘・診断｜Dougubako',
    description:
      '年齢・学年早見表、祝日カレンダー、和暦早見表、旅行や同居の立替精算、割り勘、単価比較、推し活の診断など、暮らしの中でちょっと便利な無料ツールをまとめました。',
    h1: '暮らしのツール',
    lead: '年齢や祝日を調べる、旅行の精算をする、ちょっと遊ぶ。毎日のちょっとした用事に。',
    keywords: ['暮らし', 'くらし', '生活', '日常', '家族', '旅行'],
  },
  {
    id: 'desktop',
    path: 'desktop/',
    name: 'デスクトップアプリ',
    short: 'Windows・Mac・Linux 用の無料アプリ',
    title: '無料のデスクトップアプリ｜クリップボード履歴・スクショ整理・集中タイマー｜Dougubako',
    description:
      'Windows・Mac・Linux で使える無料のデスクトップアプリ。クリップボード履歴と定型文の Hikidashi、スクリーンショットを自動で整理する Shotdana、集中タイマーと作業記録の Komado。ダウンロード方法と、初回起動時の警告の開き方も案内します。',
    h1: 'デスクトップアプリ',
    lead: 'パソコンに入れて使う無料アプリです。Windows・Mac・Linux 版をダウンロードできます。',
    keywords: ['デスクトップ', 'アプリ', 'ソフト', 'フリーソフト', 'ダウンロード', 'Windows', 'Mac', 'Linux', 'パソコン', 'PC'],
  },
];

export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!;
