import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';

/** 数の文字を数に（全角・カンマ・円を許す。マイナスは 0） */
export function toNum(v: unknown, max = 1e9, digits = 2): number {
  let n: number;
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string') {
    const s = v.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s円%％時間日]/g, '');
    n = s === '' ? 0 : Number(s);
  } else n = 0;
  if (!Number.isFinite(n) || n < 0) return 0;
  const f = 10 ** digits;
  return Math.min(max, Math.round(n * f) / f);
}

export const yen = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`;
/** 小数つきの数（1,234.5） */
export const fmt = (n: number, digits = 1) => n.toLocaleString('ja-JP', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
export const fmtFixed = (n: number, digits = 1) => n.toLocaleString('ja-JP', { maximumFractionDigits: digits, minimumFractionDigits: digits });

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

/**
 * 数の入力（カンマつきで表示し、入力中は打った文字のまま）。digits=0 は整数（円・km）、1〜2 は小数（燃費・L）。
 * スマホでは数字のキーボードが出る。
 */
export function Num(p: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: ComponentChildren;
  testid?: string;
  max?: number;
  digits?: number;
  unit?: string;
  class?: string;
  placeholder?: string;
  big?: boolean;
}) {
  const [focus, setFocus] = useState(false);
  const [raw, setRaw] = useState('');
  const digits = p.digits ?? 0;
  const pretty = p.value ? p.value.toLocaleString('ja-JP', { maximumFractionDigits: digits }) : '';
  const shown = focus ? raw : pretty;
  return (
    <Field label={p.label} hint={p.hint} class={`${p.class ?? ''} ${p.big ? 'big-field' : ''}`}>
      {(id, hintId) => (
        <div class="num-input">
          <input
            id={id}
            type="text"
            inputMode={digits ? 'decimal' : 'numeric'}
            autoComplete="off"
            data-testid={p.testid}
            aria-describedby={hintId}
            value={shown}
            placeholder={p.placeholder ?? '0'}
            onFocus={(e) => {
              // 表示と同じ文字のまま編集に入る（文字が変わると全選択が外れて、打った数字が後ろに足されてしまう）
              setRaw(pretty);
              setFocus(true);
              (e.currentTarget as HTMLInputElement).select();
            }}
            onBlur={() => setFocus(false)}
            onInput={(e) => {
              const v = (e.currentTarget as HTMLInputElement).value;
              setRaw(v);
              p.onChange(toNum(v, p.max ?? 1e10, digits));
            }}
          />
          {p.unit && (
            <span class="unit" aria-hidden="true">
              {p.unit}
            </span>
          )}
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

export function TextIn(p: { label: string; value: string; onChange: (v: string) => void; type?: 'text' | 'date' | 'month'; testid?: string; hint?: ComponentChildren; max?: number; class?: string }) {
  return (
    <Field label={p.label} hint={p.hint} class={p.class}>
      {(id, hintId) => (
        <input
          id={id}
          type={(p.type ?? 'text') as 'text'}
          data-testid={p.testid}
          aria-describedby={hintId}
          value={p.value}
          maxLength={p.max}
          autoComplete="off"
          onInput={(e) => p.onChange((e.currentTarget as HTMLInputElement).value)}
        />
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

/** 大きな結果の表示（メーターのような数字） */
export function Big(p: { label: string; value: string; sub?: ComponentChildren; testid?: string; tone?: 'main' | 'good' | 'warn' | 'plain' | 'accent' }) {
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

export function Card(p: { title: string; id?: string; children: ComponentChildren; lead?: ComponentChildren; class?: string; badge?: string }) {
  const hid = useId();
  return (
    <section class={`card ${p.class ?? ''}`} id={p.id} aria-labelledby={hid}>
      <h2 class="card-h" id={hid}>
        {p.title}
        {p.badge && <span class="badge">{p.badge}</span>}
      </h2>
      {p.lead && <p class="card-lead">{p.lead}</p>}
      {p.children}
    </section>
  );
}

export const Note = (p: { children: ComponentChildren; tone?: 'info' | 'warn' }) => <p class={`note-box ${p.tone ?? 'info'}`}>{p.children}</p>;

/** 結果の表（項目・金額） */
export function Lines(p: { rows: { label: ComponentChildren; value: string; id?: string; sub?: string; strong?: boolean }[]; caption: string; testid?: string }) {
  return (
    <div class="table-wrap" tabIndex={0} role="region" aria-label={p.caption}>
      <table class="lines" data-testid={p.testid}>
        <caption class="sr-only">{p.caption}</caption>
        <tbody>
          {p.rows.map((r, i) => (
            <tr key={i} data-line={r.id} class={r.strong ? 'strong' : ''}>
              <th scope="row">
                {r.label}
                {r.sub && <span class="line-sub">{r.sub}</span>}
              </th>
              <td>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** ファイルを保存させる（外部へは送らない） */
export function download(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** ファイルを選んで文字として読む */
export function pickFile(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      f.text().then(resolve, () => resolve(null));
    });
    input.click();
  });
}

/** 時刻・休憩などの文字の入力（9:00・900・12:00-13:00）。スマホでは数字と記号のキーボード */
export function TimeIn(p: { label: string; value: string; onChange: (v: string) => void; testid?: string; hint?: ComponentChildren; placeholder?: string; invalid?: boolean; class?: string }) {
  return (
    <Field label={p.label} hint={p.hint} class={p.class}>
      {(id, hintId) => (
        <input
          id={id}
          type="text"
          inputMode="text"
          autoComplete="off"
          class="time-in"
          data-testid={p.testid}
          aria-describedby={hintId}
          aria-invalid={p.invalid || undefined}
          placeholder={p.placeholder}
          value={p.value}
          maxLength={40}
          onInput={(e) => p.onChange((e.currentTarget as HTMLInputElement).value)}
        />
      )}
    </Field>
  );
}

/** 出典へのリンク（押したときだけ開く） */
export const Src = (p: { s: { name: string; url: string } }) => (
  <a href={p.s.url} target="_blank" rel="noopener noreferrer">
    {p.s.name}
  </a>
);

/** 法律の判断についての注意（どの画面にも同じ文） */
export const Disclaim = () => <p class="disclaim">一般的な考え方にもとづく目安です。最終的には会社の規程（就業規則・賃金規程）・労働基準監督署・専門家（社会保険労務士・弁護士など）に確かめてください。</p>;
