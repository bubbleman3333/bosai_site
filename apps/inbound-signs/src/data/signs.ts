// 掲示物テンプレートのカタログ。文言は src/i18n/*.json の signs にある。

export type SignKind = 'prohibit' | 'caution' | 'info' | 'ok';
export type VarType = 'time' | 'number' | 'text';

export type ProfileKey = 'open' | 'close' | 'lastOrder' | 'wifiSsid' | 'wifiPassword' | 'tableCharge';

export interface SignVar {
  name: string;
  type: VarType;
  label: string; // 作成画面の入力欄の見出し（日本語）
  placeholder: string;
  profileKey?: ProfileKey; // 店舗情報にこの値があれば自動で入る
}

export interface SignCategory {
  id: string;
  ja: string;
}

export interface SignTemplate {
  id: string;
  category: string;
  kind: SignKind;
  icon: string;
  vars?: SignVar[];
}

export const SIGN_CATEGORIES: SignCategory[] = [
  { id: 'manner', ja: '入店・マナー' },
  { id: 'payment', ja: '支払い' },
  { id: 'order', ja: '注文・営業' },
  { id: 'facility', ja: '設備・安全' },
  { id: 'lodging', ja: '宿・温泉' },
  { id: 'retail', ja: '小売' },
];

const time = (name: string, label: string, placeholder: string, profileKey?: ProfileKey): SignVar => ({ name, type: 'time', label, placeholder, profileKey });
const num = (name: string, label: string, placeholder: string, profileKey?: ProfileKey): SignVar => ({ name, type: 'number', label, placeholder, profileKey });
const text = (name: string, label: string, placeholder: string, profileKey?: ProfileKey): SignVar => ({ name, type: 'text', label, placeholder, profileKey });

export const SIGNS: SignTemplate[] = [
  // A. 入店・マナー
  { id: 'no-shoes', category: 'manner', kind: 'prohibit', icon: '👞' },
  { id: 'use-slippers', category: 'manner', kind: 'info', icon: '🩴' },
  { id: 'no-smoking', category: 'manner', kind: 'prohibit', icon: '🚭' },
  { id: 'smoking-area', category: 'manner', kind: 'info', icon: '🚬' },
  { id: 'no-photo', category: 'manner', kind: 'prohibit', icon: '📷' },
  { id: 'no-video', category: 'manner', kind: 'prohibit', icon: '🎥' },
  { id: 'no-outside-food', category: 'manner', kind: 'prohibit', icon: '🥤' },
  { id: 'no-pets', category: 'manner', kind: 'prohibit', icon: '🐕' },
  // B. 支払い
  { id: 'cash-only', category: 'payment', kind: 'caution', icon: '💴' },
  { id: 'cards-ok', category: 'payment', kind: 'ok', icon: '💳' },
  { id: 'emoney-ok', category: 'payment', kind: 'ok', icon: '📱' },
  { id: 'pay-at-register', category: 'payment', kind: 'info', icon: '🧾' },
  { id: 'pay-at-table', category: 'payment', kind: 'info', icon: '🍽️' },
  { id: 'no-tipping', category: 'payment', kind: 'info', icon: '🙅' },
  { id: 'tax-free-no', category: 'payment', kind: 'caution', icon: '🛂' },
  { id: 'table-charge', category: 'payment', kind: 'caution', icon: '🥢', vars: [num('amount', '金額（円・税込）', '500', 'tableCharge')] },
  // C. 注文・営業
  { id: 'last-order', category: 'order', kind: 'info', icon: '⏰', vars: [time('time', 'ラストオーダー', '21:30', 'lastOrder')] },
  {
    id: 'open-hours',
    category: 'order',
    kind: 'info',
    icon: '🕘',
    vars: [time('open', '開店', '11:00', 'open'), time('close', '閉店', '22:00', 'close')],
  },
  { id: 'closed-today', category: 'order', kind: 'caution', icon: '🔒' },
  { id: 'preparing', category: 'order', kind: 'caution', icon: '⏳' },
  { id: 'full', category: 'order', kind: 'caution', icon: '🈵' },
  { id: 'reservation-only', category: 'order', kind: 'caution', icon: '📅' },
  { id: 'one-order-each', category: 'order', kind: 'caution', icon: '☝️' },
  { id: 'ticket-first', category: 'order', kind: 'info', icon: '🎫' },
  { id: 'queue-here', category: 'order', kind: 'info', icon: '🚶' },
  { id: 'write-name', category: 'order', kind: 'info', icon: '✍️' },
  { id: 'time-limit', category: 'order', kind: 'caution', icon: '⌛', vars: [num('minutes', '制限時間（分）', '90')] },
  { id: 'self-water', category: 'order', kind: 'info', icon: '🚰' },
  // D. 設備・安全
  { id: 'toilet', category: 'facility', kind: 'info', icon: '🚻' },
  { id: 'flush-paper', category: 'facility', kind: 'info', icon: '🧻' },
  { id: 'flush-paper-only', category: 'facility', kind: 'prohibit', icon: '🚽' },
  { id: 'staff-only', category: 'facility', kind: 'prohibit', icon: '⛔' },
  {
    id: 'wifi',
    category: 'facility',
    kind: 'info',
    icon: '📶',
    vars: [text('ssid', 'ネットワーク名（SSID）', 'Shop_FreeWiFi', 'wifiSsid'), text('password', 'パスワード', 'abcd1234', 'wifiPassword')],
  },
  { id: 'mind-step', category: 'facility', kind: 'caution', icon: '⚠️' },
  { id: 'mind-head', category: 'facility', kind: 'caution', icon: '⚠️' },
  // E. 宿・温泉
  {
    id: 'check-in-out',
    category: 'lodging',
    kind: 'info',
    icon: '🛎️',
    vars: [time('in', 'チェックイン', '15:00'), time('out', 'チェックアウト', '10:00')],
  },
  { id: 'quiet-hours', category: 'lodging', kind: 'caution', icon: '🌙', vars: [time('time', '時刻', '22:00')] },
  { id: 'wash-before-bath', category: 'lodging', kind: 'info', icon: '🚿' },
  { id: 'no-towel-in-bath', category: 'lodging', kind: 'prohibit', icon: '♨️' },
  { id: 'no-tattoo', category: 'lodging', kind: 'prohibit', icon: '♨️' },
  { id: 'sort-trash', category: 'lodging', kind: 'info', icon: '♻️' },
  // F. 小売
  { id: 'no-open-before-pay', category: 'retail', kind: 'prohibit', icon: '📦' },
  { id: 'ask-fitting', category: 'retail', kind: 'info', icon: '👕' },
  { id: 'no-returns', category: 'retail', kind: 'caution', icon: '↩️' },
  { id: 'do-not-touch', category: 'retail', kind: 'prohibit', icon: '✋' },
  { id: 'no-bargaining', category: 'retail', kind: 'caution', icon: '🏷️' },
];

export const SIGN_KIND_LABEL: Record<SignKind, string> = {
  prohibit: '禁止',
  caution: '注意',
  info: '案内',
  ok: 'できます',
};
