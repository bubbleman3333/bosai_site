/**
 * 候補日の選び方:
 * - カレンダーの日付をタップすると、いま選んでいる時間帯つきで追加／もう一度タップで外す
 * - 連続した日をまとめて追加（曜日で絞り込み）
 * キーボード: カレンダーは ←→↑↓ で日付を移動、PageUp/PageDown で月を移動、Enter/Space で選択
 */
import { useMemo, useRef, useState } from 'preact/hooks';
import { addDays, dateRange, isHm, monthGrid, todayJst, WEEKDAYS } from '../lib/date.ts';
import { sortCandidates } from '../lib/event.ts';
import { LIMITS } from '../lib/codec.ts';
import { candidateLabel } from '../lib/text.ts';
import type { Candidate } from '../lib/types.ts';
import { toast } from './ui.tsx';

const PRESETS: Array<{ label: string; start: string; end: string }> = [
  { label: '時間なし', start: '', end: '' },
  { label: '午前', start: '10:00', end: '12:00' },
  { label: '昼', start: '12:00', end: '13:00' },
  { label: '午後', start: '13:00', end: '17:00' },
  { label: '夜', start: '19:00', end: '21:00' },
];

const sameSlot = (c: Candidate, date: string, start: string, end: string) => c.date === date && (c.start ?? '') === start && (c.end ?? '') === end;

