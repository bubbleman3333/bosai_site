import './styles.css';
import { matches } from './search.ts';

/** トップの記事検索（JS が無くても一覧はそのまま読める） */
function setupSearch(): void {
  const form = document.querySelector<HTMLFormElement>('[data-search-form]');
  const input = document.querySelector<HTMLInputElement>('#q');
  const status = document.querySelector<HTMLElement>('#search-status');
  const empty = document.querySelector<HTMLElement>('[data-empty]');
  const cards = [...document.querySelectorAll<HTMLElement>('#articles .card')];
  if (!form || !input || !cards.length) return;
  const apply = (q: string) => {
    let n = 0;
    for (const c of cards) {
      const hit = matches(c.dataset.search ?? '', q);
      c.hidden = !hit;
      if (hit) n++;
    }
    if (empty) empty.hidden = n > 0;
    if (status) status.textContent = q.trim() ? `「${q.trim()}」の記事: ${n} 本` : '';
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    apply(input.value);
    const url = new URL(location.href);
    if (input.value.trim()) url.searchParams.set('q', input.value.trim());
    else url.searchParams.delete('q');
    history.replaceState(null, '', url);
    document.getElementById('articles')?.scrollIntoView({ block: 'start' });
  });
  input.addEventListener('input', () => apply(input.value));
  const q = new URLSearchParams(location.search).get('q');
  if (q) {
    input.value = q;
    apply(q);
  }
}

setupSearch();
