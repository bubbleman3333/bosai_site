import { render } from 'preact';
import { App } from './app.tsx';
import './styles/app.css';
import './retention/index.ts';

const root = document.getElementById('app')!;
root.textContent = '';
const d = root.dataset;
render(<App boot={{ page: d.page ?? 'top', topic: d.topic, level: d.level, layout: d.layout, grade: d.grade ? Number(d.grade) : undefined }} />, root);
// 描画が済んだ印（CSS が説明文の表示をここまで待つ。見た目のずれ防止）
root.setAttribute('data-mounted', '');
