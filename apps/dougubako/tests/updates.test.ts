/**
 * 更新情報と、各アプリのリピーター化の部品（apps/<id>/src/retention/）の整合を確かめる。
 * - 各アプリの latestUpdate は、更新情報のそのツールの最新日と同じ（NEW の出し分けが正しくなる）
 * - 「あわせて使うと便利」の行き先は、公開中の Web ツール
 * - 部品の共通ファイル（core・mount・style。index は差し込み場所がアプリごとに違う）は、どのアプリでも同じ中身
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS, toolDir } from '../src/data/tools.ts';
import { LATEST_UPDATE, UPDATES, latestFor } from '../src/data/updates.ts';
import { nextSeen, parseRecent } from '../src/lib/recent.ts';
import { updatesBody, UPDATES_PAGE } from '../src/updatesPage.ts';

const APPS = resolve(import.meta.dirname, '..', '..');
const web = TOOLS.filter((t) => t.kind === 'web' && t.status === 'live');
const retentionApps = ['dougubako', ...web.map(toolDir)];
const SHARED = ['core.ts', 'mount.ts', 'style.ts'];

const readCfg = (dir: string) => readFileSync(resolve(APPS, dir, 'src/retention/config.ts'), 'utf8');

describe('更新情報', () => {
  it('新しい順に並び、日付の形と対象のツールが正しい', () => {
    const ids = new Set([...TOOLS.map((t) => t.id), 'all', 'tools']);
    for (const u of UPDATES) {
      expect(u.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(ids.has(u.tool), u.tool).toBe(true);
      expect(u.title.length).toBeGreaterThan(0);
    }
    expect(UPDATES.map((u) => u.date)).toEqual([...UPDATES.map((u) => u.date)].sort().reverse());
    expect(LATEST_UPDATE).toBe(UPDATES[0].date);
  });

  it('ページ: 日付ごとの見出し・ツールへのリンク・既読にする日付', () => {
    const html = updatesBody({ siteUrl: 'https://x.test/bosai_site/tools/', base: '/bosai_site/tools/', appsRoot: '/bosai_site/', noindex: false, email: '', year: 2026, versions: {} });
    expect(html).toContain(`data-latest="${LATEST_UPDATE}"`);
    expect(html).toContain('<h1 id="hero-h">更新情報</h1>');
    expect(html).toContain('href="/bosai_site/hizuke/"');
    expect(html).toContain('href="/bosai_site/tools/desktop/#hikidashi"');
    expect(UPDATES_PAGE.path).toBe('updates/');
  });
});

describe('各アプリのリピーター化の部品', () => {
  it.each(retentionApps)('%s: 部品・Service Worker・manifest がある', (dir) => {
    for (const f of [...SHARED, 'index.ts', 'config.ts']) expect(existsSync(resolve(APPS, dir, 'src/retention', f)), `${dir}/${f}`).toBe(true);
    // inbound-signs は vite-plugin-pwa（workbox）の Service Worker をそのまま使う
    const pwaPlugin = readFileSync(resolve(APPS, dir, 'package.json'), 'utf8').includes('vite-plugin-pwa');
    expect(pwaPlugin || existsSync(resolve(APPS, dir, 'public/sw.js')), `${dir}/public/sw.js`).toBe(true);
    expect(existsSync(resolve(APPS, dir, 'public/manifest.webmanifest')) || existsSync(resolve(APPS, dir, 'index.html')), dir).toBe(true);
    const html = readFileSync(resolve(APPS, dir, 'index.html'), 'utf8');
    if (!pwaPlugin) expect(html, `${dir}: manifest のリンク`).toMatch(/rel="manifest"/);
  });

  it.each(retentionApps)('%s: 共通ファイルは dougubako と同じ中身', (dir) => {
    for (const f of SHARED) {
      expect(readFileSync(resolve(APPS, dir, 'src/retention', f), 'utf8'), `${dir}/${f}`).toBe(readFileSync(resolve(APPS, 'dougubako/src/retention', f), 'utf8'));
    }
  });

  it.each(retentionApps)('%s: latestUpdate は更新情報の最新日、行き先は公開中の Web ツール', (dir) => {
    const src = readCfg(dir);
    const id = src.match(/id: '([^']+)'/)![1];
    expect(id).toBe(dir === 'dougubako' ? 'tools' : web.find((t) => toolDir(t) === dir)!.id);
    const latest = src.match(/latestUpdate: '([^']+)'/)![1];
    expect(latest, dir).toBe(latestFor(id));
    const next = [...src.matchAll(/\{ id: '([^']+)', name: '([^']+)'/g)].map((m) => ({ id: m[1], name: m[2] }));
    for (const n of next) {
      const t = web.find((x) => x.id === n.id);
      expect(t, `${dir} → ${n.id}`).toBeDefined();
      expect(n.id).not.toBe(id);
      expect(n.name.startsWith(t!.name), `${dir} → ${n.name}（${t!.name}）`).toBe(true);
    }
    if (dir !== 'dougubako') expect(next.length, dir).toBeGreaterThanOrEqual(1);
  });
});

describe('最近使ったツール', () => {
  it('知っているツールだけを新しい順に、重複なしで', () => {
    const raw = JSON.stringify([
      { id: 'qrin', at: 1 },
      { id: 'tools', at: 9 },
      { id: 'hizuke', at: 5 },
      { id: 'qrin', at: 3 },
      { id: 'nope', at: 7 },
      null,
    ]);
    expect(parseRecent(raw).map((t) => t.id)).toEqual(['hizuke', 'qrin']);
    expect(parseRecent('壊れた値')).toEqual([]);
    expect(parseRecent(null)).toEqual([]);
  });

  it('更新情報の既読の日は進めるだけ（戻さない）', () => {
    expect(nextSeen(null, '2026-12-01')).toBe('2026-12-01');
    expect(nextSeen('"2026-11-01"', '2026-12-01')).toBe('2026-12-01');
    expect(nextSeen('"2027-01-01"', '2026-12-01')).toBe('2027-01-01');
    expect(nextSeen('{', '2026-12-01')).toBe('2026-12-01');
  });
});
