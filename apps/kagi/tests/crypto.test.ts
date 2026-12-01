import { describe, expect, it } from 'vitest';
import { compareChecksum, digest, digestText, formatDigest, hashFile, hmac, md5, Md5 } from '../src/lib/hash.ts';
import { base64ToBytes, base64ToText, Base64Error, bytesToBase64, fromHex, textToBase64, toHex, utf8 } from '../src/lib/encoding.ts';
import { formatId, makeUlid, makeUuidV7, parseUuid, ulidTime, ULID_RE, UUID_RE, uuidV4 } from '../src/lib/ids.ts';

const hex = (b: Uint8Array) => toHex(b);

describe('ハッシュ（既知のテストベクトル）', () => {
  it('MD5（RFC 1321 の付録 A.5）', () => {
    const v: [string, string][] = [
      ['', 'd41d8cd98f00b204e9800998ecf8427e'],
      ['a', '0cc175b9c0f1b6a831c399e269772661'],
      ['abc', '900150983cd24fb0d6963f7d28e17f72'],
      ['message digest', 'f96b697d7cb7938d525a2f31aaf161d0'],
      ['abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
      ['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 'd174ab98d277d9f5a5611c2c9f419d9f'],
      ['12345678901234567890123456789012345678901234567890123456789012345678901234567890', '57edf4a22be3c955ac49da2e2107b67a'],
    ];
    for (const [s, h] of v) expect(hex(md5(utf8(s)))).toBe(h);
    expect(hex(md5(utf8('あいう')))).toBe('df5c588826b00952db2ff6c8829cb086');
  });

  it('MD5 を分けて入れても一度に入れても同じ（64 バイトの境界・大きいデータ）', () => {
    const data = new Uint8Array(200_003).map((_, i) => (i * 31 + 7) & 0xff);
    const whole = hex(md5(data));
    for (const step of [1, 63, 64, 65, 1000, 65536]) {
      const m = new Md5();
      for (let i = 0; i < data.length; i += step) m.update(data.subarray(i, i + step));
      expect(hex(m.digest())).toBe(whole);
    }
    // 55・56・64 バイト（パディングの境目）
    expect(hex(md5(utf8('a'.repeat(55))))).toBe('ef1772b6dff9a122358552954ad0df65');
    expect(hex(md5(utf8('a'.repeat(56))))).toBe('3b0c8ac703f828b04c6c197006d17218');
    expect(hex(md5(utf8('a'.repeat(64))))).toBe('014842d480b571495a4a0363793f7367');
  });

  it('SHA-1・SHA-256・SHA-384・SHA-512（FIPS 180 の例）', async () => {
    expect(hex(await digestText('SHA-1', 'abc'))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(hex(await digestText('SHA-256', 'abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(hex(await digestText('SHA-256', ''))).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(hex(await digestText('SHA-256', 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'))).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
    expect(hex(await digestText('SHA-384', 'abc'))).toBe('cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7');
    expect(hex(await digestText('SHA-512', 'abc'))).toBe('ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f');
    // 日本語は UTF-8 で計算
    expect(hex(await digestText('SHA-256', 'あ'))).toBe(hex(await digest('SHA-256', new Uint8Array([0xe3, 0x81, 0x82]))));
    expect(formatDigest(await digestText('SHA-256', 'abc'), 'base64')).toBe('ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=');
    expect(formatDigest(await digestText('SHA-1', 'abc'), 'HEX')).toBe('A9993E364706816ABA3E25717850C26C9CD0D89D');
  });

  it('HMAC（RFC 4231 のテストケース 1・2、RFC 2202）', async () => {
    const key1 = new Uint8Array(20).fill(0x0b);
    const d1 = utf8('Hi There');
    expect(hex(await hmac('SHA-256', key1, d1))).toBe('b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7');
    expect(hex(await hmac('SHA-512', key1, d1))).toBe('87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854');
    const key2 = utf8('Jefe');
    const d2 = utf8('what do ya want for nothing?');
    expect(hex(await hmac('SHA-256', key2, d2))).toBe('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
    expect(hex(await hmac('SHA-384', key2, d2))).toBe('af45d2e376484031617f78d2b58a6b1b9c7ef464f5a01b47e42ec3736322445e8e2240ca5e69e2c78b3239ecfab21649');
    expect(hex(await hmac('SHA-1', key2, d2))).toBe('effcdf6ae5eb2fa2d27416d5f184df9c259a7c79');
    // 空の鍵でも計算できる
    expect(hex(await hmac('SHA-256', new Uint8Array(0), utf8('')))).toBe('b613679a0814d9ec772f95d778c35fc5ff1697c493715653c6c712144292c5ad');
  });

  it('ファイルのハッシュとチェックサムの照合（長さで種類を判別・大文字や空白・Base64 も）', async () => {
    const blob = new Blob([utf8('abc')]);
    const r = await hashFile(blob, ['MD5', 'SHA-1', 'SHA-256', 'SHA-512']);
    expect(hex(r.MD5!)).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(hex(r['SHA-256']!)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(compareChecksum('BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD  file.iso', r)).toEqual({ algo: 'SHA-256', match: true });
    expect(compareChecksum('900150983cd24fb0d6963f7d28e17f72', r)).toEqual({ algo: 'MD5', match: true });
    expect(compareChecksum('900150983cd24fb0d6963f7d28e17f73', r)).toEqual({ algo: 'MD5', match: false });
    expect(compareChecksum('ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=', r)).toEqual({ algo: 'SHA-256', match: true });
    expect(compareChecksum('', r).match).toBe(false);
    // 4MB を超えるファイル（分割して読む）
    const big = new Uint8Array(9 * 1024 * 1024 + 5).map((_, i) => i & 0xff);
    const rb = await hashFile(new Blob([big]), ['MD5', 'SHA-256']);
    expect(hex(rb.MD5!)).toBe(hex(md5(big)));
    expect(hex(rb['SHA-256']!)).toBe(hex(await digest('SHA-256', big)));
  });
});

describe('Base64・16 進', () => {
  it('RFC 4648 のテストベクトル', () => {
    const v: [string, string][] = [['', ''], ['f', 'Zg=='], ['fo', 'Zm8='], ['foo', 'Zm9v'], ['foob', 'Zm9vYg=='], ['fooba', 'Zm9vYmE='], ['foobar', 'Zm9vYmFy']];
    for (const [s, b] of v) {
      expect(textToBase64(s)).toBe(b);
      expect(base64ToText(b)).toBe(s);
    }
  });

  it('往復（日本語・絵文字・ランダムなバイト列・URL セーフ・= なし・改行入り）', () => {
    for (const s of ['こんにちは、世界', '𠮷野家🍣👨‍👩‍👧', 'a\nb\tc', '']) expect(base64ToText(textToBase64(s))).toBe(s);
    for (let n = 0; n < 70; n++) {
      const b = new Uint8Array(n).map(() => Math.floor(Math.random() * 256));
      expect(toHex(base64ToBytes(bytesToBase64(b)))).toBe(toHex(b));
      expect(toHex(base64ToBytes(bytesToBase64(b, { url: true })))).toBe(toHex(b));
    }
    expect(bytesToBase64(new Uint8Array([0xfb, 0xff]), { url: true })).toBe('-_8');
    expect(base64ToText('44GC\n44GE')).toBe('あい');
    expect(base64ToText('data:text/plain;base64,Zm9v')).toBe('foo');
  });

  it('壊れた入力は理由つきのエラー', () => {
    expect(() => base64ToBytes('Zm9v*')).toThrow(Base64Error);
    expect(() => base64ToBytes('Z')).toThrow(/長さ/);
    expect(() => base64ToText('/w==')).toThrow(/UTF-8/);
    expect(fromHex('de:ad be-ef')).toEqual(new Uint8Array([0xde, 0xad, 0xbe, 0xef]));
    expect(fromHex('abc')).toBeNull();
    expect(fromHex('zz')).toBeNull();
  });
});

describe('UUID・ULID', () => {
  it('UUID v4: 書式・版・バリアント、重複なし', () => {
    const set = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const u = uuidV4();
      expect(u).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      set.add(u);
    }
    expect(set.size).toBe(2000);
    expect(parseUuid(uuidV4())).toMatchObject({ version: 4, variant: 'RFC 9562（標準）' });
  });

  it('UUID v7: 書式・時刻が読める・同じミリ秒でも生成順に並ぶ（カウンターのあふれも）', () => {
    let t = 1_764_547_200_000; // 2025-12-01
    const gen = makeUuidV7(() => t);
    const list: string[] = [];
    for (let i = 0; i < 5000; i++) {
      if (i % 2000 === 0) t += 1;
      list.push(gen());
    }
    for (const u of list) expect(u).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect([...list].sort()).toEqual(list);
    expect(new Set(list).size).toBe(list.length);
    expect(parseUuid(list[0])!.time).toBe(1_764_547_200_001);
    // 時計が戻っても順序を保つ
    const g2 = makeUuidV7(() => t);
    const a = g2();
    t -= 1000;
    expect(g2() > a).toBe(true);
  });

  it('ULID: 書式（Crockford の Base32）・時刻・同じミリ秒でも単調増加', () => {
    let t = 1_469_918_176_385;
    const gen = makeUlid(() => t);
    const list = Array.from({ length: 3000 }, (_, i) => {
      if (i === 1500) t += 5;
      return gen();
    });
    for (const u of list) expect(u).toMatch(ULID_RE);
    expect(list[0].slice(0, 10)).toBe('01ARYZ6S41'); // ULID の仕様書の例と同じ時刻
    expect(ulidTime(list[0])).toBe(1_469_918_176_385);
    expect([...list].sort()).toEqual(list);
    expect(new Set(list).size).toBe(list.length);
    expect(ulidTime('not-a-ulid')).toBeNull();
  });

  it('UUID の読み取りと表記の変更', () => {
    expect(parseUuid('{F81D4FAE-7DEC-11D0-A765-00A0C91E6BF6}')).toMatchObject({ version: 1, variant: 'RFC 9562（標準）' });
    // RFC 9562 の v1 の例は 1997-02-03 17:43:12 UTC ごろ
    expect(new Date(parseUuid('f81d4fae-7dec-11d0-a765-00a0c91e6bf6')!.time!).toISOString().slice(0, 10)).toBe('1997-02-03');
    expect(parseUuid('00000000-0000-0000-0000-000000000000')!.variant).toBe('Nil UUID');
    expect(parseUuid('xyz')).toBeNull();
    const u = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
    expect(formatId(u, 'uuid4', { upper: true, hyphen: false, braces: true })).toBe('{F81D4FAE7DEC11D0A76500A0C91E6BF6}');
    expect(UUID_RE.test(u)).toBe(true);
  });
});
