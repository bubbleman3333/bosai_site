import { render } from 'preact';
import { App } from './app.tsx';
import { KibouForm } from './components/Kibou.tsx';
import { parseRequestHash } from './lib/kibou.ts';
import './styles/app.css';
import './retention/index.ts';
import { initTheme } from './theme.ts';

initTheme();

const root = document.getElementById('app')!;
root.textContent = '';
const d = root.dataset;
const req = parseRequestHash(location.hash);
if (req) {
  // 希望休の受付 URL を開いた人には、希望を出す画面だけを出す
  document.body.classList.add('kibou-mode');
  render(<KibouForm req={req} base={import.meta.env.BASE_URL} />, root);
} else {
  render(<App page={d.page} pageTab={d.tab} pageTemplate={d.template} pageView={d.view} />, root);
}
// 描画が済んだ印（CSS が説明文の表示をここまで待つ。見た目のずれ防止）。Service Worker は retention が登録する
root.setAttribute('data-mounted', '');
