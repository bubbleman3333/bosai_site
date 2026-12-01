import { render } from 'preact';
import { App } from './app.tsx';
import './styles/app.css';
import './retention/index.ts';

const root = document.getElementById('app')!;
render(<App />, root);
// 描画が済んだ印（CSS が説明文の表示をここまで待つ。見た目のずれ防止）
root.setAttribute('data-mounted', '');

// オフラインでも開けるように（自動テストのブラウザでは登録しない）
if (import.meta.env.PROD && 'serviceWorker' in navigator && !navigator.webdriver) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
  });
}
