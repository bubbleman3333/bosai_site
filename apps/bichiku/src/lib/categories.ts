import type { CategoryId } from './types';

export interface Category {
  id: CategoryId;
  label: string;
  /** 量の単位（推奨量と在庫量で共通） */
  unit: string;
  /** 1個あたりの量の初期値 */
  defaultPerUnit: number;
  /** 個数の数え方 */
  countWord: string;
  hint: string;
  /** よくある品目（クイック追加用） */
  presets: { name: string; perUnit: number }[];
}

export const CATEGORIES: Category[] = [
  {
    id: 'water',
    label: '飲料水',
    unit: 'L',
    defaultPerUnit: 2,
    countWord: '本',
    hint: '飲用・調理用。1本あたりのリットル数を入力',
    presets: [
      { name: '保存水 2L', perUnit: 2 },
      { name: '保存水 500ml', perUnit: 0.5 },
    ],
  },
  {
    id: 'staple',
    label: '主食・食事',
    unit: '食',
    defaultPerUnit: 1,
    countWord: '個',
    hint: 'アルファ化米・レトルトご飯・乾パン・缶詰など。1個で何食分か',
    presets: [
      { name: 'アルファ化米', perUnit: 1 },
      { name: 'レトルトご飯', perUnit: 1 },
      { name: '缶詰パン', perUnit: 1 },
    ],
  },
  {
    id: 'toilet',
    label: '簡易トイレ',
    unit: '回',
    defaultPerUnit: 1,
    countWord: '袋',
    hint: '断水時のトイレ用。1袋で何回分か',
    presets: [{ name: '簡易トイレ 50回分セット', perUnit: 50 }],
  },
  {
    id: 'gas',
    label: 'カセットボンベ',
    unit: '本',
    defaultPerUnit: 1,
    countWord: '本',
    hint: 'カセットコンロ用',
    presets: [{ name: 'カセットボンベ', perUnit: 1 }],
  },
  {
    id: 'milk',
    label: '乳児用ミルク',
    unit: '回分',
    defaultPerUnit: 1,
    countWord: '個',
    hint: '液体ミルク・キューブ・スティックなど。1個で何回分か',
    presets: [
      { name: '液体ミルク', perUnit: 1 },
      { name: 'スティックミルク', perUnit: 1 },
    ],
  },
  {
    id: 'diaper',
    label: '紙おむつ',
    unit: '枚',
    defaultPerUnit: 1,
    countWord: 'パック',
    hint: '1パックの枚数を入力',
    presets: [{ name: '紙おむつ', perUnit: 40 }],
  },
  {
    id: 'medicine',
    label: '常備薬',
    unit: '日分',
    defaultPerUnit: 7,
    countWord: '袋',
    hint: '持病の薬など。何日分あるか',
    presets: [{ name: '常備薬', perUnit: 7 }],
  },
  {
    id: 'petFood',
    label: 'ペットフード',
    unit: '日分',
    defaultPerUnit: 7,
    countWord: '袋',
    hint: '1頭が何日食べられるか',
    presets: [{ name: 'ペットフード', perUnit: 7 }],
  },
  {
    id: 'petWater',
    label: 'ペット用の水',
    unit: '日分',
    defaultPerUnit: 1,
    countWord: '本',
    hint: '1頭が何日飲めるか',
    presets: [{ name: 'ペット用の水', perUnit: 1 }],
  },
  {
    id: 'other',
    label: 'その他',
    unit: '個',
    defaultPerUnit: 1,
    countWord: '個',
    hint: '乾電池・ライト・マスクなど（推奨量の計算には入りません）',
    presets: [
      { name: '乾電池', perUnit: 1 },
      { name: 'モバイルバッテリー', perUnit: 1 },
    ],
  },
];

export const categoryById = (id: CategoryId): Category =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
