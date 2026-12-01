/**
 * 記事本文の Markdown → HTML。見出しに id を付けて目次を集め、tool: / article: リンクを解決する。
 * 本文の生 HTML は使わない（エスケープする）。外部リンクは本文に書かない方針なので、http(s) のリンクはエラーにする。
 */
import { Marked, type Tokens } from 'marked';
import { toolHref, toolLabel, toolRefExists } from './links.ts';

export type TocItem = { id: string; text: string; depth: 2 | 3 };

export type RenderCtx = {
  /** このサイトの base（例: /bosai_site/guide/） */
  base: string;
  /** アプリのルート（例: /bosai_site/） */
  appsRoot: string;
  /** 実在する記事のスラッグ */
  slugs: Set<string>;
};

export type Rendered = { html: string; toc: TocItem[]; toolRefs: string[]; articleRefs: string[] };

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** ツールへの大きなリンク（カード） */
export function toolCardHtml(ref: string, text: string, appsRoot: string): string {
  const { name, page } = toolLabel(ref);
  return `<p class="tool-cta"><a class="tool-cta__link" href="${esc(toolHref(ref, appsRoot))}"><span class="tool-cta__name">${esc(name)}${page ? `<small>${esc(page)}</small>` : ''}</span><span class="tool-cta__text">${esc(text)}</span></a></p>`;
}

export function renderMarkdown(md: string, ctx: RenderCtx, where = '本文'): Rendered {
  const toc: TocItem[] = [];
  const toolRefs: string[] = [];
  const articleRefs: string[] = [];
  const errors: string[] = [];
  let n = 0;
  let tables = 0;

  const resolveHref = (href: string): string => {
    if (href.startsWith('tool:')) {
      const ref = href.slice(5);
      if (!toolRefExists(ref)) errors.push(`存在しないツールのページ: ${href}`);
      toolRefs.push(ref);
      return toolHref(ref, ctx.appsRoot);
    }
    if (href.startsWith('article:')) {
      const [slug, hash] = href.slice(8).split('#');
      if (!ctx.slugs.has(slug)) errors.push(`存在しない記事: ${href}`);
      articleRefs.push(slug);
      return `${ctx.base}${slug}/${hash ? `#${hash}` : ''}`;
    }
    if (href.startsWith('#')) return href;
    errors.push(`本文に外部・不明なリンクは書かない: ${href}`);
    return '#';
  };

  const marked = new Marked({
    gfm: true,
    renderer: {
      heading(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, { tokens, depth }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens);
        const text = inner.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
        if (depth === 2 || depth === 3) {
          const id = `s${++n}`;
          toc.push({ id, text, depth });
          return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
        }
        return `<h${depth}>${inner}</h${depth}>\n`;
      },
      link(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, { href, tokens }: Tokens.Link) {
        const inner = this.parser.parseInline(tokens);
        const isTool = href.startsWith('tool:');
        return `<a href="${esc(resolveHref(href))}"${isTool ? ' class="tool-link"' : ''}>${inner}</a>`;
      },
      image({ text }: Tokens.Image) {
        errors.push(`画像は本文に入れない: ${text}`);
        return '';
      },
      html({ text }: Tokens.HTML | Tokens.Tag) {
        return esc(text);
      },
      table(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, token: Tokens.Table) {
        const cell = (c: Tokens.TableCell, tag: 'th' | 'td') => {
          const align = c.align ? ` style="text-align:${c.align}"` : '';
          return `<${tag}${tag === 'th' ? ' scope="col"' : ''}${align}>${this.parser.parseInline(c.tokens)}</${tag}>`;
        };
        const head = `<tr>${token.header.map((c) => cell(c, 'th')).join('')}</tr>`;
        const rows = token.rows.map((r) => `<tr>${r.map((c) => cell(c, 'td')).join('')}</tr>`).join('');
        const label = `表${++tables}（${token.header.map((c) => c.text).join('・').slice(0, 40)}）`;
        return `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(label)}"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>\n`;
      },
    },
  });

  // `::tool <ref> <text>` の行はカードに置きかえる（Markdown の外で HTML にし、目印で受け渡す）
  const cards: string[] = [];
  const pre = md.replace(/^::tool[ \t]+(\S+)[ \t]+(.+)$/gm, (_m, ref: string, text: string) => {
    if (!toolRefExists(ref)) errors.push(`存在しないツールのページ（::tool）: ${ref}`);
    toolRefs.push(ref);
    cards.push(toolCardHtml(ref, text.trim(), ctx.appsRoot));
    return `\n\nTOOLCARD${cards.length - 1}END\n\n`;
  });
  let html = marked.parse(pre, { async: false }) as string;
  html = html.replace(/<p>TOOLCARD(\d+)END<\/p>/g, (_m, i: string) => cards[Number(i)]);
  if (/TOOLCARD\d+END/.test(html)) errors.push('::tool の行は単独の行に書く');
  if (errors.length) throw new Error(`${where}:\n  - ${errors.join('\n  - ')}`);
  return { html, toc, toolRefs, articleRefs };
}
