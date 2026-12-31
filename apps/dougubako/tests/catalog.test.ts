/**
 * ツール一覧のデータ（src/data/tools.ts）と、各アプリの実際のランディングページ・配布ファイルが一致しているかを確かめる。
 * 各アプリのソース（apps/<id>/src/site.ts の LANDINGS など）を直接読みこんで比べるので、
 * どこかのアプリで用途別ページが増えたり名前が変わったりすると、ここで気づける。
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '../src/data/categories.ts';
import { COMBOS } from '../src/data/combos.ts';
import { TOOLS, toolById, toolDir, type Tool } from '../src/data/tools.ts';

const APPS = resolve(import.meta.dirname, '../..');
const REPO = resolve(APPS, '..');
const read = (p: string) => readFileSync(resolve(APPS, p), 'utf8');

/** 用途別ページの一覧を持つモジュール（LANDINGS: { path }[]） */
const LANDING_SOURCES: Record<string, string> = {
  mojikazoe: 'mojikazoe/src/site.ts',
  hizuke: 'hizuke/src/site.ts',
  sanyo: 'sanyo/src/site.ts',
  chijimi: 'chijimi/src/site.ts',
  qrin: 'qrin/src/site.ts',
  tojiru: 'tojiru/src/site.ts',
  hiroba: 'hiroba/src/site.ts',
  kujibiki: 'kujibiki/src/site.ts',
  hakaru: 'hakaru/src/site.ts',
  iro: 'iro/src/site.ts',
  tatan: 'tatan/src/site.ts',
  nerau: 'nerau/src/site.ts',
  genba: 'genba/src/site.ts',
  tokei: 'tokei/src/site.ts',
  karada: 'karada/src/site.ts',
  kawaru: 'kawaru/src/site.ts',
  nenga: 'nenga/src/site.ts',
  kakeibo: 'kakeibo/src/site.ts',
  hyou: 'hyou/src/site.ts',
  mochimono: 'mochimono/src/site.ts',
  sumai: 'sumai/src/site.ts',
  rireki: 'rireki/src/site.ts',
  keigo: 'keigo/src/site.ts',
  drill: 'drill/src/site.ts',
  kinmu: 'kinmu/src/site.ts',
  atena: 'atena/src/site.ts',
  noshi: 'noshi/src/site.ts',
  kagi: 'kagi/src/site.ts',
  kondate: 'kondate/src/site.ts',
  shoumei: 'shoumei/src/site.ts',
  kuruma: 'kuruma/src/site.ts',
  oboeru: 'oboeru/src/site.ts',
  koyomi: 'koyomi/src/site.ts',
  hataraku: 'hataraku/src/site.ts',
  petto: 'petto/src/site.ts',
  sekiji: 'sekiji/src/site.ts',
  tedori: 'tedori-web/src/site.ts',
  'freelance-docs': 'freelance-docs/scripts/pages.mjs',
};

const web = TOOLS.filter((t) => t.kind === 'web' && t.status === 'live');

