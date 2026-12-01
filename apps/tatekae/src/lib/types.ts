/** データ型。金額は「最小単位の整数」（円なら 1 円、ドルなら 1 セント）で持つ */

export type Member = { id: string; name: string };

/** 追加の通貨。rate は「この通貨 1 単位 = 基準通貨で何単位（主単位）」 */
export type CurrencyRate = { code: string; rate: number };

/**
 * 端数を負担する人
 * - 'payer': 立て替えた人（対象に含まれないときは 'auto'）
 * - 'auto': 割り切れない分を 1 単位ずつ配る（最大剰余法）
 * - それ以外: メンバー ID（対象に含まれないときは 'auto'）
 */
export type RemainderRule = 'payer' | 'auto' | string;

export type Split =
  | { mode: 'equal'; memberIds: string[] }
  /** 金額指定。値は立替の通貨での最小単位 */
  | { mode: 'amount'; shares: Record<string, number> }
  /** 比率指定。値は比（2:1:1 など。小数可） */
  | { mode: 'ratio'; weights: Record<string, number> };

export type Expense = {
  id: string;
  payerId: string;
  /** 立替の通貨での最小単位の整数 */
  amount: number;
  /** 通貨コード（基準通貨または group.currencies のどれか） */
  currency: string;
  memo: string;
  /** YYYY-MM-DD */
  date: string;
  split: Split;
  /** 未指定ならグループの設定 */
  remainder?: RemainderRule;
};

/** 精算済みの送金。基準通貨の最小単位 */
export type Settlement = { id: string; from: string; to: string; amount: number; date: string };

export type Group = {
  id: string;
  name: string;
  /** 基準通貨（精算する通貨） */
  base: string;
  currencies: CurrencyRate[];
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  /** 端数の単位（基準通貨の最小単位。円なら 1・10・100） */
  unit: number;
  remainder: RemainderRule;
  createdAt: number;
  updatedAt: number;
};

export type Transfer = { from: string; to: string; amount: number };
