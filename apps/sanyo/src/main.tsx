import { render } from 'preact';
import { App } from './app.tsx';
import './styles/app.css';
import './retention/index.ts';

const root = document.getElementById('app')!;
let init: Record<string, string> | undefined;
try {
  init = root.dataset.init ? JSON.parse(root.dataset.init) : undefined;
} catch {
  init = undefined;
}
root.textContent = '';
render(<App pageId={root.dataset.page ?? 'top'} pageTool={root.dataset.tool} init={init} />, root);
// 描画が済んだ印（CSS が説明文の表示をここまで待つ。見た目のずれ防止）
root.setAttribute('data-mounted', '');
