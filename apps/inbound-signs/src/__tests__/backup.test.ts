import { describe, expect, it } from 'vitest';
import { backupFileName, exportState, importState } from '../lib/backup';
import { emptyState, type AppState } from '../lib/state';
import { templateBlock } from '../lib/signDoc';

const sample = (): AppState => {
  const s = emptyState();
  s.profile = { ...s.profile, name: '居酒屋さくら', wifiSsid: 'Sakura', wifiPassword: 'pw' };
  s.menu = {
    categories: [{ ja: '料理', en: 'Food' }],
    items: [{ ja: '餃子', romaji: 'Gyoza', en: 'Dumplings', price: 500, allergens: ['wheat'], pictograms: ['pork'], category: 0 }],
    fx: { asOf: '2026-11-30', rates: [{ code: 'USD', yenPerUnit: 155 }] },
  };
  s.signDocs = [{ ...s.draft, id: 'doc1', name: '入口', blocks: [templateBlock('no-shoes')] }];
  s.prefs = { singleQr: true };
  return s;
};

describe('backup', () => {
  const now = new Date('2026-11-30T15:00:00Z');

  it('往復で状態が一致する', () => {
    const s = sample();
    const r = importState(exportState(s, now));
    expect(r).toEqual({ ok: true, state: s });
  });

  it('ファイル名', () => {
    expect(backupFileName(new Date(2026, 10, 30))).toBe('inbound-signs-backup-20261130.json');
  });

  it('4 種類の失敗理由', () => {
    expect(importState('x'.repeat(1_000_001))).toEqual({ ok: false, reason: 'too-large' });
    expect(importState('{not json')).toEqual({ ok: false, reason: 'not-json' });
    expect(importState(JSON.stringify({ app: 'other', schema: 2, state: {} }))).toEqual({ ok: false, reason: 'wrong-app' });
    expect(importState('[1,2]')).toEqual({ ok: false, reason: 'wrong-app' });
    expect(importState(JSON.stringify({ app: 'inbound-signs', schema: 3, state: {} }))).toEqual({ ok: false, reason: 'unknown-schema' });
  });

  it('state の中に不正な値が混じっていても落ちずに正規化される', () => {
    const bad = { app: 'inbound-signs', schema: 2, state: { schema: 2, profile: 'x', menu: { items: [{ ja: 1, price: 'free' }] }, signDocs: [null, 1], draft: 'x', prefs: 5 } };
    const r = importState(JSON.stringify(bad));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.menu.items[0]).toMatchObject({ ja: '', price: null });
      expect(r.state.signDocs).toEqual([]);
      expect(r.state.prefs).toEqual({ singleQr: false });
    }
  });

  it('__proto__ などのキーを含んでもプロトタイプが汚れない', () => {
    const text =
      '{"app":"inbound-signs","schema":2,"__proto__":{"polluted":1},"state":{"schema":2,"__proto__":{"polluted":2},"profile":{"__proto__":{"polluted":3},"name":"x"},"constructor":{"prototype":{"polluted":4}}}}';
    const r = importState(text);
    expect(r.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
    if (r.ok) {
      expect(Object.getPrototypeOf(r.state)).toBe(Object.prototype);
      expect((r.state as unknown as Record<string, unknown>).polluted).toBeUndefined();
      expect(r.state.profile.name).toBe('x');
    }
  });
});
