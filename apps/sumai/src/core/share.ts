/**
 * 共有 URL（物件の条件だけ）。?b= のあとに、条件を短い文字列にして付ける。
 * 手取り・年収・生活費・メモなどの個人的な値は入れない。サーバーには送らず、URL を受け取った人のブラウザで読むだけ。
 */
import type { Bukken } from './calc.ts';
import { fixBukken } from './store.ts';

/** 共有する項目（順番が形式。末尾に足すときは古い URL も読めるようにする） */
const FIELDS = ['name', 'rent', 'kanri', 'shikiM10', 'reikinM10', 'chukai', 'chukaiYen', 'mae', 'moveIn', 'hiwari', 'hoshoPct', 'hoshoYen', 'hoshoRenew', 'kasai', 'kagi', 'shodoku', 'other', 'free', 'koushinM10', 'cycleY', 'jimu'] as const;

const toB64Url = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export function encodeBukken(b: Bukken): string {
  const arr = FIELDS.map((k) => {
    const v = b[k];
    return typeof v === 'boolean' ? (v ? 1 : 0) : v;
  });
  return toB64Url(JSON.stringify([1, ...arr]));
}

export function decodeBukken(s: string): Bukken | null {
  try {
    if (!s || s.length > 2000) return null;
    const arr = JSON.parse(fromB64Url(s));
    if (!Array.isArray(arr) || arr[0] !== 1) return null;
    const o: Record<string, unknown> = {};
    FIELDS.forEach((k, i) => {
      const v = arr[i + 1];
      if (v === undefined || v === null) return;
      o[k] = k === 'mae' ? v === 1 || v === true : v;
    });
    return fixBukken(o);
  } catch {
    return null;
  }
}

export function shareUrl(base: string, b: Bukken): string {
  return `${base}?b=${encodeBukken(b)}`;
}
