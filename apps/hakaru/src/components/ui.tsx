import type { ComponentChildren } from 'preact';
import { formatQ, readInput, type FormatOpts } from '../core/format.ts';
import type { Q } from '../core/rational.ts';

/** ファイルを保存させる（通信なし） */
export function download(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

export const READ_ERRORS = { invalid: '数として読めません（例: 12.5、3*4、7 1/8）', div0: '0 で割ることはできません', empty: '' } as const;

/** 数値の入力欄（電卓の式も可）。式なら計算結果を、読めなければエラーを下に出す */
export function NumField(props: {
  id: string;
  label: ComponentChildren;
  value: string;
  onInput: (v: string) => void;
  onFocus?: () => void;
  suffix?: ComponentChildren;
  placeholder?: string;
  hint?: ComponentChildren;
  fmt?: FormatOpts;
  big?: boolean;
  testId?: string;
  /** 計算結果の欄（入力した側ではない） */
  computed?: boolean;
  /** ラベルの外に置く部品（単位の選択など） */
  head?: ComponentChildren;
  labelHidden?: boolean;
}) {
  const r = props.computed ? null : readInput(props.value);
  const err = r && !r.ok && r.reason !== 'empty' ? READ_ERRORS[r.reason] : '';
  const exprVal = r && r.ok && r.isExpr ? formatQ(r.value, props.fmt).text : '';
  const descId = `${props.id}-desc`;
  return (
    <div class={`field${props.big ? ' big' : ''}${props.computed ? ' computed' : ''}`}>
      {props.head}
      <label for={props.id} class={props.labelHidden ? 'sr-only' : undefined}>
        {props.label}
      </label>
      <div class="input-row">
        <input
          id={props.id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellcheck={false}
          value={props.value}
          placeholder={props.placeholder}
          aria-invalid={err ? 'true' : undefined}
          aria-describedby={err || exprVal || props.hint ? descId : undefined}
          data-testid={props.testId}
          onInput={(e) => props.onInput((e.currentTarget as HTMLInputElement).value)}
          onFocus={props.onFocus}
        />
        {props.suffix && <span class="suffix">{props.suffix}</span>}
      </div>
      <p id={descId} class={`field-desc${err ? ' err' : ''}`} aria-live="polite">
        {err || (exprVal ? `＝ ${exprVal}` : props.hint)}
      </p>
    </div>
  );
}

/** 「＝ 厳密」「≈ 丸めた値」の印 */
export function ExactMark({ exact }: { exact: boolean }) {
  return exact ? (
    <span class="mark exact" title="丸めていない厳密な値">
      ＝<span class="mark-t">厳密</span>
    </span>
  ) : (
    <span class="mark approx" title="表示桁に丸めた値">
      ≈<span class="mark-t">丸め</span>
    </span>
  );
}

export function Num({ v, fmt }: { v: Q; fmt: FormatOpts }) {
  return <>{formatQ(v, fmt).text}</>;
}

/** 範囲外・読めない入力のお知らせ */
export function Notice({ kind = 'info', children, testId }: { kind?: 'info' | 'warn'; children: ComponentChildren; testId?: string }) {
  return (
    <p class={`notice ${kind}`} role={kind === 'warn' ? 'alert' : undefined} data-testid={testId}>
      {children}
    </p>
  );
}

export function Seg<T extends string>(props: { name: string; legend: string; value: T; options: readonly { id: T; name: string }[]; onChange: (v: T) => void; hideLegend?: boolean }) {
  return (
    <fieldset class="seg">
      <legend class={props.hideLegend ? 'sr-only' : undefined}>{props.legend}</legend>
      <div class="seg-items">
        {props.options.map((o) => (
          <label key={o.id} class={props.value === o.id ? 'on' : undefined}>
            <input type="radio" name={props.name} value={o.id} checked={props.value === o.id} onChange={() => props.onChange(o.id)} />
            <span>{o.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
