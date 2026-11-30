// 消費者庁「食物アレルギー表示」の品目（確認日は config.ts の ALLERGEN_CHECKED_ON）。
// 令和8年4月1日施行の改正後: カシューナッツが特定原材料へ、ピスタチオが準ずるものへ追加。
// 順序は QR に埋め込むビットマスクの桁に対応する。一度決めたら変更・削除しない。追加は末尾のみ。

export type Tier = 'mandatory' | 'recommended';

export interface Allergen {
  id: string;
  ja: string;
  tier: Tier;
  icon: string;
}

export const ALLERGENS: readonly Allergen[] = [
  // 特定原材料（表示義務）— bit 0〜8
  { id: 'shrimp', ja: 'えび', tier: 'mandatory', icon: '🦐' },
  { id: 'cashew', ja: 'カシューナッツ', tier: 'mandatory', icon: '🌰' },
  { id: 'crab', ja: 'かに', tier: 'mandatory', icon: '🦀' },
  { id: 'walnut', ja: 'くるみ', tier: 'mandatory', icon: '🌰' },
  { id: 'wheat', ja: '小麦', tier: 'mandatory', icon: '🌾' },
  { id: 'buckwheat', ja: 'そば', tier: 'mandatory', icon: '🍜' },
  { id: 'egg', ja: '卵', tier: 'mandatory', icon: '🥚' },
  { id: 'milk', ja: '乳', tier: 'mandatory', icon: '🥛' },
  { id: 'peanut', ja: '落花生（ピーナッツ）', tier: 'mandatory', icon: '🥜' },
  // 特定原材料に準ずるもの（表示推奨）— bit 9〜28
  { id: 'almond', ja: 'アーモンド', tier: 'recommended', icon: '🌰' },
  { id: 'abalone', ja: 'あわび', tier: 'recommended', icon: '🐚' },
  { id: 'squid', ja: 'いか', tier: 'recommended', icon: '🦑' },
  { id: 'salmon-roe', ja: 'いくら', tier: 'recommended', icon: '🍣' },
  { id: 'orange', ja: 'オレンジ', tier: 'recommended', icon: '🍊' },
  { id: 'kiwi', ja: 'キウイフルーツ', tier: 'recommended', icon: '🥝' },
  { id: 'beef', ja: '牛肉', tier: 'recommended', icon: '🐄' },
  { id: 'sesame', ja: 'ごま', tier: 'recommended', icon: '🌱' },
  { id: 'salmon', ja: 'さけ', tier: 'recommended', icon: '🐟' },
  { id: 'mackerel', ja: 'さば', tier: 'recommended', icon: '🐟' },
  { id: 'soybean', ja: '大豆', tier: 'recommended', icon: '🫘' },
  { id: 'chicken', ja: '鶏肉', tier: 'recommended', icon: '🐔' },
  { id: 'banana', ja: 'バナナ', tier: 'recommended', icon: '🍌' },
  { id: 'pistachio', ja: 'ピスタチオ', tier: 'recommended', icon: '🌰' },
  { id: 'pork', ja: '豚肉', tier: 'recommended', icon: '🐖' },
  { id: 'macadamia', ja: 'マカダミアナッツ', tier: 'recommended', icon: '🌰' },
  { id: 'peach', ja: 'もも', tier: 'recommended', icon: '🍑' },
  { id: 'yam', ja: 'やまいも', tier: 'recommended', icon: '🍠' },
  { id: 'apple', ja: 'りんご', tier: 'recommended', icon: '🍎' },
  { id: 'gelatin', ja: 'ゼラチン', tier: 'recommended', icon: '🍮' },
];

export const ALLERGEN_IDS: readonly string[] = ALLERGENS.map((a) => a.id);
