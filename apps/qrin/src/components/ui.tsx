import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';

/** ラベル付きの入力欄 */
export function Field(props: {
  label: string;
  value: string;
  onInput: (v: string) => void;
  type?: string;
  placeholder?: string;
  hint?: string;
  multiline?: boolean;
  rows?: number;
  autoComplete?: string;
  inputMode?: 'text' | 'url' | 'email' | 'tel' | 'numeric' | 'decimal' | 'search';
  required?: boolean;
  id?: string;
  wide?: boolean;
  error?: string;
  autoFocus?: boolean;
}) {
  const auto = useId();
  const id = props.id ?? auto;
  const hintId = `${id}-hint`;
  const describedBy = props.error ? `${id}-err` : props.hint ? hintId : undefined;
  return (
    <div class={`field${props.wide ? ' wide' : ''}`}>
      <label for={id}>
        {props.label}
        {props.required && <span class="req">必須</span>}
      </label>
      {props.multiline ? (
        <textarea
          id={id}
          rows={props.rows ?? 3}
          value={props.value}
          placeholder={props.placeholder}
          aria-describedby={describedBy}
          aria-invalid={props.error ? true : undefined}
          onInput={(e) => props.onInput((e.target as HTMLTextAreaElement).value)}
        />
      ) : (
        <input
          id={id}
          type={(props.type ?? 'text') as 'text'}
          value={props.value}
          placeholder={props.placeholder}
          autoComplete={props.autoComplete ?? 'off'}
          inputMode={props.inputMode}
          aria-describedby={describedBy}
          aria-invalid={props.error ? true : undefined}
          autoFocus={props.autoFocus}
          spellcheck={false}
          onInput={(e) => props.onInput((e.target as HTMLInputElement).value)}
        />
      )}
      {props.error ? (
        <p class="field-error" id={`${id}-err`}>
          {props.error}
        </p>
      ) : (
        props.hint && (
          <p class="hint" id={hintId}>
            {props.hint}
          </p>
        )
      )}
    </div>
  );
}

export function Select<T extends string>(props: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; id?: string; hint?: string }) {
  const auto = useId();
  const id = props.id ?? auto;
  return (
    <div class="field">
      <label for={id}>{props.label}</label>
      <select id={id} value={props.value} aria-describedby={props.hint ? `${id}-hint` : undefined} onChange={(e) => props.onChange((e.target as HTMLSelectElement).value as T)}>
        {props.options.map((o) => (
          <option value={o.id} key={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      {props.hint && (
        <p class="hint" id={`${id}-hint`}>
          {props.hint}
        </p>
      )}
    </div>
  );
}

/** 見た目はボタンの並び、中身はラジオボタン（矢印キーで選べる） */
export function Segmented<T extends string>(props: { label: string; value: T; options: { id: T; label: string; icon?: ComponentChildren }[]; onChange: (v: T) => void; name?: string; hideLabel?: boolean }) {
  const auto = useId();
  const name = props.name ?? auto;
  return (
    <fieldset class="seg">
      <legend class={props.hideLabel ? 'sr-only' : undefined}>{props.label}</legend>
      <div class="seg-row">
        {props.options.map((o) => (
          <label class={`seg-item${o.id === props.value ? ' on' : ''}`} key={o.id}>
            <input type="radio" name={name} value={o.id} checked={o.id === props.value} onChange={() => props.onChange(o.id)} />
            {o.icon}
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Check(props: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <div class="check">
      <input id={id} type="checkbox" checked={props.checked} onChange={(e) => props.onChange((e.target as HTMLInputElement).checked)} aria-describedby={props.hint ? `${id}-h` : undefined} />
      <label for={id}>{props.label}</label>
      {props.hint && (
        <p class="hint" id={`${id}-h`}>
          {props.hint}
        </p>
      )}
    </div>
  );
}

export function ColorField(props: { label: string; value: string; onChange: (v: string) => void; allowEmpty?: string }) {
  const id = useId();
  const [text, setText] = useState(props.value);
  useEffect(() => setText(props.value), [props.value]);
  return (
    <div class="color-field">
      <label for={id}>{props.label}</label>
      <div class="color-row">
        <input id={id} type="color" value={props.value || '#111111'} onInput={(e) => props.onChange((e.target as HTMLInputElement).value)} />
        <input
          type="text"
          class="hex"
          aria-label={`${props.label}（16 進数）`}
          value={text}
          maxLength={7}
          spellcheck={false}
          placeholder={props.allowEmpty}
          onInput={(e) => {
            const v = (e.target as HTMLInputElement).value.trim();
            setText(v);
            if (/^#[0-9a-f]{6}$/i.test(v)) props.onChange(v.toLowerCase());
            if (!v && props.allowEmpty) props.onChange('');
          }}
        />
        {props.allowEmpty && props.value && (
          <button type="button" class="btn small ghost" onClick={() => props.onChange('')}>
            {props.allowEmpty}
          </button>
        )}
      </div>
    </div>
  );
}

/** 画面下に出るお知らせ（スクリーンリーダーにも読み上げ） */
export function useToast() {
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'err'; n: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setMsg({ text, kind, n: Date.now() });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 3200);
  };
  const node = (
    <div class="toast-wrap" role="status" aria-live="polite">
      {msg && (
        <p class={`toast ${msg.kind}`} key={msg.n}>
          {msg.text}
        </p>
      )}
    </div>
  );
  return { show, node };
}

/** モーダルダイアログ（<dialog> を使う。Esc で閉じる・フォーカスを戻す） */
export function Dialog(props: { open: boolean; title: string; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.open && !d.open) d.showModal();
    if (!props.open && d.open) d.close();
  }, [props.open]);
  return (
    <dialog ref={ref} class={`dialog${props.wide ? ' wide' : ''}`} aria-labelledby={id} onClose={props.onClose} onClick={(e) => e.target === ref.current && props.onClose()}>
      <div class="dialog-body">
        <div class="dialog-head">
          <h2 id={id}>{props.title}</h2>
          <button type="button" class="btn ghost icon-btn" aria-label="閉じる" onClick={props.onClose}>
            ✕
          </button>
        </div>
        {props.children}
      </div>
    </dialog>
  );
}

export const Icon = {
  download: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  ),
  copy: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </svg>
  ),
  camera: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  ),
  image: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="2" />
      <path d="M21 17l-5-5-9 8" />
    </svg>
  ),
  paste: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4V3h6v1M9 10h6M9 14h6" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 12l5 5 9-10" />
    </svg>
  ),
  warn: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 3l10 18H2z" />
      <path d="M12 10v5M12 18v.5" />
    </svg>
  ),
};
