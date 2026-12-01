import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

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

export function Check(p: { id: string; label: ComponentChildren; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <div class="check">
      <input id={p.id} type="checkbox" checked={p.checked} onChange={(e) => p.onChange((e.currentTarget as HTMLInputElement).checked)} aria-describedby={p.hint ? `${p.id}-hint` : undefined} />
      <label for={p.id}>{p.label}</label>
      {p.hint ? (
        <p class="hint" id={`${p.id}-hint`}>
          {p.hint}
        </p>
      ) : null}
    </div>
  );
}

export function Segmented<T extends string>(p: { name: string; legend: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <fieldset class="seg">
      <legend>{p.legend}</legend>
      <div class="seg-row">
        {p.options.map(([v, label]) => (
          <label key={v} class={`seg-opt${p.value === v ? ' on' : ''}`}>
            <input type="radio" name={p.name} value={v} checked={p.value === v} onChange={() => p.onChange(v)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** モーダルのダイアログ（Esc・背景クリックで閉じる。開いたら中にフォーカス、閉じたら元に戻す） */
export function Dialog(p: { title: string; onClose: () => void; children: ComponentChildren; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    (el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('button, input, textarea, select, a[href]'))?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        p.onClose();
      } else if (e.key === 'Tab') {
        const f = [...el.querySelectorAll<HTMLElement>('button, input, textarea, select, a[href]')].filter((x) => !x.hasAttribute('disabled'));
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
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, []);
  const hid = `${p.id ?? 'dlg'}-h`;
  return (
    <div class="dlg-back" onClick={(e) => e.target === e.currentTarget && p.onClose()}>
      <div class="dlg" role="dialog" aria-modal="true" aria-labelledby={hid} ref={ref} id={p.id}>
        <div class="dlg-head">
          <h2 id={hid}>{p.title}</h2>
          <button type="button" class="btn-icon" onClick={p.onClose} aria-label="閉じる">
            ×
          </button>
        </div>
        {p.children}
      </div>
    </div>
  );
}
