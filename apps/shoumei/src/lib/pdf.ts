/**
 * JPEG 1 枚を、用紙と同じ大きさ（mm）の 1 ページに貼った PDF を作る。外部ライブラリは使わない。
 * JPEG はそのまま（DCTDecode）埋め込むので、画質は書き出した画像と同じ。
 */

export const mmToPt = (mm: number) => (mm / 25.4) * 72;

const enc = new TextEncoder();

export function jpegPdf(jpeg: Uint8Array, pxW: number, pxH: number, pageWmm: number, pageHmm: number, title = 'Shoumei'): Uint8Array {
  const W = mmToPt(pageWmm).toFixed(3);
  const H = mmToPt(pageHmm).toFixed(3);
  const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q\n`;
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  const push = (b: Uint8Array | string) => {
    const u = typeof b === 'string' ? enc.encode(b) : b;
    parts.push(u);
    pos += u.length;
  };
  const obj = (n: number, body: Array<Uint8Array | string>) => {
    offsets[n] = pos;
    push(`${n} 0 obj\n`);
    for (const b of body) push(b);
    push('\nendobj\n');
  };
  // タイトルは UTF-16BE の 16 進で入れる（日本語でも文字化けしない）
  const hexTitle = 'FEFF' + Array.from(title).map((ch) => ch.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase();
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
  obj(2, ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>']);
  obj(3, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`]);
  obj(4, [`<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream']);
  obj(5, [`<< /Length ${enc.encode(content).length} >>\nstream\n${content}endstream`]);
  obj(6, [`<< /Title <${hexTitle}> /Producer (Shoumei) >>`]);
  const xref = pos;
  push(`xref\n0 7\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(pos);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
