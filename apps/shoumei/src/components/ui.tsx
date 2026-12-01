import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';

/** スライダー（ラベル・値の表示・リセット）。onInput は動かしている間、onCommit は離したとき */
export function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  format?: (v: number) => string;
  onInput: (v: number) => void;
  onStart?: () => void;
  onCommit?: () => void;
  testId?: string;
}) {
  const id = useId();
  const show = props.format ? props.format(props.value) : `${props.value}${props.unit ?? ''}`;
  return (
    <div class="slider">
      <div class="slider-head">
        <label for={id}>{props.label}</label>
        <output for={id} class="slider-val">
          {show}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        data-testid={props.testId}
        onPointerDown={() => props.onStart?.()}
        onKeyDown={() => props.onStart?.()}
        onInput={(e) => {
          props.onStart?.();
          props.onInput(Number((e.target as HTMLInputElement).value));
        }}
        onChange={() => props.onCommit?.()}
      />
    </div>
  );
}

export function Toggle(props: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string; testId?: string }) {
  const id = useId();
  return (
    <div class="toggle">
      <input id={id} type="checkbox" checked={props.checked} data-testid={props.testId} aria-describedby={props.hint ? `${id}-h` : undefined} onChange={(e) => props.onChange((e.target as HTMLInputElement).checked)} />
      <label for={id}>{props.label}</label>
      {props.hint && (
        <p class="hint" id={`${id}-h`}>
          {props.hint}
        </p>
      )}
    </div>
  );
}

export function Select<T extends string>(props: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; testId?: string }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{props.label}</label>
      <select id={id} value={props.value} data-testid={props.testId} onChange={(e) => props.onChange((e.target as HTMLSelectElement).value as T)}>
        {props.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function NumberField(props: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void; testId?: string }) {
  const id = useId();
  const [text, setText] = useState(String(props.value));
  useEffect(() => setText(String(props.value)), [props.value]);
  return (
    <div class="field num">
      <label for={id}>{props.label}</label>
      <span class="num-wrap">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={props.min}
          max={props.max}
          step={props.step ?? 1}
          value={text}
          data-testid={props.testId}
          onInput={(e) => {
            const v = (e.target as HTMLInputElement).value;
            setText(v);
            const n = Number(v);
            if (v !== '' && Number.isFinite(n) && n >= props.min && n <= props.max) props.onChange(n);
          }}
          onBlur={() => setText(String(props.value))}
        />
        {props.unit && <span class="unit">{props.unit}</span>}
      </span>
    </div>
  );
}

/** ラジオボタン風の選択（segmented） */
export function Segmented<T extends string>(props: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; name: string }) {
  return (
    <fieldset class="seg">
      <legend>{props.label}</legend>
      <div class="seg-row">
        {props.options.map((o) => (
          <label key={o.id} class={`seg-item${props.value === o.id ? ' on' : ''}`}>
            <input type="radio" name={props.name} value={o.id} checked={props.value === o.id} onChange={() => props.onChange(o.id)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Dialog(props: { title: string; open: boolean; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.open && !d.open) d.showModal?.();
    if (!props.open && d.open) d.close();
  }, [props.open]);
  return (
    <dialog ref={ref} class={`dlg${props.wide ? ' wide' : ''}`} aria-labelledby={titleId} onClose={props.onClose} onCancel={props.onClose}>
      <div class="dlg-head">
        <h2 id={titleId}>{props.title}</h2>
        <button type="button" class="btn ghost icon" aria-label="閉じる" onClick={props.onClose}>
          ✕
        </button>
      </div>
      <div class="dlg-body">{props.open && props.children}</div>
    </dialog>
  );
}

/** 画面下の短いお知らせ */
export function useToast() {
  const [msg, setMsg] = useState<{ text: string; n: number } | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg(null), 3200);
    return () => clearTimeout(t);
  }, [msg]);
  const show = (text: string) => setMsg((m) => ({ text, n: (m?.n ?? 0) + 1 }));
  const node = (
    <div class="toast-wrap" role="status" aria-live="polite">
      {msg && (
        <p class="toast" key={msg.n}>
          {msg.text}
        </p>
      )}
    </div>
  );
  return { show, node };
}
