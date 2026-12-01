import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

/** <dialog> を使ったモーダル。Esc・背景クリックで閉じる */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const opener = document.activeElement as HTMLElement | null;
    return () => opener?.focus?.();
  }, []);
  return (
    <dialog
      ref={ref}
      class={`modal${wide ? ' wide' : ''}`}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div class="modal-body">
        <div class="modal-head">
          <h2 id="modal-title">{title}</h2>
          <button type="button" class="icon-btn" aria-label="閉じる" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Switch({ checked, onChange, label, desc }: { checked: boolean; onChange: (v: boolean) => void; label: string; desc?: string }) {
  return (
    <label class="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange((e.currentTarget as HTMLInputElement).checked)} />
      <span class="switch-track" aria-hidden="true" />
      <span class="switch-text">
        {label}
        {desc && <small>{desc}</small>}
      </span>
    </label>
  );
}

/** 0〜1 の割合をバーで。下限の目印つき */
export function Meter({ value, state, label, minMark }: { value: number; state: 'empty' | 'under' | 'ok' | 'over'; label: string; minMark?: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div class={`meter meter-${state}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div class="meter-fill" style={{ width: `${pct}%` }} />
      {minMark !== undefined && minMark > 0 && minMark < 1 && <div class="meter-mark" style={{ left: `${minMark * 100}%` }} />}
    </div>
  );
}
