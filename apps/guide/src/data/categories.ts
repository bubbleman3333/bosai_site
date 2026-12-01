/** 記事のカテゴリ。id はツールの入口（Dougubako）のカテゴリと同じ。表示順はこの配列の順 */
export type CategoryId = 'bunsho' | 'keisan' | 'gazou-pdf' | 'okane' | 'shigoto' | 'kurashi' | 'desktop';

export type Category = {
  id: CategoryId;
  name: string;
  /** カテゴリページの h1 と説明 */
  h1: string;
  lead: string;
  /** OGP 画像などのアクセント色 */
  color: string;
};

export const CATEGORIES: Category[] = [
  { id: 'okane', name: 'お金', h1: 'お金の計算のやり方', lead: '消費税の端数、税込・税抜の逆算、手取り、パーセント、割り勘と立替の精算。お金の計算でつまずきやすいところを、計算例つきで説明します。', color: '#2d7a32' },
  { id: 'shigoto', name: '仕事の書類', h1: '仕事の書類と制度', lead: '請求書・見積書・領収書の書き方、インボイス、源泉徴収、フリーランス新法、店舗の多言語の掲示。個人事業主・小さな店のための実務ガイドです。', color: '#8a5a14' },
  { id: 'bunsho', name: '文章', h1: '文章と文字数', lead: '原稿用紙の使い方、X（旧Twitter）や ES の文字数、ら抜き言葉。書いて提出する前に知っておきたいルールをまとめました。', color: '#3b4fb8' },
  { id: 'keisan', name: '日付の計算', h1: '日付・年齢・和暦の計算', lead: '和暦と西暦の換算、営業日の数え方、満年齢、日数計算の「初日を含むか」。電卓だとまちがえやすい日付の計算を、ルールから説明します。', color: '#1f6fa8' },
  { id: 'gazou-pdf', name: '画像と PDF', h1: '画像・PDF・QR コード', lead: '画像の容量を小さくする、HEIC を JPG に、位置情報を消す、PDF の結合・分割・軽量化、QR コードの作り方と読み取り方。', color: '#b3365f' },
  { id: 'kurashi', name: '暮らし', h1: '暮らしのお役立ち', lead: '同棲・ルームシェアの生活費の分け方、推し活のスタイルとお金の管理など、毎日の「どうする？」に答えます。', color: '#b4471c' },
  { id: 'desktop', name: 'パソコン作業', h1: 'パソコン作業の効率化', lead: 'クリップボード履歴、ポモドーロ・テクニック、スクリーンショットの整理。毎日のパソコン作業を少し速くするやり方です。', color: '#5b4a8a' },
];

export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id);
