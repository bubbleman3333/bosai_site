/**
 * 文字化けの推定と復元の試み。
 * 文字化けの多くは「ある文字コードで書いたバイト列を、別の文字コードで読んだ」もの。
 * 化けた文字列を「読み間違えた文字コード」でバイト列に戻し、「本来の文字コード」で読み直して、日本語らしさで候補を並べる。
 * あわせて、%E3%81%82 や あ のようなエスケープのまま表示されているものも候補にする。
 */
import { decode, encode, isLevel1Kanji, type Encoding } from './charset.ts';
import { base64ToBytes, htmlUnescape, unicodeUnescape, urlDecode } from './encode.ts';

export type Candidate = { id: string; label: string; text: string; score: number; lost: number };

type Pattern = { id: string; label: string; wrong: Encoding; right: Encoding };

/** よくある組み合わせ（[読み間違えた文字コード, 本来の文字コード]） */
export const PATTERNS: Pattern[] = [
  { id: 'utf8-as-sjis', label: 'UTF-8 を Shift_JIS で読んだもの（例: 縺ゅ≠）', wrong: 'shift_jis', right: 'utf-8' },
  { id: 'utf8-as-latin1', label: 'UTF-8 を Latin-1 で読んだもの（例: ã‚¢ï¼）', wrong: 'windows-1252', right: 'utf-8' },
  { id: 'sjis-as-latin1', label: 'Shift_JIS を Latin-1 で読んだもの（例: ‚±‚ñ‚É‚¿‚Í）', wrong: 'windows-1252', right: 'shift_jis' },
  { id: 'eucjp-as-sjis', label: 'EUC-JP を Shift_JIS で読んだもの（例: 、ウ、\ufffd）', wrong: 'shift_jis', right: 'euc-jp' },
  { id: 'sjis-as-eucjp', label: 'Shift_JIS を EUC-JP で読んだもの', wrong: 'euc-jp', right: 'shift_jis' },
  { id: 'utf8-as-eucjp', label: 'UTF-8 を EUC-JP で読んだもの（例: 瓦鴻）', wrong: 'euc-jp', right: 'utf-8' },
  { id: 'eucjp-as-latin1', label: 'EUC-JP を Latin-1 で読んだもの（例: ¤³¤ó）', wrong: 'windows-1252', right: 'euc-jp' },
];

/** 日本語の文章らしさ（1 文字あたりの点数）。高いほど自然 */
export function naturalness(s: string): number {
  if (!s) return 0;
  let score = 0;
  let n = 0;
  for (const ch of s) {
    n++;
    const c = ch.codePointAt(0)!;
    if (c === 0xfffd) score -= 6;
    else if (c < 0x20 && c !== 0x0a && c !== 0x09 && c !== 0x0d) score -= 6;
    else if (c >= 0x80 && c < 0xa0) score -= 6; // C1 制御文字
    else if (c >= 0x3041 && c <= 0x3096) score += 3; // ひらがな
    else if (c >= 0x30a1 && c <= 0x30fa) score += 2; // カタカナ
    else if (c === 0x30fc || c === 0x3001 || c === 0x3002 || (c >= 0x300c && c <= 0x300f)) score += 2; // ー、。「」
    else if (c >= 0xff61 && c <= 0xff9f) score -= 1.5; // 半角カナ（化けたときによく出る）
    else if (c >= 0x4e00 && c <= 0x9fff) score += isLevel1Kanji(ch) ? 2 : -0.5; // 第 1 水準の漢字はよく使う
    else if (c >= 0x20 && c < 0x7f) score += 1;
    else if (c === 0x0a || c === 0x09) score += 1;
    else if (c >= 0xa0 && c <= 0xff) score -= 1.5; // Latin-1 の記号・アクセント付き文字
    else if (c >= 0x2010 && c <= 0x203a) score -= 0.5; // ‚ „ † ‡ ‰ など
    else if (c >= 0xff01 && c <= 0xff5e) score += 1; // 全角英数
    else score -= 0.5;
  }
  return score / n;
}

/** 1 つの組み合わせで直してみる。バイト列に戻せない文字（lost）が多いほど元に戻りにくい */
export function tryPattern(text: string, p: Pattern): Candidate | null {
  const enc = encode(text, p.wrong);
  // 読み間違いで生まれた \ufffd は元のバイトがわからないので、戻せない
  const lost = enc.missing.length;
  const out = decode(enc.bytes, p.right, false);
  if (out === null || out === text) return null;
  return { id: p.id, label: p.label, text: out, score: naturalness(out), lost };
}

/** エスケープ・エンコードのまま表示されているものを戻す候補 */
function escapeCandidates(text: string): Candidate[] {
  const out: Candidate[] = [];
  const push = (id: string, label: string, t: string) => {
    if (t !== text) out.push({ id, label, text: t, score: naturalness(t), lost: 0 });
  };
  if (/%[0-9a-fA-F]{2}/.test(text)) push('url', 'URL エンコード（%E3%81%82 の形）を戻したもの', urlDecode(text, false).text);
  if (/\\u[0-9a-fA-F]{4}|\\u\{|&#x?[0-9a-fA-F]+;|U\+[0-9a-fA-F]{4}/.test(text)) push('unicode', 'Unicode エスケープ（\\u3042 の形）を戻したもの', unicodeUnescape(text));
  if (/&[a-z]+;/i.test(text)) push('html', 'HTML の文字参照（&amp; の形）を戻したもの', htmlUnescape(text));
  const t = text.trim();
  if (t.length >= 8 && /^[A-Za-z0-9+/=_\-\s]+$/.test(t) && /[A-Z]/.test(t) && /[a-z0-9]/.test(t)) {
    const b = base64ToBytes(t);
    if (b) {
      const s = decode(b, 'utf-8', true) ?? decode(b, 'shift_jis', true);
      if (s) push('base64', 'Base64 を戻したもの', s);
    }
  }
  return out;
}

/** \ufffd が入っているか（UTF-8 として読めなかったバイトは \ufffd になって失われ、文字列からは戻せない） */
export const hasReplacementChar = (text: string) => text.includes('\ufffd');

/** 候補を、日本語らしい順に並べる（元の文字列より自然なものだけ） */
export function guessMojibake(text: string, max = 5): { original: number; candidates: Candidate[] } {
  const original = naturalness(text);
  if (!text.trim()) return { original, candidates: [] };
  const all: Candidate[] = [];
  for (const p of PATTERNS) {
    const c = tryPattern(text, p);
    if (c) all.push(c);
  }
  all.push(...escapeCandidates(text));
  const ranked = all
    .map((c) => ({ ...c, score: c.score - (c.lost / Math.max(1, Array.from(text).length)) * 6 }))
    .filter((c) => c.score > original + 0.3)
    .sort((a, b) => b.score - a.score);
  return { original, candidates: ranked.slice(0, max) };
}

/** 一番それらしい候補で直す。直せないときは元のまま */
export function fixMojibake(text: string, patternId = 'auto'): { text: string; label: string | null } {
  if (patternId !== 'auto') {
    const p = PATTERNS.find((x) => x.id === patternId);
    const c = p ? tryPattern(text, p) : null;
    return c ? { text: c.text, label: c.label } : { text, label: null };
  }
  const g = guessMojibake(text, 1);
  return g.candidates[0] ? { text: g.candidates[0].text, label: g.candidates[0].label } : { text, label: null };
}

/** テスト用: 正しい文字列から、よくある文字化けを作る */
export function makeMojibake(text: string, right: Encoding, wrong: Encoding): string {
  return decode(encode(text, right).bytes, wrong, false)!;
}
