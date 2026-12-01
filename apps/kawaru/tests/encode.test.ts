import { describe, expect, it } from 'vitest';
import { decode, encode, formatBytes, inSjis, isLevel1Kanji, parseBytes } from '../src/lib/charset.ts';
import { base64Decode, base64Encode, bytesToText, htmlEscape, htmlUnescape, showBytes, unicodeEscape, unicodeUnescape, urlDecode, urlEncode } from '../src/lib/encode.ts';
import { fixMojibake, guessMojibake, makeMojibake, naturalness } from '../src/lib/mojibake.ts';

describe('Shift_JIS・EUC-JP のバイト列', () => {
  it('代表的な文字の Shift_JIS', () => {
    const hex = (s: string) => formatBytes(encode(s, 'shift_jis').bytes, 'hex');
    expect(hex('あ')).toBe('82 A0');
    expect(hex('漢')).toBe('8A BF');
    expect(hex('ｱ')).toBe('B1');
    expect(hex('A')).toBe('41');
    expect(hex('①')).toBe('87 40');
    expect(hex('髙')).toBe('FB FC');
    expect(hex('ー')).toBe('81 5B');
    expect(hex('～')).toBe('81 60');
  });
  it('Shift_JIS で表せない文字（絵文字・𠮷）は ? にして知らせる', () => {
    const r = encode('a😀𠮷b', 'shift_jis');
    expect(formatBytes(r.bytes, 'hex')).toBe('61 3F 3F 62');
    expect(r.missing).toEqual(['😀', '𠮷']);
    expect(inSjis('😀')).toBe(false);
    expect(inSjis('あ')).toBe(true);
  });
  it('往復（Shift_JIS・EUC-JP・UTF-8・UTF-16）', () => {
    const s = 'こんにちは、世界！ABC ｶﾀｶﾅ 髙橋 ①';
    for (const enc of ['shift_jis', 'utf-8', 'utf-16be', 'utf-16le'] as const) expect(decode(encode(s, enc).bytes, enc)).toBe(s);
    const e = 'こんにちは、世界！ABC ｶﾀｶﾅ';
    expect(decode(encode(e, 'euc-jp').bytes, 'euc-jp')).toBe(e);
    expect(formatBytes(encode('あ', 'euc-jp').bytes, 'hex')).toBe('A4 A2');
  });
  it('UTF-8・UTF-16 はサロゲートペアも正しく', () => {
    expect(formatBytes(encode('😀', 'utf-8').bytes, 'hex')).toBe('F0 9F 98 80');
    expect(formatBytes(encode('😀', 'utf-16be').bytes, 'hex')).toBe('D8 3D DE 00');
  });
  it('バイト列の表示形式と読み取り', () => {
    const b = encode('あ', 'utf-8').bytes;
    expect(formatBytes(b, 'percent')).toBe('%E3%81%82');
    expect(formatBytes(b, 'escape')).toBe('\\xE3\\x81\\x82');
    expect(formatBytes(b, 'decimal')).toBe('227 129 130');
    for (const s of ['E3 81 82', '%E3%81%82', '\\xE3\\x81\\x82', 'e38182', '0xE3,0x81,0x82']) expect(Array.from(parseBytes(s)!)).toEqual([0xe3, 0x81, 0x82]);
    expect(parseBytes('xyz')).toBeNull();
    expect(parseBytes('E3 8')).toBeNull();
  });
  it('第 1 水準の漢字の判定', () => {
    expect(isLevel1Kanji('亜')).toBe(true);
    expect(isLevel1Kanji('縺')).toBe(false);
    expect(isLevel1Kanji('あ')).toBe(false);
  });
});

