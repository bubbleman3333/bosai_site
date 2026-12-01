import type { DogSize, Species } from './age.ts';

export type Sex = 'male' | 'female' | '';

export type Pet = {
  id: string;
  name: string;
  species: Species;
  /** 犬の体の大きさ（猫は使わない） */
  size: DogSize;
  /** 誕生日（YYYY-MM-DD）。わからなければ空 */
  birthday: string;
  /** 誕生日が推定（保護した子など） */
  birthdayGuess?: boolean;
  sex: Sex;
  neutered: boolean;
  breed: string;
  color: string;
  /** 写真（端末内。縮小した data URL） */
  photo?: string;
  /** マイクロチップ番号など */
  chip?: string;
  /** ごはんの計算の設定 */
  food?: { kcal100?: number; times?: number; factorId?: string; gramsPerCup?: number; treatKcal?: number; targetKg?: number };
  /** 1 日のチェックの項目 */
  checks: CheckItem[];
  /** 申し送り・迷子チラシ用のメモ */
  notes?: Record<string, string>;
  createdAt: number;
};

export type CheckItem = { id: string; label: string };

export type WeightRec = { id: string; petId: string; date: string; kg: number; memo?: string };

export type IntervalUnit = 'day' | 'week' | 'month' | 'year';

export type CareKind = 'vaccine' | 'rabies' | 'filaria' | 'flea' | 'checkup' | 'hospital' | 'trim' | 'medicine' | 'other';

export type CareItem = {
  id: string;
  petId: string;
  kind: CareKind;
  title: string;
  /** 前回の日 */
  last: string;
  /** くり返しの間隔（n=0 はくり返さない） */
  every: { n: number; unit: IntervalUnit };
  /** 手で決めた次回の日（あればこちらを優先） */
  next: string;
  /** 予防する時期（月。例: 5〜12 月）。この外に来た次回は、次の時期の始まりへ */
  season?: { from: number; to: number };
  memo?: string;
  /** 済んだ日の履歴（新しい順） */
  history: string[];
};

export type CostCat = 'food' | 'treat' | 'medical' | 'prevent' | 'insurance' | 'trim' | 'goods' | 'toilet' | 'hotel' | 'other';

export type CostRec = { id: string; petId: string; date: string; amount: number; cat: CostCat; memo?: string };

export type Store = {
  version: 1;
  pets: Pet[];
  current: string;
  weights: WeightRec[];
  /** お世話のチェック: petId → 日付 → 済んだ項目 id */
  checks: Record<string, Record<string, string[]>>;
  care: CareItem[];
  costs: CostRec[];
  settings: { theme: 'auto' | 'light' | 'dark'; lastBackup?: string };
  /** 年間費用のシミュレーションの入力 */
  sim?: Record<string, number>;
};
