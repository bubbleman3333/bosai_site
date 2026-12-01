/** 入力欄の状態 → 計算に使う数値（送料は出品先ごとに同じ大きさの配送方法の料金へ読みかえる） */
import { amount, type Form } from './form.ts';
import { equivalentMethod, findMethod } from './shipping.ts';
import type { CalcInput, PlatformId, ShippingMethod } from './types.ts';

export type ShipResolved = { amount: number; name: string; method?: ShippingMethod; /** 同じ配送方法が無く、入力の金額で代用した */ substituted: boolean };

export function resolveShip(form: Pick<Form, 'shipId' | 'ship'>, pf: PlatformId, list: ShippingMethod[]): ShipResolved {
  if (form.shipId === 'none') return { amount: 0, name: '送料なし', substituted: false };
  if (form.shipId === 'manual') return { amount: amount(form.ship, 0), name: '手入力', substituted: false };
  const base = findMethod(list, form.shipId);
  if (!base) return { amount: 0, name: '送料なし', substituted: false };
  const eq = equivalentMethod(list, base, pf);
  if (eq) return { amount: eq.amount, name: eq.name, method: eq, substituted: false };
  return { amount: base.amount, name: `${base.name}相当`, method: base, substituted: true };
}

/** 出品先を変えたときの配送方法: 同じ大きさのものがあればそれに、無ければ金額の手入力に切り替える */
export function switchShipForPlatform(form: Form, pf: PlatformId, list: ShippingMethod[]): Pick<Form, 'shipId' | 'ship'> {
  const base = findMethod(list, form.shipId);
  if (!base) return { shipId: form.shipId, ship: form.ship };
  const eq = equivalentMethod(list, base, pf);
  return eq ? { shipId: eq.id, ship: form.ship } : { shipId: 'manual', ship: String(base.amount) };
}

/** 計算に使う入力（価格以外）。不正な欄があれば null */
export function baseInput(form: Form, pf: PlatformId, list: ShippingMethod[]): Omit<CalcInput, 'price'> | null {
  const cost = amount(form.cost, 0);
  const otherCost = amount(form.other, 0);
  const ship = resolveShip(form, pf, list);
  if (![cost, otherCost, ship.amount].every((n) => Number.isInteger(n) && n >= 0)) return null;
  return { cost, otherCost, shipping: ship.amount, sellerPaysShipping: form.sellerPays };
}
