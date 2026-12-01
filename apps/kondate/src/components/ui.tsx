import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

export type Toast = { text: string; undo?: () => void };

/** 画面の手前に出す窓。Esc と背景のクリックで閉じ、閉じたら元のボタンにフォーカスを戻す */
export function Modal(props: { title: string; onClose: () => void; children: ComponentChildren; id?: string; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(props.onClose);
  close.current = props.onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    const first = el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('.modal-head button');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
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
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.classList.remove('modal-open');
      back?.focus?.();
    };
  }, []);
  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class={`modal ${props.wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-h" ref={ref} id={props.id}>
        <div class="modal-head">
          <h2 id="modal-h">{props.title}</h2>
          <button type="button" class="icon-btn" aria-label="閉じる" onClick={props.onClose}>
            ✕
          </button>
        </div>
        <div class="modal-body">{props.children}</div>
      </div>
    </div>
  );
}

/** − 数 ＋ */
export function Stepper(props: { id: string; label: string; value: number; min: number; max: number; unit?: string; onChange: (v: number) => void; step?: number }) {
  const step = props.step ?? 1;
  const set = (v: number) => props.onChange(Math.min(props.max, Math.max(props.min, Number.isFinite(v) ? Math.round(v / step) * step : props.min)));
  return (
    <div class="stepper" role="group" aria-labelledby={`${props.id}-l`}>
      <span class="stepper-label" id={`${props.id}-l`}>
        {props.label}
      </span>
      <div class="stepper-row">
        <button type="button" class="step-btn" aria-label={`${props.label}を減らす`} disabled={props.value <= props.min} onClick={() => set(props.value - step)}>
          −
        </button>
        <NumInput id={props.id} min={props.min} max={props.max} value={props.value} labelledby={`${props.id}-l`} onChange={set} />
        {props.unit && <span class="stepper-unit">{props.unit}</span>}
        <button type="button" class="step-btn" aria-label={`${props.label}を増やす`} disabled={props.value >= props.max} onClick={() => set(props.value + step)}>
          ＋
        </button>
      </div>
    </div>
  );
}

/**
 * 数の入力。入力中の文字は手元に持ち、範囲内の数になったときだけ知らせる（入力の途中でほかの再描画が起きても値が戻らない）。
 * 欄を離れたら、範囲に収めた値を表示し直す。
 */
export function NumInput(props: { id: string; value: number; min: number; max: number; onChange: (v: number) => void; labelledby?: string; testid?: string }) {
  const [text, setText] = useState(String(props.value));
  const editing = useRef(false);
  useEffect(() => {
    if (!editing.current) setText(String(props.value));
  }, [props.value]);
  const clamp = (v: number) => Math.min(props.max, Math.max(props.min, Math.round(v)));
  return (
    <input
      id={props.id}
      type="number"
      inputMode="numeric"
      min={props.min}
      max={props.max}
      value={text}
      aria-labelledby={props.labelledby}
      data-testid={props.testid}
      onInput={(e) => {
        editing.current = true;
        const t = (e.currentTarget as HTMLInputElement).value;
        setText(t);
        const v = Number(t);
        if (t !== '' && Number.isFinite(v) && v >= props.min && v <= props.max) props.onChange(clamp(v));
      }}
      onBlur={() => {
        editing.current = false;
        const v = Number(text);
        const n = text !== '' && Number.isFinite(v) ? clamp(v) : props.value;
        setText(String(n));
        if (n !== props.value) props.onChange(n);
      }}
    />
  );
}

/** 押しボタンの切り替え（aria-pressed） */
export function Seg<T extends string>(props: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; testid?: string }) {
  return (
    <div class="seg" role="group" aria-label={props.label} data-testid={props.testid}>
      {props.options.map((o) => (
        <button type="button" key={o.id} class="seg-btn" aria-pressed={props.value === o.id} onClick={() => props.onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** ファイルを保存させる（端末の中で作って、そのままダウンロード） */
export function download(name: string, text: string, type: string) {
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

/** 印刷（どの紙を出すかを body に書いてから） */
export function printSheet(kind: 'week' | 'shop' | 'recipe') {
  document.body.dataset.print = kind;
  window.print();
}
