import { useEffect, useMemo, useState } from 'preact/hooks';
import { namesOf } from '../lib/roster.ts';
import { shuffle } from '../lib/rng.ts';
import { summarizeNames } from '../lib/record.ts';
import { blip, fanfare } from '../lib/sound.ts';
import { RosterEditor } from './Roster.tsx';
import { ResultBar, Segmented, type ToolProps } from './ui.tsx';

export function Junban(p: ToolProps) {
  const j = p.st.junban;
  const names = useMemo(() => namesOf(p.st.roster), [p.st.roster]);
  const [order, setOrder] = useState<string[]>([]);
  const [shown, setShown] = useState(0);

  const run = () => {
    if (names.length < 2) {
      p.toast('名前を 2 つ以上入れてください');
      return;
    }
    const o = shuffle(names);
    setOrder(o);
    setShown(j.reveal === 'all' ? o.length : 0);
    if (j.reveal === 'all') fanfare();
    else blip();
    void p.record({
      tool: 'junban',
      method: `${o.length} 件をシャッフルして順番を決める（Fisher–Yates）`,
      input: summarizeNames(names),
      items: names,
      result: o.map((n, i) => `${i + 1}. ${n}`),
    });
  };
  const next = () => {
    setShown((s) => Math.min(order.length, s + 1));
    blip();
    if (shown + 1 === order.length) fanfare();
  };
  const pending = order.length > 0 && shown < order.length;
  useEffect(() => {
    p.bindPrimary(pending ? next : run);
    return () => p.bindPrimary(null);
  });

  return (
    <div class="tool-layout">
      <div class="tool-settings card">
        <RosterEditor text={p.st.roster} onChange={p.setRoster} toast={p.toast} columns="人の名前のほか、班・チーム・曲名なども 1 行に 1 つずつ入れられます。" />
        <Segmented
          name="j-reveal"
          legend="発表のしかた"
          value={j.reveal}
          options={[
            ['all', 'まとめて'],
            ['one', '1 番から 1 人ずつ'],
          ]}
          onChange={(v) => p.update('junban', { reveal: v })}
        />
      </div>
      <section class="stage card" aria-labelledby="stage-junban-h">
        <h2 class="card-h" id="stage-junban-h">
          順番決め
        </h2>
        <p class="stage-meta">{names.length} 件</p>
        <div class="stage-actions">
          {pending ? (
            <>
              <button type="button" class="btn btn-primary btn-lg" onClick={next}>
                {shown + 1} 番目を発表
              </button>
              <button
                type="button"
                class="btn"
                onClick={() => {
                  setShown(order.length);
                  fanfare();
                }}
              >
                残りをまとめて発表
              </button>
            </>
          ) : (
            <button type="button" class="btn btn-primary btn-lg" onClick={run}>
              {order.length ? 'もう一度決める' : '順番を決める'}
            </button>
          )}
        </div>
        <p class="key-hint">スペースキーでも決められます</p>
        <div aria-live="polite">
          {order.length > 0 && shown > 0 ? (
            <ol class="order-list" data-testid="order">
              {order.slice(0, shown).map((n, i) => (
                <li key={`${i}-${n}`} class={i === shown - 1 && j.reveal === 'one' ? 'pop' : ''}>
                  <span class="order-no">{i + 1}</span>
                  <span class="order-name">{n}</span>
                </li>
              ))}
            </ol>
          ) : (
            <div class="big-result">
              <span class="big-wait">{order.length ? '「1 番目を発表」を押してください' : '「順番を決める」を押してください'}</span>
            </div>
          )}
        </div>
        {order.length > 0 && !pending && <ResultBar text={`順番\n${order.map((n, i) => `${i + 1}. ${n}`).join('\n')}`} toast={p.toast} rec={p.lastRec} openRecord={p.openRecord} />}
      </section>
    </div>
  );
}
