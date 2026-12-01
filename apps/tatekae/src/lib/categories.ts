/** 立替のカテゴリ（ワンタップ入力と内訳グラフに使う） */
export type Category = { id: string; label: string; icon: string; color: string };

export const CATEGORIES: Category[] = [
  { id: 'food', label: '食事', icon: '🍽️', color: '#c2410c' },
  { id: 'transport', label: '交通', icon: '🚃', color: '#1d4ed8' },
  { id: 'stay', label: '宿泊', icon: '🏨', color: '#7e22ce' },
  { id: 'shopping', label: '買い物', icon: '🛍️', color: '#be123c' },
  { id: 'fun', label: 'レジャー', icon: '🎫', color: '#0e7490' },
  { id: 'home', label: '家賃・生活', icon: '🏠', color: '#4d7c0f' },
  { id: 'other', label: 'その他', icon: '📦', color: '#57534e' },
];

export function categoryOf(id: string | undefined): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

/** メモからカテゴリを推測（カテゴリ未選択のときの既定値） */
export function guessCategory(memo: string): string | undefined {
  const rules: Array<[RegExp, string]> = [
    [/(食|ご?飯|ランチ|ディナー|朝|昼|夜|居酒屋|飲み|カフェ|コーヒー|弁当|焼肉|寿司|ラーメン|酒|会費|小籠包|夜市)/, 'food'],
    [/(電車|バス|タクシー|新幹線|飛行機|航空|ガソリン|高速|駐車|レンタカー|交通|切符|Suica)/i, 'transport'],
    [/(ホテル|旅館|宿|民泊|Airbnb|泊)/i, 'stay'],
    [/(家賃|光熱|電気|ガス|水道|ネット|日用品|管理費|生活)/, 'home'],
    [/(買|土産|みやげ|おみやげ|スーパー|コンビニ|ドラッグ)/, 'shopping'],
    [/(チケット|入場|入館|ツアー|カラオケ|映画|温泉|体験|レジャー)/, 'fun'],
  ];
  return rules.find(([re]) => re.test(memo))?.[1];
}
