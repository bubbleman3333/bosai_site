import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useId, useRef, useState } from 'preact/hooks';
import type { IcsEvent } from '../lib/ics.ts';

export type Actions = {
  copy: (text: string, what?: string) => void;
  copyUrl: () => void;
  share: (() => void) | null;
  save: (summary: string) => void;
  ics: (f: IcsFile) => void;
};

export type IcsFile = { events: IcsEvent[]; name: string };

export const ActionsCtx = createContext<Actions>({ copy: () => {}, copyUrl: () => {}, share: null, save: () => {}, ics: () => {} });
export const useActions = () => useContext(ActionsCtx);

/** 結果のカード。大きな答え・補足・コピーなどの操作 */
export function ResultCard(props: {
  label: string;
  big: ComponentChildren;
  sub?: ComponentChildren;
  summary: string;
  tone?: 'ok' | 'warn' | 'error' | 'muted';
  ics?: IcsFile | null;
  children?: ComponentChildren;
  id?: string;
  /** スマホで結果が画面外のときに下に出す短い答え */
  peek?: string;
}) {
  const a = useActions();
  const ref = useRef<HTMLElement>(null);
  const [offscreen, setOffscreen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOffscreen(!e.isIntersecting && e.boundingClientRect.top > 0), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const bigText = typeof props.summary === 'string' ? props.peek ?? '' : '';
  return (
    <>
    {offscreen && bigText && props.tone !== 'error' && (
      <button type="button" class="peek" data-testid="peek" onClick={() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
        <span class="peek-text">{bigText}</span>
        <span class="peek-go">結果へ ↓</span>
      </button>
    )}
    <section ref={ref} class={`result ${props.tone ? `tone-${props.tone}` : ''}`} aria-labelledby={`${props.id ?? 'r'}-label`} data-testid="result">
      <p class="result-label" id={`${props.id ?? 'r'}-label`}>
        {props.label}
      </p>
      <div class="result-big" aria-live="polite" aria-atomic="true" data-testid="result-big">
        {props.big}
      </div>
      {props.sub && <div class="result-sub">{props.sub}</div>}
      {props.children}
      <div class="result-actions">
        <button type="button" class="btn btn-primary" onClick={() => a.copy(props.summary, '結果')} disabled={props.tone === 'error'} title="結果をコピー（Alt+C）">
          <span aria-hidden="true">⧉</span> コピー
        </button>
        <button type="button" class="btn" onClick={a.copyUrl} title="この条件の URL をコピー（Alt+L）">
          <span aria-hidden="true">🔗</span> URL をコピー
        </button>
        {a.share && (
          <button type="button" class="btn" onClick={a.share}>
            共有
          </button>
        )}
        {props.ics && (
          <IcsButton ev={props.ics} />
        )}
        <button type="button" class="btn btn-ghost" onClick={() => a.save(props.summary)} disabled={props.tone === 'error'}>
          <span aria-hidden="true">☆</span> 履歴に残す
        </button>
      </div>
    </section>
    </>
  );
}

function IcsButton({ ev }: { ev: IcsFile }) {
  const a = useActions();
  return (
    <button type="button" class="btn" onClick={() => a.ics(ev)}>
      <span aria-hidden="true">📅</span> カレンダーに追加
    </button>
  );
}

/** 補足の一覧（ラベルと値。値は押すとコピー） */
export function Facts({ items }: { items: Array<[string, ComponentChildren, string?] | null | false> }) {
  const a = useActions();
  return (
    <dl class="facts">
      {items.filter(Boolean).map((it) => {
        const [k, v, copyText] = it as [string, ComponentChildren, string?];
        return (
          <div class="fact" key={k}>
            <dt>{k}</dt>
            <dd>
              {copyText ? (
                <button type="button" class="fact-copy" onClick={() => a.copy(copyText, k)} title="押すとコピー">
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
export function Segmented<T extends string>(props: { label: string; value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void; hideLabel?: boolean; name?: string }) {
  const id = useId();
  return (
    <fieldset class="seg">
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

/** 数の入力（− ＋ ボタンつき） */
export function NumField(props: { label: string; value: string; onChange: (v: string) => void; min?: number; max?: number; step?: number; suffix?: string; id?: string; width?: 'narrow' | 'wide'; allowNegative?: boolean }) {
  const gen = useId();
  const id = props.id ?? gen;
  const n = Number(props.value);
  const bump = (d: number) => {
    const base = Number.isFinite(n) && props.value.trim() !== '' ? n : 0;
    let v = base + d * (props.step ?? 1);
    if (props.min !== undefined) v = Math.max(props.min, v);
    if (props.max !== undefined) v = Math.min(props.max, v);
    props.onChange(String(Math.round(v * 100) / 100));
  };
  return (
    <div class={`num ${props.width ?? ''}`}>
      <label class="field-label" for={id}>
        {props.label}
      </label>
      <div class="num-row">
        <button type="button" class="step" onClick={() => bump(-1)} aria-label={`${props.label}を減らす`}>
          −
        </button>
        <input
          id={id}
          type="text"
          inputMode={props.allowNegative ? 'text' : 'numeric'}
          autoComplete="off"
          value={props.value}
          onInput={(e) => props.onChange((e.target as HTMLInputElement).value.normalize('NFKC').replace(/[^\d.\-]/g, ''))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              bump(e.shiftKey ? 10 : 1);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              bump(e.shiftKey ? -10 : -1);
            }
          }}
        />
        <button type="button" class="step" onClick={() => bump(1)} aria-label={`${props.label}を増やす`}>
          ＋
        </button>
        {props.suffix && <span class="num-suffix">{props.suffix}</span>}
      </div>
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
            ×
          </button>
        </div>
        {props.children}
      </div>
    </dialog>
  );
}

export function Note({ children, tone = 'info' }: { children: ComponentChildren; tone?: 'info' | 'warn' }) {
  return (
    <p class={`note note-${tone}`} role={tone === 'warn' ? 'status' : undefined}>
      {children}
    </p>
  );
}
