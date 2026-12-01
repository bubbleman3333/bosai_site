import type { ComponentChildren } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { parseYear, toWareki } from '../core/wareki.ts';

/** ラベルつきの 1 行入力。data-field はチェックからの移動先 */
export function TextField(p: {
  label: string;
  value: string;
  onInput: (v: string) => void;
  field: string;
  hint?: string;
  type?: 'text' | 'date' | 'month' | 'email' | 'tel';
  placeholder?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'numeric' | 'tel' | 'email';
  wide?: boolean;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div class={`fld${p.wide ? ' fld-wide' : ''}`}>
      <label for={id}>{p.label}</label>
      <input
        id={id}
        {...({ type: p.type ?? 'text' } as object)}
        value={p.value}
        data-field={p.field}
        placeholder={p.placeholder}
        autoComplete={p.autoComplete ?? 'off'}
        inputMode={p.inputMode}
        maxLength={p.maxLength}
        aria-describedby={p.hint ? `${id}-h` : undefined}
        onInput={(e) => p.onInput(e.currentTarget.value)}
      />
      {p.hint && (
        <p class="hint" id={`${id}-h`}>
          {p.hint}
        </p>
      )}
    </div>
  );
}

export function TextArea(p: { label: string; value: string; onInput: (v: string) => void; field: string; hint?: ComponentChildren; rows?: number; counter?: string; placeholder?: string }) {
  const id = useId();
  return (
    <div class="fld fld-wide">
      <label for={id}>{p.label}</label>
      <textarea id={id} rows={p.rows ?? 5} value={p.value} data-field={p.field} placeholder={p.placeholder} aria-describedby={p.hint ? `${id}-h` : undefined} onInput={(e) => p.onInput(e.currentTarget.value)} />
      <div class="ta-foot">
        {p.hint && (
          <p class="hint" id={`${id}-h`}>
            {p.hint}
          </p>
        )}
        {p.counter && <span class="counter">{p.counter}</span>}
      </div>
    </div>
  );
}

export function Select<T extends string>(p: { label: string; value: T; options: { v: T; t: string }[]; onChange: (v: T) => void; field?: string; hint?: string }) {
  const id = useId();
  return (
    <div class="fld">
      <label for={id}>{p.label}</label>
      <select id={id} value={p.value} data-field={p.field} onChange={(e) => p.onChange(e.currentTarget.value as T)}>
        {p.options.map((o) => (
          <option value={o.v} key={o.v}>
            {o.t}
          </option>
        ))}
      </select>
      {p.hint && <p class="hint">{p.hint}</p>}
    </div>
  );
}

/** ボタン型の切り替え（ラジオ） */
export function Segmented<T extends string>(p: { label: string; value: T; options: { v: T; t: string }[]; onChange: (v: T) => void; name: string; testId?: string }) {
  return (
    <fieldset class="seg" data-testid={p.testId}>
      <legend>{p.label}</legend>
      <div class="seg-row">
        {p.options.map((o) => (
          <label class={`seg-opt${p.value === o.v ? ' on' : ''}`} key={o.v}>
            <input type="radio" name={p.name} value={o.v} checked={p.value === o.v} onChange={() => p.onChange(o.v)} />
            <span>{o.t}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * 年の入力。「2020」「R2」「令和2」「平成元」を受け付けて西暦で持つ。打っている途中はそのまま、確定（離れる・Enter）で西暦にそろえる。
 */
export function YearInput(p: { value: number; onChange: (y: number) => void; label: string; field: string; month: number }) {
  const [text, setText] = useState(p.value ? String(p.value) : '');
  const [bad, setBad] = useState(false);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) {
      setText(p.value ? String(p.value) : '');
      setBad(false);
    }
  }, [p.value]);
  const commit = () => {
    const t = text.trim();
    if (!t) {
      setBad(false);
      if (p.value) p.onChange(0);
      return;
    }
    const y = parseYear(t);
    if (y === null) {
      setBad(true);
      return;
    }
    setBad(false);
    setText(String(y));
    if (y !== p.value) p.onChange(y);
  };
  const w = p.value ? toWareki(p.value, p.month || 4, 1) : null;
  return (
    <span class="yr">
      <input
        type="text"
        inputMode="text"
        class={`yr-in${bad ? ' bad' : ''}`}
        value={text}
        aria-label={p.label}
        aria-invalid={bad || undefined}
        data-field={p.field}
        placeholder="2020 / R2"
        maxLength={8}
        onFocus={() => (focused.current = true)}
        onInput={(e) => {
          setText(e.currentTarget.value);
          const y = parseYear(e.currentTarget.value);
          if (y !== null && y !== p.value) p.onChange(y);
        }}
        onBlur={() => {
          focused.current = false;
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
      />
      <span class="yr-w" aria-hidden="true">
        {bad ? '読めません' : w ? `${w.era.name}${w.year === 1 ? '元' : w.year}` : ''}
      </span>
    </span>
  );
}

export const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export function MonthSelect(p: { value: number; onChange: (m: number) => void; label: string; field: string }) {
  return (
    <select class="mo" value={String(p.value || '')} aria-label={p.label} data-field={p.field} onChange={(e) => p.onChange(+e.currentTarget.value || 0)}>
      <option value="">月</option>
      {MONTHS.map((m) => (
        <option value={String(m)} key={m}>
          {m}月
        </option>
      ))}
    </select>
  );
}

/** ネイティブの <dialog>（Esc で閉じる・フォーカスを閉じこめる） */
export function Dialog(p: { open: boolean; onClose: () => void; title: string; children: ComponentChildren; testId?: string; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  // 描画と同時に開け閉めする（閉じたときのフォーカスの戻りを、ほかの処理より先に済ませる）
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (p.open && !d.open) d.showModal();
    if (!p.open && d.open) d.close();
  }, [p.open]);
  return (
    <dialog
      ref={ref}
      class={`dlg${p.wide ? ' dlg-wide' : ''}`}
      aria-labelledby={id}
      data-testid={p.testId}
      onClose={() => p.open && p.onClose()}
      onClick={(e) => {
        if (e.target === ref.current) p.onClose();
      }}
    >
      {p.open && (
        <div class="dlg-in">
          <div class="dlg-head">
            <h2 id={id}>{p.title}</h2>
            <button type="button" class="icon-btn" aria-label="閉じる" onClick={p.onClose}>
              ×
            </button>
          </div>
          {p.children}
        </div>
      )}
    </dialog>
  );
}

/** 画面下の短いお知らせ（読み上げあり） */
export function Toast(p: { msg: string }) {
  return (
    <div class={`toast${p.msg ? ' show' : ''}`} role="status" aria-live="polite" data-testid="toast">
      {p.msg}
    </div>
  );
}
