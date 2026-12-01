import { render } from 'preact';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './retention/index.ts';
import { App } from './app';
import { OgPreview } from './components/OgPreview';
import { parseRoute } from './lib/route';
import { BASE } from './lib/config';
import { DEFAULT_SLUG } from './quizzes/paths';
import { getLoadedQuiz, loadQuiz } from './quizzes/client';
import { setupThirdParty } from './lib/analytics-adapters';
import { SITE } from './data/site';

const root = document.getElementById('app')!;
const og = new URLSearchParams(location.search).get('og');
// ビルド時に書き出した静的な本文（検索エンジン・JS なし向け）を消してから描く
root.textContent = '';

if (og) {
  // /?og=<id|default|pair> は OGP 画像生成用の隠しモード（scripts/gen-og.mjs から使う）
  const r = parseRoute(location.pathname, BASE);
  loadQuiz(r.quiz ?? DEFAULT_SLUG, r.lang ?? 'ja').then((def) => render(<OgPreview id={og} def={def ?? getLoadedQuiz()!} />, root));
} else {
  // 計測・広告タグは環境変数があるときだけ読みこむ（既定では外部通信なし）
  setupThirdParty(SITE);
  render(<App />, root);
}
