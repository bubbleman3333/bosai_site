import { isObj, LIMITS, str } from './menu';

export type WifiSecurity = 'WPA' | 'nopass';

/** 店舗情報。掲示物の差し込み値とメニューの店名の元になる */
export interface ShopProfile {
  name: string;
  nameEn: string;
  open: string; // HH:MM か空
  close: string;
  lastOrder: string;
  wifiSsid: string;
  wifiPassword: string;
  wifiSecurity: WifiSecurity;
  tableCharge: number | null;
}

export const PROFILE_LIMITS = { wifiSsid: 32, wifiPassword: 63, tableCharge: 99999 } as const;

export function emptyProfile(): ShopProfile {
  return { name: '', nameEn: '', open: '', close: '', lastOrder: '', wifiSsid: '', wifiPassword: '', wifiSecurity: 'WPA', tableCharge: null };
}

/** HH:MM（00:00〜23:59、2 桁ずつ）だけを通す。それ以外は空 */
export function normalizeTime(v: unknown): string {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '';
}

export function normalizeProfile(input: unknown): ShopProfile {
  if (!isObj(input)) return emptyProfile();
  const charge = input.tableCharge;
  return {
    name: str(input.name, LIMITS.shop),
    nameEn: str(input.nameEn, LIMITS.shopEn),
    open: normalizeTime(input.open),
    close: normalizeTime(input.close),
    lastOrder: normalizeTime(input.lastOrder),
    // SSID・パスワードは前後の空白も意味を持ちうるが、入力ミスの方が多いので trim する
    wifiSsid: str(input.wifiSsid, PROFILE_LIMITS.wifiSsid),
    wifiPassword: str(input.wifiPassword, PROFILE_LIMITS.wifiPassword),
    wifiSecurity: input.wifiSecurity === 'nopass' ? 'nopass' : 'WPA',
    tableCharge:
      typeof charge === 'number' && Number.isInteger(charge) && charge >= 0 && charge <= PROFILE_LIMITS.tableCharge ? charge : null,
  };
}
