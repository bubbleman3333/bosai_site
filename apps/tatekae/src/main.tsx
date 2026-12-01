import { render } from 'preact';
import { App } from './app.tsx';
import './styles/app.css';
import './retention/index.ts';

render(<App />, document.getElementById('app')!);

// オフラインでも開けるように（自動テストのブラウザでは登録しない）
if (import.meta.env.PROD && 'serviceWorker' in navigator && !navigator.webdriver) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
  });
}
