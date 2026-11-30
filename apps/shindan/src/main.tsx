import { render } from 'preact';
import '@fontsource/zen-maru-gothic/500.css';
import '@fontsource/zen-maru-gothic/700.css';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './app';
import { OgPreview } from './components/OgPreview';

const root = document.getElementById('app')!;
const og = new URLSearchParams(location.search).get('og');

// /?og=<id|default> は OGP 画像生成用の隠しモード（scripts/gen-og.mjs から使う）
render(og ? <OgPreview id={og} /> : <App />, root);
