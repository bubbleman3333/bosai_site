import type { ComponentChildren } from 'preact';
import { useEffect, useId, useState } from 'preact/hooks';
import { SOURCES } from '../data/sources.ts';
import { isNum, type Level } from '../lib/body.ts';

/** 全角数字・全角ピリオドを半角に（日本語入力のまま打っても読めるように） */
export function toHalf(s: string): string {
  return s.replace(/[０-９．－]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[，,]/g, '').trim();
}

export function parseNum(s: string): number | null {
  const t = toHalf(s);
  if (t === '' || !/^-?\d*\.?\d+$|^-?\d+\.$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export const fmt = (x: number, d = 1) => x.toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmt0 = (x: number) => Math.round(x).toLocaleString('ja-JP');

type NumProps = {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  /** 小数の桁（± ボタンで丸める） */
  digits?: number;
  hint?: string;
  testId?: string;
  /** ± ボタンを出すか（既定: 出す） */
  steppers?: boolean;
  placeholder?: string;
};

/** 数値の入力欄（大きめ・± ボタンつき・範囲外は案内）。全角数字も受け付ける */
export function NumField({ label, value, onChange, unit, step = 1, min, max, digits = 1, hint, testId, steppers = true, placeholder }: NumProps) {
  const id = useId();
  const [text, setText] = useState(value === null ? '' : String(value));
  /** 入力中の文字が表す「範囲内の値」（範囲外・読めないときは null） */
  const validOf = (t: string) => {
    const v = parseNum(t);
    return v !== null && (min === undefined || v >= min) && (max === undefined || v <= max) ? v : null;
  };
  // 外から値が変わったとき（ほかのタブで入力・読み込み）だけ表示を合わせる。範囲外の入力中は消さない
  useEffect(() => {
    if (validOf(text) !== value) setText(value === null ? '' : String(value));
  }, [value]);
  const n = parseNum(text);
  const out = n !== null && ((min !== undefined && n < min) || (max !== undefined && n > max));
  const invalid = text.trim() !== '' && (n === null || out);
  const bump = (dir: 1 | -1) => {
    const base = isNum(value) ? value : isNum(min) ? min : 0;
    let v = Math.round((base + dir * step) * 10 ** digits) / 10 ** digits;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    setText(String(v));
    onChange(v);
  };
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  return (
    <div class={`field num${invalid ? ' is-invalid' : ''}`}>
      <label for={id}>{label}</label>
      <div class="num-row">
        {steppers && (
          <button type="button" class="step" aria-label={`${label}を ${step} 減らす`} onClick={() => bump(-1)}>
            −
          </button>
        )}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          placeholder={placeholder}
          data-testid={testId}
          aria-invalid={invalid ? 'true' : undefined}
          aria-describedby={[invalid ? errId : '', hint ? hintId : ''].filter(Boolean).join(' ') || undefined}
          onInput={(e) => {
            const t = (e.target as HTMLInputElement).value;
            setText(t);
            onChange(validOf(t));
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              bump(1);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              bump(-1);
            }
          }}
        />
        {unit && <span class="unit">{unit}</span>}
        {steppers && (
          <button type="button" class="step" aria-label={`${label}を ${step} 増やす`} onClick={() => bump(1)}>
            ＋
          </button>
        )}
      </div>
      {hint && (
        <p class="field-hint" id={hintId}>
          {hint}
        </p>
      )}
      {invalid && (
        <p class="field-err" id={errId}>
          {n === null ? '数字で入れてください' : `${min ?? ''}〜${max ?? ''}${unit ?? ''} の範囲で入れてください`}
        </p>
      )}
    </div>
  );
}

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

/** 計算結果の領域（読み上げ: 変わったら穏やかに知らせる） */
export function Result({ children, testId, class: cls }: { children: ComponentChildren; testId?: string; class?: string }) {
  return (
    <div class={`result${cls ? ' ' + cls : ''}`} aria-live="polite" data-testid={testId}>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: ComponentChildren }) {
  return <p class="empty">{children}</p>;
}

export const LEVEL_TEXT: Record<Level, string> = { low: '低め', normal: '標準', high: '高め', veryhigh: 'かなり高め' };

export function Badge({ level, children }: { level: Level | 'info'; children: ComponentChildren }) {
  return <span class={`badge lv-${level}`}>{children}</span>;
}

export function Warn({ level = 'caution', children }: { level?: 'danger' | 'caution' | 'info'; children: ComponentChildren }) {
  return (
    <div class={`warn warn-${level}`} role={level === 'danger' ? 'alert' : undefined}>
      <span class="warn-icon" aria-hidden="true">
        {level === 'danger' ? '!' : level === 'info' ? 'i' : '!'}
      </span>
      <div>{children}</div>
    </div>
  );
}

/** 計算式と出典（各ツールの下に必ず出す） */
export function Sources({ formulas, ids, notes }: { formulas: string[]; ids: string[]; notes?: string[] }) {
  return (
    <details class="sources-box">
      <summary>計算式と出典</summary>
      <ul class="formulas">
        {formulas.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <ul class="sources">
        {ids
          .map((id) => SOURCES[id])
          .filter(Boolean)
          .map((s) => (
            <li key={s.id}>
              <cite>{s.title}</cite>
              <span class="src-detail">{s.detail}</span>
            </li>
          ))}
      </ul>
      {notes?.map((n) => (
        <p class="note-check" key={n}>
          <span class="tag-check">要確認</span>
          {n}
        </p>
      ))}
    </details>
  );
}

export function Disclaimer({ children }: { children?: ComponentChildren }) {
  return (
    <p class="mini-disclaimer">
      目安であり、診断ではありません。治療中・妊娠中の方は医師に相談してください。{children}
    </p>
  );
}
