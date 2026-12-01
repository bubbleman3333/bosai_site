import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS } from '../src/data/tools.ts';
import { favs, parseFavs, toggled } from '../src/lib/favs.ts';
import { desktopAssets } from '../src/lib/links.ts';
import { detectOs } from '../src/lib/os.ts';
import {
  ALL_PAGES,
  CATEGORY_PAGES,
  TOP,
  bodyHtml,
  defaultAppsRoot,
  footerHtml,
  headHtml,
  mailtoHref,
  normalizeBase,
  normalizeSiteUrl,
  newest,
  robotsTxt,
  sitemapXml,
  structuredData,
  toolsIn,
  type SiteOpts,
} from '../src/site.ts';

const siteUrl = 'https://bubbleman3333.github.io/bosai_site/tools/';
const o: SiteOpts = { siteUrl, base: '/bosai_site/tools/', appsRoot: '/bosai_site/', noindex: false, email: 'contact@example.com', year: 2026, versions: {} };

type Ld = { '@type': string; [k: string]: any };
const ldOf = (html: string): Ld[] => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

describe('URL の設定', () => {
  it('公開 URL・base・アプリの置き場所', () => {
    expect(normalizeSiteUrl(undefined)).toBe(siteUrl);
    expect(normalizeSiteUrl('https://example.com/x')).toBe('https://example.com/x/');
    expect(normalizeBase('bosai_site/tools')).toBe('/bosai_site/tools/');
    expect(normalizeBase('/')).toBe('/');
    expect(defaultAppsRoot(siteUrl)).toBe('/bosai_site/');
  });
  it('mailto は正しい形のときだけ', () => {
    expect(mailtoHref('a@b.jp', '件名')).toBe(`mailto:a@b.jp?subject=${encodeURIComponent('件名')}`);
    expect(mailtoHref('', 'x')).toBe('');
    expect(mailtoHref('no-at', 'x')).toBe('');
  });
});

describe('ページ', () => {
  it('トップ・7 カテゴリ・更新情報・規約 2 ページ', () => {
    expect(ALL_PAGES.map((p) => p.path)).toEqual(['', 'bunsho/', 'keisan/', 'gazou-pdf/', 'okane/', 'shigoto/', 'kurashi/', 'desktop/', 'updates/', 'terms/', 'privacy/']);
  });

  it.each(ALL_PAGES.map((p) => [p.path || '(top)', p] as const))('%s: title・description・canonical・OGP', (_n, p) => {
    const h = headHtml(p, o);
    expect(h).toContain(`<link rel="canonical" href="${siteUrl}${p.path}">`);
    expect(h).toContain(`<meta property="og:url" content="${siteUrl}${p.path}">`);
    expect(h).toContain(`<meta property="og:image" content="${siteUrl}og.png">`);
    expect(h).toContain('index, follow');
    expect(p.title.length).toBeLessThanOrEqual(70);
    expect(p.description.length).toBeGreaterThan(50);
  });

  it('title と description はページごとに違う', () => {
    expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
    expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
  });

  it('noindex のとき', () => {
    expect(headHtml(TOP, { ...o, noindex: true })).toContain('noindex, nofollow');
    expect(robotsTxt({ siteUrl, noindex: true })).toContain('Disallow: /');
  });
});

