/** main から 1 行読み込むだけで「もっと便利に」の欄と Service Worker が動く */
import { RETENTION } from './config.ts';
import { mountRetention } from './mount.ts';

// OGP 画像を作る隠しモード（?og=）では出さない
if (!new URLSearchParams(location.search).has('og')) {
  const section = mountRetention(RETENTION, {
    base: import.meta.env.BASE_URL,
    email: import.meta.env.VITE_CONTACT_EMAIL ?? '',
    // フッターは Preact の描画の中にあるので、#app の外（body の末尾）に置く
    before: null,
  });
  // 英語版の画面（<html lang="en">）では、日本語の案内を隠す
  if (section) {
    const sync = () => (section.hidden = !document.documentElement.lang.startsWith('ja'));
    new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    sync();
  }
}
