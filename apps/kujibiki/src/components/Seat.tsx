import { useEffect, useMemo, useState } from 'preact/hooks';
import { namesOf } from '../lib/roster.ts';
import { assignSeats, seatKey, type SeatResult } from '../lib/misc.ts';
import { parseNameList } from '../lib/teams.ts';
import { summarizeNames } from '../lib/record.ts';
import { fanfare } from '../lib/sound.ts';
import { RosterEditor } from './Roster.tsx';
import { NumField, ResultBar, Segmented, type ToolProps } from './ui.tsx';

export function Seat(p: ToolProps) {
  const s = p.st.seat;
  const set = (v: Partial<typeof s>) => p.update('seat', v);
  const names = useMemo(() => namesOf(p.st.roster), [p.st.roster]);
  const blocked = new Set(s.blocked);
  const seats = s.rows * s.cols - s.blocked.filter((k) => {
    const [r, c] = k.split(':').map(Number);
    return r < s.rows && c < s.cols;
  }).length;
  const [res, setRes] = useState<SeatResult | null>(null);
  const [editing, setEditing] = useState(false);

  const run = () => {
    if (!names.length) {
      p.toast('名簿に名前を入れてください');
      return;
    }
    const front = parseNameList(s.front);
    const r = assignSeats(names, { rows: s.rows, cols: s.cols, blocked: s.blocked }, front);
    setRes(r);
    setEditing(false);
    fanfare();
    void p.record({
      tool: 'seat',
      method: `座席 ${s.rows} 行 × ${s.cols} 列（使わない席 ${s.rows * s.cols - seats}）に ${names.length} 人をランダムに配置${front.length ? `・前の席の希望 ${front.length} 人` : ''}`,
      input: summarizeNames(names),
      items: [...names, '--', ...s.blocked, '--', ...front],
      result: [...r.grid.map((row, i) => `${i + 1} 行目${i === 0 ? '（前）' : ''}: ${row.map((x, c) => (blocked.has(seatKey(i, c)) ? '×' : x ?? '空席')).join(' / ')}`), ...(r.overflow.length ? [`席なし: ${r.overflow.join('、')}`] : [])],
    });
  };
  useEffect(() => {
    p.bindPrimary(run);
    return () => p.bindPrimary(null);
  });

  const rowsIdx = Array.from({ length: s.rows }, (_, i) => i);
  const colsIdx = Array.from({ length: s.cols }, (_, i) => i);
  const vr = s.view === 'back' ? [...rowsIdx].reverse() : rowsIdx;
  const vc = s.view === 'back' ? [...colsIdx].reverse() : colsIdx;
  const showNames = res && !editing && res.grid.length === s.rows && res.grid[0]?.length === s.cols;
  const toggle = (r: number, c: number) => {
    const k = seatKey(r, c);
    set({ blocked: blocked.has(k) ? s.blocked.filter((x) => x !== k) : [...s.blocked, k] });
    setRes(null);
  };
  const desk = <div class="desk">教卓</div>;

  return (
    <div class="tool-layout">
      <div class="tool-settings card">
        <RosterEditor text={p.st.roster} onChange={p.setRoster} toast={p.toast} />
        <div class="field-row">
          <NumField id="s-rows" label="行（前から後ろ）" value={s.rows} min={1} max={20} onChange={(v) => set({ rows: v })} />
          <NumField id="s-cols" label="列（左から右）" value={s.cols} min={1} max={20} onChange={(v) => set({ cols: v })} />
        </div>
        <p class={names.length > seats ? 'warn' : 'hint'}>
          席 {seats} ／ {names.length} 人{names.length > seats ? `（${names.length - seats} 席たりません）` : ''}
        </p>
        <button type="button" class="btn btn-sm" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
          {editing ? '使わない席の指定を終える' : '使わない席を指定する'}
        </button>
        <div class="field">
          <label for="s-front">前の席にしたい人（任意）</label>
          <input id="s-front" type="text" value={s.front} placeholder="例: 佐藤、鈴木" onInput={(e) => set({ front: (e.currentTarget as HTMLInputElement).value })} aria-describedby="s-front-h" />
          <p class="hint" id="s-front-h">
            視力などの配慮が必要な人。前から 2 行のどこかに入ります。
          </p>
        </div>
        <Segmented
          name="s-view"
          legend="表示の向き"
          value={s.view}
          options={[
            ['front', '教卓を上に（生徒から）'],
            ['back', '教卓を下に（先生から）'],
          ]}
          onChange={(v) => set({ view: v })}
        />
      </div>
      <section class="stage card" aria-labelledby="stage-seat-h">
        <h2 class="card-h" id="stage-seat-h">
          席替え
        </h2>
        <div class="stage-actions">
          <button type="button" class="btn btn-primary btn-lg" onClick={run}>
            {res ? 'もう一度席替えする' : '席替えする'}
          </button>
          {res && (
            <button type="button" class="btn" onClick={() => window.print()}>
              印刷する
            </button>
          )}
        </div>
        <p class="key-hint">{!showNames ? '席を押すと「使わない席（×）」になります。もう一度押すと戻ります' : 'スペースキーでも席替えできます'}</p>
        {res?.error && <p class="warn">{res.error}</p>}
        <div class="seat-scroll" tabIndex={0} role="region" aria-label="座席表">
          <div class="seat-map print-area" data-testid="seat-map">
            {s.view === 'front' && desk}
            <div class="seat-grid" style={{ gridTemplateColumns: `repeat(${s.cols}, minmax(64px, 1fr))` }}>
              {vr.map((r) =>
                vc.map((c) => {
                  const k = seatKey(r, c);
                  const off = blocked.has(k);
                  if (editing || !showNames)
                    return (
                      <button
                        key={k}
                        type="button"
                        class={`seat${off ? ' off' : ''}`}
                        aria-pressed={off}
                        aria-label={`${r + 1} 行目 ${c + 1} 列目（${off ? '使わない' : '使う'}）`}
                        onClick={() => toggle(r, c)}
                      >
                        {off ? '×' : ''}
                      </button>
                    );
                  const name = res!.grid[r][c];
                  return (
                    <div key={k} class={`seat${off ? ' off' : ''}${name ? ' filled pop' : ''}`} style={{ '--d': `${(r * s.cols + c) * 12}ms` }}>
                      {off ? '' : name ?? <span class="seat-empty">空席</span>}
                    </div>
                  );
                }),
              )}
            </div>
            {s.view === 'back' && desk}
          </div>
        </div>
        {res && showNames && (
          <ResultBar
            text={`席替えの結果（前から）\n${res.grid.map((row, i) => `${i + 1} 行目: ${row.map((x, c) => (blocked.has(seatKey(i, c)) ? '×' : x ?? '空席')).join(' / ')}`).join('\n')}`}
            toast={p.toast}
            rec={p.lastRec}
            openRecord={p.openRecord}
          />
        )}
      </section>
    </div>
  );
}
