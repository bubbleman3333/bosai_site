/**
 * エンコード・デコード（URL・Base64・HTML・Unicode エスケープ）。どれも UTF-8 を前提にし、
 * 読めない部分があっても全体を捨てずに、読めるところだけ戻して知らせる。
 */
import { decode, encode, formatBytes, parseBytes, type ByteFormat, type Encoding } from './charset.ts';

export type Out = { text: string; note?: string; error?: string };

// ---- URL ----

export type UrlMode = 'component' | 'uri' | 'all';

/** component: 記号も含めて変換（クエリの値に）/ uri: URL の形（: / ? # & =）は残す / all: 英数字もすべて %XX に */
export function urlEncode(text: string, mode: UrlMode = 'component', plusSpace = false): Out {
  try {
    let s: string;
    if (mode === 'all') s = Array.from(new TextEncoder().encode(text), (b) => `%${b.toString(16).toUpperCase().padStart(2, '0')}`).join('');
    else s = mode === 'uri' ? encodeURI(text) : encodeURIComponent(text);
    if (plusSpace) s = s.replace(/%20/g, '+');
    return { text: s };
  } catch {
    // 対になっていないサロゲート（壊れた文字）があるとき
    const fixed = text.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '\ufffd');
    return { text: urlEncode(fixed, mode, plusSpace).text, note: '壊れた文字（対になっていないサロゲート）を \ufffd に置きかえてから変換しました' };
  }
}

/** %XX を戻す。読めない並びはそのまま残して知らせる。plusSpace なら + を空白に */
export function urlDecode(text: string, plusSpace = true, enc: Encoding = 'utf-8'): Out {
  const src = plusSpace ? text.replace(/\+/g, ' ') : text;
  let bad = 0;
  const out = src.replace(/(?:%[0-9a-fA-F]{2})+/g, (m) => {
    const bytes = Uint8Array.from(m.slice(1).split('%'), (h) => parseInt(h, 16));
    const s = decode(bytes, enc, true);
    if (s !== null) return s;
    bad++;
    return decode(bytes, enc, false)!;
  });
  return bad ? { text: out, note: `${enc === 'utf-8' ? 'UTF-8' : enc} として読めない部分が ${bad} か所あり、\ufffd で表示しています。文字コードを変えて試してください` } : { text: out };
}

// ---- Base64 ----

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function base64Encode(text: string, o: { urlSafe?: boolean; enc?: Encoding; wrap?: number } = {}): Out {
  const r = encode(text, o.enc ?? 'utf-8');
  let s = bytesToB64(r.bytes);
  if (o.urlSafe) s = s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (o.wrap && o.wrap > 0) s = s.replace(new RegExp(`(.{${o.wrap}})(?=.)`, 'g'), '$1\n');
  return r.missing.length ? { text: s, note: `${r.missing.length} 文字はこの文字コードで表せないので ? にしました（${[...new Set(r.missing)].slice(0, 5).join(' ')}）` } : { text: s };
}

/** Base64 → バイト列（空白・改行・URL 用の - _・= の省略も受けつける）。読めなければ null */
export function base64ToBytes(src: string): Uint8Array | null {
  let s = src.replace(/[\s]/g, '').replace(/-/g, '+').replace(/_/g, '/');
  // data:...;base64, の先頭は外す
  s = s.replace(/^data:[^,]*;base64,/i, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) return null;
  s = s.replace(/=+$/, '');
  if (s.length % 4 === 1) return null;
  s += '='.repeat((4 - (s.length % 4)) % 4);
  try {
    const bin = atob(s);
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

export function base64Decode(text: string, enc: Encoding = 'utf-8'): Out {
  if (!text.trim()) return { text: '' };
  const bytes = base64ToBytes(text);
  if (!bytes) return { text, error: 'Base64 として読めません（使えるのは A〜Z a〜z 0〜9 + / = と、URL 用の - _ です）' };
  const s = decode(bytes, enc, true);
  if (s !== null) return { text: s };
  // UTF-8 で読めないときは Shift_JIS も試す
  if (enc === 'utf-8') {
    const sj = decode(bytes, 'shift_jis', true);
    if (sj !== null) return { text: sj, note: 'UTF-8 では読めなかったので、Shift_JIS として読みました' };
  }
  return { text: decode(bytes, enc, false)!, note: '文字として読めない部分があります（画像などの文字でないデータかもしれません）' };
}

// ---- HTML ----

const HTML_ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function htmlEscape(text: string, o: { quotes?: boolean; nl2br?: boolean } = {}): string {
  const q = o.quotes ?? true;
  let s = text.replace(q ? /[&<>"']/g : /[&<>]/g, (c) => HTML_ESC[c]);
  if (o.nl2br) s = s.replace(/\n/g, '<br>\n');
  return s;
}

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', trade: '™', yen: '¥', hellip: '…', mdash: '—', ndash: '–',
  laquo: '«', raquo: '»', middot: '·', times: '×', divide: '÷', deg: '°', plusmn: '±', para: '¶', sect: '§', euro: '€', pound: '£', cent: '¢',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', larr: '←', rarr: '→', uarr: '↑', darr: '↓', hearts: '♥', star: '☆',
};

export function htmlUnescape(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-zA-Z][a-zA-Z0-9]{1,31});/g, (m, body: string) => {
    if (body[0] === '#') {
      const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) || cp === 0) return m;
      return String.fromCodePoint(cp);
    }
    return NAMED[body] ?? NAMED[body.toLowerCase()] ?? m;
  });
}

