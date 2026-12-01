import { useState } from 'preact/hooks';
import { counts, doneToday } from '../core/queue.ts';
import { SAMPLES, addSample } from '../core/samples.ts';
import { streak } from '../core/stats.ts';
import { uid } from '../core/store.ts';
import { AdSlot } from './AdSlot.tsx';
import { useApp } from './ctx.ts';
import { Section } from './ui.tsx';

export function Home() {
  const { data, today, update, go, toast } = useApp();
  const [name, setName] = useState('');
  const s = data.settings;
  const done = doneToday(data, today);
  const all = counts(data.cards, { today, newLimit: s.newPerDay, reviewLimit: s.reviewPerDay, ...done });
  const left = all.dueToday + all.newToday;
  const st = streak(data.log, today);
  const studiedToday = data.log[today]?.n ?? 0;
  const goalPct = Math.min(100, Math.round((studiedToday / s.goal) * 100));
  const missing = SAMPLES.filter((x) => !data.decks.some((d) => d.sample === x.id));

  const addDeck = (e: Event) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const id = uid('d');
    update((d) => ({ ...d, decks: [...d.decks, { id, name: n.slice(0, 80), created: Date.now() }] }));
    setName('');
    toast(`デッキ「${n}」を作りました。カードを追加しましょう`);
    go('cards', { deck: id });
  };

  return (
    <div class="stack">
      <section class="card today" aria-labelledby="today-h">
        <div class="today-main">
          <h2 id="today-h">今日の学習</h2>
          {data.cards.length === 0 ? (
            <p class="lead-in">まずはデッキを作るか、下のサンプルを追加してみましょう。</p>
          ) : left > 0 ? (
            <p class="lead-in" data-testid="today-left">
              復習 <b class="num">{all.dueToday}</b> 枚・新しいカード <b class="num">{all.newToday}</b> 枚
            </p>
          ) : (
            <p class="lead-in" data-testid="today-left">
              今日の分は終わりました 🎉 次の復習は記録の画面で確かめられます。
            </p>
          )}
          <button type="button" class="btn primary big" disabled={left === 0} onClick={() => go('study', { study: { deck: '', auto: true } })} data-testid="start-all">
            学習をはじめる
          </button>
        </div>
        <div class="today-side">
          <div class="streak" data-testid="streak">
            <span class="streak-n num">{st.days}</span>
            <span class="streak-l">日連続{st.todayDone ? '' : st.days ? '（今日まだ）' : ''}</span>
          </div>
          <div class="goal">
            <div class="goal-bar" role="progressbar" aria-label="今日の目標" aria-valuemin={0} aria-valuemax={s.goal} aria-valuenow={Math.min(studiedToday, s.goal)} aria-valuetext={`${studiedToday} / ${s.goal} 枚`}>
              <span style={{ width: `${goalPct}%` }} />
            </div>
            <p class="small">
              今日の目標 <span class="num">{studiedToday}</span> / <span class="num">{s.goal}</span> 枚{studiedToday >= s.goal ? ' 達成！' : ''}
            </p>
          </div>
        </div>
      </section>

      <Section id="decks" title="デッキ" actions={data.decks.length > 0 ? <span class="muted small">{data.cards.length} 枚</span> : undefined}>
        {data.decks.length > 0 && (
          <ul class="deck-list" data-testid="deck-list">
            {data.decks.map((dk) => {
              const c = counts(data.cards, { decks: [dk.id], today, newLimit: s.newPerDay, reviewLimit: s.reviewPerDay, ...done });
              return (
                <li class="deck-row" key={dk.id} data-deck={dk.id}>
                  <button type="button" class="deck-open" onClick={() => go('cards', { deck: dk.id })}>
                    <span class="deck-name">{dk.name}</span>
                    <span class="deck-meta">
                      <span class="pill due" title="今日の復習">
                        復習 {c.due}
                      </span>
                      <span class="pill new" title="新しいカード">
                        新 {c.fresh}
                      </span>
                      <span class="muted">全 {c.total}</span>
                    </span>
                  </button>
                  <button type="button" class="btn small" disabled={c.total === 0} onClick={() => go('study', { study: { deck: dk.id } })} aria-label={`「${dk.name}」を学習`}>
                    学習
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <form class="inline-form" onSubmit={addDeck}>
          <label for="new-deck" class="sr-only">
            新しいデッキの名前
          </label>
          <input id="new-deck" type="text" placeholder="新しいデッキの名前（例: 英単語 第1章）" value={name} maxLength={80} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
          <button type="submit" class="btn" disabled={!name.trim()}>
            ＋ 作る
          </button>
        </form>
      </Section>

      {missing.length > 0 && (
        <Section id="samples" title="サンプルデッキ" desc="すぐに試せる自作のデッキです。追加したあとは自由に編集・削除できます。">
          <ul class="sample-list">
            {missing.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  class="sample-btn"
                  data-sample={x.id}
                  onClick={() => {
                    update((d) => addSample(d, x.id).data);
                    toast(`サンプル「${x.name}」を追加しました`);
                  }}
                >
                  <span class="sample-name">＋ {x.name}</span>
                  <span class="sample-desc">{x.desc}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <AdSlot />
    </div>
  );
}
