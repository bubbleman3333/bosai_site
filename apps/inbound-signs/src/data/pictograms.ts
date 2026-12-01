// 宗教・食習慣向けの表示。アレルゲンの pork / beef とは別物として扱い、連動させない。
// 順序は QR のビットマスクの桁に対応する。変更・削除しない。追加は末尾のみ。
// 宗教上の認証を連想させる表示は出さない（理由は作成画面の品目欄に 1 か所だけ書く）。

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
  // 第2弾で末尾に追加（bit 8〜10）。認証を連想させる語は使わず、使っていない食材だけを書く
  { id: 'no-pork', ja: '豚肉・豚由来の食材を使っていません', icon: '🚫🐖' },
  { id: 'no-alcohol', ja: 'アルコール（酒・みりんを含む）を使っていません', icon: '🚫🍶' },
  { id: 'no-gokun', ja: '五葷（ねぎ・にんにく・にら・らっきょう・あさつき）を使っていません', icon: '🚫🧄' },
];

/** 「使っていません」の表示のうち、調理器具や揚げ油の共用まで表さないことを添えるもの */
export const DIET_NOTE_IDS: readonly string[] = ['no-pork', 'no-alcohol'];

export const PICTOGRAM_IDS: readonly string[] = PICTOGRAMS.map((p) => p.id);
