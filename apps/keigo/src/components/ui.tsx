import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { useApp } from '../ctx.ts';

type SegProps<T extends string> = { label: string; value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; name: string; hideLabel?: boolean };

/** ラジオボタンを横並びのボタン風にしたもの（矢印キーで選べる） */
export function Seg<T extends string>({ label, value, options, onChange, name, hideLabel }: SegProps<T>) {
  return (
    <fieldset class="field seg">
      <legend class={hideLabel ? 'sr-only' : undefined}>{label}</legend>
      <div class="seg-row">
        {options.map((o) => (
          <label class={`seg-item${o.v === value ? ' is-on' : ''}`} key={o.v}>
            <input type="radio" name={name} value={o.v} checked={o.v === value} onChange={() => onChange(o.v)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Card({ title, children, class: cls, id }: { title?: string; children: ComponentChildren; class?: string; id?: string }) {
  const hid = useId();
  return (
    <section class={`card${cls ? ' ' + cls : ''}`} aria-labelledby={title ? hid : undefined} id={id}>
      {title && <h3 id={hid}>{title}</h3>}
      {children}
    </section>
  );
}

export function Warn({ level = 'info', children }: { level?: 'error' | 'warn' | 'info'; children: ComponentChildren }) {
  return (
    <div class={`warn warn-${level}`}>
      <span class="warn-icon" aria-hidden="true">
        {level === 'info' ? 'i' : '!'}
      </span>
      <div>{children}</div>
    </div>
  );
}

export function TextField({ label, value, onInput, hint, testId, placeholder, autoComplete = 'off', inputMode }: { label: string; value: string; onInput: (v: string) => void; hint?: string; testId?: string; placeholder?: string; autoComplete?: string; inputMode?: 'numeric' | 'text' }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <input id={id} type="text" value={value} placeholder={placeholder} autoComplete={autoComplete} inputMode={inputMode} data-testid={testId} aria-describedby={hint ? `${id}-h` : undefined} onInput={(e) => onInput((e.target as HTMLInputElement).value)} />
      {hint && (
        <p class="field-hint" id={`${id}-h`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange, testId }: { label: string; value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; testId?: string }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <select id={id} value={value} data-testid={testId} onChange={(e) => onChange((e.target as HTMLSelectElement).value as T)}>
        {options.map((o) => (
          <option key={o.v} value={o.v}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** クリップボードへコピー（使えないときは選択して execCommand） */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}


/** コピーのボタン（結果は画面下の通知で知らせる） */
export function CopyBtn({ text, label = 'コピー', aria, small = true, primary = false, testId }: { text: string | (() => string); label?: string; aria?: string; small?: boolean; primary?: boolean; testId?: string }) {
  const app = useApp();
  return (
    <button
      type="button"
      class={`btn${small ? ' small' : ''}${primary ? ' primary' : ''}`}
      aria-label={aria}
      data-testid={testId}
      onClick={async () => {
        const ok = await copyText(typeof text === 'function' ? text() : text);
        app.notify(ok ? 'コピーしました' : 'コピーできませんでした。文を選んでコピーしてください');
      }}
    >
      <span aria-hidden="true">⧉</span> {label}
    </button>
  );
}

/** お気に入りの切り替え */
export function FavBtn({ text, from, name }: { text: string; from: string; name: string }) {
  const app = useApp();
  const on = app.isFav(text);
  return (
    <button
      type="button"
      class={`btn small ghost fav${on ? ' is-on' : ''}`}
      aria-pressed={on}
      aria-label={`${name}をお気に入りに入れる`}
      onClick={() => {
        app.toggleFav(text, from);
        app.notify(on ? 'お気に入りから外しました' : 'お気に入りに入れました');
      }}
    >
      <span aria-hidden="true">{on ? '★' : '☆'}</span> お気に入り
    </button>
  );
}
