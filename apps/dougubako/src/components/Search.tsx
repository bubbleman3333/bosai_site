import { useMemo, useRef, useState } from 'preact/hooks';
import { CATEGORIES } from '../data/categories.ts';
import type { LinkCtx } from '../lib/links.ts';
import { buildIndex, search, type EntryKind } from '../lib/search.ts';

const KIND_LABEL: Record<EntryKind, string> = { tool: 'ツール', landing: '用途別', category: 'カテゴリ' };

type Props = { ctx: LinkCtx; big: boolean; initial: string };

/**
 * キーワード検索。結果はリンクの一覧（↓キーで結果へ、Enter で 1 件目へ移動）。
 * 入力した言葉は URL の ?q= にだけ残し、どこにも送信しない。
 */
export function Search({ ctx, big, initial }: Props) {
  const index = useMemo(() => buildIndex(ctx), [ctx.base, ctx.appsRoot]);
  const [q, setQ] = useState(initial);
  const listRef = useRef<HTMLUListElement>(null);
  const hits = useMemo(() => search(index, q), [index, q]);
  const active = q.trim() !== '';

  const update = (v: string) => {
    setQ(v);
    try {
      const u = new URL(location.href);
      if (v.trim()) u.searchParams.set('q', v.trim());
      else u.searchParams.delete('q');
      history.replaceState(history.state, '', u);
    } catch {
      /* URL を書き換えられなくても検索は続ける */
    }
  };

  const links = () => [...(listRef.current?.querySelectorAll<HTMLAnchorElement>('a.hit') ?? [])];

  const onInputKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' && hits.length) {
      e.preventDefault();
      links()[0]?.focus();
    } else if (e.key === 'Escape' && q) {
      e.preventDefault();
      update('');
    }
  };

  const onListKey = (e: KeyboardEvent) => {
    const ls = links();
    const i = ls.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      ls[Math.min(i + 1, ls.length - 1)].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (i === 0) document.getElementById('q')?.focus();
      else ls[i - 1].focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      document.getElementById('q')?.focus();
    }
  };

  const onSubmit = (e: Event) => {
    e.preventDefault();
    if (hits[0]) location.href = hits[0].href;
  };

  return (
    <>
      <form role="search" class="search-form" onSubmit={onSubmit} action={ctx.base}>
        <label for="q" class="search-label">
          {big ? 'やりたいことで探す' : 'ツールを探す'}
        </label>
        <div class="search-field">
          <svg class="ic" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <circle cx="11" cy="11" r="6" />
            <path d="m16 16 4 4" />
          </svg>
          <input
            id="q"
            name="q"
            type="search"
            autocomplete="off"
            enterKeyHint="search"
            placeholder="例: pdf、税込、qr、年齢"
            aria-describedby="search-status"
            aria-controls={active ? 'search-results' : undefined}
            value={q}
            onInput={(e) => update((e.target as HTMLInputElement).value)}
            onKeyDown={onInputKey}
          />
          {q && (
            <button type="button" class="search-clear" aria-label="検索語を消す" onClick={() => (update(''), document.getElementById('q')?.focus())}>
              ×
            </button>
          )}
        </div>
      </form>
      <p id="search-status" class="search-status" role="status">
        {active ? (hits.length ? `「${q.trim()}」で ${hits.length} 件見つかりました（↓キーで選べます）` : `「${q.trim()}」に合うツールは見つかりませんでした`) : ''}
      </p>
      {active && (
        <div class="results" id="search-results">
          {hits.length > 0 ? (
            <ul class="hits" ref={listRef} onKeyDown={onListKey} aria-label="検索結果">
              {hits.map((h) => (
                <li key={h.key}>
                  <a class={`hit hit-${h.kind}`} href={h.href}>
                    <span class="hit-kind">{KIND_LABEL[h.kind]}</span>
                    <span class="hit-body">
                      <span class="hit-title">{h.title}</span>
                      <span class="hit-sub">{h.sub}</span>
                    </span>
                    {h.soon && <span class="badge badge-soon">近日公開</span>}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div class="no-hit">
              <p>言葉を短くするか、カテゴリから探してみてください。</p>
              <ul>
                {CATEGORIES.map((c) => (
                  <li key={c.id}>
                    <a href={`${ctx.base}${c.path}`}>{c.h1}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}
