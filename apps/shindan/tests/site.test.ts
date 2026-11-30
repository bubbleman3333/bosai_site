import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { FORBIDDEN_TERMS, hasPlaceholders, PLACEHOLDER_OPERATOR, siteConfigFrom } from '../src/data/site';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('site', () => {
  it('使ってはいけない名称が画面・メタ・データに無い', () => {
    const root = resolve(__dirname, '..');
    const files = [...walk(join(root, 'src')), join(root, 'index.html')].filter(
      (f) => /\.(ts|tsx|html|css|json)$/.test(f) && !f.endsWith(join('data', 'site.ts')),
    );
    for (const f of files) {
      const s = readFileSync(f, 'utf8');
      for (const t of FORBIDDEN_TERMS) expect(s.includes(t), `${f} に「${t}」`).toBe(false);
    }
  });

  it('環境変数が無いと仮の文字', () => {
    const c = siteConfigFrom({});
    expect(c.operatorName).toBe(PLACEHOLDER_OPERATOR);
    expect(hasPlaceholders(c)).toBe(true);
    expect(c.gaId).toBeUndefined();
    const c2 = siteConfigFrom({ VITE_OPERATOR_NAME: '山田', VITE_CONTACT_URL: 'mailto:a@example.com', VITE_GA_ID: ' G-1 ' });
    expect(hasPlaceholders(c2)).toBe(false);
    expect(c2.gaId).toBe('G-1');
  });
});