describe('URL エンコード', () => {
  it('往復（日本語・記号・絵文字）', () => {
    const s = '東京 ラーメン&page=1/😀';
    const e = urlEncode(s).text;
    expect(e).toBe('%E6%9D%B1%E4%BA%AC%20%E3%83%A9%E3%83%BC%E3%83%A1%E3%83%B3%26page%3D1%2F%F0%9F%98%80');
    expect(urlDecode(e).text).toBe(s);
  });
  it('URL の形を残す・空白を + に・英数字も', () => {
    expect(urlEncode('https://a.jp/?q=あ い', 'uri').text).toBe('https://a.jp/?q=%E3%81%82%20%E3%81%84');
    expect(urlEncode('あ い', 'component', true).text).toBe('%E3%81%82+%E3%81%84');
    expect(urlEncode('A', 'all').text).toBe('%41');
    expect(urlDecode('a+b', true).text).toBe('a b');
    expect(urlDecode('a+b', false).text).toBe('a+b');
  });
  it('壊れた %XX は読めるところだけ戻して知らせる・Shift_JIS も読める', () => {
    const r = urlDecode('%E3%81%82%E3%81%ZZ%FF');
    expect(r.text).toBe('あ\ufffd%ZZ\ufffd');
    expect(r.note).toMatch(/2 か所/);
    expect(urlDecode('%82%A0', true, 'shift_jis').text).toBe('あ');
    expect(urlDecode('100%').text).toBe('100%');
  });
  it('対になっていないサロゲートがあっても止まらない', () => {
    const r = urlEncode('a\ud800b');
    expect(r.text).toBe('a%EF%BF%BDb');
    expect(r.note).toBeTruthy();
  });
});

describe('Base64', () => {
  it('往復（UTF-8・絵文字・空）', () => {
    const s = 'こんにちは、世界！😀';
    expect(base64Encode('こんにちは、世界！').text).toBe('44GT44KT44Gr44Gh44Gv44CB5LiW55WM77yB');
    expect(base64Decode(base64Encode(s).text).text).toBe(s);
    expect(base64Encode('').text).toBe('');
    expect(base64Decode('').text).toBe('');
  });
  it('URL 用・折り返し・改行や空白の混ざった入力', () => {
    const e = base64Encode('???>>>', { urlSafe: true }).text;
    expect(e).toBe('Pz8_Pj4-');
    expect(base64Decode(e).text).toBe('???>>>');
    expect(base64Encode('a'.repeat(100), { wrap: 76 }).text.split('\n')[0]).toHaveLength(76);
    expect(base64Decode('44GT44KT\n44Gr44Gh 44Gv').text).toBe('こんにちは');
    expect(base64Decode('data:text/plain;base64,YWJj').text).toBe('abc');
  });
  it('Shift_JIS で書き出し・読み取り。UTF-8 で読めないときは Shift_JIS を試す', () => {
    const e = base64Encode('あ', { enc: 'shift_jis' }).text;
    expect(e).toBe('gqA=');
    expect(base64Decode(e, 'shift_jis').text).toBe('あ');
    const r = base64Decode(e);
    expect(r.text).toBe('あ');
    expect(r.note).toMatch(/Shift_JIS/);
  });
  it('Base64 でない文字はエラー', () => {
    expect(base64Decode('あいう').error).toBeTruthy();
    expect(base64Decode('a').error).toBeTruthy();
  });
});

