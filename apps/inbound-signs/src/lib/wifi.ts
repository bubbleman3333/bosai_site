import type { WifiSecurity } from './profile';

/** WIFI: 形式の特殊文字（\ ; , : "）をバックスラッシュでエスケープする */
export function escapeWifi(s: string): string {
  return s.replace(/([\\;,:"])/g, '\\$1');
}

/**
 * スマホのカメラで読むと Wi-Fi に接続できる QR の文字列。
 * 例: WIFI:T:WPA;S:<ssid>;P:<password>;;  パスワードなしは WIFI:T:nopass;S:<ssid>;;
 * SSID が空なら null。
 */
export function wifiQrText(ssid: string, password: string, security: WifiSecurity): string | null {
  if (!ssid) return null;
  if (security === 'nopass') return `WIFI:T:nopass;S:${escapeWifi(ssid)};;`;
  return `WIFI:T:WPA;S:${escapeWifi(ssid)};P:${escapeWifi(password)};;`;
}
