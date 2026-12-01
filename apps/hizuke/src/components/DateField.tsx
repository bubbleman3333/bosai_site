import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { addMonths, formatSlash, fromISO, toISO, weekday, WEEKDAYS } from '../lib/date.ts';
import { holidayName } from '../lib/holidays.ts';
import { parseDateText } from '../lib/parse.ts';
import { toWareki } from '../lib/wareki.ts';

export type Quick = { label: string; get: (today: number, cur: number | null) => number };

export const QUICK_TODAY: Quick = { label: '今日', get: (t) => t };

/**
 * 日付の入力欄。
 * - 文字で入力（2026/12/1・20261201・12/1・R8.12.1・令和8年12月1日・明日 など）
 * - ◀ ▶ で 1 日ずつ、カレンダーのボタンで端末の日付選択、候補のボタン
 * - キーボード: ↑↓ で 1 日、Shift+↑↓ で 1 週、PageUp/PageDown で 1 か月
 */
export function DateField(props: { label: string; value: string; onChange: (iso: string) => void; today: number; quick?: Quick[]; id?: string; hint?: string }) {
  const gen = useId();
  const id = props.id ?? `d${gen}`;
  const serial = fromISO(props.value);
  const [text, setText] = useState(serial !== null ? formatSlash(serial) : props.value);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const focused = useRef(false);
  const native = useRef<HTMLInputElement>(null);

  // 外から値が変わったら表示をそろえる（入力中は上書きしない）
  useEffect(() => {
    if (focused.current) return;
    const s = fromISO(props.value);
    setText(s !== null ? formatSlash(s) : props.value);
    if (s !== null) setError(null);
  }, [props.value]);

  const commit = (s: number) => {
    setError(null);
    props.onChange(toISO(s));
  };

  const onInput = (v: string) => {
    setText(v);
    const r = parseDateText(v, props.today);
    if (r.ok) {
      setWarning(r.warning ?? null);
      commit(r.serial);
    } else {
      setWarning(null);
      setError(v.trim() ? r.error : '日付を入力してください');
    }
  };

  const move = (days: number, months = 0) => {
    const base = serial ?? props.today;
    const s = months ? addMonths(base, months).serial : base + days;
    setText(formatSlash(s));
    setWarning(null);
    commit(s);
  };

  const openPicker = () => {
    const el = native.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  };

  const wareki = serial !== null ? toWareki(serial) : null;
  const hol = serial !== null ? holidayName(serial) : null;
  const wd = serial !== null ? weekday(serial) : -1;
  const describedBy = `${id}-info${error ? ` ${id}-err` : ''}`;

  return (
    <div class="datefield">
      <label class="field-label" for={id}>
        {props.label}
      </label>
      <div class="date-row">
        <button type="button" class="step" onClick={() => move(-1)} aria-label={`${props.label}を 1 日前へ`}>
          ◀
        </button>
        <input
          id={id}
          class={`date-input ${error ? 'invalid' : ''}`}
          type="text"
          inputMode="text"
          autoComplete="off"
          enterKeyHint="done"
          spellcheck={false}
          value={text}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onInput={(e) => onInput((e.target as HTMLInputElement).value)}
          onFocus={(e) => {
            focused.current = true;
            (e.target as HTMLInputElement).select();
          }}
          onBlur={() => {
            focused.current = false;
            if (serial !== null && !error) setText(formatSlash(serial));
          }}
          onKeyDown={(e) => {
            const k = e.key;
            if (k === 'ArrowUp' || k === 'ArrowDown') {
              e.preventDefault();
              move((k === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 7 : 1));
            } else if (k === 'PageUp' || k === 'PageDown') {
              e.preventDefault();
              move(0, k === 'PageUp' ? 1 : -1);
            } else if (k === 'Enter') {
              if (serial !== null) setText(formatSlash(serial));
            }
          }}
        />
        <button type="button" class="step" onClick={() => move(1)} aria-label={`${props.label}を 1 日後へ`}>
          ▶
        </button>
        <button type="button" class="step cal" onClick={openPicker} aria-label={`${props.label}をカレンダーから選ぶ`}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8" />
            <path d="M3.5 9.5h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
        <input
          ref={native}
          type="date"
          class="native-date"
          tabIndex={-1}
          aria-hidden="true"
          value={serial !== null ? toISO(serial) : ''}
          min="1000-01-01"
          max="9999-12-31"
          onChange={(e) => {
            const s = fromISO((e.target as HTMLInputElement).value);
            if (s !== null) move(s - (serial ?? props.today));
          }}
        />
      </div>
      <p class="date-info" id={`${id}-info`}>
        {serial !== null && !error ? (
          <>
            <span class={`wd wd-${wd} ${hol ? 'wd-hol' : ''}`}>{WEEKDAYS[wd]}曜日</span>
            {wareki && <span>{wareki.text}</span>}
            {hol && <span class="hol-name">{hol}</span>}
            {serial === props.today && <span class="today-badge">今日</span>}
          </>
        ) : (
          <span class="muted">{props.hint ?? '例: 2026/12/1・R8.12.1・12/1・明日'}</span>
        )}
      </p>
      {error && (
        <p class="field-error" id={`${id}-err`} role="alert">
          {error}
        </p>
      )}
      {warning && !error && <p class="field-warn">{warning}</p>}
      {props.quick && props.quick.length > 0 && (
        <div class="chips" role="group" aria-label={`${props.label}の候補`}>
          {props.quick.map((q) => (
            <button
              type="button"
              class="chip"
              key={q.label}
              onClick={() => {
                const s = q.get(props.today, serial);
                setText(formatSlash(s));
                setWarning(null);
                commit(s);
              }}
            >
              {q.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
