/** タブの定義（アプリ本体と site.ts の両方から使う。アプリが SEO 用の文言を読み込まないように分けている） */
export type Tab = 'soba' | 'kakikata' | 'noshi' | 'okaeshi' | 'kiroku';

export const TABS: { id: Tab; label: string; short: string }[] = [
  { id: 'soba', label: '金額の目安', short: '目安' },
  { id: 'kakikata', label: '書き方', short: '書き方' },
  { id: 'noshi', label: 'のし紙印刷', short: 'のし紙' },
  { id: 'okaeshi', label: 'お返し', short: 'お返し' },
  { id: 'kiroku', label: '記録帳', short: '記録' },
];
