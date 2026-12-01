import type { ComponentChildren } from 'preact';
import { useEffect, useId } from 'preact/hooks';
import type { Table } from '../lib/table.ts';

export function ColSelect(p: { table: Table; value: string; onChange: (v: string) => void; label: string; all?: string; none?: string; testid?: string }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{p.label}</label>
      <select id={id} value={p.value} data-testid={p.testid} onChange={(e) => p.onChange((e.target as HTMLSelectElement).value)}>
        {p.none !== undefined && <option value="">{p.none}</option>}
        {p.all && <option value="*">{p.all}</option>}
        {p.table.headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </div>
  );
}

/** 列を複数選ぶ（選ばないときは「すべての列」） */
export function ColChecks(p: { table: Table; value: string[]; onChange: (v: string[]) => void; legend: string; hint?: string }) {
  const toggle = (h: string, on: boolean) => p.onChange(on ? [...p.value.filter((x) => x !== h), h] : p.value.filter((x) => x !== h));
  // 列が消えたら選択からはずす
  useEffect(() => {
    const ok = p.value.filter((v) => p.table.headers.includes(v));
    if (ok.length !== p.value.length) p.onChange(ok);
  }, [p.table.headers.join('\u0001')]);
  return (
    <fieldset class="cols-box">
      <legend>{p.legend}</legend>
      {p.hint && <p class="hint">{p.hint}</p>}
      <div class="cols-list">
        {p.table.headers.map((h) => (
          <label key={h} class="check">
            <input type="checkbox" checked={p.value.includes(h)} onChange={(e) => toggle(h, (e.target as HTMLInputElement).checked)} />
            <span>{h}</span>
          </label>
        ))}
      </div>
      <p class="row-btns">
        <button type="button" class="btn small" onClick={() => p.onChange(p.table.headers.slice())}>
          すべて選ぶ
        </button>
        <button type="button" class="btn small" onClick={() => p.onChange([])} disabled={!p.value.length}>
          選択を解除
        </button>
      </p>
    </fieldset>
  );
}

export function Text(p: { label: string; value: string; onInput: (v: string) => void; placeholder?: string; testid?: string; hint?: string; mono?: boolean }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{p.label}</label>
      <input id={id} type="text" class={p.mono ? 'mono' : undefined} value={p.value} placeholder={p.placeholder} data-testid={p.testid} onInput={(e) => p.onInput((e.target as HTMLInputElement).value)} />
      {p.hint && <p class="hint">{p.hint}</p>}
    </div>
  );
}

export function Check(p: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label class="check">
      <input type="checkbox" checked={p.checked} onChange={(e) => p.onChange((e.target as HTMLInputElement).checked)} />
      <span>
        {p.label}
        {p.hint && <small class="hint-inline">{p.hint}</small>}
      </span>
    </label>
  );
}

export function Select<T extends string>(p: { label: string; value: T; onChange: (v: T) => void; options: [T, string][]; testid?: string }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{p.label}</label>
      <select id={id} value={p.value} data-testid={p.testid} onChange={(e) => p.onChange((e.target as HTMLSelectElement).value as T)}>
        {p.options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Radio<T extends string>(p: { legend: string; value: T; onChange: (v: T) => void; options: [T, string, string?][]; name: string }) {
  return (
    <fieldset class="radios">
      <legend>{p.legend}</legend>
      {p.options.map(([v, l, d]) => (
        <label key={v} class="radio">
          <input type="radio" name={p.name} value={v} checked={p.value === v} onChange={() => p.onChange(v)} />
          <span>
            {l}
            {d && <small class="hint-inline">{d}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function Block(p: { title: string; children: ComponentChildren; id?: string }) {
  const id = useId();
  return (
    <section class="block" aria-labelledby={id} id={p.id}>
      <h3 id={id}>{p.title}</h3>
      {p.children}
    </section>
  );
}

/** 先に選んだ列があればそれ、無ければ最初の列 */
export function useDefaultCol(table: Table, selCol: string | null, value: string, set: (v: string) => void) {
  useEffect(() => {
    if (selCol && table.headers.includes(selCol)) set(selCol);
  }, [selCol]);
  useEffect(() => {
    if (!table.headers.includes(value) && value !== '*') set(selCol && table.headers.includes(selCol) ? selCol : (table.headers[0] ?? ''));
  }, [table.headers.join('\u0001')]);
}