describe('構造化データ', () => {
  it('トップ: WebSite（サイト内検索）・ItemList・FAQPage', () => {
    const ld = ldOf(headHtml(TOP, o));
    expect(ld.map((x) => x['@type'])).toEqual(['WebSite', 'ItemList', 'FAQPage']);
    const site = ld[0];
    expect(site.potentialAction.target.urlTemplate).toBe(`${siteUrl}?q={search_term_string}`);
    const list = ld[1];
    expect(list.itemListElement.length).toBe(TOOLS.filter((t) => t.status === 'live').length);
    expect(list.itemListElement[0].position).toBe(1);
    for (const it of list.itemListElement as { url: string }[]) expect(it.url).toMatch(/^https:\/\/bubbleman3333\.github\.io\/bosai_site\//);
  });

  it.each(CATEGORY_PAGES.map((p) => [p.path, p] as const))('%s: BreadcrumbList と ItemList', (_n, p) => {
    const ld = structuredData(p, o) as Ld[];
    const crumbs = ld.find((x) => x['@type'] === 'BreadcrumbList')!;
    expect(crumbs.itemListElement.map((x: { item: string }) => x.item)).toEqual([siteUrl, `${siteUrl}${p.path}`]);
    const list = ld.find((x) => x['@type'] === 'ItemList')!;
    expect(list.itemListElement.length).toBe(toolsIn(p.category!).filter((t) => t.status === 'live').length);
  });

  it('デスクトップ: SoftwareApplication（版とダウンロード先）', () => {
    const p = CATEGORY_PAGES.find((x) => x.path === 'desktop/')!;
    const apps = (structuredData(p, { ...o, versions: { hikidashi: '9.9.9' } }) as Ld[]).filter((x) => x['@type'] === 'SoftwareApplication');
    expect(apps.map((a) => a.name)).toEqual(['Hikidashi', 'Shotdana', 'Komado']);
    expect(apps[0].softwareVersion).toBe('9.9.9');
    expect(apps[0].downloadUrl).toBe('https://github.com/bubbleman3333/bosai_site/releases/tag/hikidashi-v9.9.9');
  });

  it('JSON-LD の中の < はエスケープされる', () => {
    expect(headHtml(TOP, o)).not.toMatch(/application\/ld\+json">[^<]*<(?!\/script)/);
  });
});

describe('本文のリンク', () => {
  const hrefsOf = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));

  it.each(ALL_PAGES.map((p) => [p.path || '(top)', p] as const))('%s: リンク先はハブ内・各アプリ・GitHub・mailto のどれか', (_n, p) => {
    for (const h of hrefsOf(bodyHtml(p, o) + footerHtml(o))) {
      expect(h).toMatch(/^(\/bosai_site\/|https:\/\/github\.com\/bubbleman3333\/bosai_site\/|mailto:)/);
    }
  });

  it('トップから公開中の全ツールと全カテゴリへリンクしている', () => {
    const h = new Set(hrefsOf(bodyHtml(TOP, o)));
    for (const t of TOOLS.filter((x) => x.status === 'live')) {
      expect(h.has(t.kind === 'desktop' ? `/bosai_site/tools/desktop/#${t.id}` : `/bosai_site/${t.id}/`), t.id).toBe(true);
    }
    for (const c of CATEGORY_PAGES) expect(h.has(`/bosai_site/tools/${c.path}`)).toBe(true);
  });

  it('カテゴリページには、そのカテゴリの全ツールの全用途別ページへのリンクがある', () => {
    for (const p of CATEGORY_PAGES.filter((x) => x.path !== 'desktop/')) {
      const h = new Set(hrefsOf(bodyHtml(p, o)));
      for (const t of toolsIn(p.category!)) for (const l of t.landings) expect(h.has(`/bosai_site/${t.id}/${l.path}`), `${p.path} → ${t.id}/${l.path}`).toBe(true);
    }
  });

  it.each(ALL_PAGES.map((p) => [p.path || '(top)', p] as const))('%s: ページ内の id が重複しない', (_n, p) => {
    const ids = [...(bodyHtml(p, o) + footerHtml(o)).matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]);
  });

  it('新着は公開日時の新しい順', () => {
    const n = newest(TOOLS.length);
    for (let i = 1; i < n.length; i++) expect(n[i - 1].since >= n[i].since).toBe(true);
  });

  it('フッター: お問い合わせはビルド時のメールアドレスから。未設定なら準備中', () => {
    expect(footerHtml(o)).toContain('mailto:contact@example.com?subject=');
    expect(footerHtml({ ...o, email: '' })).toContain('お問い合わせ（準備中）');
    expect(footerHtml(o)).toContain('【運営者名】');
  });

  it('規約ページの運営者名は【運営者名】のまま、連絡先は未設定なら【連絡先】', () => {
    for (const p of ALL_PAGES.filter((x) => x.kind === 'legal')) {
      expect(bodyHtml(p, o)).toContain('【運営者名】');
      expect(bodyHtml(p, { ...o, email: '' })).toContain('【連絡先】');
    }
  });
});

describe('sitemap', () => {
  it('全ページを含む', () => {
    const xml = sitemapXml(o, '2026-12-01');
    for (const p of ALL_PAGES) expect(xml).toContain(`<loc>${siteUrl}${p.path}</loc>`);
    expect(robotsTxt(o)).toContain(`Sitemap: ${siteUrl}sitemap.xml`);
  });
});

describe('デスクトップアプリの配布ファイル', () => {
  it('GitHub Releases のタグ <id>-v<版> と electron-builder のファイル名', () => {
    const a = desktopAssets(TOOLS.find((t) => t.id === 'komado')!, '0.1.0');
    expect(a.map((x) => x.url)).toEqual([
      'https://github.com/bubbleman3333/bosai_site/releases/download/komado-v0.1.0/Komado-Setup-0.1.0.exe',
      'https://github.com/bubbleman3333/bosai_site/releases/download/komado-v0.1.0/Komado-0.1.0-mac.dmg',
      'https://github.com/bubbleman3333/bosai_site/releases/download/komado-v0.1.0/Komado-0.1.0.AppImage',
    ]);
  });
  it('OS の推定', () => {
    expect(detectOs('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(detectOs('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)')).toBe('mac');
    expect(detectOs('Mozilla/5.0 (X11; Linux x86_64)')).toBe('linux');
    expect(detectOs('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile')).toBeNull();
    expect(detectOs('Mozilla/5.0 (Linux; Android 14) Mobile')).toBeNull();
  });
});

describe('お気に入り', () => {
  it('保存値の読み取り（壊れた値・知らない id・重複を捨てる）', () => {
    expect(parseFavs(null)).toEqual([]);
    expect(parseFavs('{')).toEqual([]);
    expect(parseFavs('{"a":1}')).toEqual([]);
    expect(parseFavs('["qrin","nope","qrin",3,"sanyo"]')).toEqual(['qrin', 'sanyo']);
  });
  it('切り替え', () => {
    expect(toggled([], 'qrin')).toEqual(['qrin']);
    expect(toggled(['qrin', 'sanyo'], 'qrin')).toEqual(['sanyo']);
  });
  it('localStorage が使えない環境でもこわれない', () => {
    expect(() => favs.toggle('qrin')).not.toThrow();
  });
});

describe('ソースにメールアドレスを書かない', () => {
  it('src・index.html にメールアドレスがない', () => {
    const root = resolve(import.meta.dirname, '..');
    const files: string[] = [join(root, 'index.html')];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else files.push(p);
      }
    };
    walk(join(root, 'src'));
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
});
