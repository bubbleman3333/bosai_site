/**
 * QR コード（qrcode-generator を同梱。MIT License, Copyright (c) Kazuhiko Arase）。
 * apps/qrin と同じく、文字列は UTF-8 のバイト列として入れる。描画は SVG の path 1 本。
 */
import qrcode from 'qrcode-generator';

(qrcode as unknown as { stringToBytes: (s: string) => number[] }).stringToBytes = (s: string) => Array.from(new TextEncoder().encode(s));

export type QrMatrix = { size: number; dark: (r: number, c: number) => boolean };

export function makeQr(text: string): QrMatrix | null {
  // URL が長いときは誤り訂正を下げて入れる
  for (const ecc of ['M', 'L'] as const) {
    try {
      const q = qrcode(0, ecc);
      q.addData(text, 'Byte');
      q.make();
      return { size: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) };
    } catch {
      /* 次のレベルで */
    }
  }
  return null;
}

/** 4 モジュールの余白つきで、黒いマスを 1 本の path にする */
export function qrPath(m: QrMatrix, margin = 4): { viewBox: string; d: string } {
  const parts: string[] = [];
  for (let r = 0; r < m.size; r++) {
    for (let c = 0; c < m.size; c++) {
      if (!m.dark(r, c)) continue;
      let w = 1;
      while (c + w < m.size && m.dark(r, c + w)) w++;
      parts.push(`M${c + margin} ${r + margin}h${w}v1h-${w}z`);
      c += w - 1;
    }
  }
  const s = m.size + margin * 2;
  return { viewBox: `0 0 ${s} ${s}`, d: parts.join('') };
}
