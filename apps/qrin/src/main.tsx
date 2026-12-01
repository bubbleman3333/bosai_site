import { render } from 'preact';
import { App } from './app.tsx';
import './styles/app.css';
import './retention/index.ts';

const root = document.getElementById('app')!;
root.textContent = '';
render(<App pageId={root.dataset.page ?? 'top'} />, root);
