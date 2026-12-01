/**
 * 料理の換算: 計量スプーン・カップ 1 杯あたりの重さ（食材ごと）と、オーブンの温度。
 * 重さは「目安」。同じ食材でも、すり切りの仕方・詰め具合・湿気・銘柄で変わる。
 * 出典（参考）: 女子栄養大学出版部「標準計量カップ・スプーンによる重量表（g）」（『食品成分表』所収）の値を目安として採用。
 * 1 杯の容量: 小さじ 5 mL・大さじ 15 mL・カップ 200 mL（日本の計量器）。
 */
import { type Q, div, mul, q } from './rational.ts';

export const COOKING_SOURCE = '女子栄養大学出版部「標準計量カップ・スプーンによる重量表」（『食品成分表』所収）を参考にした目安';

export type Ingredient = {
  id: string;
  name: string;
  group: string;
  /** 小さじ 1（5 mL）の重さ g */
  tsp: number;
  /** 大さじ 1（15 mL）の重さ g */
  tbsp: number;
  /** カップ 1（200 mL）の重さ g。量らない食材は null */
  cup: number | null;
  alias?: string;
};

const I = (id: string, name: string, group: string, tsp: number, tbsp: number, cup: number | null, alias?: string): Ingredient => ({ id, name, group, tsp, tbsp, cup, alias });

export const INGREDIENTS: Ingredient[] = [
  I('water', '水', '液体', 5, 15, 200, 'みず'),
  I('sake', '酒', '液体', 5, 15, 200, 'さけ 料理酒'),
  I('vinegar', '酢', '液体', 5, 15, 200, 'す'),
  I('soy', 'しょうゆ', '液体', 6, 18, 230, '醤油 濃口'),
  I('mirin', 'みりん', '液体', 6, 18, 230, '味醂'),
  I('milk', '牛乳', '液体', 5, 15, 210, 'ぎゅうにゅう ミルク'),
  I('cream', '生クリーム', '液体', 5, 15, 200, 'なまくりーむ'),
  I('oil', 'サラダ油・オリーブ油', '油脂', 4, 12, 180, '油 あぶら ごま油'),
  I('butter', 'バター', '油脂', 4, 12, 180, 'ばたー'),
  I('mayo', 'マヨネーズ', '調味料', 4, 12, 190, 'まよねーず'),
  I('ketchup', 'トマトケチャップ', '調味料', 6, 18, 240, 'けちゃっぷ'),
  I('worcester', 'ウスターソース', '調味料', 6, 18, 240, 'そーす'),
  I('oyster', 'オイスターソース', '調味料', 6, 18, null, 'かき油'),
  I('miso', 'みそ', '調味料', 6, 18, 230, '味噌'),
  I('honey', 'はちみつ', '調味料', 7, 21, 280, '蜂蜜'),
  I('jam', 'ジャム', '調味料', 7, 21, 250, 'じゃむ'),
  I('sugar', '上白糖（砂糖）', '粉・粒', 3, 9, 130, '砂糖 さとう'),
  I('granulated', 'グラニュー糖', '粉・粒', 4, 12, 180, 'ぐらにゅーとう'),
  I('salt', '食塩・精製塩', '粉・粒', 6, 18, 240, '塩 しお'),
  I('salt_coarse', 'あら塩（並塩）', '粉・粒', 5, 15, 180, '粗塩'),
  I('flour', '小麦粉（薄力粉）', '粉・粒', 3, 9, 110, '薄力粉 はくりきこ'),
  I('bread_flour', '強力粉', '粉・粒', 3, 9, 110, 'きょうりきこ'),
  I('starch', '片栗粉', '粉・粒', 3, 9, 130, 'かたくりこ でんぷん'),
  I('cornstarch', 'コーンスターチ', '粉・粒', 2, 6, 100, ''),
  I('bp', 'ベーキングパウダー', '粉・粒', 4, 12, null, 'BP'),
  I('panko', 'パン粉（乾燥）', '粉・粒', 1, 3, 40, 'ぱんこ'),
  I('cheese', '粉チーズ', '粉・粒', 2, 6, 90, 'パルメザン'),
  I('sesame', 'いりごま', '粉・粒', 3, 9, 120, '胡麻'),
  I('cocoa', 'ココア（純ココア）', '粉・粒', 2, 6, 90, ''),
  I('rice', '米（精白米）', '米', 0, 0, 170, 'こめ ごはん'),
  I('rice_musen', '米（無洗米）', '米', 0, 0, 180, ''),
  I('oats', 'オートミール', '粉・粒', 2, 6, 80, ''),
];

export type Measure = 'tsp' | 'tbsp' | 'cup' | 'go' | 'ml' | 'g';
export const MEASURES: { id: Measure; name: string; ml?: number }[] = [
  { id: 'tbsp', name: '大さじ', ml: 15 },
  { id: 'tsp', name: '小さじ', ml: 5 },
  { id: 'cup', name: 'カップ（200 mL）', ml: 200 },
  { id: 'go', name: '合（米・180 mL）', ml: 180 },
  { id: 'ml', name: 'mL', ml: 1 },
  { id: 'g', name: 'g（グラム）' },
];