export function CandidatePicker({ value, onChange, defaultStart, defaultEnd }: { value: Candidate[]; onChange: (v: Candidate[]) => void; defaultStart: string; defaultEnd: string }) {
  const today = todayJst();
  const first = value[0]?.date ?? today;
  const [ym, setYm] = useState<[number, number]>([Number(first.slice(0, 4)), Number(first.slice(5, 7))]);
  const [start, setStart] = useState(defaultStart);
  const [end, setEnd] = useState(defaultEnd);
  const [focus, setFocus] = useState(first);
  const [from, setFrom] = useState(addDays(today, 7));
  const [to, setTo] = useState(addDays(today, 13));
  const [wds, setWds] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const gridRef = useRef<HTMLDivElement>(null);

  const cells = useMemo(() => monthGrid(ym[0], ym[1]), [ym]);
  const timeOk = (!start || isHm(start)) && (!end || isHm(end)) && !(end && !start);
  const slot = (date: string): Candidate => (start ? { date, start, ...(end ? { end } : {}) } : { date });

  const set = (list: Candidate[]) => {
    if (list.length > LIMITS.candidates) {
      toast(`候補は ${LIMITS.candidates} 件までです`);
      list = list.slice(0, LIMITS.candidates);
    }
    onChange(sortCandidates(list));
  };

  const toggle = (date: string) => {
    if (!timeOk) return toast('時間帯の書き方を確かめてください（例 19:00）');
    const i = value.findIndex((c) => sameSlot(c, date, start, end));
    if (i >= 0) set(value.filter((_, k) => k !== i));
    else set([...value, slot(date)]);
  };

  const moveMonth = (n: number) => {
    let [y, m] = ym;
    m += n;
    while (m < 1) {
      m += 12;
      y--;
    }
    while (m > 12) {
      m -= 12;
      y++;
    }
    setYm([y, m]);
    return [y, m] as const;
  };

  const focusDate = (d: string) => {
    setFocus(d);
    const y = Number(d.slice(0, 4));
    const m = Number(d.slice(5, 7));
    if (y !== ym[0] || m !== ym[1]) setYm([y, m]);
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${d}"]`)?.focus());
  };

  const onKey = (e: KeyboardEvent, d: string) => {
    const k = e.key;
    let n: string | null = null;
    if (k === 'ArrowLeft') n = addDays(d, -1);
    else if (k === 'ArrowRight') n = addDays(d, 1);
    else if (k === 'ArrowUp') n = addDays(d, -7);
    else if (k === 'ArrowDown') n = addDays(d, 7);
    else if (k === 'PageUp') n = addDays(d, -28);
    else if (k === 'PageDown') n = addDays(d, 28);
    if (n) {
      e.preventDefault();
      focusDate(n);
    }
  };

  const bulk = () => {
    if (!timeOk) return toast('時間帯の書き方を確かめてください（例 19:00）');
    const days = dateRange(from, to, wds);
    if (!days.length) return toast('追加する日がありません。期間と曜日を確かめてください');
    const add = days.filter((d) => !value.some((c) => sameSlot(c, d, start, end))).map(slot);
    set([...value, ...add]);
    toast(`${add.length} 件の候補を追加しました`);
  };

  const countOn = (d: string) => value.filter((c) => c.date === d).length;
  const focusInMonth = cells.includes(focus) ? focus : cells.find((c) => c) ?? focus;

  return (
    <div class="picker">
      <fieldset class="slot">
        <legend>時間帯（これから追加する候補に付きます）</legend>
        <div class="chips" role="group" aria-label="時間帯のプリセット">
          {[{ label: `いつもの（${defaultStart ? `${defaultStart}〜${defaultEnd}` : '時間なし'}）`, start: defaultStart, end: defaultEnd }, ...PRESETS].map((p) => (
            <button type="button" key={p.label} class="chip" aria-pressed={p.start === start && p.end === end} onClick={() => (setStart(p.start), setEnd(p.end))}>
              {p.label}
            </button>
          ))}
        </div>
        <div class="time-row">
          <label>
            開始
            <input type="time" value={start} onInput={(e) => setStart((e.target as HTMLInputElement).value)} />
          </label>
          <span aria-hidden="true">〜</span>
          <label>
            終了（任意）
            <input type="time" value={end} onInput={(e) => setEnd((e.target as HTMLInputElement).value)} />
          </label>
        </div>
      </fieldset>

      <div class="cal" aria-label="カレンダー">
        <div class="cal-head">
          <button type="button" class="icon-btn" aria-label="前の月" onClick={() => moveMonth(-1)}>
            ‹
          </button>
          <h3 class="cal-title" aria-live="polite">
            {ym[0]}年{ym[1]}月
          </h3>
          <button type="button" class="icon-btn" aria-label="次の月" onClick={() => moveMonth(1)}>
            ›
          </button>
        </div>
        <div class="cal-grid" ref={gridRef} role="group" aria-label={`${ym[0]}年${ym[1]}月の日付（タップで候補に追加）`}>
          {WEEKDAYS.map((w, i) => (
            <span class={`cal-wd wd${i}`} key={w} aria-hidden="true">
              {w}
            </span>
          ))}
          {cells.map((d, i) =>
            d ? (
              <button
                type="button"
                key={d}
                data-date={d}
                class={`cal-day wd${i % 7}${d === today ? ' today' : ''}${d < today ? ' past' : ''}`}
                aria-pressed={value.some((c) => sameSlot(c, d, start, end))}
                aria-label={`${Number(d.slice(5, 7))}月${Number(d.slice(8))}日（${WEEKDAYS[i % 7]}）${countOn(d) ? `、候補 ${countOn(d)} 件` : ''}${d === today ? '、今日' : ''}`}
                tabIndex={d === focusInMonth ? 0 : -1}
                onClick={() => (setFocus(d), toggle(d))}
                onKeyDown={(e) => onKey(e, d)}
              >
                <span>{Number(d.slice(8))}</span>
                {countOn(d) > 0 && <span class="cal-dot" aria-hidden="true">{countOn(d) > 1 ? countOn(d) : ''}</span>}
              </button>
            ) : (
              <span key={`e${i}`} class="cal-empty" aria-hidden="true" />
            ),
          )}
        </div>
        <p class="hint">日付をタップすると候補に追加、もう一度タップで外せます。キーボードでは矢印キーで移動、Enter で選択。</p>
      </div>

      <details class="bulk">
        <summary>連続した日をまとめて追加</summary>
        <div class="bulk-body">
          <div class="time-row">
            <label>
              はじめ
              <input type="date" value={from} onInput={(e) => setFrom((e.target as HTMLInputElement).value)} />
            </label>
            <span aria-hidden="true">〜</span>
            <label>
              おわり
              <input type="date" value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value)} />
            </label>
          </div>
          <fieldset class="wds">
            <legend>曜日</legend>
            {WEEKDAYS.map((w, i) => (
              <label class={`wd-check wd${i}`} key={w}>
                <input type="checkbox" checked={wds.includes(i)} onChange={(e) => setWds((e.target as HTMLInputElement).checked ? [...wds, i] : wds.filter((x) => x !== i))} />
                {w}
              </label>
            ))}
            <span class="wd-quick">
              <button type="button" class="link-btn" onClick={() => setWds([1, 2, 3, 4, 5])}>
                平日
              </button>
              <button type="button" class="link-btn" onClick={() => setWds([0, 6])}>
                土日
              </button>
              <button type="button" class="link-btn" onClick={() => setWds([5, 6])}>
                金土
              </button>
              <button type="button" class="link-btn" onClick={() => setWds([0, 1, 2, 3, 4, 5, 6])}>
                毎日
              </button>
            </span>
          </fieldset>
          <button type="button" class="btn" onClick={bulk}>
            この期間を候補に追加
          </button>
        </div>
      </details>

      <div class="cand-list-wrap">
        <h3 class="sub-h">
          候補 <span class="count">{value.length} 件</span>
        </h3>
        {value.length ? (
          <ol class="cand-list">
            {value.map((c, i) => (
              <li key={`${c.date}${c.start}${c.end}`}>
                <span>{candidateLabel(c)}</span>
                <button type="button" class="icon-btn small" aria-label={`${candidateLabel(c)} を外す`} onClick={() => set(value.filter((_, k) => k !== i))}>
                  ×
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p class="empty">まだ候補がありません。カレンダーの日付をタップしてください。</p>
        )}
        {value.length > 1 && (
          <button type="button" class="link-btn" onClick={() => set([])}>
            候補をすべて外す
          </button>
        )}
      </div>
    </div>
  );
}

