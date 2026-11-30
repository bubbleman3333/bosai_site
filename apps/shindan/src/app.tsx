import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { parseRoute, type Route } from './lib/route';
import { scoreWith } from './lib/scoring';
import { loadLast, saveLast, type SavedResult } from './lib/storage';
import { track } from './lib/analytics';
import { BASE } from './lib/config';
import { t } from './lib/i18n';
import { makeEnv } from './lib/quizEnv';
import { DEFAULT_SLUG, getQuiz } from './quizzes';
import { Top } from './components/Top';
import { Quiz } from './components/Quiz';
import { Result } from './components/Result';
import { TypeDetail } from './components/TypeDetail';
import { NotFound } from './components/NotFound';
import { Footer } from './components/Footer';
import { Zukan } from './components/Zukan';
import { addHistory, percentsOf, type HistoryEntry } from './lib/history';
import { NavContext } from './components/Link';
import { QuizContext } from './components/QuizContext';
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

  const { route, me } = loc;
  const def = getQuiz(route.quiz ?? DEFAULT_SLUG, route.lang ?? 'ja');
  const env = useMemo(() => makeEnv(def ?? getQuiz()!, BASE), [def]);
  const { ui } = env;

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
    (answers: string[]) => {
      const r = scoreWith(env.elementKeys, answers, env.def.questions.length);
      const at = Date.now();
      saveLast({ ...(r as SavedResult), answers: answers as SavedResult['answers'], at }, env.storageKey('last'));
      addHistory(env.storageKey('history'), { typeId: r.typeId, counts: r.counts, at });
      track('quiz_complete', { type: r.typeId });
      navigate(`${env.path.type(r.typeId)}?me=1`);
    },
    [navigate, env],
  );

  /** 前回の結果を本人表示で開く（履歴の点数から結果を組み立て直す） */
  const viewLast = (h: HistoryEntry) => {
    const [main, sub] = h.typeId.split('-');
    const percents = percentsOf(h.counts, env.elementKeys);
    saveLast({ typeId: h.typeId, main, sub, counts: h.counts, percents, answers: [], at: h.at } as unknown as SavedResult, env.storageKey('last'));
    navigate(`${env.path.type(h.typeId)}?me=1`);
  };

  let page;
  let title = t(ui.metaTitleTop, { site: env.def.title, tagline: env.def.tagline });
  if (!def) {
    title = t(ui.metaTitleNotFound, { site: env.def.title });
    page = <NotFound />;
  } else if (route.name === 'top') {
    page = quiz ? (
      <Quiz onComplete={onComplete} onExit={() => setQuiz(false)} rand={randFromSearch(location.search)} />
    ) : (
      <Top onStart={startQuiz} onViewLast={viewLast} />
    );
  } else if (route.name === 'type' && env.getType(route.id)) {
    const type = env.getType(route.id)!;
    const saved = me ? loadLast(env.storageKey('last')) : null;
    title = t(ui.metaTitleType, { name: type.name, site: env.def.title });
    page = saved && saved.typeId === type.id ? <Result type={type} saved={saved} /> : <TypeDetail type={type} />;
  } else if (route.name === 'types') {
    title = t(ui.metaTitleZukan, { site: env.def.title });
    page = <Zukan />;
  } else {
    title = t(ui.metaTitleNotFound, { site: env.def.title });
    page = <NotFound />;
  }

  useEffect(() => {
    document.title = title;
    document.documentElement.lang = ui.htmlLang;
  }, [title, ui]);

  return (
    <QuizContext.Provider value={env}>
      <NavContext.Provider value={{ navigate, startQuiz: () => navigate(env.path.top(), { startQuiz: true }) }}>
        <header class="site-header">
          <div class="inner">
            <a
              href={env.path.top()}
              onClick={(e) => {
                e.preventDefault();
                navigate(env.path.top());
              }}
            >
              {env.def.title}
            </a>
          </div>
        </header>
        <main>{page}</main>
        <Footer />
      </NavContext.Provider>
    </QuizContext.Provider>
  );
}
