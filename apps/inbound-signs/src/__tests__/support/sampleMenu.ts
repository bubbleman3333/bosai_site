import type { Menu, MenuItem } from '../../lib/menu';

const DISHES: [string, string, string][] = [
  ['醤油ラーメン', 'Shoyu Ramen', 'Soy Sauce Ramen'],
  ['味噌ラーメン', 'Miso Ramen', 'Miso Ramen'],
  ['餃子', 'Gyoza', 'Pan-fried Dumplings'],
  ['鶏の唐揚げ', 'Tori no Karaage', 'Japanese Fried Chicken'],
  ['枝豆', 'Edamame', 'Boiled Green Soybeans'],
  ['刺身盛り合わせ', 'Sashimi Moriawase', 'Assorted Sashimi'],
  ['焼き鳥（ねぎま）', 'Yakitori Negima', 'Grilled Chicken and Leek Skewers'],
  ['だし巻き卵', 'Dashimaki Tamago', 'Japanese Rolled Omelette'],
  ['海老天ぷら', 'Ebi Tempura', 'Shrimp Tempura'],
  ['ざるそば', 'Zaru Soba', 'Cold Buckwheat Noodles'],
  ['牛丼', 'Gyudon', 'Beef Rice Bowl'],
  ['親子丼', 'Oyakodon', 'Chicken and Egg Rice Bowl'],
  ['カツ丼', 'Katsudon', 'Pork Cutlet Rice Bowl'],
  ['焼きおにぎり', 'Yaki Onigiri', 'Grilled Rice Ball'],
  ['冷奴', 'Hiyayakko', 'Chilled Tofu'],
  ['ポテトサラダ', 'Poteto Sarada', 'Japanese Potato Salad'],
  ['たこ焼き', 'Takoyaki', 'Octopus Balls'],
  ['お好み焼き', 'Okonomiyaki', 'Savory Pancake'],
  ['生ビール', 'Nama Biru', 'Draft Beer'],
  ['日本酒（冷）', 'Nihonshu', 'Sake (cold)'],
];
const ALLERGEN_SETS = [['wheat', 'egg', 'soybean'], ['wheat', 'soybean', 'pork'], ['shrimp', 'wheat'], ['soybean'], ['egg', 'milk'], []];

/** 現実的な居酒屋メニュー n 品。21 品目以降は「（大）」付きで繰り返す。categoryOf で品目ごとのカテゴリを決める */
export function realisticMenu(n: number, categoryOf: (i: number) => number = () => -1): Menu {
  const items: MenuItem[] = Array.from({ length: n }, (_, i) => {
    const [ja, romaji, en] = DISHES[i % DISHES.length];
    const round = Math.floor(i / DISHES.length);
    return {
      ja: round ? `${ja}（大${round}）` : ja,
      romaji,
      en: round ? `${en} (Large ${round})` : en,
      price: 500 + i * 37,
      allergens: ALLERGEN_SETS[i % ALLERGEN_SETS.length],
      pictograms: i % 7 === 0 ? ['pork'] : [],
      category: categoryOf(i),
    };
  });
  return {
    shop: '居酒屋さくら',
    shopEn: 'Izakaya Sakura',
    categories: [
      { ja: '料理', en: 'Food' },
      { ja: 'ドリンク', en: 'Drinks' },
      { ja: 'デザート', en: 'Desserts' },
    ],
    items,
    fx: null,
  };
}
