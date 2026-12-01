import { describe, expect, test } from 'vitest';
import {
  buildPayload,
  emailPayload,
  EMPTY_FORMS,
  escapeIcal,
  escapeMecard,
  escapeVcard,
  escapeWifi,
  eventPayload,
  geoPayload,
  icalDate,
  normalizeTel,
  normalizeUrl,
  parseLatLng,
  smsPayload,
  snsPayload,
  summarize,
  telPayload,
  vcardPayload,
  wifiPayload,
  byteLength,
  type VcardForm,
} from '../src/lib/payload.ts';
import { parseContent } from '../src/lib/parse.ts';

const vc = (p: Partial<VcardForm>): VcardForm => ({ ...EMPTY_FORMS.vcard, ...p });

describe('URL', () => {
  test('スキームを補う', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com');
    expect(normalizeUrl('  https://a.jp/x  ')).toBe('https://a.jp/x');
    expect(normalizeUrl('http://a.jp')).toBe('http://a.jp');
    expect(normalizeUrl('//a.jp')).toBe('https://a.jp');
    expect(normalizeUrl('mailto:a@b.jp')).toBe('mailto:a@b.jp');
    expect(normalizeUrl('')).toBe('');
  });
  test('日本語を含む URL もそのまま', () => {
    expect(normalizeUrl('例え.jp/メニュー')).toBe('https://例え.jp/メニュー');
  });
});

describe('Wi-Fi', () => {
  test('基本形', () => {
    expect(wifiPayload({ ssid: 'Shop', auth: 'WPA', password: 'pass1234', hidden: false })).toBe('WIFI:T:WPA;S:Shop;P:pass1234;;');
  });
  test('特殊文字 \\ ; , : " をエスケープ', () => {
    expect(escapeWifi('a;b,c:d\\e"f')).toBe('a\\;b\\,c\\:d\\\\e\\"f');
    expect(wifiPayload({ ssid: 'My;Net', auth: 'WPA', password: 'p:a,s"s\\', hidden: false })).toBe('WIFI:T:WPA;S:My\\;Net;P:p\\:a\\,s\\"s\\\\;;');
  });
  test('16 進数だけの値はダブルクォートで囲む', () => {
    expect(wifiPayload({ ssid: 'cafe', auth: 'WPA', password: '12345678', hidden: false })).toBe('WIFI:T:WPA;S:"cafe";P:"12345678";;');
    // 奇数桁は 16 進として扱われないので囲まない
    expect(wifiPayload({ ssid: 'abc', auth: 'WPA', password: '1234567', hidden: false })).toBe('WIFI:T:WPA;S:abc;P:1234567;;');
  });
  test('パスワードなし・WEP・非表示', () => {
    expect(wifiPayload({ ssid: 'Free', auth: 'nopass', password: 'ignored', hidden: false })).toBe('WIFI:T:nopass;S:Free;;');
    expect(wifiPayload({ ssid: 'Old', auth: 'WEP', password: 'abcde', hidden: true })).toBe('WIFI:T:WEP;S:Old;P:abcde;H:true;;');
  });
  test('日本語の SSID', () => {
    expect(wifiPayload({ ssid: 'カフェ', auth: 'WPA', password: 'ｐａｓｓ', hidden: false })).toBe('WIFI:T:WPA;S:カフェ;P:ｐａｓｓ;;');
  });
  test('SSID が空なら空', () => {
    expect(wifiPayload({ ssid: '', auth: 'WPA', password: 'x', hidden: false })).toBe('');
  });
  test('作った文字列を解析すると元に戻る（往復）', () => {
    for (const [ssid, password] of [['My;Net', 'p:a,s"s\\'], ['cafe', '12345678'], ['ゲスト Wi-Fi', 'パス;ワード']]) {
      const p = parseContent(wifiPayload({ ssid, auth: 'WPA', password, hidden: true }));
      expect(p).toMatchObject({ type: 'wifi', ssid, password, auth: 'WPA', hidden: true });
    }
  });
});

