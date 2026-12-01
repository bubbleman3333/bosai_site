import type { Book, BookSettings, Category, PayMethod, Store } from './types.ts';

export const PAY_LABEL: Record<PayMethod, string> = { cash: '現金', card: 'カード', emoney: '電子マネー', bank: '口座' };
export const PAY_ORDER: PayMethod[] = ['cash', 'card', 'emoney', 'bank'];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', name: '食費', icon: '🍙', kind: 'expense', fixed: false },
  { id: 'eatout', name: '外食', icon: '🍜', kind: 'expense', fixed: false },
  { id: 'daily', name: '日用品', icon: '🧻', kind: 'expense', fixed: false },
  { id: 'transport', name: '交通', icon: '🚃', kind: 'expense', fixed: false },
  { id: 'fun', name: '趣味・娯楽', icon: '🎮', kind: 'expense', fixed: false },
  { id: 'social', name: '交際費', icon: '🎁', kind: 'expense', fixed: false },
  { id: 'clothes', name: '衣服・美容', icon: '👕', kind: 'expense', fixed: false },
  { id: 'health', name: '医療・健康', icon: '💊', kind: 'expense', fixed: false },
  { id: 'kids', name: '子ども・教育', icon: '🎒', kind: 'expense', fixed: false },
  { id: 'other', name: 'その他', icon: '📦', kind: 'expense', fixed: false },
  { id: 'rent', name: '住居', icon: '🏠', kind: 'expense', fixed: true },
  { id: 'utility', name: '水道・光熱費', icon: '💡', kind: 'expense', fixed: true },
  { id: 'phone', name: '通信費', icon: '📱', kind: 'expense', fixed: true },
  { id: 'subsc', name: 'サブスク', icon: '🔁', kind: 'expense', fixed: true },
  { id: 'insurance', name: '保険', icon: '🛡️', kind: 'expense', fixed: true },
  { id: 'salary', name: '給料', icon: '💴', kind: 'income', fixed: true },
  { id: 'bonus', name: '賞与', icon: '🎉', kind: 'income', fixed: false },
  { id: 'side', name: '副収入', icon: '✨', kind: 'income', fixed: false },
  { id: 'otherin', name: 'その他の収入', icon: '👛', kind: 'income', fixed: false },
];

export const DEFAULT_SETTINGS: BookSettings = { monthStart: 1, budget: 0, catBudget: {}, saving: 0 };

export function newBook(id: string, name: string): Book {
  return { id, name, entries: [], categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })), recurring: [], cards: [], settings: { ...DEFAULT_SETTINGS, catBudget: {} } };
}

export function emptyStore(): Store {
  return { version: 2, books: [newBook('main', 'わたしの家計簿')], current: 'main', settings: { theme: 'auto', stayAfterSave: false }, habit: { days: [], badges: {} } };
}

/** 予算の目安（手取りに対する割合）。ランディングの表と「目安を入れる」に使う */
export const BUDGET_GUIDE: { id: string; name: string; rate: number }[] = [
  { id: 'rent', name: '住居', rate: 0.25 },
  { id: 'food', name: '食費', rate: 0.15 },
  { id: 'utility', name: '水道・光熱費', rate: 0.05 },
  { id: 'phone', name: '通信費', rate: 0.03 },
  { id: 'daily', name: '日用品', rate: 0.03 },
  { id: 'transport', name: '交通', rate: 0.03 },
  { id: 'fun', name: '趣味・娯楽', rate: 0.05 },
  { id: 'social', name: '交際費', rate: 0.05 },
  { id: 'clothes', name: '衣服・美容', rate: 0.03 },
  { id: 'insurance', name: '保険', rate: 0.04 },
  { id: 'eatout', name: '外食', rate: 0.03 },
];
/** 目安の貯金の割合 */
export const SAVING_GUIDE_RATE = 0.15;

/** CSV の摘要からカテゴリを推測するキーワード */
export const CAT_KEYWORDS: [string, RegExp][] = [
  ['eatout', /レストラン|食堂|ラーメン|すき家|吉野家|松屋|マクドナルド|マック|モス|ケンタッキー|スターバックス|スタバ|ドトール|タリーズ|カフェ|ガスト|サイゼリヤ|居酒屋|UBER ?EATS|出前館|ピザ/i],
  ['food', /スーパー|イオン|ライフ|西友|イトーヨーカ|業務スーパー|マルエツ|成城石井|オーケー|コープ|生協|セブン|ファミリーマート|ファミマ|ローソン|ミニストップ|コンビニ|まいばすけっと|肉|青果|ベーカリー/i],
  ['daily', /ドラッグ|マツモトキヨシ|ウエルシア|スギ薬局|ツルハ|ダイソー|セリア|キャンドゥ|無印|ニトリ|ホームセンター|カインズ|コーナン/i],
  ['transport', /JR|鉄道|メトロ|バス|タクシー|SUICA|PASMO|ICOCA|ETC|ガソリン|エネオス|ENEOS|出光|コスモ石油|駐車場|パーキング/i],
  ['utility', /電力|電気|ガス|水道|東京ガス|大阪ガス/i],
  ['phone', /ドコモ|DOCOMO|AU|ソフトバンク|SOFTBANK|楽天モバイル|UQ|ワイモバイル|Y!MOBILE|AHAMO|POVO|LINEMO|NTT|光回線|プロバイダ/i],
  ['subsc', /NETFLIX|ネットフリックス|SPOTIFY|AMAZON ?PRIME|プライム会費|YOUTUBE|DISNEY|APPLE\.COM|ICLOUD|GOOGLE ?ONE|U-NEXT|HULU|DAZN|ADOBE|MICROSOFT|サブスク|月額/i],
  ['insurance', /保険|生命|損保|共済/i],
  ['rent', /家賃|賃料|管理費|住宅ローン|不動産/i],
  ['health', /病院|医院|クリニック|歯科|薬局|調剤/i],
  ['clothes', /ユニクロ|UNIQLO|GU|しまむら|ZARA|H&M|美容|理容|ヘアサロン/i],
  ['fun', /映画|シネマ|TOHO|書店|本屋|紀伊國屋|TSUTAYA|ゲーム|NINTENDO|任天堂|STEAM|PLAYSTATION|カラオケ|AMAZON|楽天市場|YAHOO/i],
  ['salary', /給与|給料|賞与|ボーナス/],
];
