// 掲示物テンプレート・アレルゲン・その他表示のメタデータ。
// 文言そのものは src/i18n/*.json にあり、ここでは ID・分類・アイコン・差し込み項目だけを持つ。
// 並び順は QR に埋め込むインデックスに使うため、既存項目の順序は変えず末尾に追加すること。

export type Category = 'common' | 'restaurant' | 'lodging' | 'retail';
export type SignParam = 'time' | 'minutes';

export interface SignTemplate {
  id: string;
  category: Category;
  icon: string;
  params?: SignParam[];
  /** 禁止・注意系は赤、案内系は青、決済・料金系は緑で印刷する */
  tone: 'stop' | 'info' | 'money';
}

export const CATEGORIES: Category[] = ['common', 'restaurant', 'lodging', 'retail'];

export const SIGNS: SignTemplate[] = [
  { id: 'no_photo', category: 'common', icon: '📵', tone: 'stop' },
  { id: 'no_smoking', category: 'common', icon: '🚭', tone: 'stop' },
  { id: 'smoking_area', category: 'common', icon: '🚬', tone: 'info' },
  { id: 'cash_only', category: 'common', icon: '💴', tone: 'money' },
  { id: 'cards_accepted', category: 'common', icon: '💳', tone: 'money' },
  { id: 'cashless_only', category: 'common', icon: '📱', tone: 'money' },
  { id: 'tax_included', category: 'common', icon: '🧾', tone: 'money' },
  { id: 'staff_only', category: 'common', icon: '⛔', tone: 'stop' },
  { id: 'restroom', category: 'common', icon: '🚻', tone: 'info' },
  { id: 'restroom_customers_only', category: 'common', icon: '🚻', tone: 'info' },
  { id: 'no_outside_food', category: 'common', icon: '🚫', tone: 'stop' },
  { id: 'quiet_please', category: 'common', icon: '🤫', tone: 'info' },
  { id: 'free_wifi', category: 'common', icon: '📶', tone: 'info' },
  { id: 'closed_today', category: 'common', icon: '🔒', tone: 'stop' },
  { id: 'open_hours', category: 'common', icon: '🕘', tone: 'info', params: ['time'] },
  { id: 'no_pets', category: 'common', icon: '🐕', tone: 'stop' },
  { id: 'watch_step', category: 'common', icon: '⚠️', tone: 'stop' },
  { id: 'out_of_order', category: 'common', icon: '🛠️', tone: 'stop' },
  { id: 'please_wait_here', category: 'common', icon: '🙇', tone: 'info' },
  { id: 'shoes_off', category: 'restaurant', icon: '👞', tone: 'stop' },
  { id: 'last_order', category: 'restaurant', icon: '⏰', tone: 'info', params: ['time'] },
  { id: 'ticket_machine', category: 'restaurant', icon: '🎫', tone: 'money' },
  { id: 'one_order_per_person', category: 'restaurant', icon: '🍽️', tone: 'info' },
  { id: 'seat_charge', category: 'restaurant', icon: '🥢', tone: 'money' },
  { id: 'time_limit', category: 'restaurant', icon: '⏳', tone: 'info', params: ['minutes'] },
  { id: 'reservation_only', category: 'restaurant', icon: '📅', tone: 'info' },
  { id: 'full_house', category: 'restaurant', icon: '🈵', tone: 'stop' },
  { id: 'wait_to_be_seated', category: 'restaurant', icon: '🙋', tone: 'info' },
  { id: 'self_service_water', category: 'restaurant', icon: '🚰', tone: 'info' },
  { id: 'return_tray', category: 'restaurant', icon: '🍱', tone: 'info' },
  { id: 'pay_at_register', category: 'restaurant', icon: '🧮', tone: 'money' },
  { id: 'no_tipping', category: 'restaurant', icon: '🙅', tone: 'money' },
  { id: 'allergy_ask_staff', category: 'restaurant', icon: '⚠️', tone: 'stop' },
  { id: 'checkin_time', category: 'lodging', icon: '🛎️', tone: 'info', params: ['time'] },
  { id: 'checkout_time', category: 'lodging', icon: '🧳', tone: 'info', params: ['time'] },
  { id: 'bath_wash_first', category: 'lodging', icon: '🚿', tone: 'info' },
  { id: 'bath_no_towel', category: 'lodging', icon: '♨️', tone: 'stop' },
  { id: 'bath_tattoo', category: 'lodging', icon: '♨️', tone: 'info' },
  { id: 'quiet_hours', category: 'lodging', icon: '🌙', tone: 'info', params: ['time'] },
  { id: 'slippers', category: 'lodging', icon: '🩴', tone: 'info' },
  { id: 'sort_garbage', category: 'lodging', icon: '♻️', tone: 'info' },
  { id: 'tax_free', category: 'retail', icon: '🛂', tone: 'money' },
  { id: 'no_touch', category: 'retail', icon: '✋', tone: 'stop' },
  { id: 'one_per_customer', category: 'retail', icon: '☝️', tone: 'info' },
  { id: 'no_returns', category: 'retail', icon: '↩️', tone: 'stop' },
  { id: 'bag_charge', category: 'retail', icon: '🛍️', tone: 'money' },
  { id: 'no_eating_in_store', category: 'retail', icon: '🍙', tone: 'stop' },
];

