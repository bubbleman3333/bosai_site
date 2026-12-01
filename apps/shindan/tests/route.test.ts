import { describe, expect, it } from 'vitest';
import { normalizeBase, parseRoute, topPath, typePath } from '../src/lib/route';

describe('parseRoute', () => {
  it('/ は top', () => {
    expect(parseRoute('/')).toEqual({ name: 'top' });
    expect(parseRoute('/index.html')).toEqual({ name: 'top' });
  });

  it('/t/<id>/ と末尾スラッシュなしは type', () => {
    expect(parseRoute('/t/go-say/')).toEqual({ name: 'type', id: 'go-say' });
    expect(parseRoute('/t/go-say')).toEqual({ name: 'type', id: 'go-say' });
    expect(parseRoute('/t/go-say/index.html')).toEqual({ name: 'type', id: 'go-say' });
  });

  it('未知のパスは notfound（id の実在チェックは別）', () => {
    expect(parseRoute('/foo')).toEqual({ name: 'notfound' });
    expect(parseRoute('/t/')).toEqual({ name: 'notfound' });
    expect(parseRoute('/t/go-say/extra/')).toEqual({ name: 'notfound' });
    // 形式は合うが実在しない id は type として返し、画面側で 404 にする
    expect(parseRoute('/t/unknown/')).toEqual({ name: 'notfound' });
    expect(parseRoute('/t/foo-bar/')).toEqual({ name: 'type', id: 'foo-bar' });
  });

  it('サブパス（VITE_BASE）でも解釈できる', () => {
    expect(parseRoute('/shindan/', '/shindan/')).toEqual({ name: 'top' });
    expect(parseRoute('/shindan', '/shindan/')).toEqual({ name: 'top' });
    expect(parseRoute('/shindan/t/dig-buy/', '/shindan')).toEqual({ name: 'type', id: 'dig-buy' });
    expect(parseRoute('/t/dig-buy/', '/shindan/')).toEqual({ name: 'notfound' });
  });

  it('パス生成', () => {
    expect(normalizeBase('shindan')).toBe('/shindan/');
    expect(typePath('go-say', '/shindan/')).toBe('/shindan/t/go-say/');
    expect(topPath('/')).toBe('/');
  });
});
