import { fmtNum } from '../lib/date.ts';
import { clockDiff, formatClock, formatDuration, formatHM, nightMinutes, parseClock, parseDuration, pay, sumDurations, sumWork, toDecimalHours, type WorkRow } from '../lib/time.ts';
import { Facts, Note, NumField, ResultCard, Segmented, Toggle } from '../components/ui.tsx';
import { num, type ToolDef, type ToolProps } from './types.ts';

export function encodeRows(rows: WorkRow[]): string {
  return rows.map((r) => [r.start, r.end, r.breakMin].map((x) => x.replace(/[_,]/g, '')).join('_')).join(',');
}

export function decodeRows(v: string | undefined): WorkRow[] {
  if (!v) return [{ start: '9:00', end: '18:00', breakMin: '60' }];
  return v
    .split(',')
    .slice(0, 62)
    .map((r) => {
      const [start = '', end = '', breakMin = ''] = r.split('_');
      return { start, end, breakMin };
    });
}

function TimeInput(props: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const v = parseClock(props.value);
  const bump = (d: number) => {
    const base = v ?? 540;
    const n = Math.min(47 * 60 + 59, Math.max(0, base + d));
    props.onChange(`${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`);
  };
  return (
    <div class="num">
      <label class="field-label" for={props.id}>
        {props.label}
      </label>
      <div class="num-row">
        <button type="button" class="step" onClick={() => bump(-15)} aria-label={`${props.label}を 15 分前へ`}>
          −
        </button>
        <input
          id={props.id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={props.value}
          aria-invalid={props.value.trim() !== '' && v === null ? true : undefined}
          onInput={(e) => props.onChange((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              bump((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 60 : 15));
            }
          }}
        />
        <button type="button" class="step" onClick={() => bump(15)} aria-label={`${props.label}を 15 分後へ`}>
          ＋
        </button>
      </div>
    </div>
  );
}

function DiffView({ p, set }: ToolProps) {
  const s = parseClock(p.s ?? '');
  const e = parseClock(p.e ?? '');
  const br = p.br?.trim() ? parseDuration(/^\d+$/.test(p.br.trim()) ? `${p.br.trim()}分` : p.br) : 0;
  let body = null;
  if (s !== null && e !== null && br !== null) {
    const d = clockDiff(s, e);
    const m = Math.max(0, d.minutes - br);
    const night = nightMinutes(s, s + d.minutes);
    const summary = `${formatClock(s)}〜${formatClock(s + d.minutes)}${br ? `（休憩${formatDuration(br)}）` : ''}: ${formatDuration(m)}（${formatHM(m)}・${toDecimalHours(m)}時間）`;
    body = (
      <ResultCard label={`${formatClock(s)} から ${formatClock(s + d.minutes)} まで${br ? `・休憩 ${formatDuration(br)}` : ''}`} big={<span class="big-num">{formatDuration(m)}</span>} sub={`${formatHM(m)}・${toDecimalHours(m)}時間・${fmtNum(m)}分`} summary={summary} peek={formatDuration(m)}>
        {d.overnight && <Note>終了が開始より前なので、日付をまたいだとみなしました。</Note>}
        <Facts
          items={[
            ['10 進数', `${toDecimalHours(m)}時間`, String(toDecimalHours(m))],
            ['時:分', formatHM(m), formatHM(m)],
            ['分', `${fmtNum(m)}分`, String(m)],
            night > 0 && ['うち深夜（22〜5 時）', formatDuration(night)],
          ]}
        />
      </ResultCard>
    );
  }
  return (
    <>
      <div class="inline-fields">
        <TimeInput id="t-s" label="開始" value={p.s ?? ''} onChange={(v) => set({ s: v })} />
        <TimeInput id="t-e" label="終了" value={p.e ?? ''} onChange={(v) => set({ e: v })} />
      </div>
      <NumField label="休憩（分）" value={p.br ?? ''} onChange={(v) => set({ br: v })} min={0} max={1440} step={15} id="t-br" />
      <div class="output">{body ?? <Note tone="warn">時刻を「9:00」「930」「21時」のように入力してください。</Note>}</div>
    </>
  );
}

function WorkView({ p, set }: ToolProps) {
  const rows = decodeRows(p.w);
  const setRows = (r: WorkRow[]) => set({ w: encodeRows(r) });
  const w = sumWork(rows);
  const wage = num(p.wage, 0);
  const prem = p.prem === '1';
  const pr = pay(w.total, wage, { nightMin: w.night, overtimeMin: w.overtime, premium: prem });
  const summary = `勤務 ${w.days}日・合計 ${formatDuration(w.total)}（${toDecimalHours(w.total)}時間）${wage ? `・給与の目安 ${fmtNum(pr.total)}円（時給${fmtNum(wage)}円）` : ''}`;
  return (
    <>
      <div class="work-table" role="group" aria-label="勤務の記録">
        {rows.map((r, i) => {
          const res = w.rows[i];
          const upd = (patch: Partial<WorkRow>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...patch } : x)));
          return (
            <div class={`work-row ${res?.error ? 'has-error' : ''}`} key={i}>
              <span class="work-n" aria-hidden="true">
                {i + 1}
              </span>
              <label class="sr-only" for={`w-s-${i}`}>
                {i + 1} 日目の開始
              </label>
              <input id={`w-s-${i}`} type="text" inputMode="numeric" value={r.start} placeholder="9:00" onInput={(e) => upd({ start: (e.target as HTMLInputElement).value })} />
              <span aria-hidden="true">〜</span>
              <label class="sr-only" for={`w-e-${i}`}>
                {i + 1} 日目の終了
              </label>
              <input id={`w-e-${i}`} type="text" inputMode="numeric" value={r.end} placeholder="18:00" onInput={(e) => upd({ end: (e.target as HTMLInputElement).value })} />
              <label class="sr-only" for={`w-b-${i}`}>
                {i + 1} 日目の休憩（分）
              </label>
              <input id={`w-b-${i}`} class="w-break" type="text" inputMode="numeric" value={r.breakMin} placeholder="休憩" onInput={(e) => upd({ breakMin: (e.target as HTMLInputElement).value })} />
              <output class="work-out" for={`w-s-${i} w-e-${i} w-b-${i}`}>
                {res?.ok ? formatHM(res.minutes) : res?.error ? '要確認' : ''}
              </output>
              <button type="button" class="icon-btn" onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : [{ start: '', end: '', breakMin: '' }])} aria-label={`${i + 1} 日目を削除`}>
                ×
              </button>
            </div>
          );
        })}
        <div class="work-add">
          <button type="button" class="btn small" onClick={() => setRows([...rows, { ...rows[rows.length - 1] }])} disabled={rows.length >= 62}>
            ＋ 同じ時間で 1 日追加
          </button>
          <button type="button" class="btn btn-ghost small" onClick={() => setRows([...rows, { start: '', end: '', breakMin: '' }])} disabled={rows.length >= 62}>
            ＋ 空の行
          </button>
        </div>
      </div>
      <div class="inline-fields">
        <NumField label="時給（円・任意）" value={p.wage ?? ''} onChange={(v) => set({ wage: v })} min={0} max={100000} step={10} id="t-wage" />
      </div>
      <Toggle label="深夜・時間外の割増（各 25%）を含める" hint="深夜 22〜5 時、1 日 8 時間を超えた分" checked={prem} onChange={(v) => set({ prem: v ? '1' : '' })} />
      <div class="output">
        <ResultCard label={`勤務 ${w.days}日の合計`} big={<span class="big-num">{formatDuration(w.total)}</span>} sub={`${formatHM(w.total)}・${toDecimalHours(w.total)}時間`} summary={summary} peek={`${formatDuration(w.total)}${wage ? `・${fmtNum(pr.total)}円` : ''}`}>
          <Facts
            items={[
              ['1 日あたり', w.days ? formatDuration(Math.round(w.total / w.days)) : '—'],
              ['深夜（22〜5 時）', formatDuration(w.night)],
              ['時間外（1 日 8 時間超）', formatDuration(w.overtime)],
              wage > 0 && ['給与の目安', `${fmtNum(pr.total)}円`, String(pr.total)],
              wage > 0 && prem && ['うち割増', `深夜 ${fmtNum(pr.night)}円・時間外 ${fmtNum(pr.overtime)}円`],
            ]}
          />
          {w.rows.some((r) => r.error) && <Note tone="warn">「要確認」の行は合計に入っていません。時刻は 9:00、休憩は分（60）で入力してください。</Note>}
        </ResultCard>
      </div>
    </>
  );
}

