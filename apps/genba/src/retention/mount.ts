/**
 * 「このツールをもっと便利に」の欄を、本文の下（フッターの上）に 1 つ差し込む。
 * ホーム画面に追加・使い方のヒント・次はこれ・更新情報・ご意見を送る。あわせて Service Worker を登録する。
 * フレームワークに依存しない素の DOM。外部への通信はしない（リンクと mailto だけ）。
 */
import {
  KEY,
  appsRootFrom,
  feedbackHref,
  installMode,
  isMac,
  nextVisit,
  pickTip,
  pushRecent,
  readJson,
  updatesState,
  writeJson,
  ymd,
  type Prefs,
  type RetentionConfig,
} from './core.ts';
import { CSS } from './style.ts';

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    installListeners.forEach((f) => f());
  });
}

type Attrs = Record<string, string | boolean | undefined>;
function h(tag: string, attrs: Attrs = {}, ...kids: Array<Node | string | null>): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids) if (k !== null) el.append(k);
  return el;
}

export type MountOptions = {
  /** import.meta.env.BASE_URL */
  base: string;
  /** お問い合わせ先（ビルド時の VITE_CONTACT_EMAIL）。空ならご意見のリンクを出さない */
  email: string;
  /** 欄を差し込む場所（この要素の直前）。既定は footer.site-footer、無ければ body の末尾 */
  before?: Element | null;
  /** Service Worker を登録するか（既定: 本番ビルドで、自動テストのブラウザでないとき） */
  registerSw?: boolean;
  now?: number;
};