describe('公開中の Web ツール', () => {
  // GitHub Pages への配置は .github/workflows/hourly.yml の「for app in ...」で apps/<id>/dist を dist/<id> にコピーしている
  const workflow = readFileSync(resolve(REPO, '.github/workflows/hourly.yml'), 'utf8');
  // guide（記事サイト）はツールではないので一覧の対象外
  const loop = (workflow.match(/for app in ([^;]+);/)?.[1] ?? '').trim().split(/\s+/).filter((id) => id !== 'guide');
  // ループの外で配置しているもの（apps/<dir>/dist → dist/<id>）
  const outside = [...workflow.matchAll(/cp -r apps\/([a-z0-9-]+)\/dist dist\/([a-z0-9-]+)/g)].map((m) => ({ dir: m[1], id: m[2] }))
    .filter((o) => o.id !== 'tools');
  const deployed = [...loop, ...outside.map((o) => o.id)];

  it.each(web.map((t) => [t.id, t] as const))('%s は apps/ にあり、/bosai_site/<id>/ に配置されている', (id, t: Tool) => {
    expect(existsSync(resolve(APPS, toolDir(t), 'package.json'))).toBe(true);
    if (t.dir) expect(outside).toContainEqual({ dir: t.dir, id });
    else expect(loop).toContain(id);
  });

  it('Tedori: Web 版（/tedori/）と Chrome 拡張は別の id で、拡張は近日公開', () => {
    expect(toolById('tedori')).toMatchObject({ kind: 'web', status: 'live', dir: 'tedori-web' });
    expect(toolById('tedori-ext')).toMatchObject({ kind: 'extension', status: 'soon', name: 'Tedori' });
  });

  it('配置されている Web アプリはすべて一覧に載っている', () => {
    const listed = new Set(TOOLS.map((t) => t.id));
    expect(deployed.filter((id) => !listed.has(id))).toEqual([]);
  });

  it.each(Object.entries(LANDING_SOURCES))('%s の用途別ページが、アプリの LANDINGS と過不足なく一致する', async (id, file) => {
    const mod = (await import(resolve(APPS, file))) as { LANDINGS: { path: string }[]; DEFAULT_SITE_URL?: string };
    const actual = mod.LANDINGS.map((l) => l.path).sort();
    const ours = toolById(id)!.landings.map((l) => l.path).sort();
    expect(ours).toEqual(actual);
    if (mod.DEFAULT_SITE_URL) expect(mod.DEFAULT_SITE_URL).toMatch(new RegExp(`/${id}/$`));
  });

  it('用途別ページの一覧を持たないアプリ（tatekae・inbound-signs）は、データでもトップだけ', () => {
    expect(read('tatekae/src/site.ts')).not.toMatch(/export const LANDINGS/);
    expect(toolById('tatekae')!.landings).toEqual([]);
    expect(read('inbound-signs/scripts/lib/static.mjs')).toMatch(/\['', \.\.\.LEGAL_PAGES\]/);
    expect(toolById('inbound-signs')!.landings).toEqual([]);
  });

  it('shindan: 図鑑（types/）と英語版（en/）のページが生成される', async () => {
    const pages = read('shindan/src/lib/staticPages.ts');
    expect(pages).toContain('`${prefix}types/`');
    const { QUIZZES, quizPrefix } = (await import(resolve(APPS, 'shindan/src/quizzes/index.ts'))) as {
      QUIZZES: { slug: string; locale: string }[];
      quizPrefix: (q: { slug: string; locale: string }) => string;
    };
    const prefixes = QUIZZES.map(quizPrefix);
    for (const l of toolById('shindan')!.landings) {
      if (l.path === 'types/') continue;
      expect(prefixes).toContain(l.path);
    }
  });

  it('用途別ページのパスは相対で、末尾が / （重複なし）', () => {
    for (const t of TOOLS) {
      const paths = t.landings.map((l) => l.path);
      expect(new Set(paths).size).toBe(paths.length);
      for (const p of paths) expect(p).toMatch(/^[a-z0-9][a-z0-9/-]*\/$/);
    }
  });
});

describe('近日公開のツール', () => {
  const soon = TOOLS.filter((t) => t.status === 'soon');
  it.each(soon.map((t) => [t.id, t] as const))('%s はまだ公開されていない（公開したら status を live にする）', (_id, t: Tool) => {
    const dir = t.kind === 'extension' ? 'chrome-ext' : toolDir(t);
    if (t.kind === 'web') expect(existsSync(resolve(APPS, dir, 'dist')) && existsSync(resolve(APPS, dir, 'src/site.ts')) && t.landings.length > 0).toBe(false);
    expect(t.landings).toEqual([]);
  });
});

describe('デスクトップアプリ', () => {
  const desk = TOOLS.filter((t) => t.kind === 'desktop');
  it.each(desk.map((t) => [t.id, t] as const))('%s: 版と配布ファイル名が package.json（electron-builder）と一致する', (id, t: Tool) => {
    const pkg = JSON.parse(read(`${id}/package.json`));
    expect(t.desktop!.version).toBe(pkg.version);
    expect(pkg.productName).toBe(t.desktop!.file);
    expect(pkg.build.nsis.artifactName).toBe(`${t.desktop!.file}-Setup-\${version}.\${ext}`);
    expect(pkg.build.dmg.artifactName).toBe(`${t.desktop!.file}-\${version}-mac.\${ext}`);
    expect(pkg.build.linux.target).toBe('AppImage');
    // AppImage は既定（<productName>-<version>.AppImage）か、同じ形の明示
    expect([undefined, `${t.desktop!.file}-\${version}.\${ext}`]).toContain(pkg.build.linux.artifactName);
    expect(t.desktop!.tag).toBe(id);
  });
});

