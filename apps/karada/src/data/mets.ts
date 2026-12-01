/**
 * 運動・生活活動の METs（メッツ: 安静時の何倍のエネルギーを使うか）。
 * 改訂版「身体活動のメッツ（METs）表」（国立健康・栄養研究所, 2012）と
 * Compendium of Physical Activities（Ainsworth ら, 2011）にもとづく代表値。版や強度で値が異なるため、個々の値は原典で要確認。
 */
export type Activity = { id: string; name: string; mets: number; cat: Cat };
export type Cat = 'walk' | 'run' | 'bike' | 'swim' | 'fit' | 'sport' | 'home';

export const CATS: { id: Cat; label: string }[] = [
  { id: 'walk', label: '歩く・階段' },
  { id: 'run', label: '走る' },
  { id: 'bike', label: '自転車' },
  { id: 'swim', label: '水泳・水中' },
  { id: 'fit', label: '体操・筋トレ' },
  { id: 'sport', label: 'スポーツ' },
  { id: 'home', label: '家事・生活' },
];

export const ACTIVITIES: Activity[] = [
  { id: 'walk-slow', name: 'ゆっくり歩く（時速 3.2 km 程度）', mets: 2.8, cat: 'walk' },
  { id: 'walk-40', name: '歩く（時速 4.0 km・ふつう）', mets: 3.0, cat: 'walk' },
  { id: 'walk-48', name: '歩く（時速 4.5〜5.1 km・やや速め）', mets: 3.5, cat: 'walk' },
  { id: 'walk-56', name: '速歩き（時速 5.6 km）', mets: 4.3, cat: 'walk' },
  { id: 'walk-64', name: 'かなり速歩き（時速 6.4 km）', mets: 5.0, cat: 'walk' },
  { id: 'dog', name: '犬の散歩', mets: 3.0, cat: 'walk' },
  { id: 'hiking', name: 'ハイキング・山歩き', mets: 6.0, cat: 'walk' },
  { id: 'stairs-up-slow', name: '階段を上る（ゆっくり）', mets: 4.0, cat: 'walk' },
  { id: 'stairs-up-fast', name: '階段を上る（速く）', mets: 8.8, cat: 'walk' },
  { id: 'stairs-down', name: '階段を下りる', mets: 3.5, cat: 'walk' },
  { id: 'jog', name: 'ジョギング', mets: 7.0, cat: 'run' },
  { id: 'run-64', name: 'ランニング（時速 6.4 km）', mets: 6.0, cat: 'run' },
  { id: 'run-80', name: 'ランニング（時速 8.0 km）', mets: 8.3, cat: 'run' },
  { id: 'run-97', name: 'ランニング（時速 9.7 km）', mets: 9.8, cat: 'run' },
  { id: 'run-113', name: 'ランニング（時速 11.3 km）', mets: 11.0, cat: 'run' },
  { id: 'jump-rope', name: 'なわとび（ふつうの速さ）', mets: 11.8, cat: 'run' },
  { id: 'bike-leisure', name: '自転車（時速 16 km 未満・レジャー）', mets: 4.0, cat: 'bike' },
  { id: 'bike-commute', name: '自転車（通勤・ふつうの速さ）', mets: 6.8, cat: 'bike' },
  { id: 'bike-20', name: '自転車（時速 19〜22 km）', mets: 8.0, cat: 'bike' },
  { id: 'bike-stationary', name: 'エアロバイク（ふつうの強さ）', mets: 6.8, cat: 'bike' },
  { id: 'swim-free-slow', name: 'クロール（ゆっくり）', mets: 5.8, cat: 'swim' },
  { id: 'swim-free-fast', name: 'クロール（速く）', mets: 9.8, cat: 'swim' },
  { id: 'swim-breast', name: '平泳ぎ（レジャー）', mets: 5.3, cat: 'swim' },
  { id: 'swim-back', name: '背泳ぎ（レジャー）', mets: 4.8, cat: 'swim' },
  { id: 'water-walk', name: '水中ウォーキング（ふつう）', mets: 4.5, cat: 'swim' },
  { id: 'aqua', name: '水中運動（アクアビクス）', mets: 5.5, cat: 'swim' },
  { id: 'stretch', name: 'ストレッチ', mets: 2.3, cat: 'fit' },
  { id: 'yoga', name: 'ヨガ（ハタヨガ）', mets: 2.5, cat: 'fit' },
  { id: 'pilates', name: 'ピラティス', mets: 3.0, cat: 'fit' },
  { id: 'radio', name: 'ラジオ体操第 1', mets: 4.0, cat: 'fit' },
  { id: 'aerobics-low', name: 'エアロビクス（ローインパクト）', mets: 5.0, cat: 'fit' },
  { id: 'aerobics-high', name: 'エアロビクス（ハイインパクト）', mets: 7.3, cat: 'fit' },
  { id: 'weights-light', name: '筋トレ（軽〜ふつう）', mets: 3.5, cat: 'fit' },
  { id: 'weights-hard', name: '筋トレ（強め）', mets: 6.0, cat: 'fit' },
  { id: 'tennis-single', name: 'テニス（シングルス）', mets: 8.0, cat: 'sport' },
  { id: 'tennis-double', name: 'テニス（ダブルス）', mets: 6.0, cat: 'sport' },
  { id: 'badminton', name: 'バドミントン（レジャー）', mets: 5.5, cat: 'sport' },
  { id: 'table-tennis', name: '卓球', mets: 4.0, cat: 'sport' },
  { id: 'golf', name: 'ゴルフ（クラブを持って歩く）', mets: 4.3, cat: 'sport' },
  { id: 'soccer', name: 'サッカー（レジャー）', mets: 7.0, cat: 'sport' },
  { id: 'basketball', name: 'バスケットボール（一般）', mets: 6.5, cat: 'sport' },
  { id: 'baseball', name: '野球・ソフトボール', mets: 5.0, cat: 'sport' },
  { id: 'volleyball', name: 'バレーボール（レジャー）', mets: 3.0, cat: 'sport' },
  { id: 'bowling', name: 'ボウリング', mets: 3.0, cat: 'sport' },
  { id: 'ski', name: 'スキー（ふつう）', mets: 5.3, cat: 'sport' },
  { id: 'dance', name: 'ダンス（エアロビック・バレエなど）', mets: 5.0, cat: 'sport' },
  { id: 'vacuum', name: '掃除機をかける', mets: 3.3, cat: 'home' },
  { id: 'mop', name: '床の拭き掃除', mets: 3.5, cat: 'home' },
  { id: 'cooking', name: '料理・食事の準備（立って）', mets: 2.0, cat: 'home' },
  { id: 'dishes', name: '皿洗い', mets: 1.8, cat: 'home' },
  { id: 'laundry', name: '洗濯物を干す・たたむ', mets: 2.0, cat: 'home' },
  { id: 'shopping', name: '買い物（歩きながら）', mets: 2.3, cat: 'home' },
  { id: 'garden', name: '庭仕事・草むしり', mets: 3.8, cat: 'home' },
  { id: 'kids', name: '子どもと遊ぶ（歩く・走る、ふつう）', mets: 4.0, cat: 'home' },
  { id: 'desk', name: 'デスクワーク（座って）', mets: 1.5, cat: 'home' },
  { id: 'tv', name: '座ってテレビを見る', mets: 1.3, cat: 'home' },
];