// ---- Unicode エスケープ ----

export type UniStyle = 'js' | 'es6' | 'uplus' | 'html-hex' | 'html-dec' | 'css' | 'python';

/** 英数字以外（または全部）をエスケープする。js は \uXXXX（絵文字はサロゲートペアの 2 つ）、es6 は \u{1F600} */
export function unicodeEscape(text: string, style: UniStyle = 'js', all = false): string {
  let out = '';
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (!all && cp >= 0x20 && cp < 0x7f && !(style === 'js' && ch === '\\')) {
      out += ch;
      continue;
    }
    const hex = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
    switch (style) {
      case 'js':
        for (let i = 0; i < ch.length; i++) out += `\\u${hex(ch.charCodeAt(i))}`;
        break;
      case 'es6':
        out += `\\u{${hex(cp, 1)}}`;
        break;
      case 'uplus':
        out += `U+${hex(cp)} `;
        break;
      case 'html-hex':
        out += `&#x${hex(cp)};`;
        break;
      case 'html-dec':
        out += `&#${cp};`;
        break;
      case 'css':
        out += `\\${hex(cp, 1)} `;
        break;
      case 'python':
        out += cp > 0xffff ? `\\U${hex(cp, 8)}` : `\\u${hex(cp)}`;
        break;
    }
  }
  return style === 'uplus' ? out.replace(/ $/, '') : out;
}

/** \uXXXX（サロゲートペアもまとめる）・\u{...}・\UXXXXXXXX・U+XXXX・&#x..;・&#..;・\xXX を文字に戻す */
export function unicodeUnescape(text: string): string {
  let s = text.replace(/\\u\{([0-9a-fA-F]{1,6})\}/g, (m, h: string) => cp(m, parseInt(h, 16)));
  s = s.replace(/\\U([0-9a-fA-F]{8})/g, (m, h: string) => cp(m, parseInt(h, 16)));
  // 😀 のようなサロゲートペアは 2 つまとめて 1 文字に
  s = s.replace(/\\u([0-9a-fA-F]{4})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)));
  s = s.replace(/U\+([0-9a-fA-F]{4,6}) ?/g, (m, h: string) => cp(m, parseInt(h, 16)));
  s = s.replace(/&#x([0-9a-fA-F]{1,6});/g, (m, h: string) => cp(m, parseInt(h, 16)));
  s = s.replace(/&#([0-9]{1,7});/g, (m, d: string) => cp(m, parseInt(d, 10)));
  s = s.replace(/\\x([0-9a-fA-F]{2})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)));
  return s;
}
const cp = (m: string, n: number) => (n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff) ? m : String.fromCodePoint(n));

// ---- バイト列 ----

/** 1 行ごとにバイト列を表示する。表せない文字は知らせる */
export function showBytes(text: string, enc: Encoding, fmt: ByteFormat, perChar = false): Out {
  if (perChar) {
    const rows: string[] = [];
    const missing = new Set<string>();
    for (const ch of text) {
      if (ch === '\n') continue;
      const r = encode(ch, enc);
      if (r.missing.length) {
        missing.add(ch);
        rows.push(`${ch}\t（${enc === 'shift_jis' ? 'Shift_JIS' : enc} では表せません）`);
      } else rows.push(`${ch}\t${formatBytes(r.bytes, fmt)}`);
    }
    return missing.size ? { text: rows.join('\n'), note: `${missing.size} 種類の文字はこの文字コードで表せません` } : { text: rows.join('\n') };
  }
  const outLines: string[] = [];
  let missing = 0;
  for (const line of text.split('\n')) {
    const r = encode(line, enc);
    missing += r.missing.length;
    outLines.push(formatBytes(r.bytes, fmt));
  }
  return missing ? { text: outLines.join('\n'), note: `${missing} 文字はこの文字コードで表せないので ?（3F）にしました` } : { text: outLines.join('\n') };
}

/** バイト列（16 進）→ 文字 */
export function bytesToText(text: string, enc: Encoding): Out {
  const outLines: string[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) {
      outLines.push('');
      continue;
    }
    const b = parseBytes(line);
    if (!b) return { text, error: '16 進数のバイト列として読めません（例: E3 81 82、%E3%81%82、\\xE3\\x81\\x82）' };
    outLines.push(decode(b, enc, false)!);
  }
  return { text: outLines.join('\n') };
}
