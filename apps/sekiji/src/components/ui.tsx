import type { ComponentChildren } from 'preact';

/** ボタン風のラジオ（fieldset + legend で名前を付ける） */
export function Seg<T extends string>(p: { label: string; name: string; value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; small?: boolean; hideLegend?: boolean }) {
  return (
    <fieldset class={`seg${p.small ? ' seg-small' : ''}`}>
      <legend class={p.hideLegend ? 'sr-only' : 'seg-legend'}>{p.label}</legend>
      <div class="seg-row">
        {p.options.map((o) => (
          <label key={o.v} class={`seg-item${p.value === o.v ? ' is-on' : ''}`}>
            <input type="radio" name={p.name} value={o.v} checked={p.value === o.v} onChange={() => p.onChange(o.v)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Check(p: { label: ComponentChildren; checked: boolean; onChange: (v: boolean) => void; testId?: string; hint?: string }) {
  return (
    <label class="check">
      <input type="checkbox" checked={p.checked} onChange={(e) => p.onChange((e.target as HTMLInputElement).checked)} data-testid={p.testId} />
      <span>
        {p.label}
        {p.hint && <small class="hint">{p.hint}</small>}
      </span>
    </label>
  );
}

export function Field(p: { label: string; id: string; children: ComponentChildren; hint?: string; wide?: boolean }) {
  return (
    <div class={`field${p.wide ? ' wide' : ''}`}>
      <label for={p.id}>{p.label}</label>
      {p.children}
      {p.hint && <small class="hint">{p.hint}</small>}
    </div>
  );
}

export function Num(p: { id: string; label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void; testId?: string; unit?: string }) {
  return (
    <div class="field num">
      <label for={p.id}>{p.label}</label>
      <div class="num-row">
        <button type="button" class="btn icon" aria-label={`${p.label}を減らす`} onClick={() => p.onChange(Math.max(p.min, p.value - (p.step ?? 1)))} disabled={p.value <= p.min}>
          −
        </button>
        <input
          id={p.id}
          type="number"
          inputMode="numeric"
          min={p.min}
          max={p.max}
          step={p.step ?? 1}
          value={p.value}
          data-testid={p.testId}
          onChange={(e) => {
            const n = Number((e.target as HTMLInputElement).value);
            if (Number.isFinite(n)) p.onChange(Math.min(p.max, Math.max(p.min, n)));
          }}
        />
        <button type="button" class="btn icon" aria-label={`${p.label}を増やす`} onClick={() => p.onChange(Math.min(p.max, p.value + (p.step ?? 1)))} disabled={p.value >= p.max}>
          ＋
        </button>
        {p.unit && <span class="unit">{p.unit}</span>}
      </div>
    </div>
  );
}

export function Card(p: { title?: string; id?: string; children: ComponentChildren; class?: string; actions?: ComponentChildren }) {
  return (
    <section class={`card ${p.class ?? ''}`} aria-labelledby={p.title && p.id ? p.id : undefined}>
      {p.title && (
        <div class="card-head">
          <h3 id={p.id}>{p.title}</h3>
          {p.actions}
        </div>
      )}
      {p.children}
    </section>
  );
}

/** ファイルを保存させる（外部に送らず、その場で作ったデータを渡す） */
export function download(name: string, data: string | Uint8Array, type: string) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
