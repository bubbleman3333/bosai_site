import { useCallback, useEffect, useState } from 'preact/hooks';
import { getType } from './data/types';
import type { ElementKey } from './data/elements';
import { parseRoute, topPath, typePath, type Route } from './lib/route';
import { score } from './lib/scoring';
import { loadLast, saveLast } from './lib/storage';
import { track } from './lib/analytics';
import { BASE } from './lib/config';
import { SITE_NAME, SITE_CATCH } from './lib/ogp';
import { Top } from './components/Top';
import { Quiz } from './components/Quiz';
import { Result } from './components/Result';
import { TypeDetail } from './components/TypeDetail';
import { NotFound } from './components/NotFound';
import { Footer } from './components/Footer';
import { NavContext } from './components/Link';
import { randFromSearch } from './lib/seed';

function current(): { route: Route; me: boolean } {
  return {
    route: parseRoute(location.pathname, BASE),
    me: new URLSearchParams(location.search).get('me') === '1',
  };
}

export function App() {
  const [loc, setLoc] = useState(current);
  const [quiz, setQuiz] = useState(false);

  useEffect(() => {
    const onPop = () => {
      setQuiz(false);
      setLoc(current());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path: string, opts: { startQuiz?: boolean } = {}) => {
    history.pushState(null, '', path);
    setLoc(current());
    setQuiz(!!opts.startQuiz);
    if (opts.startQuiz) track('quiz_start');
    window.scrollTo(0, 0);
  }, []);

  const startQuiz = useCallback(() => {
    track('quiz_start');
    setQuiz(true);
    window.scrollTo(0, 0);
  }, []);

  const onComplete = useCallback(
    (answers: ElementKey[]) => {
      const r = score(answers);
      saveLast({ ...r, answers, at: Date.now() });
      track('quiz_complete', { type: r.typeId });
      navigate(`${typePath(r.typeId, BASE)}?me=1`);
    },
    [navigate],
  );

  const { route, me } = loc;
  let page;
  let title = `${SITE_NAME}｜${SITE_CATCH}`;
  if (route.name === 'top') {
    page = quiz ? (
      <Quiz onComplete={onComplete} onExit={() => setQuiz(false)} rand={randFromSearch(location.search)} />
    ) : (
      <Top onStart={startQuiz} />
    );
  } else if (route.name === 'type' && getType(route.id)) {
    const type = getType(route.id)!;
    const saved = me ? loadLast() : null;
    title = `${type.name}｜${SITE_NAME}`;
    page =
      saved && saved.typeId === type.id ? (
        <Result type={type} saved={saved} />
      ) : (
        <TypeDetail type={type} />
      );
  } else {
    title = `ページが見つかりません｜${SITE_NAME}`;
    page = <NotFound />;
  }

  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <NavContext.Provider value={{ navigate, startQuiz: () => navigate(topPath(BASE), { startQuiz: true }) }}>
      <header class="site-header">
        <div class="inner">
          <a href={topPath(BASE)} onClick={(e) => { e.preventDefault(); navigate(topPath(BASE)); }}>
            {SITE_NAME}
          </a>
        </div>
      </header>
      <main>{page}</main>
      <Footer />
    </NavContext.Provider>
  );
}
