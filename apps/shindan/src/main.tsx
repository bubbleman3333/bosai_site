import { render } from 'preact';
import '@fontsource/zen-maru-gothic/500.css';
import '@fontsource/zen-maru-gothic/700.css';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './app';
import { OgPreview } from './components/OgPreview';
import { parseRoute } from './lib/route';
import { BASE } from './lib/config';
import { DEFAULT_SLUG, getQuiz } from './quizzes';
import { setupThirdParty } from './lib/analytics-adapters';
import { SITE } from './data/site';

const root = document.getElementById('app')!;
const og = new URLSearchParams(location.search).get('og');

if (og) {
  // /?og=<id|default|pair> は OGP 画像生成用の隠しモード（scripts/gen-og.mjs から使う）
  const r = parseRoute(location.pathname, BASE);
  const def = getQuiz(r.quiz ?? DEFAULT_SLUG, r.lang ?? 'ja') ?? getQuiz()!;
  render(<OgPreview id={og} def={def} />, root);
} else {
  // 計測・広告タグは環境変数があるときだけ読みこむ（既定では外部通信なし）
  setupThirdParty(SITE);
  render(<App />, root);
}
