/**
 * ブラウザ側: 検索・お気に入り・表示テーマ・OS に合わせたダウンロードの案内。
 * ページの中身はビルド時に静的 HTML として書き出してあり、ここではそれに機能を足すだけ。外部への通信はしない。
 */
import { render } from 'preact';
import { Search } from './components/Search.tsx';
import { FavList } from './components/FavList.tsx';
import { RecentList } from './components/RecentList.tsx';
import { RECENT_KEY, UPDATES_SEEN_KEY, nextSeen, parseRecent } from './lib/recent.ts';
import { favs } from './lib/favs.ts';
import { initTheme } from './lib/theme.ts';
import { detectOs, OS_LABEL } from './lib/os.ts';
import type { LinkCtx } from './lib/links.ts';
import './styles/app.css';
import './retention/index.ts';

initTheme(document.getElementById('theme-btn') as HTMLButtonElement | null);

const searchEl = document.getElementById('search');
const ctx: LinkCtx = {
  base: searchEl?.dataset.base ?? import.meta.env.BASE_URL,
  appsRoot: searchEl?.dataset.appsRoot ?? '/',
};

if (searchEl) {
  const big = searchEl.classList.contains('search-big');
  const initial = new URLSearchParams(location.search).get('q') ?? '';
  searchEl.textContent = '';
  render(<Search ctx={ctx} big={big} initial={initial} />, searchEl);
}

// 「よく探されている言葉」は、ページを移動せずにその場で検索する
document.querySelectorAll<HTMLAnchorElement>('a.qchip[data-q]').forEach((a) =>
  a.addEventListener('click', (e) => {
    const input = document.getElementById('q') as HTMLInputElement | null;
    if (!input) return;
    e.preventDefault();
    input.value = a.dataset.q!;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  }),
);

// お気に入りボタン（静的 HTML の ☆）
const buttons = [...document.querySelectorAll<HTMLButtonElement>('button.fav[data-fav]')];
const syncButtons = () => {
  const set = new Set(favs.get());
  for (const b of buttons) {
    const on = set.has(b.dataset.fav!);
    const name = b.getAttribute('aria-label')!.replace(/をお気に入り(に追加|から外す)$/, '');
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', `${name}をお気に入り${on ? 'から外す' : 'に追加'}`);
    b.title = on ? 'お気に入りから外す' : 'お気に入りに追加';
  }
};
for (const b of buttons) {
  b.hidden = false;
  b.addEventListener('click', () => favs.toggle(b.dataset.fav!));
}
favs.subscribe(syncButtons);
syncButtons();

const favSec = document.getElementById('favs');
const favList = document.getElementById('fav-list');
if (favSec && favList) {
  favSec.hidden = false;
  favList.textContent = ''; // 静的に置いた「まだありません」の文を描き直す
  render(<FavList ctx={ctx} />, favList);
}

// 最近使ったツール（お気に入りの下に。各ツールを開いた記録があるときだけ）
if (favSec) {
  let recent: ReturnType<typeof parseRecent> = [];
  try {
    recent = parseRecent(localStorage.getItem(RECENT_KEY));
  } catch {
    /* 読めなければ出さない */
  }
  if (recent.length) {
    const sec = document.createElement('section');
    sec.className = 'favs recent';
    sec.id = 'recent';
    sec.setAttribute('aria-labelledby', 'h-recent');
    sec.innerHTML = '<div class="sec-head"><h2 id="h-recent">最近使ったツール</h2></div><div id="recent-list"></div>';
    favSec.after(sec);
    render(<RecentList ctx={ctx} tools={recent} />, sec.querySelector('#recent-list')!);
  }
}

// 更新情報のページを開いたら、ここまで見たことにする（各ツールの NEW が消える）
const updates = document.querySelector<HTMLElement>('article.updates[data-latest]');
if (updates?.dataset.latest) {
  try {
    localStorage.setItem(UPDATES_SEEN_KEY, JSON.stringify(nextSeen(localStorage.getItem(UPDATES_SEEN_KEY), updates.dataset.latest)));
  } catch {
    /* 保存できなくても表示は続ける */
  }
}

// デスクトップアプリ: お使いの OS の配布ファイルを「おすすめ」にする
const osNote = document.getElementById('os-note');
if (osNote) {
  const os = detectOs(navigator.userAgent, navigator.platform);
  if (os) {
    osNote.textContent = `お使いのパソコンは ${OS_LABEL[os]} のようです。${OS_LABEL[os]} 版を「おすすめ」と表示しています。`;
    document.querySelectorAll<HTMLAnchorElement>(`a.dl[data-os="${os}"]`).forEach((a) => {
      a.classList.add('is-rec');
      const label = a.querySelector<HTMLElement>('.rec-label');
      if (label) label.hidden = false;
    });
  }
}

// カテゴリページ: 横にスクロールするカテゴリの並びで、今のカテゴリを見える位置に出す
const current = document.querySelector<HTMLElement>('.cat-nav [aria-current="page"]');
if (current) {
  const list = current.closest('ul')!;
  list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
}
