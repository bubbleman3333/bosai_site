import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';

export function Text({ label, value, onInput, onBlur, placeholder, type = 'text', hint, error, auto, wide, inputMode, testid, list }: {
  label: string;
  value: string;
  onInput: (v: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  type?: 'text' | 'email' | 'tel' | 'url' | 'search';
  hint?: string;
  error?: string;
  auto?: string;
  wide?: boolean;
  inputMode?: 'numeric' | 'tel' | 'email' | 'url' | 'text';
  testid?: string;
  list?: string;
}) {
  const id = useId();
  const hid = `${id}-h`;
  return (
    <div class={`field${wide ? ' wide' : ''}${error ? ' has-error' : ''}`}>
      <label for={id}>{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={auto ?? 'off'}
        inputMode={inputMode}
        list={list}
        aria-describedby={hint || error ? hid : undefined}
        aria-invalid={error ? true : undefined}
        data-testid={testid}
        onInput={(e) => onInput((e.target as HTMLInputElement).value)}
        onBlur={onBlur}
      />
      {(hint || error) && (
        <p class={error ? 'err' : 'hint'} id={hid}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function Area({ label, value, onInput, rows = 3, hint }: { label: string; value: string; onInput: (v: string) => void; rows?: number; hint?: string }) {
  const id = useId();
  return (
    <div class="field wide">
      <label for={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} onInput={(e) => onInput((e.target as HTMLTextAreaElement).value)} aria-describedby={hint ? `${id}-h` : undefined} />
      {hint && (
        <p class="hint" id={`${id}-h`}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** mm・pt などの数値（step ごとに増減。空や不正な値は直前の値のまま） */
export function Num({ label, value, onChange, step = 0.5, min, max, unit = 'mm', testid }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string; testid?: string }) {
  const id = useId();
  return (
    <div class="field num">
      <label for={id}>{label}</label>
      <span class="num-in">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={value}
          data-testid={testid}
          onInput={(e) => {
            const v = parseFloat((e.target as HTMLInputElement).value);
            if (Number.isFinite(v)) onChange(min !== undefined && v < min ? min : max !== undefined && v > max ? max : v);
          }}
        />
        <span class="unit" aria-hidden="true">
          {unit}
        </span>
      </span>
    </div>
  );
}

export function Select<T extends string>({ label, value, options, onChange, testid, wide }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; testid?: string; wide?: boolean }) {
  const id = useId();
  return (
    <div class={`field${wide ? ' wide' : ''}`}>
      <label for={id}>{label}</label>
      <select id={id} value={value} data-testid={testid} onChange={(e) => onChange((e.target as HTMLSelectElement).value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Check({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <div class="check">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} aria-describedby={hint ? `${id}-h` : undefined} />
      <label for={id}>{label}</label>
      {hint && (
        <p class="hint" id={`${id}-h`}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** ラジオボタンのまとまり（見た目はボタンの並び） */
export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <fieldset class="seg">
      <legend>{label}</legend>
      <div class="seg-opts">
        {options.map((o) => (
          <label key={o.value} class={value === o.value ? 'on' : ''}>
            <input type="radio" name={id} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Group({ title, children, open = true, id }: { title: string; children: ComponentChildren; open?: boolean; id?: string }) {
  return (
    <details class="group" open={open} id={id}>
      <summary>{title}</summary>
      <div class="group-body">{children}</div>
    </details>
  );
}
