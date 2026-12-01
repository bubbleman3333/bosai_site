import type { ComponentChildren } from 'preact';

let uid = 0;
export const nextId = (p: string) => `${p}-${++uid}`;

/** ボタン風のラジオの組 */
export function Choice<T extends string | number>(props: {
  label: string;
  name: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  cols?: number;
  testid?: string;
}) {
  return (
    <fieldset class="choice" data-testid={props.testid}>
      <legend>{props.label}</legend>
      <div class="choice-row" style={props.cols ? { gridTemplateColumns: `repeat(${props.cols}, minmax(0, 1fr))` } : undefined}>
        {props.options.map((o) => (
          <label key={String(o.value)} class={`chip${o.value === props.value ? ' on' : ''}`}>
            <input type="radio" name={props.name} checked={o.value === props.value} onChange={() => props.onChange(o.value)} />
            <span class="chip-l">{o.label}</span>
            {o.hint ? <span class="chip-h">{o.hint}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Check(props: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string; testid?: string }) {
  return (
    <label class="check">
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange((e.currentTarget as HTMLInputElement).checked)} data-testid={props.testid} />
      <span>
        {props.label}
        {props.hint ? <small class="hint">{props.hint}</small> : null}
      </span>
    </label>
  );
}

export function Field(props: { label: string; children: ComponentChildren; id: string; hint?: string }) {
  return (
    <div class="field">
      <label for={props.id}>{props.label}</label>
      {props.children}
      {props.hint ? <small class="hint">{props.hint}</small> : null}
    </div>
  );
}
