import { render } from 'preact';
import { App } from './app.tsx';
import './styles/app.css';
import './retention/index.ts';

const root = document.getElementById('app')!;
root.textContent = '';
render(<App page={root.dataset.page ?? 'top'} pageTool={root.dataset.tool ?? 'password'} init={root.dataset.init ?? ''} />, root);
// 描画が済んだ印（CSS が説明文の表示をここまで待つ。見た目のずれ防止）。Service Worker は retention が登録する
root.setAttribute('data-mounted', '');
