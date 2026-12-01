import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { useApp } from '../ctx.ts';

type SegProps<T extends string> = { label: string; value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; name: string; hideLabel?: boolean; testId?: string; wrap?: boolean };

/** ラジオボタンを横並びのボタン風にしたもの（矢印キーで選べる） */
export function Seg<T extends string>({ label, value, options, onChange, name, hideLabel, testId, wrap }: SegProps<T>) {
  return (
    <fieldset class={`field seg${wrap ? ' seg-wrap' : ''}`} data-testid={testId}>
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

export function Card({ title, children, class: cls, id, testId }: { title?: string; children: ComponentChildren; class?: string; id?: string; testId?: string }) {
  const hid = useId();
  return (
    <section class={`card${cls ? ' ' + cls : ''}`} aria-labelledby={title ? hid : undefined} id={id} data-testid={testId}>
      {title && <h3 id={hid}>{title}</h3>}
      {children}
    </section>
  );
}

export function Note({ level = 'info', children, testId }: { level?: 'ng' | 'warn' | 'info' | 'ok'; children: ComponentChildren; testId?: string }) {
  const icon = { ng: '×', warn: '!', info: 'i', ok: '✓' }[level];
  const label = { ng: '避ける', warn: '注意', info: '参考', ok: 'OK' }[level];
  return (
    <div class={`note note-${level}`} data-testid={testId} data-level={level}>
      <span class="note-icon" aria-hidden="true">
        {icon}
      </span>
      <div>
        <span class="sr-only">{label}: </span>
        {children}
      </div>
    </div>
  );
}

type FieldProps = { label: string; value: string; onInput: (v: string) => void; hint?: string; testId?: string; placeholder?: string; autoComplete?: string; inputMode?: 'numeric' | 'text'; type?: 'text' | 'date' | 'search'; id?: string; maxLength?: number };

export function TextField({ label, value, onInput, hint, testId, placeholder, autoComplete = 'off', inputMode, type = 'text', id: id0, maxLength = 200 }: FieldProps) {
  const uid = useId();
  const id = id0 ?? uid;
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <input id={id} type={type as 'text'} value={value} placeholder={placeholder} autoComplete={autoComplete} inputMode={inputMode} maxLength={maxLength} data-testid={testId} aria-describedby={hint ? `${id}-h` : undefined} onInput={(e) => onInput((e.target as HTMLInputElement).value)} />
      {hint && (
        <p class="field-hint" id={`${id}-h`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange, testId, groups }: { label: string; value: T; options: { v: T; label: string; group?: string }[]; onChange: (v: T) => void; testId?: string; groups?: boolean }) {
  const id = useId();
  const opts = (list: typeof options) =>
    list.map((o) => (
      <option key={o.v} value={o.v}>
        {o.label}
      </option>
    ));
  const gs = groups ? [...new Set(options.map((o) => o.group ?? ''))] : [];
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <select id={id} value={value} data-testid={testId} onChange={(e) => onChange((e.target as HTMLSelectElement).value as T)}>
        {groups
          ? gs.map((g) => (
              <optgroup label={g} key={g}>
                {opts(options.filter((o) => (o.group ?? '') === g))}
              </optgroup>
            ))
          : opts(options)}
      </select>
    </div>
  );
}

export function Check({ label, checked, onChange, testId }: { label: string; checked: boolean; onChange: (v: boolean) => void; testId?: string }) {
  return (
    <label class="check">
      <input type="checkbox" checked={checked} data-testid={testId} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
      <span>{label}</span>
    </label>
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

export function CopyBtn({ text, label = 'コピー', aria, testId }: { text: string; label?: string; aria?: string; testId?: string }) {
  const app = useApp();
  return (
    <button
      type="button"
      class="btn small"
      aria-label={aria}
      data-testid={testId}
      onClick={async () => {
        const ok = await copyText(text);
        app.notify(ok ? 'コピーしました' : 'コピーできませんでした。文字を選んでコピーしてください');
      }}
    >
      <span aria-hidden="true">⧉</span> {label}
    </button>
  );
}

/** 端末にファイルを保存（外部へは送らない） */
export function download(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
