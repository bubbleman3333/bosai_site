import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useId, useRef, useState } from 'preact/hooks';
import { evalExpr, formatInputNumber, isExpression, fmtRat, parseYen, ratToString } from '../lib/num.ts';
import type { Basis } from '../config/rates.ts';

export type Actions = {
  copy: (text: string, what?: string) => void;
  copyUrl: () => void;
  share: (() => void) | null;
  save: (summary: string) => void;
  download: (name: string, content: string, mime: string) => void;
  /** スマホで電卓キー（＋−×÷万）を出す */
  calcKeys: boolean;
};

export const ActionsCtx = createContext<Actions>({ copy: () => {}, copyUrl: () => {}, share: null, save: () => {}, download: () => {}, calcKeys: false });
export const useActions = () => useContext(ActionsCtx);

/** 結果のカード（レシート風）。大きな答え・明細・操作 */
export function ResultCard(props: {
  label: string;
  big: ComponentChildren;
  sub?: ComponentChildren;
  summary: string;
  tone?: 'ok' | 'warn' | 'error' | 'muted';
  children?: ComponentChildren;
  id?: string;
  /** スマホで結果が画面外のときに下に出す短い答え */
  peek?: string;
  extra?: ComponentChildren;
}) {
  const a = useActions();
  const ref = useRef<HTMLElement>(null);
  const [offscreen, setOffscreen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOffscreen(!e.isIntersecting && e.boundingClientRect.top > 0), { threshold: 0.02 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const id = props.id ?? 'r';
  const err = props.tone === 'error';
  return (
    <>
      {offscreen && props.peek && !err && (
        <button type="button" class="peek" data-testid="peek" onClick={() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          <span class="peek-text">{props.peek}</span>
          <span class="peek-go">結果へ ↓</span>
        </button>
      )}
      <section ref={ref} class={`result ${props.tone ? `tone-${props.tone}` : ''}`} aria-labelledby={`${id}-label`} data-testid="result">
        <p class="result-label" id={`${id}-label`}>
          {props.label}
        </p>
        <div class="result-big" aria-live="polite" aria-atomic="true" data-testid="result-big">
          {props.big}
        </div>
        {props.sub && <div class="result-sub">{props.sub}</div>}
        {props.children}
        <div class="result-actions">
          <button type="button" class="btn btn-primary" data-action="copy" onClick={() => a.copy(props.summary, '結果')} disabled={err} title="結果をコピー（Alt+C）">
            <Ico name="copy" /> コピー
          </button>
          <button type="button" class="btn" onClick={a.copyUrl} title="この条件の URL をコピー（Alt+L）">
            <Ico name="link" /> URL をコピー
          </button>
          {a.share && (
            <button type="button" class="btn" onClick={a.share}>
              <Ico name="share" /> 共有
            </button>
          )}
          {props.extra}
          <button type="button" class="btn btn-ghost" onClick={() => a.save(props.summary)} disabled={err}>
            <Ico name="star" /> 履歴に残す
          </button>
        </div>
      </section>
    </>
  );
}

/** 明細（レシートの行）。[ラベル, 値, オプション] */
export type Line = [string, ComponentChildren, { strong?: boolean; minus?: boolean; copy?: string; note?: string; sep?: boolean }?] | null | false;

export function Lines({ items, label }: { items: Line[]; label?: string }) {
  const a = useActions();
  return (
    <dl class="lines" aria-label={label}>
      {items.filter(Boolean).map((it) => {
        const [k, v, o = {}] = it as [string, ComponentChildren, NonNullable<Exclude<Line, null | false>[2]>];
        return (
          <div class={`line ${o.strong ? 'strong' : ''} ${o.minus ? 'minus' : ''} ${o.sep ? 'sep' : ''}`} key={k}>
            <dt>
              {k}
              {o.note && <small>{o.note}</small>}
            </dt>
            <dd>
              {o.copy ? (
                <button type="button" class="line-copy" onClick={() => a.copy(o.copy!, k)} title="押すとコピー">
                  {v}
                  <span class="sr-only">（コピー）</span>
                </button>
              ) : (
                v
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** ラジオボタンの切り替え（セグメント） */
export function Segmented<T extends string>(props: { label: string; value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void; hideLabel?: boolean; name?: string; small?: boolean }) {
  const id = useId();
  return (
    <fieldset class={`seg ${props.small ? 'small' : ''}`}>
      <legend class={props.hideLabel ? 'sr-only' : 'field-label'}>{props.label}</legend>
      <div class="seg-row">
        {props.options.map((o) => (
          <label key={o.value} class={`seg-opt ${o.value === props.value ? 'on' : ''}`}>
            <input type="radio" name={props.name ?? id} value={o.value} checked={o.value === props.value} onChange={() => props.onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle(props: { label: ComponentChildren; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label class="toggle">
      <input type="checkbox" role="switch" checked={props.checked} onChange={(e) => props.onChange((e.target as HTMLInputElement).checked)} />
      <span class="toggle-track" aria-hidden="true" />
      <span class="toggle-text">
        {props.label}
        {props.hint && <small>{props.hint}</small>}
      </span>
    </label>
  );
}

export function Select<T extends string>(props: { label: string; value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void; id?: string }) {
  const gen = useId();
  const id = props.id ?? gen;
  return (
    <div class="field">
      <label class="field-label" for={id}>
        {props.label}
      </label>
      <select id={id} class="select" value={props.value} onChange={(e) => props.onChange((e.target as HTMLSelectElement).value as T)}>
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export type NumKind = 'yen' | 'dec' | 'int';

/** 入力 → URL に入れる正規の文字列（読めなければ null、空なら ''） */
export function canonical(text: string, kind: NumKind): string | null {
  if (text.trim() === '') return '';
  if (kind === 'yen' || kind === 'int') {
    const v = parseYen(text);
    return v === null ? null : String(v);
  }
  const r = evalExpr(text);
  return r ? ratToString(r, 6) : null;
}

const CALC_KEYS: Array<[string, string]> = [
  ['+', '足す'],
  ['-', '引く'],
  ['×', '掛ける'],
  ['÷', '割る'],
  ['万', '万'],
  ['000', 'ゼロ 3 つ'],
];

/**
 * 数・金額の入力欄。カンマ区切りで表示し、電卓のような式（1200+800、3万5千、1980×3）も受け付ける。
 * 入力しながら式を評価して結果を更新する。↑↓ で増減（Shift で 10 倍）。
 */
export function NumField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  kind?: NumKind;
  unit?: string;
  hint?: ComponentChildren;
  id?: string;
  step?: number;
  min?: number;
  max?: number;
  chips?: Array<{ label: string; value: string }>;
  width?: 'narrow' | 'wide';
  placeholder?: string;
  hideLabel?: boolean;
}) {
  const a = useActions();
  const gen = useId();
  const id = props.id ?? gen;
  const kind = props.kind ?? 'yen';
  const [focused, setFocused] = useState(false);
  // 電卓キーはフォーカスが外れてから少し待って消す（タップの直前に画面がずれて押し間違えないように）
  const [keysOn, setKeysOn] = useState(false);
  const keysTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(keysTimer.current), []);
  const [text, setText] = useState(() => formatInputNumber(props.value));
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!focused) setText(formatInputNumber(props.value));
  }, [props.value, focused]);

  const accept = (t: string) => {
    setText(t);
    const c = canonical(t, kind);
    if (c !== null) props.onChange(c);
  };
  const bump = (d: number) => {
    const cur = Number(canonical(text, kind) || '0') || 0;
    let v = cur + d * (props.step ?? (kind === 'yen' ? 100 : 1));
    if (props.min !== undefined) v = Math.max(props.min, v);
    if (props.max !== undefined) v = Math.min(props.max, v);
    const s = kind === 'dec' ? String(Math.round(v * 1e6) / 1e6) : String(Math.round(v));
    setText(formatInputNumber(s));
    props.onChange(s);
  };
  const insert = (k: string) => {
    const el = ref.current;
    if (!el) return;
    const s = el.selectionStart ?? el.value.length;
    const e = el.selectionEnd ?? el.value.length;
    el.setRangeText(k, s, e, 'end');
    accept(el.value);
  };
  const expr = focused && isExpression(text);
  const c = canonical(text, kind);
  const bad = text.trim() !== '' && c === null;
  const out = c !== null && c !== '' ? (kind === 'dec' ? fmtRat(evalExpr(c)!, 6) : formatInputNumber(c)) : '';
  const hintId = `${id}-hint`;
  const evalId = `${id}-eval`;
  const showKeys = keysOn && a.calcKeys && kind !== 'int';
  return (
    <div class={`num ${props.width ?? ''}`}>
      <label class={props.hideLabel ? 'sr-only' : 'field-label'} for={id}>
        {props.label}
      </label>
      <div class={`num-row ${bad ? 'bad' : ''}`}>
        <input
          ref={ref}
          id={id}
          type="text"
          inputMode={kind === 'int' ? 'numeric' : 'decimal'}
          enterKeyHint="done"
          autoComplete="off"
          spellcheck={false}
          placeholder={props.placeholder}
          aria-invalid={bad || undefined}
          aria-describedby={[props.hint ? hintId : '', evalId].filter(Boolean).join(' ')}
          value={text}
          onFocus={() => {
            setFocused(true);
            clearTimeout(keysTimer.current);
            setKeysOn(true);
          }}
          onBlur={() => {
            setFocused(false);
            keysTimer.current = setTimeout(() => setKeysOn(false), 400);
            if (c !== null) setText(formatInputNumber(c));
          }}
          onInput={(e) => accept((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              bump(e.shiftKey ? 10 : 1);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              bump(e.shiftKey ? -10 : -1);
            } else if (e.key === 'Enter' || e.key === '=') {
              e.preventDefault();
              if (c !== null) setText(formatInputNumber(c));
            }
          }}
        />
        {props.unit && <span class="num-unit">{props.unit}</span>}
      </div>
      <p id={evalId} class={`num-eval ${bad ? 'bad' : ''}`} aria-live="polite">
        {bad ? '計算式を読み取れません' : expr && out ? `= ${out}${props.unit ?? ''}` : ''}
      </p>
      {showKeys && (
        <div class="calc-keys" role="group" aria-label="電卓キー">
          {CALC_KEYS.map(([k, name]) => (
            <button
              type="button"
              key={k}
              class="calc-key"
              aria-label={name}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => insert(k === '×' ? '*' : k === '÷' ? '/' : k)}
            >
              {k === '-' ? '−' : k}
            </button>
          ))}
        </div>
      )}
      {props.hint && (
        <p class="hint" id={hintId}>
          {props.hint}
        </p>
      )}
      {props.chips && (
        <div class="chips" role="group" aria-label={`${props.label}の候補`}>
          {props.chips.map((ch) => (
            <button type="button" key={ch.label} class={`chip ${props.value === ch.value ? 'on' : ''}`} aria-pressed={props.value === ch.value} onClick={() => props.onChange(ch.value)}>
              {ch.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** ワンタップの候補 */
export function Chips(props: { label: string; items: Array<{ label: string; onClick: () => void; on?: boolean }> }) {
  return (
    <div class="chips" role="group" aria-label={props.label}>
      {props.items.map((c) => (
        <button type="button" key={c.label} class={`chip ${c.on ? 'on' : ''}`} aria-pressed={c.on ?? undefined} onClick={c.onClick}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

export function Modal(props: { title: string; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const prev = document.activeElement as HTMLElement | null;
    if (!d.open) d.showModal?.();
    return () => prev?.focus?.();
  }, []);
  return (
    <dialog
      ref={ref}
      class={`modal ${props.wide ? 'wide' : ''}`}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        props.onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) props.onClose();
      }}
    >
      <div class="modal-body">
        <div class="modal-head">
          <h2 id={id}>{props.title}</h2>
          <button type="button" class="icon-btn" onClick={props.onClose} aria-label="閉じる">
            <Ico name="close" />
          </button>
        </div>
        {props.children}
      </div>
    </dialog>
  );
}

export function Note({ children, tone = 'info' }: { children: ComponentChildren; tone?: 'info' | 'warn' }) {
  return <p class={`note note-${tone}`}>{children}</p>;
}

/** 計算の前提（出典・年度・要確認） */
export function BasisTable({ rows, caption }: { rows: Basis[]; caption: string }) {
  return (
    <details class="basis">
      <summary>{caption}</summary>
      <div class="table-wrap">
        <table class="simple">
          <thead>
            <tr>
              <th scope="col">項目</th>
              <th scope="col">値</th>
              <th scope="col">出典</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.label}>
                <th scope="row">{b.label}</th>
                <td>
                  {b.value}
                  {b.status === 'check' && <span class="badge-check">要確認</span>}
                  {b.note && <small class="basis-note">{b.note}</small>}
                </td>
                <td>{b.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** 行の追加・削除ができる表の入力で使う小さなボタン */
export function RowButton(props: { label: string; onClick: () => void; icon: 'plus' | 'minus'; disabled?: boolean }) {
  return (
    <button type="button" class={props.icon === 'plus' ? 'btn btn-ghost add-row' : 'icon-btn'} onClick={props.onClick} aria-label={props.icon === 'minus' ? props.label : undefined} disabled={props.disabled}>
      <Ico name={props.icon} />
      {props.icon === 'plus' && <span>{props.label}</span>}
    </button>
  );
}

const PATHS: Record<string, string> = {
  copy: 'M9 9h10v10H9zM5 15V5h10',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  share: 'M12 3v12M7 8l5-5 5 5M5 13v7h14v-7',
  star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8z',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  history: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2',
  settings: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4',
  keys: 'M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8',
  reset: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
};

export function Ico({ name }: { name: keyof typeof PATHS | string }) {
  return (
    <svg class="ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d={PATHS[name] ?? ''} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}
