/** タブの定義（アプリ本体と site.ts の両方から使う。アプリが SEO 用の文言を読み込まないように分けている） */
export type Tab = 'jisho' | 'check' | 'mail' | 'kotoba' | 'saved';

export const TABS: { id: Tab; label: string; short: string }[] = [
  { id: 'jisho', label: '言い換え辞書', short: '辞書' },
  { id: 'check', label: '文章チェック', short: 'チェック' },
  { id: 'mail', label: 'メール文例', short: 'メール' },
  { id: 'kotoba', label: 'クッション言葉・挨拶', short: '言葉' },
  { id: 'saved', label: 'お気に入り・保存', short: '保存' },
];
