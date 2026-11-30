// 宗教・食習慣向けの表示。アレルゲンの pork / beef とは別物として扱い、連動させない。
// 順序は QR のビットマスクの桁に対応する。変更・削除しない。追加は末尾のみ。
// 「ハラール」「コーシャ」など認証を連想させる表示は出さない。

export interface Pictogram {
  id: string;
  ja: string;
  icon: string;
}

export const PICTOGRAMS: readonly Pictogram[] = [
  { id: 'pork', ja: '豚肉を使用', icon: '🐖' },
  { id: 'beef', ja: '牛肉を使用', icon: '🐄' },
  { id: 'alcohol', ja: 'アルコールを使用', icon: '🍶' },
  { id: 'seafood-stock', ja: '魚介のだしを使用', icon: '🐟' },
  { id: 'raw', ja: '生ものを含む', icon: '🍣' },
  { id: 'spicy', ja: '辛い', icon: '🌶️' },
  { id: 'vegetarian', ja: '肉・魚を使っていません', icon: '🥦' },
  { id: 'vegan', ja: '動物性食材を使っていません', icon: '🌿' },
];

export const PICTOGRAM_IDS: readonly string[] = PICTOGRAMS.map((p) => p.id);
