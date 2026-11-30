// 価格・事前登録先・閾値など、運用で変えうる値をここに集める。

export interface Plan {
  id: 'free' | 'light' | 'standard';
  name: string;
  priceMonthly: number; // 税込・円。0 は無料
  features: string[];
}

export const PLANS: Plan[] = [
  { id: 'free', name: '無料', priceMonthly: 0, features: ['掲示物テンプレート46種（5言語）', 'メニュー作成・QRコード・印刷', 'いま使える機能すべて'] },
  {
    id: 'light',
    name: 'ライト',
    priceMonthly: 980,
    features: ['無料の内容すべて', '店舗ロゴ入りの掲示物・メニュー', 'メニューを更新しても変わらないQRコード'],
  },
  {
    id: 'standard',
    name: 'スタンダード',
    priceMonthly: 1980,
    features: ['ライトの内容すべて', '対応言語の追加', 'ネイティブ確認済みの訳文'],
  },
];

/** サービス名（<title>・OGP・manifest）。検索掲載の可否とは連動させない */
export const APP_TITLE = '多言語掲示物メーカー（試作版）';
export const APP_SHORT_NAME = '多言語掲示物';
export const APP_DESCRIPTION = '飲食店・宿・小売店向けに、多言語の貼り紙とアレルゲン表示つきメニュー（QR コード）を作る無料ツール。翻訳は定型文で、入力内容はサーバーに送られません。';

function httpsUrl(raw: string | undefined): string {
  if (!raw) return '';
  try {
    return new URL(raw).protocol === 'https:' ? raw : '';
  } catch {
    return '';
  }
}

/** 事前登録の受付フォーム（外部）。環境変数 VITE_PREREGISTER_URL。空なら「受付フォームは準備中」と表示する。 */
export const PREREGISTER_URL: string = httpsUrl(import.meta.env?.VITE_PREREGISTER_URL);

/** 共有 URL の文字数の閾値。URL_OK_MAX は自動分割の目標値を兼ねる。 */
export const URL_OK_MAX = 1200;
export const URL_WARN_MAX = 2000;

/** 全体の品数上限。QR は自動で最大 MAX_PARTS 枚に分割する。実測で現実的な料理名 80 品が 6 枚に収まる上限（PLAN-phase2 1 章、レビューで 120 → 80） */
export const MAX_ITEMS = 80;

/** 自動分割したときの QR の最大枚数 */
export const MAX_PARTS = 6;

/** この枚数に達したら「QR が上限に近い」と注意を出す */
export const PARTS_WARN_AT = 5;

/** アレルゲン品目を一次情報で確認した日 */
export const ALLERGEN_CHECKED_ON = '2026-11-30';

export const ALLERGEN_SOURCES: { label: string; url: string }[] = [
  {
    label: '消費者庁「アレルギー表示とは」（特定原材料等の表・令和8年4月時点）',
    url: 'https://www.caa.go.jp/policies/policy/food_labeling/food_sanitation/allergy/assets/food_labeling_cms204_260401_01.pdf',
  },
  {
    label: '消費者庁 事務連絡「アレルゲンを含む食品に関する表示について」（令和8年4月1日）',
    url: 'https://www.caa.go.jp/policies/policy/food_labeling/food_sanitation/allergy/assets/food_labeling_cms204_260401_03.pdf',
  },
  {
    label: '消費者庁 食物アレルギー表示に関する情報（改正履歴）',
    url: 'https://www.caa.go.jp/policies/policy/food_labeling/food_sanitation/allergy/',
  },
];
