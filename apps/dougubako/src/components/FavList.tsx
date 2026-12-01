import { useEffect, useState } from 'preact/hooks';
import { categoryById } from '../data/categories.ts';
import { toolById } from '../data/tools.ts';
import { favs } from '../lib/favs.ts';
import { toolHref, type LinkCtx } from '../lib/links.ts';

/** トップの「お気に入り」。☆ を押したツールを、押した順に並べる */
export function FavList({ ctx }: { ctx: LinkCtx }) {
  const [list, setList] = useState(favs.get());
  useEffect(() => {
    const un = favs.subscribe(() => setList([...favs.get()]));
    return () => void un();
  }, []);
  const tools = list.map(toolById).filter((t) => t !== undefined);
  if (!tools.length) {
    return <p class="fav-empty">各ツールの ☆ を押すと、ここに並びます（この端末のブラウザにだけ保存されます）。</p>;
  }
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
          <button type="button" class="fav-remove" aria-label={`${t.name}をお気に入りから外す`} onClick={() => favs.remove(t.id)}>
            外す
          </button>
        </li>
      ))}
    </ul>
  );
}
