/**
 * 推奨備蓄量の目安と、その出典。
 *
 * 数値を変えるときはこのファイルだけを直す。各目安には出典 ID を付け、
 * 出典側には「確認状況」と「確認日」を持たせる。
 *
 * 重要: 2026-11-30 の試作時点では、開発環境のネットワーク制限で官公庁サイトに到達できず、
 * 本文を開いて数値を照合できていない。下の値は各ガイドで広く引用されている目安を入れたもので、
 * verified=false / checkedOn=null としている。公開前に必ず原文と照合し、
 * verified と checkedOn を更新すること（README「今後の課題」参照）。
 */

export interface Source {
  id: string;
  title: string;
  publisher: string;
  url: string;
  /** 原文を開いて数値を照合できたか */
  verified: boolean;
  /** 照合した日（YYYY-MM-DD）。未照合なら null */
  checkedOn: string | null;
  note?: string;
}

export const SOURCES: Source[] = [
  {
    id: 'maff-stock',
    title: '災害時に備えた食品ストックガイド',
    publisher: '農林水産省',
    url: 'https://www.maff.go.jp/j/zyukyu/foodstock/guidebook/',
    verified: false,
    checkedOn: null,
    note: '飲料水（1人1日3L）、最低3日分〜1週間分、カセットボンベ（1人1週間で約6本）の目安',
  },
  {
    id: 'maff-youhairyo',
    title: '要配慮者のための災害時に備えた食品ストックガイド',
    publisher: '農林水産省',
    url: 'https://www.maff.go.jp/j/zyukyu/foodstock/guidebook/',
    verified: false,
    checkedOn: null,
    note: '乳幼児（ミルク・離乳食）、高齢者（やわらかい食品）、食物アレルギーのある人の備え',
  },
  {
    id: 'kantei-sonae',
    title: '災害に対するご家庭での備え',
    publisher: '首相官邸',
    url: 'https://www.kantei.go.jp/jp/headline/bousai/sonae.html',
    verified: false,
    checkedOn: null,
    note: '水・食料は最低3日分、できれば1週間分',
  },
  {
    id: 'env-pet',
    title: '人とペットの災害対策ガイドライン',
    publisher: '環境省',
    url: 'https://www.env.go.jp/nature/dobutsu/aigo/2_data/pamph/h3009a.html',
    verified: false,
    checkedOn: null,
    note: 'ペットフード・水は少なくとも5日分（できれば7日分以上）',
  },
  {
    id: 'tokyo-bichiku',
    title: '東京備蓄ナビ',
    publisher: '東京都',
    url: 'https://www.bousai.metro.tokyo.lg.jp/bichiku/',
    verified: false,
    checkedOn: null,
    note: '簡易トイレは1人1日あたり約5回分',
  },
  {
    id: 'app-estimate',
    title: 'アプリ独自の概算（公的な数値ではありません）',
    publisher: 'そなえ帳',
    url: '',
    verified: false,
    checkedOn: null,
    note: '公的資料で一律の数値が示されていない品目について、計算のために置いた仮の値',
  },
];

export const sourceById = (id: string): Source | undefined => SOURCES.find((s) => s.id === id);

/** 目安の数値。単位はカテゴリ定義（categories.ts）と揃える */
export const GUIDE = {
  /** 飲料水 L／人／日 */
  waterLitersPerPersonDay: { value: 3, sources: ['maff-stock', 'kantei-sonae'] },
  /** 主食などの食事 食／人／日 */
  mealsPerPersonDay: { value: 3, sources: ['maff-stock'] },
  /** 簡易トイレ 回／人／日 */
  toiletUsesPerPersonDay: { value: 5, sources: ['tokyo-bichiku'] },
  /** カセットボンベ 本／人／週 */
  gasCansPerPersonWeek: { value: 6, sources: ['maff-stock'] },
  /** 乳児用ミルク 回分／人／日（月齢で大きく変わるため概算） */
  milkFeedsPerInfantDay: { value: 6, sources: ['maff-youhairyo', 'app-estimate'] },
  /** 紙おむつ 枚／人／日（月齢で大きく変わるため概算） */
  diapersPerInfantDay: { value: 8, sources: ['app-estimate'] },
  /** 常備薬 日分（要配慮者ごと、最低日数） */
  medicineMinDays: { value: 7, sources: ['app-estimate'] },
  /** ペットフード・水の最低日数 */
  petMinDays: { value: 5, sources: ['env-pet'] },
} as const;

/** 備蓄日数の選択肢（最低3日分、推奨1週間分） */
export const DAY_OPTIONS = [3, 7] as const;
export const DEFAULT_DAYS = 7;

/** 「期限が近い」とみなす日数のデフォルト */
export const DEFAULT_SOON_DAYS = 30;
