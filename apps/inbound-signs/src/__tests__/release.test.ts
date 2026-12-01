import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { checkRelease, REQUIRED_DIST } from '../../scripts/lib/release.mjs';

const ok = { env: { VITE_SITE_URL: 'https://signs.example.com/', VITE_PREREGISTER_URL: 'https://forms.example/x' }, distFiles: [...REQUIRED_DIST], legal: { 'terms.html': '<p>記入済み</p>' }, dicts: { ja: { meta: { reviewed: true } } } };

describe('checkRelease', () => {
  it('すべて満たせばエラー・警告なし', () => {
    expect(checkRelease(ok)).toEqual({ errors: [], warnings: [] });
  });

  it('本番 URL・dist のファイル・法務ページの未記入をエラーにする', () => {
    const r = checkRelease({ ...ok, env: { VITE_SITE_URL: 'http://x.com' }, distFiles: ['index.html'], legal: { 'terms.html': '【事業者名】【連絡先】' } });
    expect(r.errors[0]).toContain('VITE_SITE_URL');
    expect(r.errors.some((e) => e.includes('dist/sw.js'))).toBe(true);
    expect(r.errors.some((e) => e.includes('terms.html') && e.includes('2 か所'))).toBe(true);
  });

  it('事前登録 URL 未設定・ネイティブ確認前の言語は警告（失敗にしない）', () => {
    const r = checkRelease({ ...ok, env: { VITE_SITE_URL: 'https://x.com/' }, dicts: { ja: { meta: { reviewed: true } }, en: { meta: { reviewed: false } } } });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toHaveLength(2);
    expect(r.warnings[1]).toContain('en');
  });
});

describe('CI 雛形', () => {
  it('YAML として読め、必要な手順がそろっている（.github には置かない）', () => {
    const y = parse(readFileSync(join(process.cwd(), 'ci', 'inbound-signs.yml.template'), 'utf8'));
    expect(y.defaults.run['working-directory']).toBe('apps/inbound-signs');
    expect(y.on.pull_request.paths).toEqual(['apps/inbound-signs/**']);
    const runs = y.jobs.test.steps.map((s: { run?: string }) => s.run ?? '').join('\n');
    for (const cmd of ['npm ci', 'npm run typecheck', 'npm run test:coverage', 'npm run build', 'npx playwright install --with-deps chromium', '--grep-invert @visual']) {
      expect(runs).toContain(cmd);
    }
    expect(JSON.stringify(y)).not.toMatch(/deploy|wrangler/i);
  });
});