/** 1 合（米）= 180 mL として扱う（炊飯器の計量カップ）。精白米 1 合 ≈ 150 g */
export const RICE_GO_G: Record<string, number> = { rice: 150, rice_musen: 160 };

/**
 * 1 mL あたりの重さ（g）。カップの値があればカップから（量が多いほど詰め方の差が小さい）、
 * 無ければ大さじから。米はカップの値から。
 */
export function gramsPerMl(ing: Ingredient, measure: Measure = 'cup'): Q {
  if (measure === 'tsp' && ing.tsp) return q(BigInt(ing.tsp), 5n);
  if (measure === 'tbsp' && ing.tbsp) return q(BigInt(ing.tbsp), 15n);
  if (measure === 'go' && RICE_GO_G[ing.id]) return q(BigInt(RICE_GO_G[ing.id]), 180n);
  if (ing.cup) return q(BigInt(ing.cup), 200n);
  return q(BigInt(ing.tbsp), 15n);
}

/** 食材でスプーン・カップを量らないもの（米は小さじ・大さじで量らない） */
export const measureAvailable = (ing: Ingredient, m: Measure) => {
  if (m === 'tsp' || m === 'tbsp') return ing.tbsp > 0;
  if (m === 'cup') return ing.cup !== null;
  if (m === 'go') return !!RICE_GO_G[ing.id];
  return true;
};

/**
 * 量 amount [measure] の食材が、ほかの量り方でいくつ分か。
 * 1 杯あたりの表の値をそのまま使う（大さじ 2 杯 = 大さじの値 × 2）。表に無い量り方は mL あたりの重さから。
 */
export function cookingConvert(ing: Ingredient, amount: Q, measure: Measure): Record<Measure, Q | null> {
  const gramsOf = (m: Measure): Q | null => {
    if (!measureAvailable(ing, m)) return null;
    if (m === 'g') return q(1n);
    if (m === 'tsp') return q(BigInt(ing.tsp));
    if (m === 'tbsp') return q(BigInt(ing.tbsp));
    if (m === 'cup') return q(BigInt(ing.cup!));
    if (m === 'go') return q(BigInt(RICE_GO_G[ing.id]));
    return gramsPerMl(ing);
  };
  const per = gramsOf(measure);
  const out = {} as Record<Measure, Q | null>;
  if (!per) {
    for (const m of MEASURES) out[m.id] = null;
    return out;
  }
  const grams = mul(amount, per);
  const mlOf = (m: Measure) => MEASURES.find((x) => x.id === m)!.ml;
  const srcMl = mlOf(measure);
  for (const m of MEASURES) {
    const g = gramsOf(m.id);
    const dstMl = mlOf(m.id);
    // 量り方どうし（大さじ → mL など）は容量のまま換算する。重さ ⇔ 容量だけ表の重さを使う
    if (g && srcMl && dstMl) out[m.id] = div(mul(amount, q(BigInt(srcMl))), q(BigInt(dstMl)));
    else out[m.id] = g ? div(grams, g) : null;
  }
  return out;
}

/** オーブンの温度（ガスマークは英国のガスオーブンの目盛り） */
export const OVEN: { c: number; f: number; gas: string; label: string }[] = [
  { c: 120, f: 250, gas: '½', label: 'ごく低温（メレンゲを乾かす）' },
  { c: 140, f: 275, gas: '1', label: '低温' },
  { c: 150, f: 300, gas: '2', label: '低温' },
  { c: 160, f: 325, gas: '3', label: 'やや低温（チーズケーキ）' },
  { c: 180, f: 350, gas: '4', label: '中温（クッキー・スポンジ）' },
  { c: 190, f: 375, gas: '5', label: '中温' },
  { c: 200, f: 400, gas: '6', label: 'やや高温（パン）' },
  { c: 220, f: 425, gas: '7', label: '高温' },
  { c: 230, f: 450, gas: '8', label: '高温（ピザ）' },
  { c: 240, f: 475, gas: '9', label: 'ごく高温' },
];

/** 米国・英国のレシピによく出る量（目安） */
export const US_RECIPE: { name: string; value: string; note: string }[] = [
  { name: '1 cup（米国）', value: '約 236.6 mL', note: '日本のカップ（200 mL）より約 18% 多い' },
  { name: '1 cup（英・豪・加）', value: '250 mL', note: 'メートル法のカップ' },
  { name: '1 tablespoon（tbsp）', value: '約 14.8 mL（米国）', note: '日本の大さじ（15 mL）とほぼ同じ。豪州は 20 mL' },
  { name: '1 teaspoon（tsp）', value: '約 4.9 mL', note: '日本の小さじ（5 mL）とほぼ同じ' },
  { name: '1 stick of butter', value: '約 113 g（½ cup）', note: '米国のバター 1 本 = 4 oz' },
  { name: '1 oz（重さ）', value: '28.349523125 g', note: '液量の fl oz（約 29.6 mL）とは別物' },
  { name: '1 lb', value: '453.59237 g', note: '16 oz' },
];
