import { render } from 'preact';
import { App } from './app.tsx';
import type { Settings } from './lib/settings.ts';
import './styles/app.css';
import './retention/index.ts';

const root = document.getElementById('app')!;
let preset: Partial<Settings> | null = null;
try {
  preset = root.dataset.preset ? (JSON.parse(root.dataset.preset) as Partial<Settings>) : null;
} catch {
  preset = null;
}
root.textContent = '';
render(<App preset={preset} />, root);
// 描画が済んだ印（CSS が説明文の表示をここまで待つ。見た目のずれ防止）。Service Worker は retention が登録する
root.setAttribute('data-mounted', '');
