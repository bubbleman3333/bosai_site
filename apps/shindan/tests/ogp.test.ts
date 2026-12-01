import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { escapeHtml, MARKER, renderTopHtml, renderTypeHtml } from '../src/lib/ogp';
import { TYPE_MAP, type ShindanType } from '../src/data/types';

const template = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const root = 'https://example.com/';

describe('renderTypeHtml', () => {
  const html = renderTypeHtml(template, TYPE_MAP['go-say'], root);

  it('タイプ名入りの title、絶対 URL の og:image / og:url / canonical', () => {
    expect(html).toContain('<title>実況インコの特徴とあるある｜推し活いきもの診断</title>');
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).toContain('<meta property="og:title" content="実況インコの特徴とあるある｜推し活いきもの診断" />');
    expect(html).toContain('<meta property="og:image" content="https://example.com/og/go-say.png" />');
    expect(html).toContain('<meta property="og:url" content="https://example.com/t/go-say/" />');
    expect(html).toContain('<link rel="canonical" href="https://example.com/t/go-say/" />');
    expect(html).toContain('<meta property="og:type" content="article" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).toContain('現場の熱を、そのまま届ける。メイン「通う」× サブ「叫ぶ」のタイプの特徴・あるある・強み・相性のいいタイプを紹介。推し活いきもの診断は 12 問・約 1 分・全 12 タイプの無料診断です。');
  });

  it('目印コメントが残らない', () => {
    expect(html).not.toContain(MARKER);
  });

  it('タイプ名の < などはエスケープされる', () => {
    const evil: ShindanType = { ...TYPE_MAP['go-say'], name: '<script>"x"&\'' };
    const out = renderTypeHtml(template, evil, root);
    expect(out).not.toContain('<script>"x"');
    expect(out).toContain('&lt;script&gt;&quot;x&quot;&amp;&#39;');
  });

  it('サブパスでも絶対 URL', () => {
    const out = renderTypeHtml(template, TYPE_MAP['dig-buy'], 'https://example.com/shindan/');
    expect(out).toContain('content="https://example.com/shindan/og/dig-buy.png"');
  });
});

describe('renderTopHtml', () => {
  it('既定の OGP 画像を使う', () => {
    const html = renderTopHtml(template, root);
    expect(html).toContain('<meta property="og:image" content="https://example.com/og/default.png" />');
    expect(html).toContain('<meta property="og:type" content="website" />');
    expect(html).not.toContain(MARKER);
  });

  it('目印が無いテンプレートは例外', () => {
    expect(() => renderTopHtml('<html><head></head></html>', root)).toThrow();
  });
});

describe('escapeHtml', () => {
  it('5 文字をエスケープ', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });
});