export function mountRetention(cfg: RetentionConfig, opt: MountOptions): HTMLElement | null {
  const now = opt.now ?? Date.now();
  const today = ymd(now);
  const root = appsRootFrom(opt.base);

  // 記録（すべて端末の中だけ）
  const visit = nextVisit(readJson(KEY.visit(cfg.id), null), now);
  writeJson(KEY.visit(cfg.id), visit);
  writeJson(KEY.recent, pushRecent(readJson(KEY.recent, []), cfg.id, now));
  const upd = updatesState(cfg.latestUpdate, readJson(KEY.updatesSeen, null), today);
  writeJson(KEY.updatesSeen, upd.seen);
  let prefs = readJson<Prefs>(KEY.prefs(cfg.id), {});
  const savePrefs = (p: Prefs) => {
    prefs = { ...prefs, ...p };
    writeJson(KEY.prefs(cfg.id), prefs);
  };

  if (opt.registerSw ?? (import.meta.env.PROD && !navigator.webdriver)) registerSw(opt.base);

  if (document.getElementById('rt')) return null;
  if (!document.getElementById('rt-style')) document.head.append(h('style', { id: 'rt-style' }, CSS));

  const items: HTMLElement[] = [];

  // 1. ホーム画面に追加
  const standalone = matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  const mode = installMode(navigator.userAgent, standalone);
  if (mode !== 'installed' && !prefs.installDismissed) {
    const text = h('p', { class: 'rt-text' });
    const add = h('button', { type: 'button', class: 'rt-btn rt-primary', hidden: true }, 'ホーム画面に追加');
    const close = h('button', { type: 'button', class: 'rt-btn' }, '案内を出さない');
    const box = h('div', { class: 'rt-item', id: 'rt-install' }, h('h3', { class: 'rt-h3' }, 'すぐ開けるようにする'), text, h('p', { class: 'rt-actions' }, add, close));
    const render = () => {
      if (deferred) {
        text.textContent = 'ホーム画面（パソコンではアプリ一覧）に追加すると、次からワンタップで開けます。電波が弱い場所でも開けます。';
        add.hidden = false;
      } else if (mode === 'ios') {
        text.textContent = 'Safari の共有ボタン（□に↑）から「ホーム画面に追加」を選ぶと、次からワンタップで開けます。';
      } else if (mode === 'android') {
        text.textContent = 'ブラウザのメニュー（︙）から「ホーム画面に追加」を選ぶと、次からワンタップで開けます。';
      } else {
        text.textContent = `${isMac(navigator.userAgent) ? '⌘' : 'Ctrl'} + D でブックマークしておくと、次からすぐ開けます。データはこの端末のブラウザに残ります。`;
      }
    };
    render();
    installListeners.add(render);
    add.addEventListener('click', async () => {
      const ev = deferred;
      if (!ev) return;
      deferred = null;
      await ev.prompt().catch(() => {});
      const choice = await ev.userChoice.catch(() => ({ outcome: 'dismissed' }));
      if (choice.outcome === 'accepted') box.remove();
      else render();
    });
    close.addEventListener('click', () => {
      savePrefs({ installDismissed: true });
      box.remove();
    });
    items.push(box);
  }

  // 2. 使い方のヒント（2 回目の訪問から）
  let offset = 0;
  const first = pickTip(cfg.tips, visit, prefs);
  if (first) {
    const text = h('p', { class: 'rt-text', 'aria-live': 'polite' }, first);
    const more = h('button', { type: 'button', class: 'rt-btn' }, '次のヒント');
    const off = h('button', { type: 'button', class: 'rt-btn' }, 'ヒントを表示しない');
    const box = h('div', { class: 'rt-item', id: 'rt-tip' }, h('h3', { class: 'rt-h3' }, '使い方のヒント'), text, h('p', { class: 'rt-actions' }, cfg.tips.length > 1 ? more : null, off));
    more.addEventListener('click', () => {
      offset += 1;
      text.textContent = pickTip(cfg.tips, visit, prefs, offset);
    });
    off.addEventListener('click', () => {
      savePrefs({ tipsOff: true });
      box.remove();
    });
    items.push(box);
  }

  // 3. 次はこれ
  if (cfg.next.length) {
    const list = h('ul', { class: 'rt-next' });
    for (const t of cfg.next.slice(0, 2)) {
      list.append(h('li', {}, h('a', { href: `${root}${t.id}/`, 'data-next': t.id }, t.name), h('span', { class: 'rt-reason' }, t.reason)));
    }
    items.push(h('div', { class: 'rt-item', id: 'rt-next' }, h('h3', { class: 'rt-h3' }, 'あわせて使うと便利'), list));
  }

  // 4. 更新情報・ご意見
  const updates = h('a', { href: `${root}tools/updates/`, id: 'rt-updates' }, '更新情報');
  if (upd.isNew) updates.append(' ', h('span', { class: 'rt-new' }, 'NEW'));
  const mail = feedbackHref(opt.email, cfg.name, location.pathname);
  const links = h('p', { class: 'rt-links' }, updates);
  // 入口ハブ自身（id: tools）では「ほかのツール」を出さない
  if (cfg.id !== 'tools') links.append(h('span', { 'aria-hidden': 'true' }, ' ・ '), h('a', { href: `${root}tools/` }, 'ほかのツール'));
  if (mail) links.append(h('span', { 'aria-hidden': 'true' }, ' ・ '), h('a', { href: mail, id: 'rt-feedback' }, 'ご意見を送る'));

  const section = h(
    'section',
    { class: 'rt', id: 'rt', 'aria-labelledby': 'rt-h' },
    h('h2', { class: 'rt-h', id: 'rt-h' }, 'もっと便利に使う'),
    h('div', { class: 'rt-grid' }, ...items),
    links,
  );
  const before = opt.before === undefined ? document.querySelector('footer.site-footer') : opt.before;
  if (before?.parentNode) before.parentNode.insertBefore(section, before);
  else document.body.append(section);
  return section;
}

/** オフラインでも開けるように（失敗しても何もしない） */
export function registerSw(base: string): void {
  if (!('serviceWorker' in navigator)) return;
  const go = () => navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {});
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
}
