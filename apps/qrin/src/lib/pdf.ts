/**
 * A4 の PDF に QR コードの画像を並べる（外部ライブラリなし）。
 * 画像は RGB の生データを Flate（zlib）で圧縮して埋め込む。日本語のラベルは画像の中に描いてあるので、PDF にフォントは要らない。
 */

export type PdfImage = { width: number; height: number; rgb: Uint8Array; deflated?: Uint8Array };
export type Layout = { cols: number; rows: number; marginMm: number; gapMm: number; cutLines: boolean };

export const MM = 72 / 25.4; // 1mm = 2.8346pt
export const A4 = { w: 210, h: 297 };

export const LAYOUTS: { id: string; label: string; cols: number; rows: number }[] = [
  { id: '1', label: '1 枚（大きく 1 つ）', cols: 1, rows: 1 },
  { id: '2', label: '2 枚（1×2）', cols: 1, rows: 2 },
  { id: '4', label: '4 枚（2×2）', cols: 2, rows: 2 },
  { id: '6', label: '6 枚（2×3）', cols: 2, rows: 3 },
  { id: '12', label: '12 枚（3×4）', cols: 3, rows: 4 },
  { id: '20', label: '20 枚（4×5）', cols: 4, rows: 5 },
  { id: '24', label: '24 枚（4×6）', cols: 4, rows: 6 },
  { id: '40', label: '40 枚（5×8）', cols: 5, rows: 8 },
];

/** 1 セルの大きさ（mm）と、i 番目のセルの左上（mm、ページ左上が原点） */
export function cellBox(l: Layout, i: number): { x: number; y: number; w: number; h: number } {
  const per = l.cols * l.rows;
  const k = i % per;
  const w = (A4.w - l.marginMm * 2 - l.gapMm * (l.cols - 1)) / l.cols;
  const h = (A4.h - l.marginMm * 2 - l.gapMm * (l.rows - 1)) / l.rows;
  const c = k % l.cols;
  const r = Math.floor(k / l.cols);
  return { x: l.marginMm + c * (w + l.gapMm), y: l.marginMm + r * (h + l.gapMm), w, h };
}

export const pageCount = (n: number, l: Layout) => Math.max(1, Math.ceil(n / (l.cols * l.rows)));

export async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('deflate');
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(cs);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const num = (n: number) => (Math.round(n * 100) / 100).toString();

/**
 * PDF を作る。images[i] を i 番目のセルに、縦横比を保って中央に置く。
 */
export async function makePdf(images: PdfImage[], l: Layout, title = 'QR コード'): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  const push = (b: Uint8Array | string) => {
    const u = typeof b === 'string' ? enc.encode(b) : b;
    chunks.push(u);
    pos += u.length;
  };
  // 使う画像は同じものを 1 回だけ埋め込む
  const unique: PdfImage[] = [];
  const index = images.map((im) => {
    let k = unique.indexOf(im);
    if (k < 0) {
      unique.push(im);
      k = unique.length - 1;
    }
    return k;
  });
  const pages = pageCount(images.length, l);
  // オブジェクト番号: 1 Catalog, 2 Pages, 3 Info, 4.. 画像, その後 ページ・内容
  const imgObj = (k: number) => 4 + k;
  const pageObj = (p: number) => 4 + unique.length + p * 2;
  const contentObj = (p: number) => pageObj(p) + 1;
  const total = 3 + unique.length + pages * 2;

  push('%PDF-1.4\n');
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const obj = (n: number, body: string | Uint8Array[], dict?: string) => {
    offsets[n] = pos;
    if (typeof body === 'string') push(`${n} 0 obj\n${body}\nendobj\n`);
    else {
      push(`${n} 0 obj\n${dict}\nstream\n`);
      for (const b of body) push(b);
      push('\nendstream\nendobj\n');
    }
  };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${Array.from({ length: pages }, (_, p) => `${pageObj(p)} 0 R`).join(' ')}] /Count ${pages} >>`);
  // タイトルは UTF-16BE の 16 進
  const hex = (s: string) => {
    let h = 'FEFF';
    for (let i = 0; i < s.length; i += 1) h += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
    return `<${h}>`;
  };
  obj(3, `<< /Title ${hex(title)} /Producer (Qrin) >>`);
  for (let k = 0; k < unique.length; k += 1) {
    const im = unique[k];
    const data = im.deflated ?? (await deflate(im.rgb));
    obj(imgObj(k), [data], `<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${data.length} >>`);
  }
  const pw = A4.w * MM;
  const ph = A4.h * MM;
  for (let p = 0; p < pages; p += 1) {
    const ops: string[] = [];
    const per = l.cols * l.rows;
    const used: number[] = [];
    for (let i = p * per; i < Math.min(images.length, (p + 1) * per); i += 1) {
      const box = cellBox(l, i);
      const im = unique[index[i]];
      const k = Math.min(box.w / im.width, box.h / im.height);
      const w = im.width * k;
      const h = im.height * k;
      const x = (box.x + (box.w - w) / 2) * MM;
      const y = ph - (box.y + (box.h - h) / 2 + h) * MM; // PDF は左下が原点
      ops.push(`q ${num(w * MM)} 0 0 ${num(h * MM)} ${num(x)} ${num(y)} cm /Im${index[i]} Do Q`);
      if (!used.includes(index[i])) used.push(index[i]);
    }
    if (l.cutLines) {
      // 切り取り用の点線（セルの境目）
      ops.push('q 0.6 0.6 0.6 RG 0.4 w [3 3] 0 d');
      const b0 = cellBox(l, 0);
      for (let c = 1; c < l.cols; c += 1) {
        const x = (b0.x + c * (b0.w + l.gapMm) - l.gapMm / 2) * MM;
        ops.push(`${num(x)} ${num(ph - l.marginMm * MM)} m ${num(x)} ${num(l.marginMm * MM)} l S`);
      }
      for (let r = 1; r < l.rows; r += 1) {
        const y = ph - (b0.y + r * (b0.h + l.gapMm) - l.gapMm / 2) * MM;
        ops.push(`${num(l.marginMm * MM)} ${num(y)} m ${num(pw - l.marginMm * MM)} ${num(y)} l S`);
      }
      ops.push('Q');
    }
    const content = enc.encode(ops.join('\n'));
    const xobj = used.map((k) => `/Im${k} ${imgObj(k)} 0 R`).join(' ');
    obj(pageObj(p), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(pw)} ${num(ph)}] /Resources << /XObject << ${xobj} >> >> /Contents ${contentObj(p)} 0 R >>`);
    obj(contentObj(p), [content], `<< /Length ${content.length} >>`);
  }
  const xref = pos;
  let x = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n <= total; n += 1) x += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
  push(x);
  push(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(pos);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

/** RGBA（Canvas の ImageData）→ RGB。透明部分は白にする */
export function rgbaToRgb(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  const n = rgba.length / 4;
  const out = new Uint8Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    const a = rgba[i * 4 + 3] / 255;
    out[i * 3] = Math.round(rgba[i * 4] * a + 255 * (1 - a));
    out[i * 3 + 1] = Math.round(rgba[i * 4 + 1] * a + 255 * (1 - a));
    out[i * 3 + 2] = Math.round(rgba[i * 4 + 2] * a + 255 * (1 - a));
  }
  return out;
}
