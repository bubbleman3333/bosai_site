import { useEffect, useState } from 'preact/hooks';
import { DICE_SIDES, flipCoins, randomNumbers, rollDice } from '../lib/misc.ts';
import { randInt } from '../lib/rng.ts';
import { blip, rattle } from '../lib/sound.ts';
import { Check, NumField, ResultBar, Segmented, wait, type ToolProps } from './ui.tsx';

type Out = { kind: 'dice'; values: number[]; sides: number } | { kind: 'coin'; values: boolean[] } | { kind: 'number'; values: number[] };

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function Die(p: { v: number; sides: number }) {
  if (p.sides === 6)
    return (
      <span class="die" role="img" aria-label={`${p.v}`}>
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} class={PIPS[p.v]?.includes(i) ? 'pip' : ''} />
        ))}
      </span>
    );
  return (
    <span class="die die-num" role="img" aria-label={`${p.v}`}>
      {p.v}
    </span>
  );
}

export function Dice(p: ToolProps) {
  const d = p.st.dice;
  const set = (v: Partial<typeof d>) => p.update('dice', v);
  const [out, setOut] = useState<Out | null>(null);
  const [rolling, setRolling] = useState(false);
  const [err, setErr] = useState('');

  const run = async () => {
    if (rolling) return;
    setErr('');
    let final: Out;
    let method = '';
    let input = '';
    let result: string[] = [];
    if (d.mode === 'dice') {
      const values = rollDice(d.diceCount, d.sides);
      final = { kind: 'dice', values, sides: d.sides };
      method = `${d.sides} 面のサイコロを ${values.length} 個振る`;
      input = `${d.sides} 面 × ${values.length} 個`;
      result = [`出た目: ${values.join('、')}`, ...(values.length > 1 ? [`合計: ${values.reduce((s, x) => s + x, 0)}`] : [])];
    } else if (d.mode === 'coin') {
      const values = flipCoins(d.coinCount);
      final = { kind: 'coin', values };
      const heads = values.filter(Boolean).length;
      method = `コインを ${values.length} 枚投げる`;
      input = `コイン × ${values.length} 枚`;
      result = [`結果: ${values.map((x) => (x ? '表' : '裏')).join('、')}`, `表 ${heads} ・ 裏 ${values.length - heads}`];
    } else {
      const r = randomNumbers({ min: d.min, max: d.max, count: d.count, unique: d.unique, sort: d.sort });
      if (r.error) {
        setErr(r.error);
        return;
      }
      final = { kind: 'number', values: r.values };
      method = `${Math.min(d.min, d.max)}〜${Math.max(d.min, d.max)} の整数を ${r.values.length} 個${d.unique ? '（重複なし）' : ''}${d.sort ? '・小さい順' : ''}`;
      input = `範囲 ${d.min}〜${d.max}`;
      result = [r.values.join('、')];
    }
    if (!p.reduced) {
      setRolling(true);
      rattle();
      for (let i = 0; i < 7; i++) {
        if (final.kind === 'dice') setOut({ ...final, values: final.values.map(() => 1 + randInt(final.sides)) });
        else if (final.kind === 'coin') setOut({ kind: 'coin', values: final.values.map(() => randInt(2) === 0) });
        else setOut({ kind: 'number', values: final.values.map(() => Math.min(d.min, d.max) + randInt(Math.min(1e9, Math.abs(d.max - d.min) + 1))) });
        await wait(60);
      }
      setRolling(false);
    }
    setOut(final);
    blip();
    void p.record({ tool: 'dice', method, input, items: [input], result });
  };
  useEffect(() => {
    p.bindPrimary(() => void run());
    return () => p.bindPrimary(null);
  });

  const text =
    out && !rolling
      ? out.kind === 'dice'
        ? `サイコロ: ${out.values.join('、')}${out.values.length > 1 ? `（合計 ${out.values.reduce((s, x) => s + x, 0)}）` : ''}`
        : out.kind === 'coin'
          ? `コイン: ${out.values.map((x) => (x ? '表' : '裏')).join('、')}`
          : `数字: ${out.values.join('、')}`
      : '';

  return (
    <div class="tool-layout stage-first">
      <div class="tool-settings card">
        <Segmented
          name="d-mode"
          legend="種類"
          value={d.mode}
          options={[
            ['dice', 'サイコロ'],
            ['coin', 'コイン'],
            ['number', '数字'],
          ]}
          onChange={(v) => {
            set({ mode: v });
            setOut(null);
            setErr('');
          }}
        />
        {d.mode === 'dice' && (
          <>
            <NumField id="d-count" label="サイコロの数" value={d.diceCount} min={1} max={20} suffix="個" onChange={(v) => set({ diceCount: v })} />
            <div class="field">
              <label for="d-sides">面の数</label>
              <select id="d-sides" value={String(d.sides)} onChange={(e) => set({ sides: Number((e.currentTarget as HTMLSelectElement).value) })}>
                {DICE_SIDES.map((s) => (
                  <option key={s} value={s}>
                    {s} 面
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
        {d.mode === 'coin' && <NumField id="d-coins" label="コインの数" value={d.coinCount} min={1} max={100} suffix="枚" onChange={(v) => set({ coinCount: v })} />}
        {d.mode === 'number' && (
          <>
            <div class="field-row">
              <NumField id="d-min" label="最小" value={d.min} min={-1e15} max={1e15} onChange={(v) => set({ min: v })} />
              <NumField id="d-max" label="最大" value={d.max} min={-1e15} max={1e15} onChange={(v) => set({ max: v })} />
            </div>
            <NumField id="d-n" label="個数" value={d.count} min={1} max={1000} suffix="個" onChange={(v) => set({ count: v })} />
            <Check id="d-unique" label="重複なし" checked={d.unique} onChange={(v) => set({ unique: v })} />
            <Check id="d-sort" label="小さい順に並べる" checked={d.sort} onChange={(v) => set({ sort: v })} />
          </>
        )}
      </div>
      <section class="stage card" aria-labelledby="stage-dice-h">
        <h2 class="card-h" id="stage-dice-h">
          {d.mode === 'dice' ? 'サイコロ' : d.mode === 'coin' ? 'コイン' : '数字の乱数'}
        </h2>
        <div class="stage-actions">
          <button type="button" class="btn btn-primary btn-lg" onClick={() => void run()} disabled={rolling}>
            {d.mode === 'dice' ? '振る' : d.mode === 'coin' ? '投げる' : '出す'}
          </button>
        </div>
        <p class="key-hint">スペースキーでも実行できます</p>
        {err && (
          <p class="error" role="alert">
            {err}
          </p>
        )}
        <div class={`dice-out${rolling ? ' rolling' : ''}`} aria-live="polite" aria-busy={rolling} data-testid="dice-out">
          {!out && <span class="big-wait">ボタンを押してください</span>}
          {out?.kind === 'dice' && (
            <>
              <div class="dice-row">
                {out.values.map((v, i) => (
                  <Die key={i} v={v} sides={out.sides} />
                ))}
              </div>
              {!rolling && (
                <p class="dice-sum">
                  {out.values.length > 1 ? (
                    <>
                      合計 <strong>{out.values.reduce((s, x) => s + x, 0)}</strong>
                    </>
                  ) : (
                    <strong>{out.values[0]}</strong>
                  )}
                </p>
              )}
            </>
          )}
          {out?.kind === 'coin' && (
            <>
              <div class="dice-row">
                {out.values.map((v, i) => (
                  <span key={i} class={`coin ${v ? 'heads' : 'tails'}`}>
                    {v ? '表' : '裏'}
                  </span>
                ))}
              </div>
              {!rolling && (
                <p class="dice-sum">
                  表 <strong>{out.values.filter(Boolean).length}</strong> ・ 裏 <strong>{out.values.filter((x) => !x).length}</strong>
                </p>
              )}
            </>
          )}
          {out?.kind === 'number' && (
            <div class={`num-out${out.values.length === 1 ? ' single' : ''}`}>
              {out.values.map((v, i) => (
                <span key={i}>{v}</span>
              ))}
            </div>
          )}
        </div>
        {out && !rolling && <ResultBar text={text} toast={p.toast} rec={p.lastRec} openRecord={p.openRecord} />}
      </section>
    </div>
  );
}
