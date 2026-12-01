import { render } from 'preact';
import { App } from './app.tsx';
import './styles/app.css';

const root = document.getElementById('app')!;
render(<App pageId={root.dataset.page} />, root);
// 描画が済んだ印（CSS が説明文の表示をここまで待つ。見た目のずれ防止）
root.setAttribute('data-mounted', '');
