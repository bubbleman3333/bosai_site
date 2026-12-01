import { describe, expect, it } from 'vitest';
import { escapeWifi, wifiQrText } from '../lib/wifi';
import { encodeDecode } from './support/qrDecode';

describe('wifiQrText', () => {
  it.each([
    ['a\\b', 'a\\\\b'],
    ['a;b', 'a\\;b'],
    ['a,b', 'a\\,b'],
    ['a:b', 'a\\:b'],
    ['a"b', 'a\\"b'],
  ])('%s をエスケープ', (raw, esc) => {
    expect(escapeWifi(raw)).toBe(esc);
    expect(wifiQrText(raw, raw, 'WPA')).toBe(`WIFI:T:WPA;S:${esc};P:${esc};;`);
  });

  it('日本語の SSID', () => {
    expect(wifiQrText('さくら店のWi-Fi', 'pass1234', 'WPA')).toBe('WIFI:T:WPA;S:さくら店のWi-Fi;P:pass1234;;');
  });

  it('空の SSID は null、nopass は P を省く', () => {
    expect(wifiQrText('', 'x', 'WPA')).toBeNull();
    expect(wifiQrText('Free', 'ignored', 'nopass')).toBe('WIFI:T:nopass;S:Free;;');
  });

  it('Wi-Fi QR の文字列が QR として完全一致で読める', () => {
    const t = wifiQrText('Sakura;Guest', 'p@ss:"1,2\\3', 'WPA')!;
    expect(encodeDecode(t, 'M')).toBe(t);
  });
});
