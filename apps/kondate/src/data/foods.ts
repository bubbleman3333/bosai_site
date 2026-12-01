/**
 * 計量スプーン・計量カップ 1 杯あたりの重さ（g）の目安。
 * 家庭でふつうに量ったとき（すりきり）の一般的な値を、このツールのために独自にまとめたもの。
 * 商品・粒の大きさ・湿り気・詰め方で変わるので、あくまで目安。
 *
 * tbsp: 大さじ 1（15 mL）の g。小さじ 1（5 mL）はその 1/3。
 * cup: カップ 1（200 mL）の g。粉や粒は押し詰めないので、大さじから単純に計算した値と少し違うことがある。省略時は大さじ × 40/3。
 */
export type FoodGroup = 'seasoning' | 'sauce' | 'sugar' | 'oil' | 'powder' | 'dairy' | 'grain' | 'spice' | 'other';

export type Food = {
  id: string;
  name: string;
  /** 検索用のよみ・別名 */
  kana: string;
  group: FoodGroup;
  tbsp: number;
  cup?: number;
  /** ひとこと（量り方のこつなど） */
  note?: string;
};

export const GROUPS: { id: FoodGroup; name: string }[] = [
  { id: 'seasoning', name: '基本の調味料' },
  { id: 'sauce', name: 'ソース・たれ・合わせ調味料' },
  { id: 'sugar', name: '砂糖・甘味' },
  { id: 'oil', name: '油・バター' },
  { id: 'powder', name: '粉' },
  { id: 'dairy', name: '牛乳・乳製品' },
  { id: 'grain', name: '米・ごま・乾物' },
  { id: 'spice', name: 'スパイス・だしの素' },
  { id: 'other', name: 'その他' },
];

