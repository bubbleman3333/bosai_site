import { useState } from 'preact/hooks';
import { clearHistory, diffPercents, loadHistory, type HistoryEntry } from '../lib/history';
import { t } from '../lib/i18n';
import { track } from '../lib/analytics';
import { Link } from './Link';
import { useQuiz } from './QuizContext';

/** これまでの結果（2 件以上のとき）と前回とのちがい */
export function History() {
  const { ui, storageKey, typeMap, elements, elementKeys, path } = useQuiz();
  const [list, setList] = useState<HistoryEntry[]>(() => loadHistory(storageKey('history')));
  if (list.length < 2) return null;
  const recent = list.slice(-5).reverse();
  const [cur, prev] = [list[list.length - 1], list[list.length - 2]];
  const diff = diffPercents(prev.counts, cur.counts, elementKeys);
  return (
    <section class="panel" aria-labelledby="history-title" data-testid="history">
      <h2 class="section-title" id="history-title">{ui.historyTitle}</h2>
      <p style={{ margin: '0 0 10px' }}>
        <b>{ui.historyDiff}: </b>
        <span data-testid="history-diff">
          {diff.length
            ? diff
                .map((d) => t(ui.diffItem, { name: elements[d.key].name, sign: d.delta > 0 ? '+' : '−', n: Math.abs(d.delta) }))
                .join(ui.listSep)
            : ui.diffSame}
        </span>
      </p>
      <ol class="reset history-list">
        {recent.map((h) => {
          const tp = typeMap[h.typeId];
          return (
            <li key={h.at}>
              <span class="date">{ui.formatDate(new Date(h.at))}</span>
              {tp ? <Link href={path.type(tp.id)}>{tp.name}</Link> : <span>{h.typeId}</span>}
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        style={{ marginTop: '12px' }}
        onClick={() => {
          clearHistory(storageKey('history'));
          track('history_clear');
          setList([]);
        }}
      >
        {ui.historyClear}
      </button>
    </section>
  );
}