describe('HTML・Unicode エスケープ', () => {
  it('HTML エスケープの往復', () => {
    const s = `<a href="x">Tom & 'Jerry'</a>`;
    expect(htmlEscape(s)).toBe('&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;');
    expect(htmlUnescape(htmlEscape(s))).toBe(s);
    expect(htmlEscape('a\nb', { nl2br: true })).toBe('a<br>\nb');
    expect(htmlUnescape('&#x3042;&#12354;&copy;&unknown;&#0;&#x110000;')).toBe('ああ©&unknown;&#0;&#x110000;');
  });
  it('Unicode エスケープの往復（サロゲートペア・各形式）', () => {
    const s = 'あA😀\\';
    expect(unicodeEscape(s, 'js')).toBe('\\u3042A\\uD83D\\uDE00\\u005C');
    expect(unicodeEscape('あ😀', 'es6')).toBe('\\u{3042}\\u{1F600}');
    expect(unicodeEscape('あ😀', 'python')).toBe('\\u3042\\U0001F600');
    expect(unicodeEscape('あ😀', 'uplus')).toBe('U+3042 U+1F600');
    expect(unicodeEscape('あ', 'html-dec')).toBe('&#12354;');
    expect(unicodeEscape('あ', 'css')).toBe('\\3042 ');
    expect(unicodeEscape('A', 'js', true)).toBe('\\u0041');
    for (const st of ['js', 'es6', 'python', 'uplus', 'html-hex', 'html-dec'] as const) expect(unicodeUnescape(unicodeEscape('あい😀か\u3099', st))).toBe('あい😀か\u3099');
    expect(unicodeUnescape(unicodeEscape(s, 'js'))).toBe(s);
  });
});

describe('バイト列の表示', () => {
  it('行ごと・1 文字ずつ・表せない文字のお知らせ', () => {
    expect(showBytes('あ\nA', 'utf-8', 'hex').text).toBe('E3 81 82\n41');
    const r = showBytes('あ😀', 'shift_jis', 'hex', true);
    expect(r.text).toBe('あ\t82 A0\n😀\t（Shift_JIS では表せません）');
    expect(r.note).toBeTruthy();
    expect(bytesToText('E3 81 82\n82 A0', 'utf-8').text).toBe('あ\n\ufffd\ufffd');
    expect(bytesToText('82 A0', 'shift_jis').text).toBe('あ');
    expect(bytesToText('ZZ', 'utf-8').error).toBeTruthy();
  });
});

describe('文字化けの推定と復元', () => {
  const S = '文字化けのテストです。';
  it.each([
    ['utf-8', 'windows-1252', 'utf8-as-latin1'],
    ['shift_jis', 'windows-1252', 'sjis-as-latin1'],
    ['euc-jp', 'shift_jis', 'eucjp-as-sjis'],
    ['euc-jp', 'windows-1252', 'eucjp-as-latin1'],
  ] as const)('%s を %s で読んだ文字化けを元に戻す', (right, wrong, id) => {
    const m = makeMojibake(S, right, wrong);
    expect(m).not.toBe(S);
    const g = guessMojibake(m);
    expect(g.candidates[0].id).toBe(id);
    expect(g.candidates[0].text).toBe(S);
    expect(fixMojibake(m).text).toBe(S);
    expect(fixMojibake(m, id).text).toBe(S);
  });
  it('UTF-8 を Shift_JIS で読んだもの（縺ゅ）', () => {
    const m = makeMojibake('こんにちは', 'utf-8', 'shift_jis');
    expect(m).toBe('縺薙ｓ縺ｫ縺｡縺ｯ');
    expect(fixMojibake(m).text).toBe('こんにちは');
  });
  it('エスケープのまま表示されているものも候補にする', () => {
    expect(fixMojibake('%E3%81%93%E3%82%93%E3%81%AB%E3%81%A1%E3%81%AF').text).toBe('こんにちは');
    expect(fixMojibake('\\u3053\\u3093\\u306b\\u3061\\u306f').text).toBe('こんにちは');
    expect(fixMojibake('44GT44KT44Gr44Gh44Gv').text).toBe('こんにちは');
  });
  it('ふつうの文章は直さない', () => {
    expect(guessMojibake('今日はいい天気ですね。Hello!').candidates).toEqual([]);
    expect(fixMojibake('今日はいい天気ですね。').label).toBeNull();
    expect(guessMojibake('').candidates).toEqual([]);
  });
  it('日本語らしさの点数は、化けた文字列より元の文章が高い', () => {
    expect(naturalness(S)).toBeGreaterThan(naturalness(makeMojibake(S, 'utf-8', 'shift_jis')));
  });
});
