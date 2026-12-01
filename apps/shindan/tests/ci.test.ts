import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';

const root = resolve(__dirname, '..');

describe('ci/ の GitHub Actions 雛形', () => {
  it('YAML として読める', () => {
    for (const f of ['ci/shindan-ci.yml', 'ci/shindan-deploy.yml.example']) {
      const doc = parse(readFileSync(resolve(root, f), 'utf8'));
      expect(doc.jobs, f).toBeTruthy();
      expect(doc.on, f).toBeTruthy();
    }
  });

  it('CI は apps/shindan で verify を回し、Playwright のブラウザを入れる', () => {
    const doc = parse(readFileSync(resolve(root, 'ci/shindan-ci.yml'), 'utf8'));
    const steps = doc.jobs.verify.steps.map((s: { run?: string }) => s.run).filter(Boolean);
    expect(doc.jobs.verify.defaults.run['working-directory']).toBe('apps/shindan');
    expect(steps).toContain('npm run verify');
    expect(steps).toContain('npx playwright install --with-deps chromium');
  });

  it('リポジトリの .github/ には何も置いていない（このアプリから見て 2 つ上）', () => {
    expect(existsSync(resolve(root, '../../.github/workflows/shindan-ci.yml'))).toBe(false);
  });
});
