/** main から 1 行読み込むだけで「もっと便利に」の欄が動く（Service Worker は vite-plugin-pwa が登録する） */
import { parseHash } from '../router';
import { RETENTION } from './config.ts';
import { mountRetention } from './mount.ts';

const isViewer = () => parseHash(location.hash).type === 'viewer';

// 閲覧ページ（お客さんが QR から開く画面）では出さない。店の掲示に余計な案内を出さないため
if (!isViewer()) {
  const section = mountRetention(RETENTION, {
    // base が相対（./）なので、いま開いているディレクトリから公開パスを決める
    base: location.pathname.replace(/[^/]*$/, ''),
    email: import.meta.env.VITE_CONTACT_EMAIL ?? '',
    // フッターは Preact の描画の中にあるので、#app の外（body の末尾）に置く
    before: null,
    registerSw: false,
  });
  if (section) window.addEventListener('hashchange', () => (section.hidden = isViewer()));
}
