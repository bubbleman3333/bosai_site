/**
 * QR コード（qrcode-generator を使う。MIT License, Copyright (c) Kazuhiko Arase）。端末の中で作り、外部に通信しない。
 * 文字列は UTF-8 のバイト列として入れる。
 */
import qrcode from 'qrcode-generator';

export type Ecc = 'L' | 'M' | 'Q' | 'H';
(qrcode as unknown as { stringToBytes: (s: string) => number[] }).stringToBytes = (s: string) => Array.from(new TextEncoder().encode(s));

export type Matrix = { size: number; dark: Uint8Array };

export function makeMatrix(text: string, ecc: Ecc = 'M'): Matrix {
  const q = qrcode(0, ecc);
  q.addData(text, /^\d+$/.test(text) ? 'Numeric' : /^[0-9A-Z $%*+\-./:]+$/.test(text) ? 'Alphanumeric' : 'Byte');
  q.make();
  const size = q.getModuleCount();
  const dark = new Uint8Array(size * size);
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark[r * size + c] = q.isDark(r, c) ? 1 : 0;
  return { size, dark };
}

/** SVG の path（1 モジュール = 1 単位。周りの余白 quiet モジュールを含めた viewBox の一辺も返す） */
export function qrPath(m: Matrix, quiet = 2): { d: string; view: number } {
  let d = '';
  for (let r = 0; r < m.size; r++) {
    let c = 0;
    while (c < m.size) {
      if (!m.dark[r * m.size + c]) {
        c++;
        continue;
      }
      let e = c;
      while (e < m.size && m.dark[r * m.size + e]) e++;
      d += `M${c + quiet} ${r + quiet}h${e - c}v1h${c - e}z`;
      c = e;
    }
  }
  return { d, view: m.size + quiet * 2 };
}

/** 名刺の QR に入れる vCard（連絡先）。電話・メール・URL を入れると、読み取ったスマホに登録できる */
export function vcard(p: { name: string; kana?: string; company?: string; title?: string; tel?: string; email?: string; url?: string; address?: string }): string {
  const e = (s = '') => s.replace(/([\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const [sur, ...rest] = p.name.trim().split(/[\s　]+/);
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${e(sur)};${e(rest.join(' '))};;;`, `FN:${e(p.name.trim())}`];
  if (p.kana) lines.push(`X-PHONETIC-LAST-NAME:${e(p.kana)}`);
  if (p.company) lines.push(`ORG:${e(p.company)}`);
  if (p.title) lines.push(`TITLE:${e(p.title)}`);
  if (p.tel) lines.push(`TEL;TYPE=WORK,VOICE:${e(p.tel)}`);
  if (p.email) lines.push(`EMAIL:${e(p.email)}`);
  if (p.url) lines.push(`URL:${e(p.url)}`);
  if (p.address) lines.push(`ADR;TYPE=WORK:;;${e(p.address)};;;;`);
  lines.push('END:VCARD');
  return lines.join('\n');
}
