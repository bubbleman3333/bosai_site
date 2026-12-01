import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { parseHash, type Route } from './router';
import { App } from './components/App';
import { initAnalytics } from './lib/analytics';
import { Viewer } from './components/Viewer';
import './styles/base.css';
import './styles/print.css';
import './retention/index.ts';

function Root() {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    const onHash = () => setRoute(parseHash(location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  if (route.type === 'viewer') return <Viewer payload={route.payload} initialLang={route.lang} />;
  return <App tab={route.tab} />;
}

// 計測（設定されている場合のみ）。閲覧ページでは読み込まない
initAnalytics(import.meta.env, parseHash(location.hash).type === 'viewer');

const root = document.getElementById('app')!;
// 作成画面の下の説明（検索向けの静的 HTML）は、お客様が見る閲覧ページでは出さない
if (parseHash(location.hash).type === 'viewer') document.getElementById('about')?.remove();
window.addEventListener('hashchange', () => {
  if (parseHash(location.hash).type === 'viewer') document.getElementById('about')?.remove();
});
render(<Root />, root);
// 描画が済んだ印（CSS が説明文の表示をここまで待つ。見た目のずれ防止）
root.setAttribute('data-mounted', '');
