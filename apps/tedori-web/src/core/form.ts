/**
 * 入力欄の状態と、共有 URL（# より後ろ）への出し入れ。
 * 「#」より後ろはサーバーへ送られないので、共有 URL を開いても入力内容は外部に送信されない。
 */
import { parseAmountInput } from './parsePrice.ts';
import { isPlatformId } from './settings.ts';
import type { PlatformId } from './types.ts';

export const VIEWS = ['calc', 'reverse', 'shipping', 'nesage', 'batch', 'history', 'settings'] as const;
export type View = (typeof VIEWS)[number];
export const isView = (v: unknown): v is View => typeof v === 'string' && (VIEWS as readonly string[]).includes(v);

export interface Form {
  pf: PlatformId;
  price: string;
  cost: string;
  /** 配送方法の id。'manual' は手入力、'none' は送料なし */
  shipId: string;
  ship: string;
  other: string;
  sellerPays: boolean;
  /** 逆算の目標（円 または %） */
  target: string;
  targetMode: 'yen' | 'pct';
  /** 値下げで残したい最低利益 */
  minProfit: string;
}

export const EMPTY_FORM: Form = {
  pf: 'mercari',
  price: '',
  cost: '',
  shipId: 'none',
  ship: '',
  other: '',
  sellerPays: true,
  target: '',
  targetMode: 'yen',
  minProfit: '',
};

/** 入力欄の文字列 → 金額（空は fallback、不正は NaN） */
export const amount = (s: string, fallback = 0) => parseAmountInput(s, fallback);

const NUM_KEYS = ['price', 'cost', 'ship', 'other', 'target', 'minProfit'] as const;

/** 共有用の「#…」を作る（空の欄は入れない） */
export function encodeHash(view: View, f: Form): string {
  const q = new URLSearchParams();
  q.set('v', view);
  q.set('pf', f.pf);
  for (const k of NUM_KEYS) {
    const n = amount(f[k], Number.NaN);
    if (Number.isFinite(n)) q.set(k, String(n));
  }
  if (f.shipId !== 'none') q.set('sid', f.shipId);
  if (!f.sellerPays) q.set('payer', 'buyer');
  if (f.targetMode === 'pct') q.set('tm', 'pct');
  return `#${q.toString()}`;
}

/** 「#…」を読む。知らない値・壊れた値は無視する */
export function decodeHash(hash: string): { view?: View; form: Partial<Form> } {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const form: Partial<Form> = {};
  const view = q.get('v');
  const pf = q.get('pf');
  if (isPlatformId(pf)) form.pf = pf;
  for (const k of NUM_KEYS) {
    const v = q.get(k);
    if (v !== null && /^-?\d{1,7}$/.test(v)) form[k] = v;
  }
  const sid = q.get('sid');
  if (sid && /^[a-z0-9-]{1,40}$/.test(sid)) form.shipId = sid;
  if (q.get('payer') === 'buyer') form.sellerPays = false;
  if (q.get('tm') === 'pct') form.targetMode = 'pct';
  return { view: isView(view) ? view : undefined, form };
}

/** 数字の表示（3 桁区切り） */
export const fmt = (n: number) => n.toLocaleString('ja-JP');
