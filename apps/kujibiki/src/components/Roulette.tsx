import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { namesOf } from '../lib/roster.ts';
import { PALETTE, type RItem } from '../lib/state.ts';
import { arcPath, easeOut, inkFor, planSpin, sliceAt, slices } from '../lib/wheel.ts';
import { fanfare, tick } from '../lib/sound.ts';
import { Check, ResultBar, type ToolProps } from './ui.tsx';

const C = 160;
const R = 150;

/** 「ラーメン*3」「ラーメン,3」「ラーメン x3」→ 重み 3 */
export function parseItemsText(text: string, prev: RItem[] = []): RItem[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 100)
    .map((l, i) => {
      const m = l.normalize('NFKC').match(/^(.*?)(?:\s*[*×,\t]\s*|\s+[xX]\s*)(\d+(?:\.\d+)?)$/);
      const label = (m && m[1].trim() ? m[1].trim() : l).slice(0, 60);
      const weight = m && m[1].trim() ? Math.min(1000, Number(m[2])) : 1;
      return { label, weight, color: prev[i]?.color ?? PALETTE[i % PALETTE.length] };
    });
}

export function Roulette(p: ToolProps) {
  const { items, removeWinner, duration } = p.st.roulette;
  const set = (v: Partial<typeof p.st.roulette>) => p.update('roulette', v);
  const setItems = (next: RItem[]) => set({ items: next });
  const weights = items.map((x) => (x.out ? 0 : x.weight));
  const sl = useMemo(() => slices(weights), [weights.join(',')]);
  const rot = useRef(0);
  const g = useRef<SVGGElement>(null);
  const busy = useRef(false);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<RItem | null>(null);
  const [hist, setHist] = useState<string[]>([]);
  const [bulk, setBulk] = useState('');
  const outCount = items.filter((x) => x.out).length;

  const spin = () => {
    if (busy.current) return;
    const plan = planSpin(weights, rot.current, p.reduced ? 1 : Math.max(3, Math.round(duration)));
    if (!plan) {
      p.toast('回せる項目がありません（重みが 0 より大きい項目を入れてください）');
      return;
    }
    busy.current = true;
    setSpinning(true);
    setResult(null);
    const from = rot.current;
    const to = plan.target;
    const dur = p.reduced ? 250 : duration * 1000;
    let last = sliceAt(sl, from);
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const r = from + (to - from) * easeOut(t);
      rot.current = r;
      g.current?.setAttribute('transform', `rotate(${r.toFixed(3)} ${C} ${C})`);
      const idx = sliceAt(sl, r);
      if (idx !== last) {
        last = idx;
        if (!p.reduced) tick();
      }
      if (t < 1) requestAnimationFrame(frame);
      else done();
    };
    const done = () => {
      rot.current = to % 360;
      g.current?.setAttribute('transform', `rotate(${rot.current.toFixed(3)} ${C} ${C})`);
      const win = items[plan.index];
      fanfare();
      setResult(win);
      setHist((h) => [win.label, ...h].slice(0, 50));
      busy.current = false;
      setSpinning(false);
      const active = items.filter((x) => !x.out && x.weight > 0);
      void p.record({
        tool: 'roulette',
        method: `ルーレット（${active.length} 項目・重みつき${removeWinner ? '・当たりは除外' : ''}）`,
        input: `項目: ${active.map((x) => `${x.label}${x.weight !== 1 ? `×${x.weight}` : ''}`).slice(0, 8).join('、')}${active.length > 8 ? ` ほか ${active.length - 8} 件` : ''}`,
        items: active.map((x) => `${x.label}\t${x.weight}`),
        result: [`当たり: ${win.label}`],
      });
      if (removeWinner) setItems(items.map((x, i) => (i === plan.index ? { ...x, out: true } : x)));
    };
    requestAnimationFrame(frame);
  };

  useEffect(() => {
    p.bindPrimary(spin);
    return () => p.bindPrimary(null);
  });

  const fontSize = sl.length > 24 ? 9 : sl.length > 14 ? 11 : sl.length > 8 ? 13 : 16;

  return (
    <div class="tool-layout stage-first">
      <div class="tool-settings card">
        <h2 class="card-h">項目</h2>
        <ul class="items" aria-label="ルーレットの項目">
          {items.map((it, i) => (
            <li key={i} class={`item-row${it.out ? ' is-out' : ''}`}>
              <input type="color" value={it.color} aria-label={`${i + 1} 番目の色`} onInput={(e) => setItems(items.map((x, j) => (j === i ? { ...x, color: (e.currentTarget as HTMLInputElement).value } : x)))} />
              <input
                type="text"
                class="item-label"
                value={it.label}
                maxLength={60}
                aria-label={`${i + 1} 番目の項目`}
                onInput={(e) => setItems(items.map((x, j) => (j === i ? { ...x, label: (e.currentTarget as HTMLInputElement).value } : x)))}
              />
              <label class="item-weight">
                <span class="sr-only">{i + 1} 番目の重み</span>
                <span aria-hidden="true">重み</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step="any"
                  inputMode="decimal"
                  value={it.weight}
                  onChange={(e) => {
                    const v = Number((e.currentTarget as HTMLInputElement).value);
                    setItems(items.map((x, j) => (j === i ? { ...x, weight: Number.isFinite(v) && v >= 0 ? Math.min(1000, v) : 1 } : x)));
                  }}
                />
              </label>
              {it.out && <span class="badge">除外中</span>}
              <button type="button" class="btn-icon" aria-label={`「${it.label}」を削除`} disabled={items.length <= 1} onClick={() => setItems(items.filter((_, j) => j !== i))}>
                ×
              </button>
            </li>
          ))}
        </ul>
        <div class="row-actions">
          <button
            type="button"
            class="btn btn-sm"
            disabled={items.length >= 100}
            onClick={() => setItems([...items, { label: `項目 ${items.length + 1}`, weight: 1, color: PALETTE[items.length % PALETTE.length] }])}
          >
            ＋ 項目を追加
          </button>
          <button
            type="button"
            class="btn btn-sm"
            disabled={!p.st.roster.trim()}
            onClick={() => {
              const names = namesOf(p.st.roster).slice(0, 100);
              setItems(names.map((label, i) => ({ label, weight: 1, color: PALETTE[i % PALETTE.length] })));
              p.toast(`名簿の ${names.length} 人を項目にしました`);
            }}
          >
            名簿から作る
          </button>
          {outCount > 0 && (
            <button type="button" class="btn btn-sm" onClick={() => setItems(items.map(({ out: _o, ...x }) => x))}>
              除外をすべて戻す（{outCount}）
            </button>
          )}
        </div>
        <details class="sub">
          <summary>まとめて入力・貼り付け</summary>
          <label for="r-bulk" class="sr-only">
            項目をまとめて入力
          </label>
          <textarea id="r-bulk" rows={5} value={bulk} placeholder={'ラーメン\nカレー*2\nお寿司,3'} onInput={(e) => setBulk((e.currentTarget as HTMLTextAreaElement).value)} aria-describedby="r-bulk-h" />
          <p class="hint" id="r-bulk-h">
            1 行に 1 項目。「カレー*2」「カレー,2」で重み 2。
          </p>
          <button
            type="button"
            class="btn btn-sm"
            disabled={!bulk.trim()}
            onClick={() => {
              setItems(parseItemsText(bulk, items));
              setBulk('');
              p.toast('項目を置き換えました');
            }}
          >
            この内容に置き換える
          </button>
        </details>
        <Check id="r-remove" label="当たった項目を除外して続ける" checked={removeWinner} onChange={(v) => set({ removeWinner: v })} />
        <div class="field">
          <label for="r-dur">回転の長さ</label>
          <select id="r-dur" value={String(duration)} onChange={(e) => set({ duration: Number((e.currentTarget as HTMLSelectElement).value) })}>
            <option value="3">短め（3 秒）</option>
            <option value="5">ふつう（5 秒）</option>
            <option value="8">長め（8 秒）</option>
            <option value="12">じっくり（12 秒）</option>
          </select>
        </div>
      </div>

      <section class="stage card" aria-labelledby="stage-roulette-h">
        <h2 class="card-h" id="stage-roulette-h">
          ルーレット
        </h2>
        <div class="wheel-wrap">
          <svg class="wheel" viewBox="0 0 320 320" role="img" aria-label={`ルーレット（${sl.length} 項目）`}>
            <g ref={g} transform={`rotate(${rot.current} ${C} ${C})`}>
              {sl.map((s) => {
                const it = items[s.index];
                const mid = (s.start + s.end) / 2;
                const label = it.label.length > 10 ? `${it.label.slice(0, 9)}…` : it.label;
                return (
                  <g key={s.index}>
                    <path d={arcPath(C, C, R, s.start, s.end)} fill={it.color} stroke="#fff" stroke-width="1.5" />
                    {s.end - s.start > 4 && (
                      // 左半分の文字は上下が逆さにならないように向きを変える
                      <text
                        transform={mid > 180 ? `rotate(${mid + 90} ${C} ${C})` : `rotate(${mid - 90} ${C} ${C})`}
                        x={mid > 180 ? C - R * 0.9 : C + R * 0.9}
                        y={C}
                        text-anchor={mid > 180 ? 'start' : 'end'}
                        dominant-baseline="middle"
                        font-size={fontSize}
                        font-weight="700"
                        fill={inkFor(it.color)}
                      >
                        {label}
                      </text>
                    )}
                  </g>
                );
              })}
              {sl.length === 0 && <circle cx={C} cy={C} r={R} fill="#ccc" />}
            </g>
            <circle cx={C} cy={C} r={R} fill="none" stroke="var(--wheel-rim)" stroke-width="6" />
            <path d={`M ${C - 14} 2 L ${C + 14} 2 L ${C} 30 Z`} fill="var(--pointer)" stroke="#fff" stroke-width="2" stroke-linejoin="round" />
          </svg>
          <button type="button" class="spin-btn" onClick={spin} disabled={spinning} aria-describedby="spin-key">
            {spinning ? '…' : '回す'}
          </button>
        </div>
        <p class="key-hint" id="spin-key">
          スペースキーでも回せます
        </p>
        <div class="big-result" aria-live="polite" data-testid="roulette-result">
          {result ? (
            <>
              <span class="big-label">当たり</span>
              <span class="big-name pop" style={{ '--chip': result.color }}>
                {result.label}
              </span>
            </>
          ) : (
            <span class="big-wait">{spinning ? '回転中…' : '「回す」を押してください'}</span>
          )}
        </div>
        {result && <ResultBar text={`ルーレットの結果: ${result.label}`} toast={p.toast} rec={p.lastRec} openRecord={p.openRecord} />}
        {hist.length > 0 && (
          <div class="mini-hist">
            <h3>この画面の履歴</h3>
            <ol reversed>
              {hist.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ol>
            <button type="button" class="btn btn-sm btn-ghost" onClick={() => setHist([])}>
              履歴を消す
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