export const FOODS: Food[] = [
  // 基本の調味料
  { id: 'mizu', name: '水', kana: 'みず', group: 'seasoning', tbsp: 15, cup: 200, note: '1 mL ＝ 1 g。量りの基準になります。' },
  { id: 'shio', name: '塩（精製塩・食卓塩）', kana: 'しお せいせいえん しょくたくえん', group: 'seasoning', tbsp: 18, cup: 240, note: 'さらさらした塩。小さじ 1 で約 6 g です。' },
  { id: 'arajio', name: 'あら塩（天然塩）', kana: 'あらじお てんねんえん', group: 'seasoning', tbsp: 15, cup: 180, note: '粒があらく湿り気がある塩は、同じ大さじでも軽めです。' },
  { id: 'shouyu', name: 'しょうゆ（濃口）', kana: 'しょうゆ 醤油 こいくち', group: 'seasoning', tbsp: 18, cup: 230, note: '水より少し重く、大さじ 1 で約 18 g です。' },
  { id: 'usukuchi', name: 'うすくちしょうゆ', kana: 'うすくちしょうゆ 薄口醤油', group: 'seasoning', tbsp: 18, cup: 230 },
  { id: 'genen-shouyu', name: '減塩しょうゆ', kana: 'げんえんしょうゆ', group: 'seasoning', tbsp: 18, cup: 230 },
  { id: 'sake', name: '酒（料理酒）', kana: 'さけ りょうりしゅ 日本酒', group: 'seasoning', tbsp: 15, cup: 200 },
  { id: 'mirin', name: 'みりん', kana: 'みりん 本みりん', group: 'seasoning', tbsp: 18, cup: 230 },
  { id: 'su', name: '酢（穀物酢・米酢）', kana: 'す こくもつす こめず', group: 'seasoning', tbsp: 15, cup: 200 },
  { id: 'kurozu', name: '黒酢', kana: 'くろず', group: 'seasoning', tbsp: 15, cup: 200 },
  { id: 'miso', name: 'みそ', kana: 'みそ 味噌 合わせみそ 赤みそ', group: 'seasoning', tbsp: 18, cup: 230, note: 'すりきりにくいので、へらで平らにならして量ります。' },
  { id: 'shiromiso', name: '白みそ', kana: 'しろみそ', group: 'seasoning', tbsp: 18, cup: 230 },
  { id: 'wine', name: 'ワイン', kana: 'わいん 白ワイン 赤ワイン', group: 'seasoning', tbsp: 15, cup: 200 },
  { id: 'shaoxing', name: '紹興酒', kana: 'しょうこうしゅ', group: 'seasoning', tbsp: 15, cup: 200 },
  { id: 'shiokouji', name: '塩こうじ', kana: 'しおこうじ 塩麹', group: 'seasoning', tbsp: 18, cup: 230 },
  { id: 'nampla', name: 'ナンプラー（魚醤）', kana: 'なんぷらー ぎょしょう', group: 'seasoning', tbsp: 18, cup: 230 },

  // ソース・たれ
  { id: 'ketchup', name: 'トマトケチャップ', kana: 'けちゃっぷ', group: 'sauce', tbsp: 15, cup: 230 },
  { id: 'mayo', name: 'マヨネーズ', kana: 'まよねーず', group: 'sauce', tbsp: 12, cup: 190 },
  { id: 'worcester', name: 'ウスターソース', kana: 'うすたーそーす', group: 'sauce', tbsp: 18, cup: 240 },
  { id: 'chuno', name: '中濃ソース', kana: 'ちゅうのうそーす とんかつソース', group: 'sauce', tbsp: 18, cup: 250 },
  { id: 'oyster', name: 'オイスターソース', kana: 'おいすたーそーす', group: 'sauce', tbsp: 18, cup: 250 },
  { id: 'ponzu', name: 'ポン酢しょうゆ', kana: 'ぽんず', group: 'sauce', tbsp: 17, cup: 220 },
  { id: 'mentsuyu', name: 'めんつゆ', kana: 'めんつゆ', group: 'sauce', tbsp: 18, cup: 230 },
  { id: 'shirodashi', name: '白だし', kana: 'しろだし', group: 'sauce', tbsp: 18, cup: 230 },
  { id: 'yakiniku', name: '焼き肉のたれ', kana: 'やきにくのたれ', group: 'sauce', tbsp: 18, cup: 240 },
  { id: 'tobanjan', name: '豆板醤', kana: 'とうばんじゃん', group: 'sauce', tbsp: 21 },
  { id: 'kochujan', name: 'コチュジャン', kana: 'こちゅじゃん', group: 'sauce', tbsp: 21 },
  { id: 'tenmenjan', name: '甜麺醤', kana: 'てんめんじゃん', group: 'sauce', tbsp: 21 },
  { id: 'tomato-puree', name: 'トマトピューレ', kana: 'とまとぴゅーれ', group: 'sauce', tbsp: 15, cup: 210 },
  { id: 'nerigoma', name: '練りごま', kana: 'ねりごま', group: 'sauce', tbsp: 18 },
  { id: 'peanut-butter', name: 'ピーナッツバター', kana: 'ぴーなっつばたー', group: 'sauce', tbsp: 17 },
  { id: 'mustard', name: '粒マスタード', kana: 'つぶますたーど', group: 'sauce', tbsp: 15 },
  { id: 'karashi', name: '練りからし（チューブ）', kana: 'ねりからし', group: 'sauce', tbsp: 15 },
  { id: 'dressing', name: 'ドレッシング', kana: 'どれっしんぐ', group: 'sauce', tbsp: 15, cup: 200 },

  // 砂糖・甘味
  { id: 'satou', name: '砂糖（上白糖）', kana: 'さとう じょうはくとう', group: 'sugar', tbsp: 9, cup: 130, note: '家庭でいちばんよく使う白い砂糖。大さじ 1 で約 9 g と、見た目より軽めです。' },
  { id: 'granulated', name: 'グラニュー糖', kana: 'ぐらにゅーとう', group: 'sugar', tbsp: 12, cup: 180, note: '粒がさらさらで詰まりやすく、上白糖より重めです。' },
  { id: 'sanontou', name: '三温糖', kana: 'さんおんとう', group: 'sugar', tbsp: 9, cup: 130 },
  { id: 'kibi', name: 'きび砂糖', kana: 'きびさとう', group: 'sugar', tbsp: 9, cup: 130 },
  { id: 'kokutou', name: '黒砂糖（粉末）', kana: 'くろざとう こくとう', group: 'sugar', tbsp: 9, cup: 130 },
  { id: 'kona-zatou', name: '粉砂糖', kana: 'こなざとう', group: 'sugar', tbsp: 9, cup: 120 },
  { id: 'hachimitsu', name: 'はちみつ', kana: 'はちみつ 蜂蜜', group: 'sugar', tbsp: 21, cup: 280, note: 'とろみが強く重め。スプーンに薄く油をぬると量りやすくなります。' },
  { id: 'maple', name: 'メープルシロップ', kana: 'めーぷるしろっぷ', group: 'sugar', tbsp: 21, cup: 280 },
  { id: 'mizuame', name: '水あめ', kana: 'みずあめ', group: 'sugar', tbsp: 21, cup: 280 },
  { id: 'jam', name: 'ジャム', kana: 'じゃむ', group: 'sugar', tbsp: 21, cup: 250 },
  { id: 'rennyu', name: '練乳（加糖）', kana: 'れんにゅう こんでんすみるく', group: 'sugar', tbsp: 20, cup: 270 },

  // 油・バター
  { id: 'abura', name: 'サラダ油', kana: 'さらだあぶら 油 植物油 米油', group: 'oil', tbsp: 12, cup: 180, note: '水より軽く、大さじ 1 で約 12 g です。' },
  { id: 'gomaabura', name: 'ごま油', kana: 'ごまあぶら', group: 'oil', tbsp: 12, cup: 180 },
  { id: 'olive', name: 'オリーブ油', kana: 'おりーぶおいる', group: 'oil', tbsp: 12, cup: 180 },
  { id: 'butter', name: 'バター', kana: 'ばたー', group: 'oil', tbsp: 12, cup: 180, note: 'やわらかくしてから量ります。200 g の箱なら 1 cm 幅で約 10 g が目安です。' },
  { id: 'margarine', name: 'マーガリン', kana: 'まーがりん', group: 'oil', tbsp: 12, cup: 180 },
  { id: 'lard', name: 'ラード', kana: 'らーど', group: 'oil', tbsp: 12, cup: 170 },
  { id: 'shortening', name: 'ショートニング', kana: 'しょーとにんぐ', group: 'oil', tbsp: 12, cup: 160 },

  // 粉
  { id: 'hakurikiko', name: '小麦粉（薄力粉）', kana: 'こむぎこ はくりきこ', group: 'powder', tbsp: 9, cup: 110, note: 'ふんわり入れてすりきります。押し詰めると重くなります。' },
  { id: 'kyourikiko', name: '強力粉', kana: 'きょうりきこ', group: 'powder', tbsp: 9, cup: 110 },
  { id: 'zenryuuko', name: '全粒粉', kana: 'ぜんりゅうふん', group: 'powder', tbsp: 9, cup: 100 },
  { id: 'katakuriko', name: '片栗粉', kana: 'かたくりこ', group: 'powder', tbsp: 9, cup: 130 },
  { id: 'cornstarch', name: 'コーンスターチ', kana: 'こーんすたーち', group: 'powder', tbsp: 6, cup: 100 },
  { id: 'komeko', name: '米粉', kana: 'こめこ', group: 'powder', tbsp: 9, cup: 110 },
  { id: 'joushinko', name: '上新粉', kana: 'じょうしんこ', group: 'powder', tbsp: 9, cup: 130 },
  { id: 'shiratamako', name: '白玉粉', kana: 'しらたまこ', group: 'powder', tbsp: 9, cup: 120 },
  { id: 'hotcake', name: 'ホットケーキミックス', kana: 'ほっとけーきみっくす', group: 'powder', tbsp: 9, cup: 100 },
  { id: 'tempurako', name: '天ぷら粉', kana: 'てんぷらこ', group: 'powder', tbsp: 9, cup: 110 },
  { id: 'panko', name: 'パン粉（乾燥）', kana: 'ぱんこ', group: 'powder', tbsp: 3, cup: 40 },
  { id: 'nama-panko', name: '生パン粉', kana: 'なまぱんこ', group: 'powder', tbsp: 3, cup: 40 },
  { id: 'bp', name: 'ベーキングパウダー', kana: 'べーきんぐぱうだー', group: 'powder', tbsp: 12 },
  { id: 'juuso', name: '重曹', kana: 'じゅうそう', group: 'powder', tbsp: 12 },
  { id: 'gelatin', name: '粉ゼラチン', kana: 'こなぜらちん', group: 'powder', tbsp: 9 },
  { id: 'yeast', name: 'ドライイースト', kana: 'どらいいーすと', group: 'powder', tbsp: 9 },
  { id: 'kinako', name: 'きな粉', kana: 'きなこ', group: 'powder', tbsp: 6, cup: 80 },
  { id: 'cocoa', name: 'ココア（純ココア）', kana: 'ここあ', group: 'powder', tbsp: 6, cup: 90 },
  { id: 'matcha', name: '抹茶', kana: 'まっちゃ', group: 'powder', tbsp: 6 },

  // 乳製品
  { id: 'gyunyu', name: '牛乳', kana: 'ぎゅうにゅう みるく', group: 'dairy', tbsp: 15, cup: 210 },
  { id: 'cream', name: '生クリーム', kana: 'なまくりーむ', group: 'dairy', tbsp: 15, cup: 200 },
  { id: 'yogurt', name: 'プレーンヨーグルト', kana: 'よーぐると', group: 'dairy', tbsp: 15, cup: 210 },
  { id: 'skim', name: 'スキムミルク', kana: 'すきむみるく 脱脂粉乳', group: 'dairy', tbsp: 6, cup: 90 },
  { id: 'kona-cheese', name: '粉チーズ', kana: 'こなちーず ぱるめざん', group: 'dairy', tbsp: 6, cup: 90 },
  { id: 'cream-cheese', name: 'クリームチーズ', kana: 'くりーむちーず', group: 'dairy', tbsp: 15 },
  { id: 'tonyu', name: '豆乳', kana: 'とうにゅう', group: 'dairy', tbsp: 15, cup: 210 },

  // 米・ごま・乾物
  { id: 'kome', name: '米（精白米）', kana: 'こめ はくまい', group: 'grain', tbsp: 12, cup: 170, note: '炊飯器の 1 合（180 mL）は約 150 g。計量カップ 1（200 mL）とは違います。' },
  { id: 'iri-goma', name: 'いりごま', kana: 'いりごま ごま', group: 'grain', tbsp: 9, cup: 120 },
  { id: 'suri-goma', name: 'すりごま', kana: 'すりごま', group: 'grain', tbsp: 6, cup: 80 },
  { id: 'oatmeal', name: 'オートミール', kana: 'おーとみーる', group: 'grain', tbsp: 6, cup: 80 },
  { id: 'katsuobushi', name: '削り節（かつお節）', kana: 'けずりぶし かつおぶし', group: 'grain', tbsp: 1, cup: 15 },
  { id: 'aonori', name: '青のり', kana: 'あおのり', group: 'grain', tbsp: 2 },
  { id: 'sakura-ebi', name: '干しえび（桜えび）', kana: 'ほしえび さくらえび', group: 'grain', tbsp: 3 },
  { id: 'shirasu', name: 'しらす干し', kana: 'しらす', group: 'grain', tbsp: 5, cup: 70 },
  { id: 'raisin', name: 'レーズン', kana: 'れーずん ほしぶどう', group: 'grain', tbsp: 12, cup: 140 },

  // スパイス・だしの素
  { id: 'kosho', name: 'こしょう', kana: 'こしょう 胡椒 ぺっぱー', group: 'spice', tbsp: 6 },
  { id: 'curry-ko', name: 'カレー粉', kana: 'かれーこ', group: 'spice', tbsp: 6 },
  { id: 'paprika', name: 'パプリカパウダー', kana: 'ぱぷりか', group: 'spice', tbsp: 6 },
  { id: 'cinnamon', name: 'シナモンパウダー', kana: 'しなもん', group: 'spice', tbsp: 6 },
  { id: 'ichimi', name: '一味唐辛子', kana: 'いちみとうがらし', group: 'spice', tbsp: 6 },
  { id: 'kona-karashi', name: '粉からし', kana: 'こなからし', group: 'spice', tbsp: 6 },
  { id: 'dashi-granule', name: '和風だしの素（顆粒）', kana: 'わふうだしのもと かりゅうだし ほんだし', group: 'spice', tbsp: 9, note: '商品によって粒の大きさが違います。袋の表示も確かめてください。' },
  { id: 'consomme', name: 'コンソメ（顆粒）', kana: 'こんそめ かりゅう', group: 'spice', tbsp: 9 },
  { id: 'torigara', name: '鶏がらスープの素（顆粒）', kana: 'とりがらすーぷのもと', group: 'spice', tbsp: 8 },
  { id: 'oroshi-shouga', name: 'おろししょうが（チューブ）', kana: 'おろししょうが しょうがちゅーぶ', group: 'spice', tbsp: 15, note: 'チューブ 1 cm で約 0.5 g ほど。' },
  { id: 'oroshi-ninniku', name: 'おろしにんにく（チューブ）', kana: 'おろしにんにく にんにくちゅーぶ', group: 'spice', tbsp: 15 },

  // その他
  { id: 'sencha', name: '茶葉（煎茶）', kana: 'ちゃば せんちゃ', group: 'other', tbsp: 6 },
  { id: 'koucha', name: '紅茶の葉', kana: 'こうちゃ', group: 'other', tbsp: 6 },
  { id: 'coffee', name: 'インスタントコーヒー', kana: 'いんすたんとこーひー', group: 'other', tbsp: 6 },
  { id: 'mizudoki', name: '片栗粉の水溶き（片栗粉 1：水 2）', kana: 'みずどきかたくりこ', group: 'other', tbsp: 15, note: 'とろみ付けの水溶き片栗粉。大さじ 1 に片栗粉が約 3 g 入ります。' },
];

