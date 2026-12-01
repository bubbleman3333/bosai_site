import { useMemo, useRef, useState } from 'preact/hooks';
import { monthDays } from '../lib/calendar.ts';
import { applySolved, clearUnlocked, setLocks } from '../lib/edit.ts';
import { solve, type SolveResult } from '../lib/solver.ts';
import type { Sheet } from '../lib/types.ts';
import { WEEK_JA } from '../lib/types.ts';
import { describe, isError, VIOLATION_LABEL, type Violation } from '../lib/validate.ts';
import { NumInput, Section } from './ui.tsx';

type Props = { sheet: Sheet; violations: Violation[]; onChange: (s: Sheet) => void; notify: (m: string) => void; goGrid: () => void };

const COLS = ['日', '月', '火', '水', '木', '金', '土', '祝'];

let worker: Worker | null = null;
let seq = 0;
function runSolver(sheet: Sheet, seed: number): Promise<SolveResult> {
  try {
    worker ??= new Worker(new URL('../lib/solver.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    worker = null;
  }
  if (!worker) return Promise.resolve(solve(sheet, { seed }));
  const id = ++seq;
  const w = worker;
  return new Promise((resolve) => {
    const on = (e: MessageEvent<{ id: number; result: SolveResult }>) => {
      if (e.data.id !== id) return;
      w.removeEventListener('message', on);
      resolve(e.data.result);
    };
    w.addEventListener('message', on);
    w.addEventListener('error', () => resolve(solve(sheet, { seed })), { once: true });
    w.postMessage({ sheet: JSON.parse(JSON.stringify(sheet)), seed, id });
  });
}

export function Auto({ sheet: s, violations, onChange, notify, goGrid }: Props) {
  const [busy, setBusy] = useState(false);
  const [ovDay, setOvDay] = useState(1);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const work = s.patterns.filter((p) => p.kind === 'work' || p.kind === 'night');
  const days = useMemo(() => monthDays(s.year, s.month), [s.year, s.month]);
  const [ovPat, setOvPat] = useState(work[0]?.id ?? '');
  const busyRef = useRef(false);

  const setReq = (pid: string, col: number, v: number) => {
    const arr = (s.requirements[pid] ?? new Array(8).fill(0)).slice();
    arr[col] = v;
    onChange({ ...s, requirements: { ...s.requirements, [pid]: arr } });
  };
  const setRule = (patch: Partial<Sheet['rules']>) => onChange({ ...s, rules: { ...s.rules, ...patch } });

  const generate = async (seed: number) => {
    if (busyRef.current) return;
    if (!s.members.length) {
      notify('先に「メンバー」タブでメンバーを登録してください');
      return;
    }
    busyRef.current = true;
    setBusy(true);
    const base = { ...s, rules: { ...s.rules, seed } };
    const r = await runSolver(base, seed);
    const next = applySolved(base, r.cells);
    onChange(next);
    busyRef.current = false;
    setBusy(false);
    const errors = r.violations.filter(isError).length;
    notify(errors ? `シフトを作りました（守れなかった条件が ${errors} 件あります）` : 'シフトを作りました。条件はすべて守れています');
  };

  const errors = violations.filter(isError);
  const warns = violations.filter((v) => !isError(v));
  const grouped = (vs: Violation[]) => {
    const g = new Map<string, Violation[]>();
    for (const v of vs) g.set(v.type, [...(g.get(v.type) ?? []), v]);
    return [...g.entries()];
  };
  const name = (id: string) => s.members.find((m) => m.id === id)?.name ?? '';

  return (
    <>
      <Section
        title="自動作成"
        id="auto-run"
        desc="下の必要人数と条件、希望休、固定したセルをもとに、勤務日数・土日祝・夜勤がなるべく公平になるように割り当てます。固定したセル（手で入れたセル）はそのまま残ります。同じ条件とシード番号なら、何度作っても同じ結果になります。"
      >
        <div class="auto-row">
          <button type="button" class="btn primary big" onClick={() => generate(s.rules.seed)} disabled={busy} aria-busy={busy}>
            {busy ? '作成中…' : 'シフトを自動作成'}
          </button>
          <button type="button" class="btn" onClick={() => generate(s.rules.seed + 1)} disabled={busy}>
            別の案を作る
          </button>
          <NumInput label="シード番号" value={s.rules.seed} min={1} max={999999} onChange={(v) => setRule({ seed: Math.max(1, Math.floor(v)) })} />
        </div>
        <div class="auto-row">
          <button type="button" class="btn sm" onClick={() => onChange(clearUnlocked(s))}>
            固定していないセルを消す
          </button>
          <button type="button" class="btn sm" onClick={() => onChange(setLocks(s, true))}>
            入力済みをすべて固定
          </button>
          <button type="button" class="btn sm" onClick={() => onChange(setLocks(s, false))}>
            固定をすべて解除
          </button>
          <button type="button" class="btn sm" onClick={goGrid}>
            シフト表を見る
          </button>
        </div>
        <div class="result" aria-live="polite">
          {errors.length === 0 ? (
            <p class="ok-msg">✓ 必要人数・希望休・連勤・夜勤明け・組み合わせの条件は、すべて守れています。</p>
          ) : (
            <p class="ng-msg">守れていない条件が {errors.length} 件あります。人数を見直すか、固定や希望を調整して作り直してください。</p>
          )}
          {[...grouped(errors), ...grouped(warns)].map(([type, vs]) => (
            <details key={type} class={`vlist ${isError(vs[0]) ? 'e' : 'w'}`} open={isError(vs[0]) && vs.length <= 8}>
              <summary>
                {VIOLATION_LABEL[vs[0].type]}（{vs.length} 件）
              </summary>
              <ul>
                {vs.slice(0, 60).map((v, i) => (
                  <li key={i}>{describe(v, s)}</li>
                ))}
                {vs.length > 60 && <li>ほか {vs.length - 60} 件</li>}
              </ul>
            </details>
          ))}
        </div>
      </Section>

      <Section title="必要人数（曜日別）" id="auto-req" desc="1 日に必要な人数を、勤務パターンと曜日ごとに入れます。「祝」は祝日の人数です（下の設定でオフにすると曜日どおり）。">
        {work.length === 0 ? (
          <p class="empty">勤務パターンがありません。「勤務パターン」タブで追加してください。</p>
        ) : (
          <div class="table-scroll" tabIndex={0} role="region" aria-label="必要人数の表（横にスクロールできます）">
            <table class="req-table">
              <caption class="sr">勤務パターンごと・曜日ごとの必要人数</caption>
              <thead>
                <tr>
                  <th scope="col">勤務</th>
                  {COLS.map((c, i) => (
                    <th scope="col" key={c} class={i === 0 || i === 7 ? 'sun' : i === 6 ? 'sat' : ''}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {work.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.name}</th>
                    {COLS.map((c, i) => (
                      <td key={c}>
                        <NumInput hideLabel label={`${p.name} ${c}曜${i === 7 ? '（祝日）' : ''}の必要人数`} value={s.requirements[p.id]?.[i] ?? 0} max={99} onChange={(v) => setReq(p.id, i, Math.floor(v))} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <details class="sub">
          <summary>日付ごとに人数を変える（イベント・繁忙日など）</summary>
          <div class="row-form">
            <label class="field">
              <span>日付</span>
              <select value={ovDay} onChange={(e) => setOvDay(Number((e.currentTarget as HTMLSelectElement).value))}>
                {days.map((d) => (
                  <option key={d.day} value={d.day}>
                    {s.month}/{d.day}（{WEEK_JA[d.dow]}）{d.holiday ? ` ${d.holiday}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label class="field">
              <span>勤務</span>
              <select value={ovPat} onChange={(e) => setOvPat((e.currentTarget as HTMLSelectElement).value)}>
                {work.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <NumInput
              label="人数"
              value={s.overrides[ovDay]?.[ovPat] ?? 0}
              max={99}
              onChange={(v) => onChange({ ...s, overrides: { ...s.overrides, [ovDay]: { ...(s.overrides[ovDay] ?? {}), [ovPat]: Math.floor(v) } } })}
            />
          </div>
          {Object.keys(s.overrides).length > 0 && (
            <ul class="ov-list">
              {Object.entries(s.overrides).flatMap(([d, o]) =>
                Object.entries(o).map(([pid, c]) => (
                  <li key={`${d}-${pid}`}>
                    {s.month}/{d} {s.patterns.find((p) => p.id === pid)?.name}: {c} 人
                    <button
                      type="button"
                      class="btn sm"
                      onClick={() => {
                        const rest = { ...s.overrides[Number(d)] };
                        delete rest[pid];
                        const ov: Sheet['overrides'] = { ...s.overrides, [Number(d)]: rest };
                        if (!Object.keys(rest).length) delete ov[Number(d)];
                        onChange({ ...s, overrides: ov });
                      }}
                    >
                      元に戻す
                    </button>
                  </li>
                )),
              )}
            </ul>
          )}
        </details>
      </Section>

      <Section title="条件" id="auto-rules" desc="一般的な勤務の組み方の目安です。労働時間や休日の決まりは、就業規則や労使の取り決め、法令に合わせて設定してください。">
        <div class="rules">
          <NumInput label="連続勤務の上限（0 は指定なし）" suffix="日" value={s.rules.maxConsecutive} max={31} onChange={(v) => setRule({ maxConsecutive: Math.floor(v) })} />
          <label class="check">
            <input type="checkbox" checked={s.rules.nightRest} onChange={(e) => setRule({ nightRest: (e.currentTarget as HTMLInputElement).checked })} />
            夜勤の翌日は「明け」か休みにする
          </label>
          <label class="check">
            <input type="checkbox" checked={s.rules.restAfterAke} onChange={(e) => setRule({ restAfterAke: (e.currentTarget as HTMLInputElement).checked })} />
            明けの翌日も休みにする
          </label>
          <label class="check">
            <input type="checkbox" checked={s.rules.useHolidayColumn} onChange={(e) => setRule({ useHolidayColumn: (e.currentTarget as HTMLInputElement).checked })} />
            祝日は「祝」の必要人数を使う
          </label>
        </div>
        <h3 class="h3">同じ日に入れない組み合わせ</h3>
        <p class="panel-desc">相性や、同じ家族で同時に休みを取りたい場合などに。2 人が同じ日に勤務にならないようにします。</p>
        <div class="row-form">
          <label class="field">
            <span>1 人目</span>
            <select value={a} onChange={(e) => setA((e.currentTarget as HTMLSelectElement).value)}>
              <option value="">選ぶ</option>
              {s.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label class="field">
            <span>2 人目</span>
            <select value={b} onChange={(e) => setB((e.currentTarget as HTMLSelectElement).value)}>
              <option value="">選ぶ</option>
              {s.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            class="btn"
            onClick={() => {
              if (!a || !b || a === b) return notify('別々の 2 人を選んでください');
              if (s.rules.ngPairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return notify('その組み合わせはもう入っています');
              setRule({ ngPairs: [...s.rules.ngPairs, [a, b]] });
              setA('');
              setB('');
            }}
          >
            組み合わせを追加
          </button>
        </div>
        {s.rules.ngPairs.length > 0 && (
          <ul class="ov-list">
            {s.rules.ngPairs.map(([x, y], i) => (
              <li key={`${x}-${y}`}>
                {name(x)} と {name(y)}
                <button type="button" class="btn sm" onClick={() => setRule({ ngPairs: s.rules.ngPairs.filter((_, j) => j !== i) })}>
                  削除
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