describe('データの整合', () => {
  it('id は重複しない', () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('どのカテゴリにも公開中のツールがある', () => {
    for (const c of CATEGORIES) expect(TOOLS.some((t) => t.status === 'live' && t.categories.includes(c.id)), c.id).toBe(true);
  });
  it('カテゴリの path は指定どおり', () => {
    expect(CATEGORIES.map((c) => c.path)).toEqual(['bunsho/', 'keisan/', 'gazou-pdf/', 'okane/', 'shigoto/', 'kurashi/', 'desktop/']);
  });
  it('デスクトップアプリはデスクトップカテゴリがメイン、それ以外はデスクトップに入らない', () => {
    for (const t of TOOLS) expect(t.categories[0] === 'desktop').toBe(t.kind === 'desktop');
  });
  it('組み合わせの各ステップは、実在するツール・用途別ページを指す', () => {
    for (const c of COMBOS) {
      for (const s of c.steps) {
        const t = toolById(s.tool);
        expect(t, `${c.id}: ${s.tool}`).toBeDefined();
        expect(t!.status).toBe('live');
        if (s.path) expect(t!.landings.map((l) => l.path), `${c.id}: ${s.tool}/${s.path}`).toContain(s.path);
      }
    }
  });
  it('公開日時は ISO 形式', () => {
    for (const t of TOOLS) expect(Number.isNaN(Date.parse(t.since))).toBe(false);
  });
});

describe('各アプリの「ほかの無料ツール」', () => {
  // 各アプリのフッター・ページ下部に出す関連ツールの一覧（apps/<id>/.../otherTools.ts）
  const FILES: Record<string, string> = {
    mojikazoe: 'mojikazoe/src/otherTools.ts',
    hizuke: 'hizuke/src/otherTools.ts',
    sanyo: 'sanyo/src/otherTools.ts',
    chijimi: 'chijimi/src/otherTools.ts',
    qrin: 'qrin/src/otherTools.ts',
    tatekae: 'tatekae/src/otherTools.ts',
    'freelance-docs': 'freelance-docs/src/config/otherTools.ts',
    'inbound-signs': 'inbound-signs/src/otherTools.ts',
    shindan: 'shindan/src/otherTools.ts',
    hiroba: 'hiroba/src/otherTools.ts',
    kujibiki: 'kujibiki/src/otherTools.ts',
    hakaru: 'hakaru/src/otherTools.ts',
    iro: 'iro/src/otherTools.ts',
    tatan: 'tatan/src/otherTools.ts',
    nerau: 'nerau/src/otherTools.ts',
    genba: 'genba/src/otherTools.ts',
    tokei: 'tokei/src/otherTools.ts',
    karada: 'karada/src/otherTools.ts',
    kawaru: 'kawaru/src/otherTools.ts',
    nenga: 'nenga/src/otherTools.ts',
    kakeibo: 'kakeibo/src/otherTools.ts',
    hyou: 'hyou/src/otherTools.ts',
    mochimono: 'mochimono/src/otherTools.ts',
    sumai: 'sumai/src/otherTools.ts',
    rireki: 'rireki/src/otherTools.ts',
    keigo: 'keigo/src/otherTools.ts',
    drill: 'drill/src/otherTools.ts',
    kinmu: 'kinmu/src/otherTools.ts',
    atena: 'atena/src/otherTools.ts',
    noshi: 'noshi/src/otherTools.ts',
    kagi: 'kagi/src/otherTools.ts',
    kondate: 'kondate/src/otherTools.ts',
    shoumei: 'shoumei/src/otherTools.ts',
    kuruma: 'kuruma/src/otherTools.ts',
    oboeru: 'oboeru/src/otherTools.ts',
    koyomi: 'koyomi/src/otherTools.ts',
    hataraku: 'hataraku/src/otherTools.ts',
    petto: 'petto/src/otherTools.ts',
    sekiji: 'sekiji/src/otherTools.ts',
    tedori: 'tedori-web/src/otherTools.ts',
  };

  it('公開中の Web ツールすべてにある（tojiru は別の作業で足す）', () => {
    expect(Object.keys(FILES).sort()).toEqual(web.map((t) => t.id).filter((id) => id !== 'tojiru').sort());
  });

  it.each(Object.entries(FILES))('%s: リンク先は公開中の別のツールで、名前はハブと同じ。入口は tools/', async (id, file) => {
    const mod = (await import(resolve(APPS, file))) as { OTHER_TOOLS: { id: string; label: string }[]; HUB_DIR: string; DEFAULT_APPS_ROOT: string };
    expect(mod.HUB_DIR).toBe('tools/');
    expect(mod.DEFAULT_APPS_ROOT).toBe('/bosai_site/');
    expect(mod.OTHER_TOOLS.length).toBeGreaterThanOrEqual(2);
    expect(mod.OTHER_TOOLS.length).toBeLessThanOrEqual(3);
    for (const o of mod.OTHER_TOOLS) {
      const t = toolById(o.id);
      expect(o.id).not.toBe(id);
      expect(t?.status, o.id).toBe('live');
      expect(t?.kind).toBe('web');
      expect(o.label).toBe(t!.label);
    }
  });
});