function SumView({ p, set }: ToolProps) {
  const text = p.list ?? '';
  const lines = text.split('\n');
  const r = sumDurations(lines);
  return (
    <>
      <div class="field">
        <label class="field-label" for="t-list">
          時間を 1 行に 1 つ（引くときは −）
        </label>
        <textarea id="t-list" rows={6} value={text} placeholder={'1:30\n45分\n2.5\n-0:15'} onInput={(e) => set({ list: (e.target as HTMLTextAreaElement).value.slice(0, 2000) })} />
      </div>
      <div class="output">
        <ResultCard label="時間の合計" big={<span class="big-num">{formatDuration(r.total)}</span>} sub={`${formatHM(r.total)}・${toDecimalHours(r.total)}時間・${fmtNum(r.total)}分`} summary={`合計 ${formatDuration(r.total)}（${formatHM(r.total)}）`}>
          {r.invalid.length > 0 && <Note tone="warn">{r.invalid.map((i) => `${i + 1}行目`).join('・')}を読み取れませんでした（例: 1:30・45分・2.5）。</Note>}
        </ResultCard>
      </div>
    </>
  );
}

function View(props: ToolProps) {
  const mode = props.p.mode === 'work' ? 'work' : props.p.mode === 'sum' ? 'sum' : 'diff';
  return (
    <div class="tool-grid single">
      <div class="inputs card">
        <Segmented
          label="計算すること"
          value={mode}
          onChange={(v) => props.set({ mode: v === 'diff' ? '' : v })}
          options={[
            { value: 'diff', label: '時刻の差' },
            { value: 'work', label: '勤務時間の合計・時給' },
            { value: 'sum', label: '時間の足し算' },
          ]}
        />
        {mode === 'diff' ? <DiffView {...props} /> : mode === 'work' ? <WorkView {...props} /> : <SumView {...props} />}
      </div>
    </div>
  );
}

export const jikan: ToolDef = {
  id: 'jikan',
  defaults: () => ({ mode: '', s: '9:00', e: '18:00', br: '60', w: '', wage: '', prem: '', list: '' }),
  View,
};