describe('連絡先（vCard / MECARD）', () => {
  const taro = vc({ lastName: '山田', firstName: '太郎', lastKana: 'やまだ', firstKana: 'たろう', org: '株式会社サンプル', dept: '営業部', title: '課長', mobile: '090-1234-5678', phone: '０３（1234）5678', email: 'taro@example.com', url: 'example.com', postal: '100-0001', address: '東京都千代田区千代田1-1', note: 'よろしく;お願いします' });
  test('vCard 3.0 の各行', () => {
    const v = vcardPayload(taro);
    const lines = v.split('\n');
    expect(lines[0]).toBe('BEGIN:VCARD');
    expect(lines).toContain('VERSION:3.0');
    expect(lines).toContain('N:山田;太郎;;;');
    expect(lines).toContain('FN:山田 太郎');
    expect(lines).toContain('X-PHONETIC-LAST-NAME:やまだ');
    expect(lines).toContain('X-PHONETIC-FIRST-NAME:たろう');
    expect(lines).toContain('ORG:株式会社サンプル;営業部');
    expect(lines).toContain('TITLE:課長');
    expect(lines).toContain('TEL;TYPE=CELL:09012345678');
    expect(lines).toContain('TEL;TYPE=WORK,VOICE:0312345678');
    expect(lines).toContain('EMAIL;TYPE=INTERNET:taro@example.com');
    expect(lines).toContain('URL:https://example.com');
    expect(lines).toContain('ADR;TYPE=WORK:;;東京都千代田区千代田1-1;;;100-0001;');
    expect(lines).toContain('NOTE:よろしく\\;お願いします');
    expect(lines.at(-1)).toBe('END:VCARD');
  });
  test('エスケープ', () => {
    expect(escapeVcard('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    expect(escapeMecard('a:b;c,d\\e\nf')).toBe('a:b\\;c\\,d\\\\e f');
  });
  test('何も無ければ空・会社名だけでも作れる', () => {
    expect(vcardPayload(vc({}))).toBe('');
    expect(vcardPayload(vc({ org: 'ACME' }))).toContain('FN:ACME');
  });
  test('MECARD', () => {
    const m = vcardPayload({ ...taro, format: 'mecard' });
    expect(m.startsWith('MECARD:N:山田,太郎;SOUND:やまだ,たろう;TEL:09012345678;TEL:0312345678;EMAIL:taro@example.com;')).toBe(true);
    expect(m).toContain('NOTE:株式会社サンプル 営業部 課長 よろしく\\;お願いします');
    expect(m).toContain('ADR:〒100-0001 東京都千代田区千代田1-1');
    expect(m.endsWith(';;')).toBe(true);
  });
  test('MECARD は vCard より短い', () => {
    expect(byteLength(vcardPayload({ ...taro, format: 'mecard' }))).toBeLessThan(byteLength(vcardPayload(taro)));
  });
  test('vCard を解析すると氏名・ふりがな・電話・住所が戻る', () => {
    const p = parseContent(vcardPayload(taro));
    expect(p).toMatchObject({ type: 'contact', name: '山田 太郎', kana: 'やまだ たろう', org: '株式会社サンプル 営業部', title: '課長', emails: ['taro@example.com'], note: 'よろしく;お願いします' });
    if (p.type === 'contact') {
      expect(p.tels).toEqual(['09012345678', '0312345678']);
      expect(p.address).toBe('〒100-0001 東京都千代田区千代田1-1');
      expect(p.vcf).toContain('\r\nEND:VCARD\r\n');
    }
  });
  test('MECARD を解析すると .vcf が作れる', () => {
    const p = parseContent(vcardPayload({ ...taro, format: 'mecard' }));
    expect(p).toMatchObject({ type: 'contact', name: '山田 太郎', kana: 'やまだ たろう' });
    if (p.type === 'contact') expect(p.vcf).toContain('FN:山田 太郎');
  });
});

describe('メール・電話・SMS', () => {
  test('mailto', () => {
    expect(emailPayload({ to: 'a@b.jp', subject: '', body: '' })).toBe('mailto:a@b.jp');
    expect(emailPayload({ to: 'a@b.jp', subject: 'お問い合わせ', body: '1行目\n2行目&' })).toBe(`mailto:a@b.jp?subject=${encodeURIComponent('お問い合わせ')}&body=${encodeURIComponent('1行目\r\n2行目&')}`);
    expect(emailPayload({ to: ' ', subject: 'x', body: '' })).toBe('');
  });
  test('mailto を解析', () => {
    expect(parseContent(emailPayload({ to: 'a@b.jp', subject: '件名 です', body: 'a&b' }))).toEqual({ type: 'email', to: 'a@b.jp', subject: '件名 です', body: 'a&b' });
  });
  test('電話番号の正規化', () => {
    expect(normalizeTel('０３－１２３４－５６７８')).toBe('0312345678');
    expect(normalizeTel('+81 (3) 1234-5678')).toBe('+81312345678');
    expect(telPayload({ tel: '03-1234-5678' })).toBe('tel:0312345678');
    expect(telPayload({ tel: 'abc' })).toBe('');
  });
  test('SMS', () => {
    expect(smsPayload({ tel: '090-1111-2222', body: '' })).toBe('SMSTO:09011112222');
    expect(smsPayload({ tel: '090-1111-2222', body: '到着しました: 今' })).toBe('SMSTO:09011112222:到着しました: 今');
    expect(parseContent('SMSTO:09011112222:到着しました: 今')).toEqual({ type: 'sms', tel: '09011112222', body: '到着しました: 今' });
    expect(parseContent('sms:0901?body=hi%20there')).toEqual({ type: 'sms', tel: '0901', body: 'hi there' });
  });
});

describe('地図', () => {
  test('緯度経度の読み取り', () => {
    expect(parseLatLng('35.68, 139.76', '')).toEqual({ lat: 35.68, lng: 139.76 });
    expect(parseLatLng('３５．６８', '１３９．７６')).toEqual({ lat: 35.68, lng: 139.76 });
    expect(parseLatLng('91', '0')).toBeNull();
    expect(parseLatLng('abc', '1')).toBeNull();
  });
  test('Google マップのリンクと geo:', () => {
    expect(geoPayload({ mode: 'latlng', lat: '35.68123', lng: '139.76712', address: '', format: 'google' })).toBe('https://www.google.com/maps/search/?api=1&query=35.68123%2C139.76712');
    expect(geoPayload({ mode: 'latlng', lat: '35.68123', lng: '139.76712', address: '', format: 'geo' })).toBe('geo:35.68123,139.76712');
    expect(geoPayload({ mode: 'address', lat: '', lng: '', address: '東京駅', format: 'google' })).toBe(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('東京駅')}`);
    expect(geoPayload({ mode: 'address', lat: '', lng: '', address: '東京駅', format: 'geo' })).toBe(`geo:0,0?q=${encodeURIComponent('東京駅')}`);
  });
  test('geo: を解析', () => {
    expect(parseContent('geo:35.5,139.5')).toMatchObject({ type: 'geo', lat: 35.5, lng: 139.5 });
    expect(parseContent(`geo:0,0?q=${encodeURIComponent('東京駅')}`)).toMatchObject({ type: 'geo', lat: null, query: '東京駅' });
  });
});

describe('予定（VEVENT）', () => {
  test('日時の変換', () => {
    expect(icalDate('2026-12-01T09:30', false)).toBe('20261201T093000');
    expect(icalDate('2026-12-01', true)).toBe('20261201');
    expect(icalDate('2026-12-01', false)).toBe('20261201T000000');
    expect(icalDate('x', false)).toBe('');
    expect(escapeIcal('a,b;c\nd')).toBe('a\\,b\\;c\\nd');
  });
  test('時刻つき', () => {
    expect(eventPayload({ title: '説明会, 第1回', allDay: false, start: '2026-12-10T14:00', end: '2026-12-10T15:30', location: '本社 3F', description: '持ち物: なし' })).toBe(
      'BEGIN:VEVENT\nSUMMARY:説明会\\, 第1回\nDTSTART:20261210T140000\nDTEND:20261210T153000\nLOCATION:本社 3F\nDESCRIPTION:持ち物: なし\nEND:VEVENT',
    );
  });
  test('終日は DTEND が翌日（月末・年末も）', () => {
    expect(eventPayload({ title: '休業日', allDay: true, start: '2026-12-31', end: '', location: '', description: '' })).toContain('DTEND;VALUE=DATE:20270101');
    expect(eventPayload({ title: '連休', allDay: true, start: '2026-02-27', end: '2026-02-28', location: '', description: '' })).toContain('DTEND;VALUE=DATE:20260301');
  });
  test('終了が開始より前なら終了を入れない・必須が欠けたら空', () => {
    expect(eventPayload({ title: 'x', allDay: false, start: '2026-12-10T14:00', end: '2026-12-10T13:00', location: '', description: '' })).not.toContain('DTEND');
    expect(eventPayload({ title: '', allDay: false, start: '2026-12-10T14:00', end: '', location: '', description: '' })).toBe('');
  });
  test('解析すると .ics が作れる', () => {
    const p = parseContent(eventPayload({ title: '説明会', allDay: false, start: '2026-12-10T14:00', end: '', location: '本社', description: '1行目\n2行目' }));
    expect(p).toMatchObject({ type: 'event', title: '説明会', start: '2026/12/10 14:00', location: '本社', description: '1行目\n2行目' });
    if (p.type === 'event') expect(p.ics).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2.0\r\n/);
  });
});

describe('SNS', () => {
  test('ID から URL', () => {
    expect(snsPayload({ service: 'line-official', id: '@abc1234' })).toBe('https://line.me/R/ti/p/%40abc1234');
    expect(snsPayload({ service: 'line-official', id: 'abc1234' })).toBe('https://line.me/R/ti/p/%40abc1234');
    expect(snsPayload({ service: 'line-id', id: 'taro_y' })).toBe('https://line.me/R/ti/p/~taro_y');
    expect(snsPayload({ service: 'x', id: '@qrin' })).toBe('https://x.com/qrin');
    expect(snsPayload({ service: 'instagram', id: 'qrin.jp' })).toBe('https://www.instagram.com/qrin.jp/');
    expect(snsPayload({ service: 'youtube', id: '@ch' })).toBe('https://www.youtube.com/@ch');
    expect(snsPayload({ service: 'tiktok', id: 'a' })).toBe('https://www.tiktok.com/@a');
    expect(snsPayload({ service: 'threads', id: 'a' })).toBe('https://www.threads.net/@a');
    expect(snsPayload({ service: 'facebook', id: 'page' })).toBe('https://www.facebook.com/page');
  });
  test('URL を貼られたらそのまま', () => {
    expect(snsPayload({ service: 'line-url', id: 'https://line.me/ti/p/AbCd' })).toBe('https://line.me/ti/p/AbCd');
    expect(snsPayload({ service: 'x', id: 'https://x.com/abc' })).toBe('https://x.com/abc');
    expect(snsPayload({ service: 'x', id: '' })).toBe('');
  });
});

test('buildPayload と summarize', () => {
  const forms = { ...EMPTY_FORMS, url: { url: 'example.com' }, wifi: { ssid: 'G', auth: 'WPA' as const, password: 'p', hidden: false } };
  expect(buildPayload('url', forms)).toBe('https://example.com');
  expect(buildPayload('text', { ...forms, text: { text: '  そのまま  ' } })).toBe('  そのまま  ');
  expect(summarize('wifi', forms, buildPayload('wifi', forms))).toBe('Wi-Fi: G');
  expect(summarize('text', forms, 'あ'.repeat(70))).toHaveLength(61);
  expect(byteLength('あa')).toBe(4);
});
