/** 家計簿のデータの形。すべて端末の localStorage にだけ保存する */

export type Kind = 'expense' | 'income';
export type PayMethod = 'cash' | 'card' | 'emoney' | 'bank';

export type Entry = {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** 円（正の整数） */
  amount: number;
  kind: Kind;
  cat: string;
  pay: PayMethod;
  memo: string;
  /** カード払いのとき、どのカードか */
  cardId?: string;
  /** 定期の自動追加から作ったもの */
  recurId?: string;
  /** CSV から取り込んだもの（重複の判定に使う） */
  src?: 'csv';
  /** 記録した時刻（エポック ms） */
  at: number;
};

export type Category = {
  id: string;
  name: string;
  icon: string;
  kind: Kind;
  /** 固定費（家賃・通信費など毎月ほぼ同じもの） */
  fixed: boolean;
  /** 非表示（過去の記録は残す） */
  hidden?: boolean;
};

export type Recurring = {
  id: string;
  kind: Kind;
  amount: number;
  cat: string;
  pay: PayMethod;
  memo: string;
  cardId?: string;
  /** monthly: 毎月 day 日 / yearly: 毎年 month 月 day 日 */
  every: 'monthly' | 'yearly';
  /** 1〜31（月末より大きいときは月末） */
  day: number;
  /** 1〜12（yearly のとき） */
  month: number;
  /** この日から追加する（YYYY-MM-DD） */
  start: string;
  /** ここまで追加済み（YYYY-MM-DD。この日より後の分を追加する） */
  done: string;
  paused?: boolean;
};

export type Card = {
  id: string;
  name: string;
  /** 締め日（1〜31。31 は月末） */
  close: number;
  /** 引き落とし日（1〜31。31 は月末） */
  pay: number;
  /** 締めた月から何か月後に引き落とすか（ふつうは 1 = 翌月） */
  lag: number;
};

export type BookSettings = {
  /** 月の始まりの日（給料日。1〜31、月末より大きいときは月末） */
  monthStart: number;
  /** 月の予算（支出の合計。0 なら未設定） */
  budget: number;
  /** カテゴリ別の予算 */
  catBudget: Record<string, number>;
  /** 先取り貯金（毎月の額） */
  saving: number;
};

export type Book = {
  id: string;
  name: string;
  entries: Entry[];
  categories: Category[];
  recurring: Recurring[];
  cards: Card[];
  settings: BookSettings;
};

export type Theme = 'auto' | 'light' | 'dark';

export type AppSettings = {
  theme: Theme;
  /** パスコード（SHA-256 のハッシュ。端末内の簡易ロック） */
  lock?: { salt: string; hash: string };
  /** 記帳したあと、続けて入力できるように金額欄に戻る */
  stayAfterSave: boolean;
};

export type Habit = {
  /** 記帳した（または「今日は支出なし」を押した）日。YYYY-MM-DD の昇順 */
  days: string[];
  /** 獲得したバッジ（id → 獲得日） */
  badges: Record<string, string>;
  /** バックアップを書き出した日 */
  lastBackup?: string;
  /** ふりかえりを見た期間（YYYY-MM） */
  reviewed?: string;
};

export type Store = {
  version: 2;
  books: Book[];
  current: string;
  settings: AppSettings;
  habit: Habit;
};