export const activityById = (id: string) => ACTIVITIES.find((a) => a.id === id);

/**
 * 食べ物のエネルギーの目安（kcal）。日本食品標準成分表（八訂）の値から 1 食分を概算したもの。
 * 商品・量・作り方で大きく変わるため、正確な値はパッケージの栄養成分表示で確認（要確認）。
 */
export const FOODS: { id: string; name: string; kcal: number }[] = [
  { id: 'rice', name: 'ごはん 茶わん 1 杯（150 g）', kcal: 234 },
  { id: 'onigiri', name: 'おにぎり 1 個（ごはん 100 g）', kcal: 170 },
  { id: 'bread', name: '食パン 6 枚切り 1 枚', kcal: 149 },
  { id: 'banana', name: 'バナナ 1 本（可食部 100 g）', kcal: 93 },
  { id: 'egg', name: 'ゆで卵 1 個（50 g）', kcal: 67 },
  { id: 'milk', name: '牛乳 コップ 1 杯（200 mL）', kcal: 126 },
  { id: 'beer', name: 'ビール 350 mL 缶', kcal: 138 },
  { id: 'chips', name: 'ポテトチップス 1 袋（60 g）', kcal: 325 },
  { id: 'chocolate', name: '板チョコ 1 枚（50 g）', kcal: 275 },
];
