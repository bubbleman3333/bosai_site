export type CategoryId =
  | 'water'
  | 'staple'
  | 'toilet'
  | 'gas'
  | 'milk'
  | 'diaper'
  | 'medicine'
  | 'petFood'
  | 'petWater'
  | 'other';

export interface Household {
  /** 中学生以上の大人（高齢者を除く） */
  adults: number;
  /** 小学生以下の子ども（乳幼児を除く） */
  children: number;
  /** 乳幼児（おおむね0〜2歳。ミルク・おむつを使う） */
  infants: number;
  /** 高齢者（おおむね65歳以上） */
  elderly: number;
  /** 犬・猫などのペットの頭数 */
  pets: number;
  /** 何日分備えるか */
  days: number;
}

export interface Item {
  id: string;
  name: string;
  category: CategoryId;
  /** 個数（本・袋・箱など） */
  count: number;
  /** 1個あたりの量（カテゴリの単位。例: 水2Lボトルなら 2） */
  perUnit: number;
  /** 賞味・使用期限 YYYY-MM-DD。期限なしは null */
  expiry: string | null;
  note: string;
  updatedAt: string;
}

export interface FamilyMember {
  name: string;
  relation: string;
  phone: string;
  /** 持病・アレルギー・服薬など */
  medical: string;
}

export interface FamilyCard {
  householdName: string;
  address: string;
  members: FamilyMember[];
  meetingPlace1: string;
  meetingPlace2: string;
  shelterName: string;
  shelterAddress: string;
  /** 遠方の親戚など、家族の安否を集約する連絡先 */
  relayContact: string;
  doctor: string;
  memo: string;
}

export interface BackupData {
  app: 'bichiku';
  version: 1;
  exportedAt: string;
  household: Household;
  items: Item[];
  card: FamilyCard;
}