export interface Allergen {
  id: string;
  icon: string;
  /** 特定原材料（表示義務）なら true、特定原材料に準ずるもの（表示推奨）なら false */
  mandatory: boolean;
}

// 消費者庁の食品表示基準に基づく 8 品目＋推奨 20 品目（2025年4月時点の告示）。
// 制度改正があるため、公開前に最新の告示と照合すること（README 参照）。
export const ALLERGENS: Allergen[] = [
  { id: 'shrimp', icon: '🦐', mandatory: true },
  { id: 'crab', icon: '🦀', mandatory: true },
  { id: 'walnut', icon: '🌰', mandatory: true },
  { id: 'wheat', icon: '🌾', mandatory: true },
  { id: 'buckwheat', icon: '🍜', mandatory: true },
  { id: 'egg', icon: '🥚', mandatory: true },
  { id: 'milk', icon: '🥛', mandatory: true },
  { id: 'peanut', icon: '🥜', mandatory: true },
  { id: 'almond', icon: '🌰', mandatory: false },
  { id: 'abalone', icon: '🐚', mandatory: false },
  { id: 'squid', icon: '🦑', mandatory: false },
  { id: 'salmon_roe', icon: '🔴', mandatory: false },
  { id: 'orange', icon: '🍊', mandatory: false },
  { id: 'cashew', icon: '🌰', mandatory: false },
  { id: 'kiwi', icon: '🥝', mandatory: false },
  { id: 'beef', icon: '🐄', mandatory: false },
  { id: 'sesame', icon: '⚪', mandatory: false },
  { id: 'salmon', icon: '🐟', mandatory: false },
  { id: 'mackerel', icon: '🐟', mandatory: false },
  { id: 'soybean', icon: '🫘', mandatory: false },
  { id: 'chicken', icon: '🐔', mandatory: false },
  { id: 'banana', icon: '🍌', mandatory: false },
  { id: 'pork', icon: '🐖', mandatory: false },
  { id: 'macadamia', icon: '🌰', mandatory: false },
  { id: 'peach', icon: '🍑', mandatory: false },
  { id: 'yam', icon: '🍠', mandatory: false },
  { id: 'apple', icon: '🍎', mandatory: false },
  { id: 'gelatin', icon: '🍮', mandatory: false },
];

export interface Tag {
  id: string;
  icon: string;
}

export const TAGS: Tag[] = [
  { id: 'alcohol', icon: '🍶' },
  { id: 'raw', icon: '🍣' },
  { id: 'spicy', icon: '🌶️' },
];

/** 宗教・信条上の理由で特に気にされる項目。閲覧ページで強調表示する。 */
export const HIGHLIGHT_IDS = new Set(['pork', 'alcohol']);
