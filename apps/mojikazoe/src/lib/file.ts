/**
 * ファイルの読み込み（端末の中だけで処理し、どこにも送らない）。
 * - .txt / .md / .csv など: UTF-8（BOM あり・なし）と Shift_JIS を自動判定
 * - .docx: ZIP を展開して word/document.xml から本文を取り出す（段落ごとに改行）
 */

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** テキストのバイト列を文字列に。UTF-8 として不正なら Shift_JIS として読む */
export function decodeText(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes);
  } catch {
    try {
      return new TextDecoder('shift_jis').decode(bytes);
    } catch {
      return new TextDecoder('utf-8').decode(bytes);
    }
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeXmlEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_m, e: string) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITIES[e];
  });
}

/** WordprocessingML（document.xml）から本文を取り出す。段落は改行、タブ・改行も反映 */
export function docxXmlToText(xml: string): string {
  const paras: string[] = [];
  let cur: string[] | null = null;
  const re = /<w:p(?=[\s>/])[^>]*?(\/?)>|<\/w:p>|<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br(?:\s[^>]*)?\/>|<w:cr\/>/g;
  for (const m of xml.matchAll(re)) {
    const tag = m[0];
    if (tag.startsWith('<w:p')) {
      if (m[1] === '/') {
        paras.push('');
        continue;
      }
      cur = [];
    } else if (tag === '</w:p>') {
      if (cur) paras.push(cur.join(''));
      cur = null;
    } else if (tag === '<w:tab/>') (cur ??= []).push('\t');
    else if (tag.startsWith('<w:t')) (cur ??= []).push(decodeXmlEntities(m[2] ?? ''));
    else (cur ??= []).push('\n');
  }
  if (cur) paras.push(cur.join(''));
  return paras.join('\n').replace(/\n+$/, '');
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** ZIP から 1 ファイルを取り出す（中央ディレクトリを読む。ZIP64・暗号化は非対応） */
export async function unzipEntry(buf: ArrayBuffer | Uint8Array, name: string): Promise<Uint8Array | null> {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 22 - 0xffff); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('ZIP 形式ではありません');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP の目次が壊れています');
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const fname = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (fname !== name) continue;
    const lNameLen = dv.getUint16(local + 26, true);
    const lExtraLen = dv.getUint16(local + 28, true);
    const start = local + 30 + lNameLen + lExtraLen;
    const data = u8.subarray(start, start + csize);
    if (method === 0) return data;
    if (method === 8) return inflateRaw(data);
    throw new Error('対応していない圧縮形式です');
  }
  return null;
}

export async function docxToText(buf: ArrayBuffer | Uint8Array): Promise<string> {
  const xml = await unzipEntry(buf, 'word/document.xml');
  if (!xml) throw new Error('Word ファイルの本文が見つかりません');
  return docxXmlToText(new TextDecoder().decode(xml));
}

export async function readFileAsText(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error('ファイルが大きすぎます（5MB まで）');
  const buf = await file.arrayBuffer();
  if (/\.docx$/i.test(file.name)) return docxToText(buf);
  if (/\.(doc|pdf|xlsx?|pptx?|zip|png|jpe?g|gif)$/i.test(file.name)) throw new Error('この形式は読み込めません（.txt・.md・.docx に対応）');
  return decodeText(buf);
}

/** ダウンロード用のファイル名（下書きのタイトルから。使えない文字は除く） */
export function safeFileName(title: string, ext = 'txt'): string {
  const base = title.replace(/[\\/:*?"<>|\r\n\t]/g, '').trim().slice(0, 40) || 'mojikazoe';
  return `${base}.${ext}`;
}
