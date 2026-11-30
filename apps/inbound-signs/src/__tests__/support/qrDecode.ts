import QRCode from 'qrcode';
import jsQR from 'jsqr';

/** QR のモジュール行列を 1 モジュール scale px・余白 margin モジュールの RGBA に描き、jsQR で読む */
export function encodeDecode(text: string, level: 'L' | 'M' | 'Q' | 'H' = 'M', scale = 4, margin = 4): string | null {
  const qr = QRCode.create(text, { errorCorrectionLevel: level });
  const n = qr.modules.size;
  const side = (n + margin * 2) * scale;
  const rgba = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!qr.modules.get(y, x)) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = ((y + margin) * scale + dy) * side + (x + margin) * scale + dx;
          rgba[px * 4] = rgba[px * 4 + 1] = rgba[px * 4 + 2] = 0;
        }
      }
    }
  }
  const res = jsQR(rgba, side, side);
  return res ? res.data : null;
}

/** QR のバージョン（1〜40） */
export function qrVersion(text: string, level: 'L' | 'M'): number {
  return QRCode.create(text, { errorCorrectionLevel: level }).version;
}
