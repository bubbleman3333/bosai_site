import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { PAY_LABEL, PAY_ORDER } from '../core/defaults.ts';
import type { Level } from '../core/stats.ts';
import type { Category, PayMethod } from '../core/types.ts';

export function Section(props: { id?: string; title: string; children: ComponentChildren; desc?: string; class?: string; actions?: ComponentChildren }) {
  const hid = `${props.id ?? props.title.replace(/[^\w]/g, '')}-h`;
  return (
    <section class={`card ${props.class ?? ''}`} id={props.id} aria-labelledby={hid}>
      <div class="card-head">
        <h2 id={hid}>{props.title}</h2>
        {props.actions}
      </div>
      {props.desc && <p class="muted">{props.desc}</p>}
      {props.children}
    </section>
  );
}

/** 画面の手前に出す小さな窓。Esc と背景のクリックで閉じ、閉じたら元のボタンにフォーカスを戻す */
export function Modal(props: { title: string; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    const first = el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('input,select,textarea,button');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        props.onClose();
      }
      if (e.key === 'Tab') {
        const f = [...el.querySelectorAll<HTMLElement>('input,select,textarea,button,a[href]')].filter((x) => !x.hasAttribute('disabled'));
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      back?.focus?.();
    };
  }, []);
  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class={`modal ${props.wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-h" ref={ref}>
        <div class="modal-head">
          <h2 id="modal-h">{props.title}</h2>
          <button type="button" class="icon-btn" aria-label="閉じる" onClick={props.onClose}>
            ✕
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

const LEVEL_TEXT: Record<Level, string> = { ok: '順調', warn: '注意', over: '使いすぎ', none: '' };
export const levelText = (l: Level) => LEVEL_TEXT[l];

/** 予算の進み具合のバー（色だけでなく文字でも段階を出す） */
export function Meter(props: { spent: number; budget: number; level: Level; label: string }) {
  const r = props.budget > 0 ? Math.min(1, props.spent / props.budget) : 0;
  return (
    <div class={`meter lv-${props.level}`}>
      <div class="meter-bar" role="progressbar" aria-label={props.label} aria-valuemin={0} aria-valuemax={props.budget} aria-valuenow={Math.min(props.spent, props.budget)} aria-valuetext={`${Math.round((props.spent / (props.budget || 1)) * 100)}% 使用${props.level === 'none' ? '' : `（${LEVEL_TEXT[props.level]}）`}`}>
        <span style={{ width: `${r * 100}%` }} />
      </div>
    </div>
  );
}

export function PayPicker(props: { value: PayMethod; onChange: (p: PayMethod) => void; name: string }) {
  return (
    <div class="chips" role="radiogroup" aria-label="支払方法">
      {PAY_ORDER.map((p) => (
        <button type="button" role="radio" aria-checked={props.value === p} class={`chip ${props.value === p ? 'on' : ''}`} onClick={() => props.onChange(p)} key={p} data-pay={p}>
          {PAY_LABEL[p]}
        </button>
      ))}
    </div>
  );
}

export const catLabel = (c: Category | undefined) => (c ? `${c.icon} ${c.name}` : '❔ （削除したカテゴリ）');

export function YenInput(props: { id: string; label: string; value: number; onChange: (n: number) => void; hint?: string; testid?: string }) {
  return (
    <div class="field">
      <label for={props.id}>{props.label}</label>
      <div class="yen-input">
        <input
          id={props.id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={props.value ? props.value.toLocaleString('ja-JP') : ''}
          placeholder="0"
          data-testid={props.testid}
          aria-describedby={props.hint ? `${props.id}-hint` : undefined}
          onChange={(e) => {
            const raw = (e.currentTarget as HTMLInputElement).value.normalize('NFKC').replace(/[^\d]/g, '');
            const n = Math.min(99_999_999, Number(raw) || 0);
            props.onChange(n);
            (e.currentTarget as HTMLInputElement).value = n ? n.toLocaleString('ja-JP') : '';
          }}
        />
        <span aria-hidden="true">円</span>
      </div>
      {props.hint && (
        <p class="hint" id={`${props.id}-hint`}>
          {props.hint}
        </p>
      )}
    </div>
  );
}

export function download(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
