import { categoryById } from '../data/categories.ts';
import type { Tool } from '../data/tools.ts';
import { toolHref, type LinkCtx } from '../lib/links.ts';

/** トップの「最近使ったツール」（各ツールを開いた記録。この端末のブラウザにだけ保存） */
export function RecentList({ ctx, tools }: { ctx: LinkCtx; tools: Tool[] }) {
  return (
    <ul class="fav-items">
      {tools.map((t) => (
        <li key={t.id} class={`fav-item cat-${t.categories[0]}`}>
          <a href={toolHref(t, ctx)}>
            <span class="fav-label">{t.label}</span>
            <span class="fav-sub">
              {t.name}・{categoryById(t.categories[0]).name}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