export const foodById = (id: string) => FOODS.find((f) => f.id === id);

/** 1 杯あたりの g */
export function gramsPer(f: Food, unit: 'tbsp' | 'tsp' | 'cup'): number {
  if (unit === 'tbsp') return f.tbsp;
  if (unit === 'tsp') return f.tbsp / 3;
  return f.cup ?? Math.round((f.tbsp * 40) / 3);
}

/** 名前・よみで探す（ひらがな・カタカナを区別しない） */
export function searchFoods(q: string): Food[] {
  const n = toHira(q.trim());
  if (!n) return FOODS;
  return FOODS.filter((f) => toHira(f.name).includes(n) || toHira(f.kana).includes(n));
}

export function toHira(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).toLowerCase();
}

/** 材料の名前から食品を探す（買い物リストで大さじ ⇔ g をそろえるため） */
const ALIAS: [RegExp, string][] = [
  [/^(塩|食塩|しお)$/, 'shio'],
  [/^(しょうゆ|醤油|しょう油)$/, 'shouyu'],
  [/^(砂糖|さとう)$/, 'satou'],
  [/^(酒|料理酒)$/, 'sake'],
  [/^(油|サラダ油)$/, 'abura'],
  [/^(小麦粉|薄力粉)$/, 'hakurikiko'],
  [/^(みそ|味噌)$/, 'miso'],
  [/^(酢|米酢)$/, 'su'],
  [/^(ケチャップ|トマトケチャップ)$/, 'ketchup'],
  [/^(バター)$/, 'butter'],
  [/^(牛乳)$/, 'gyunyu'],
  [/^(片栗粉)$/, 'katakuriko'],
  [/^(ごま油)$/, 'gomaabura'],
  [/^(オリーブ油|オリーブオイル)$/, 'olive'],
  [/^(マヨネーズ)$/, 'mayo'],
  [/^(みりん)$/, 'mirin'],
  [/^(はちみつ)$/, 'hachimitsu'],
  [/^(いりごま|白いりごま|ごま)$/, 'iri-goma'],
  [/^(すりごま|白すりごま)$/, 'suri-goma'],
  [/^(パン粉)$/, 'panko'],
];

export function foodForIngredient(name: string): Food | undefined {
  const n = name.trim();
  for (const [re, id] of ALIAS) if (re.test(n)) return foodById(id);
  return FOODS.find((f) => f.name === n || f.name.replace(/（.*?）/g, '') === n);
}
