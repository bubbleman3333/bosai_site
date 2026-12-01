import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, HISTORY_MAX, applyInit, parseSettings, pushHistory } from '../src/lib/storage.ts';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { OTHER_TOOLS } from '../src/otherTools.ts';
import { PRESETS, RANDOM_PRESETS } from '../src/lib/password.ts';

describe('設定と履歴', () => {
  it('壊れた保存値・型の違う値は既定値に戻す', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('x')).toEqual(DEFAULT_SETTINGS);
    const s = parseSettings({ theme: 'neon', tool: 'evil', pw: { length: 9999, upper: 'yes' }, clipClear: 7, history: true });
    expect(s.theme).toBe('auto');
    expect(s.tool).toBe('password');
    expect(s.pw.length).toBe(128);
    expect(s.pw.upper).toBe(true);
    expect(s.clipClear).toBe(0);
    expect(s.history).toBe(true);
  });

  it('既定では履歴を保存しない・クリップボードも消さない', () => {
    expect(DEFAULT_SETTINGS.history).toBe(false);
    expect(DEFAULT_SETTINGS.clipClear).toBe(0);
  });

  it('履歴は新しい順で上限つき', () => {
    let h = pushHistory([], ['a'], 'パスワード', 1);
    h = pushHistory(h, ['b', 'c'], 'PIN', 2);
    expect(h.map((x) => x.v)).toEqual(['b', 'c', 'a']);
    for (let i = 0; i < 200; i++) h = pushHistory(h, [String(i)], 'x', i);
    expect(h.length).toBe(HISTORY_MAX);
  });

  it('ランディングの指定（data-init）を反映する', () => {
    expect(applyInit(DEFAULT_SETTINGS, 'password', 'preset=wifi').pw).toMatchObject({ length: 20, symbols: false, excludeAmbiguous: true });
    expect(applyInit(DEFAULT_SETTINGS, 'password', 'preset=office&count=100').pwCount).toBe(100);
    expect(applyInit(DEFAULT_SETTINGS, 'passphrase', 'list=english').phrase.list).toBe('english');
    expect(applyInit(DEFAULT_SETTINGS, 'random', 'preset=api').random).toMatchObject({ fmt: 'hex', size: 32 });
    expect(applyInit(DEFAULT_SETTINGS, 'ids', 'kind=ulid').ids.kind).toBe('ulid');
    expect(applyInit(DEFAULT_SETTINGS, 'password', 'preset=nope&count=99999')).toEqual(DEFAULT_SETTINGS);
    // すべてのランディングの指定が有効
    for (const p of LANDINGS) {
      const q = new URLSearchParams(p.init);
      const preset = q.get('preset');
      if (preset) expect([...PRESETS, ...RANDOM_PRESETS].map((x) => x.id), p.path).toContain(preset);
      if (q.get('kind')) expect(['uuid4', 'uuid7', 'ulid']).toContain(q.get('kind'));
      if (q.get('list')) expect(['romaji', 'english', 'mix']).toContain(q.get('list'));
      if (q.get('algo')) expect(['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']).toContain(q.get('algo'));
    }
  });
});

describe('サイトの文言', () => {
  it('ランディングは 14〜18 ページで、path・title が重複しない', () => {
    expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
    expect(LANDINGS.length).toBeLessThanOrEqual(18);
    expect(new Set(ALL_PAGES.map((p) => p.path)).size).toBe(ALL_PAGES.length);
    for (const p of ALL_PAGES) {
      expect(p.description.length, p.path).toBeGreaterThan(70);
      expect(p.description.length, p.path).toBeLessThan(200);
      expect(p.faq.length, p.path).toBeGreaterThanOrEqual(3);
    }
  });
  it('メールアドレスをソースに書かない', () => {
    expect(JSON.stringify(ALL_PAGES)).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
  it('ほかの無料ツールは kawaru・qrin・kujibiki（dougubako と同じラベル）', () => {
    expect(OTHER_TOOLS.map((t) => [t.id, t.label]).sort()).toEqual([
      ['kawaru', '文字の変換・整形'],
      ['kujibiki', '抽選・ルーレット・チーム分け'],
      ['qrin', 'QR コードの作成・読み取り'],
    ]);
  });
});
