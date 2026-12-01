/** タブの定義（アプリ本体と site.ts の両方から使う。アプリが SEO 用の文言を読み込まないように分けている） */
export type Tab = 'maker' | 'hitokoto' | 'special' | 'atena' | 'info' | 'saved';

export const TABS: { id: Tab; label: string; short: string }[] = [
  { id: 'maker', label: '文例メーカー', short: '文例' },
  { id: 'hitokoto', label: '一言・添え書き', short: '一言' },
  { id: 'special', label: 'じまい・喪中・寒中', short: '喪中など' },
  { id: 'atena', label: '宛名', short: '宛名' },
  { id: 'info', label: '年末年始の便利情報', short: '便利情報' },
  { id: 'saved', label: 'お気に入り・保存', short: '保存' },
];
