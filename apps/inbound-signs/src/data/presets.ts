// よく使う掲示物の組み合わせ（1 枚に最大 4 ブロック）
export interface SignPreset {
  id: string;
  ja: string;
  templates: string[];
}

export const SIGN_PRESETS: SignPreset[] = [
  { id: 'shop-info', ja: '店舗案内（営業時間・ラストオーダー・支払い）', templates: ['open-hours', 'last-order', 'cards-ok'] },
  { id: 'entrance', ja: '入店時のお願い（土足厳禁・スリッパ）', templates: ['no-shoes', 'use-slippers'] },
  { id: 'photo', ja: '撮影（写真・動画）', templates: ['no-photo', 'no-video'] },
  { id: 'checkout', ja: '会計（現金のみ・チップ不要）', templates: ['cash-only', 'no-tipping'] },
  { id: 'onsen', ja: '温泉（体を洗う・タオル・入れ墨）', templates: ['wash-before-bath', 'no-towel-in-bath', 'no-tattoo'] },
  { id: 'toilet', ja: 'トイレ（紙を流す・紙以外は流さない）', templates: ['flush-paper', 'flush-paper-only'] },
];
