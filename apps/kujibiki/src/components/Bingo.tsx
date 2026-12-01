import { useEffect, useState } from 'preact/hooks';
import { BINGO_LETTERS, bingoCard, bingoLetter, drawBingo } from '../lib/misc.ts';
import { randInt } from '../lib/rng.ts';
import { drumroll, fanfare } from '../lib/sound.ts';
import { NumField, ResultBar, wait, type ToolProps } from './ui.tsx';

export function Bingo(p: ToolProps) {
  const b = p.st.bingo;
  const set = (v: Partial<typeof b>) => p.update('bingo', v);
  const called = b.called.filter((n) => n <= b.max);
  const calledSet = new Set(called);
  const last = called[called.length - 1];
  const [rolling, setRolling] = useState<number | null>(null);
  const [cards, setCards] = useState<number[][][]>([]);
  const [cardCount, setCardCount] = useState(4);
  const is75 = b.max === 75;
  const label = (n: number) => (is75 ? `${bingoLetter(n)} ${n}` : String(n));

  const draw = async () => {
    if (rolling !== null) return;
    const n = drawBingo(called, b.max);
    if (n === null) {
      p.toast('すべての番号が出ました');
      return;
    }
    if (!p.reduced) {
      drumroll(0.9);
      const end = performance.now() + 900;
      while (performance.now() < end) {
        setRolling(1 + randInt(b.max));
        await wait(60);
      }
    }
    setRolling(null);
    set({ called: [...called, n] });
    fanfare();
  };
  useEffect(() => {
    p.bindPrimary(() => void draw());
    return () => p.bindPrimary(null);
  });

  const printCards = () => {
    document.body.classList.add('print-cards');
    const off = () => {
      document.body.classList.remove('print-cards');
      window.removeEventListener('afterprint', off);
    };
    window.addEventListener('afterprint', off);
    window.print();
    setTimeout(off, 1000);
  };

  const shown = rolling ?? last;

  return (
    <div class="tool-layout stage-first">
      <div class="tool-settings card">
        <div class="field">
          <label for="b-max">番号の数</label>
          <select
            id="b-max"
            value={String(b.max)}
            onChange={(e) => {
              const max = Number((e.currentTarget as HTMLSelectElement).value);
              if (called.length && !confirm('番号の数を変えると、出た番号がリセットされます。よろしいですか？')) {
                (e.currentTarget as HTMLSelectElement).value = String(b.max);
                return;
              }
              set({ max, called: [] });
            }}
          >
            <option value="75">1〜75（ふつうのビンゴ）</option>
            <option value="90">1〜90</option>
            <option value="50">1〜50</option>
            <option value="30">1〜30（少人数）</option>
          </select>
        </div>
        <div class="row-actions">
          <button type="button" class="btn btn-sm" disabled={!called.length} onClick={() => set({ called: called.slice(0, -1) })}>
            1 つ戻す
          </button>
          <button
            type="button"
            class="btn btn-sm btn-ghost"
            disabled={!called.length}
            onClick={() => {
              if (confirm('出た番号をすべて消して、新しいゲームを始めますか？')) set({ called: [] });
            }}
          >
            リセット（新しいゲーム）
          </button>
        </div>
        <details class="sub" open={cards.length > 0}>
          <summary>ビンゴカードを作る・印刷する</summary>
          <NumField id="b-cards" label="枚数" value={cardCount} min={1} max={100} suffix="枚" onChange={setCardCount} />
          <div class="row-actions">
            <button type="button" class="btn btn-sm" onClick={() => setCards(Array.from({ length: cardCount }, () => bingoCard()))}>
              カードを作る
            </button>
            {cards.length > 0 && (
              <button type="button" class="btn btn-sm" onClick={printCards}>
                カードを印刷
              </button>
            )}
          </div>
          <p class="hint">75 番のルール（B:1〜15、I:16〜30 …、中央は FREE）で作ります。</p>
        </details>
      </div>
      <section class="stage card" aria-labelledby="stage-bingo-h">
        <h2 class="card-h" id="stage-bingo-h">
          ビンゴ
        </h2>
        <p class="stage-meta">
          {called.length} / {b.max} 個
        </p>
        <div class={`bingo-ball${rolling !== null ? ' rolling' : ''}`} aria-live="polite" aria-busy={rolling !== null} data-testid="bingo-last">
          {shown ? (
            <>
              {is75 && <span class="ball-letter">{bingoLetter(shown)}</span>}
              <span class="ball-num" key={called.length}>
                {shown}
              </span>
            </>
          ) : (
            <span class="big-wait">「番号を引く」</span>
          )}
        </div>
        <div class="stage-actions">
          <button type="button" class="btn btn-primary btn-lg" onClick={() => void draw()} disabled={rolling !== null || called.length >= b.max}>
            番号を引く
          </button>
        </div>
        <p class="key-hint">スペースキーでも引けます</p>
        {called.length > 0 && (
          <p class="called-seq">
            出た順: {called.slice(-10).map(label).join('、')}
            {called.length > 10 ? ` …ほか ${called.length - 10} 個` : ''}
          </p>
        )}
        {is75 ? (
          <table class="bingo-board" aria-label="出た番号の一覧">
            <tbody>
              {BINGO_LETTERS.map((L, r) => (
                <tr key={L}>
                  <th scope="row">{L}</th>
                  {Array.from({ length: 15 }, (_, i) => r * 15 + i + 1).map((n) => (
                    <td key={n} class={calledSet.has(n) ? `hit${n === last ? ' last' : ''}` : ''}>
                      {n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div class="num-board" role="list" aria-label="出た番号の一覧">
            {Array.from({ length: b.max }, (_, i) => i + 1).map((n) => (
              <span role="listitem" key={n} class={calledSet.has(n) ? `hit${n === last ? ' last' : ''}` : ''}>
                {n}
              </span>
            ))}
          </div>
        )}
        {called.length > 0 && (
          <ResultBar text={`ビンゴで出た番号（${called.length} 個・出た順）\n${called.map(label).join('、')}`} toast={p.toast} rec={p.lastRec} openRecord={p.openRecord}>
            <button
              type="button"
              class="btn"
              onClick={async () => {
                const r = await p.record({
                  tool: 'bingo',
                  method: `ビンゴ 1〜${b.max} を重複なしで抽選（${called.length} 個）`,
                  input: `番号 1〜${b.max}`,
                  items: [String(b.max)],
                  result: [`出た順: ${called.map(label).join('、')}`],
                });
                p.openRecord(r);
              }}
            >
              ここまでを記録
            </button>
          </ResultBar>
        )}
        {cards.length > 0 && (
          <div class="bingo-cards">
            {cards.map((card, ci) => (
              <table class="bingo-card" key={ci}>
                <caption>カード {ci + 1}</caption>
                <thead>
                  <tr>
                    {BINGO_LETTERS.map((L) => (
                      <th key={L} scope="col">
                        {L}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {card.map((row, r) => (
                    <tr key={r}>
                      {row.map((n, c) => (
                        <td key={c} class={n === 0 ? 'free' : calledSet.has(n) && is75 ? 'hit' : ''}>
                          {n === 0 ? 'FREE' : n}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
