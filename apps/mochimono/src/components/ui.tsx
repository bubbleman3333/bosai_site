import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export type Toast = { text: string; undo?: () => void };

/** 画面の手前に出す小さな窓。Esc と背景のクリックで閉じ、閉じたら元のボタンにフォーカスを戻す */
export function Modal(props: { title: string; onClose: () => void; children: ComponentChildren; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(props.onClose);
  close.current = props.onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    const first = el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('input,select,textarea,button');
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
    return () => {
      document.removeEventListener('keydown', onKey, true);
      back?.focus?.();
    };
  }, []);
  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-h" ref={ref} id={props.id}>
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

/** − 数 ＋ の入力 */
export function Stepper(props: { id: string; label: string; value: number; min: number; max: number; unit?: string; onChange: (v: number) => void }) {
  const set = (v: number) => props.onChange(Math.min(props.max, Math.max(props.min, Math.round(v) || props.min)));
  return (
    <div class="stepper" role="group" aria-labelledby={`${props.id}-l`}>
      <span class="stepper-label" id={`${props.id}-l`}>
        {props.label}
      </span>
      <div class="stepper-row">
        <button type="button" class="step-btn" aria-label={`${props.label}を減らす`} disabled={props.value <= props.min} onClick={() => set(props.value - 1)}>
          −
        </button>
        <input id={props.id} type="number" inputMode="numeric" min={props.min} max={props.max} value={props.value} aria-labelledby={`${props.id}-l`} onChange={(e) => set(Number((e.currentTarget as HTMLInputElement).value))} />
        {props.unit && <span class="stepper-unit">{props.unit}</span>}
        <button type="button" class="step-btn" aria-label={`${props.label}を増やす`} disabled={props.value >= props.max} onClick={() => set(props.value + 1)}>
          ＋
        </button>
      </div>
    </div>
  );
}

export function ProgressBar(props: { done: number; total: number; label: string; small?: boolean }) {
  const pct = props.total ? Math.round((props.done / props.total) * 100) : 0;
  return (
    <div class={`pbar ${props.small ? 'small' : ''} ${pct === 100 ? 'full' : ''}`} role="progressbar" aria-label={props.label} aria-valuemin={0} aria-valuemax={props.total} aria-valuenow={props.done} aria-valuetext={`${props.total} 項目中 ${props.done} 項目チェック（${pct}%）`}>
      <span style={{ width: `${pct}%` }} />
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
