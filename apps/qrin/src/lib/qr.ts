/**
 * QR コードのマトリクスを作る（qrcode-generator を使う。MIT License, Copyright (c) Kazuhiko Arase）。
 * 文字列は UTF-8 のバイト列として Byte モードで入れる。数字だけ・英大文字だけのときは小さくなるモードを使う。
 */
import qrcode from 'qrcode-generator';

export type Ecc = 'L' | 'M' | 'Q' | 'H';
export const ECC_LEVELS: { id: Ecc; label: string; rate: string }[] = [
  { id: 'L', label: 'L（7%）', rate: '約 7%' },
  { id: 'M', label: 'M（15%）', rate: '約 15%' },
  { id: 'Q', label: 'Q（25%）', rate: '約 25%' },
  { id: 'H', label: 'H（30%）', rate: '約 30%' },
];

// 既定の stringToBytes は 1 文字 1 バイト（下位 8 ビット）なので、UTF-8 に差し替える
(qrcode as unknown as { stringToBytes: (s: string) => number[] }).stringToBytes = (s: string) => Array.from(new TextEncoder().encode(s));

export type Matrix = { size: number; version: number; ecc: Ecc; dark: Uint8Array };

export class QrTooLongError extends Error {
  constructor() {
    super('QR コードに入りきらない長さです');
  }
}

function modeFor(s: string): 'Numeric' | 'Alphanumeric' | 'Byte' {
  if (/^\d+$/.test(s)) return 'Numeric';
  if (/^[0-9A-Z $%*+\-./:]+$/.test(s)) return 'Alphanumeric';
  return 'Byte';
}

export function makeMatrix(text: string, ecc: Ecc): Matrix {
  const q = qrcode(0, ecc);
  q.addData(text, modeFor(text));
  try {
    q.make();
  } catch {
    throw new QrTooLongError();
  }
  const size = q.getModuleCount();
  const dark = new Uint8Array(size * size);
  for (let r = 0; r < size; r += 1) for (let c = 0; c < size; c += 1) dark[r * size + c] = q.isDark(r, c) ? 1 : 0;
  return { size, version: (size - 17) / 4, ecc, dark };
}

/** 誤り訂正レベルごとの、Byte モードでの最大バイト数（バージョン 40） */
export const MAX_BYTES: Record<Ecc, number> = { L: 2953, M: 2331, Q: 1663, H: 1273 };

/** ロゴを入れるときは、ロゴの面積に合わせて誤り訂正レベルを上げる */
export function eccForLogo(chosen: Ecc, logoRatio: number | null): Ecc {
  if (!logoRatio) return chosen;
  const order: Ecc[] = ['L', 'M', 'Q', 'H'];
  // ロゴの一辺の比率 → 面積比。隠れる面積の 1.5 倍くらいの訂正能力があるレベルを選ぶ
  const area = logoRatio * logoRatio;
  const need: Ecc = area <= 0.03 ? 'M' : area <= 0.06 ? 'Q' : 'H';
  return order[Math.max(order.indexOf(chosen), order.indexOf(need))];
}

/** 位置検出パターン（3 隅の大きな四角）に含まれるか */
export function isFinder(size: number, r: number, c: number): boolean {
  return (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
}
