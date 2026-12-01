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

render(<Root />, document.getElementById('app')!);
