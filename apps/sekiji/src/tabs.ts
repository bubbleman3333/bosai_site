/** タブの定義（アプリ本体と site.ts の両方から使う） */
export type Tab = 'guests' | 'seating' | 'print' | 'events';

export const TABS: { id: Tab; label: string; short: string }[] = [
  { id: 'guests', label: '招待客リスト', short: '招待客' },
  { id: 'seating', label: '席の配置', short: '配置' },
  { id: 'print', label: '印刷・デザイン', short: '印刷' },
  { id: 'events', label: 'イベント・保存', short: '保存' },
];

/** 印刷の種類（ランディングから mode で選ぶ） */
export type PrintKind = 'sekiji' | 'zaseki' | 'card' | 'escort' | 'meibo';
export const PRINT_KINDS: { id: PrintKind; label: string }[] = [
  { id: 'sekiji', label: '席次表' },
  { id: 'zaseki', label: '座席表' },
  { id: 'card', label: '席札' },
  { id: 'escort', label: 'エスコートカード' },
  { id: 'meibo', label: '受付名簿' },
];
