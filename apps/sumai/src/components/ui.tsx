import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { toYen } from '../core/calc.ts';

export const yen = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`;
/** 8.5 万円 のような短い表記 */
export const man = (n: number) => {
  if (Math.abs(n) < 10000) return yen(n);
  const v = Math.round(n / 1000) / 10;
  return `${v.toLocaleString('ja-JP')} 万円`;
};

type FieldProps = { label: string; hint?: ComponentChildren; children: (id: string, hintId?: string) => ComponentChildren; class?: string };
export function Field({ label, hint, children, class: cls }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-h` : undefined;
  return (
    <div class={`field ${cls ?? ''}`}>
      <label for={id}>{label}</label>
      {children(id, hintId)}
      {hint && (
        <p class="hint" id={hintId}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** 円の入力（カンマつきで表示し、入力中は数字だけ） */
export function YenInput(p: { label: string; value: number; onChange: (v: number) => void; hint?: ComponentChildren; testid?: string; max?: number; suffix?: string; class?: string }) {
  const [focus, setFocus] = useState(false);
  const [raw, setRaw] = useState('');
  const shown = focus ? raw : p.value ? p.value.toLocaleString('ja-JP') : '';
  return (
    <Field label={p.label} hint={p.hint} class={p.class}>
      {(id, hintId) => (
        <div class="yen-input">
          <input
            id={id}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            data-testid={p.testid}
            aria-describedby={hintId}
            value={shown}
            placeholder="0"
            onFocus={() => {
              setRaw(p.value ? p.value.toLocaleString('ja-JP') : '');
              setFocus(true);
            }}
            onBlur={() => setFocus(false)}
            onInput={(e) => {
              const v = (e.currentTarget as HTMLInputElement).value.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
              setRaw(v);
              p.onChange(toYen(v, p.max));
            }}
          />
          <span class="unit" aria-hidden="true">
            {p.suffix ?? '円'}
          </span>
        </div>
      )}
    </Field>
  );
}

export function Select<T extends string | number>(p: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void; hint?: ComponentChildren; testid?: string; class?: string }) {
  return (
    <Field label={p.label} hint={p.hint} class={p.class}>
      {(id, hintId) => (
        <select
          id={id}
          data-testid={p.testid}
          aria-describedby={hintId}
          value={String(p.value)}
          onChange={(e) => {
            const s = (e.currentTarget as HTMLSelectElement).value;
            const o = p.options.find((x) => String(x.value) === s);
            if (o) p.onChange(o.value);
          }}
        >
          {p.options.map((o) => (
            <option key={String(o.value)} value={String(o.value)}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/** ボタン型のラジオ（矢印キーでも選べる。ネイティブの radio を使う） */
export function Seg<T extends string>(p: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void; testid?: string; hideLabel?: boolean }) {
  const name = useId();
  return (
    <fieldset class="seg" data-testid={p.testid}>
      <legend class={p.hideLabel ? 'sr-only' : ''}>{p.label}</legend>
      <div class="seg-row">
        {p.options.map((o) => (
          <label key={o.value} class={o.value === p.value ? 'on' : ''}>
            <input type="radio" name={name} value={o.value} checked={o.value === p.value} onChange={() => p.onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Check(p: { label: string; checked: boolean; onChange: (v: boolean) => void; testid?: string }) {
  return (
    <label class="check">
      <input type="checkbox" checked={p.checked} data-testid={p.testid} onChange={(e) => p.onChange((e.currentTarget as HTMLInputElement).checked)} />
      <span>{p.label}</span>
    </label>
  );
}

/** 金額の大きな表示 */
export function Big(p: { label: string; value: string; sub?: ComponentChildren; testid?: string; tone?: 'main' | 'good' | 'warn' }) {
  return (
    <div class={`big ${p.tone ?? 'main'}`}>
      <p class="big-label">{p.label}</p>
      <p class="big-value" data-testid={p.testid}>
        {p.value}
      </p>
      {p.sub && <p class="big-sub">{p.sub}</p>}
    </div>
  );
}

/** 横棒（割合の見た目。文字でも同じ情報を出すので装飾扱い） */
export const Bar = (p: { pct: number; tone?: string }) => (
  <span class={`bar ${p.tone ?? ''}`} aria-hidden="true">
    <span style={{ width: `${Math.max(0, Math.min(100, p.pct))}%` }} />
  </span>
);

export function Card(p: { title: string; id?: string; children: ComponentChildren; lead?: ComponentChildren; class?: string }) {
  const hid = useId();
  return (
    <section class={`card ${p.class ?? ''}`} id={p.id} aria-labelledby={hid}>
      <h2 class="card-h" id={hid}>
        {p.title}
      </h2>
      {p.lead && <p class="card-lead">{p.lead}</p>}
      {p.children}
    </section>
  );
}

export const Note = (p: { children: ComponentChildren; tone?: 'info' | 'warn' }) => <p class={`note-box ${p.tone ?? 'info'}`}>{p.children}</p>;

export const M10_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60].map((v) => ({ value: v, label: v === 0 ? 'なし（0）' : `${v % 10 ? (v / 10).toFixed(1) : v / 10} か月` }));
