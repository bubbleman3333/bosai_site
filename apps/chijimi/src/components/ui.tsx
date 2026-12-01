import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

/** <dialog> を使ったモーダル。Esc・背景クリックで閉じる */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    if (d && !d.open) d.showModal();
    return () => opener?.focus?.();
  }, []);
  return (
    <dialog
      ref={ref}
      class="modal"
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

export function Check({ checked, onChange, label, desc, testId }: { checked: boolean; onChange: (v: boolean) => void; label: string; desc?: string; testId?: string }) {
  return (
    <label class="check">
      <input type="checkbox" checked={checked} data-testid={testId} onChange={(e) => onChange((e.currentTarget as HTMLInputElement).checked)} />
      <span>
        {label}
        {desc && <small>{desc}</small>}
      </span>
    </label>
  );
}

/** 数値の入力欄（全角数字・カンマも受け付け、確定時に反映） */
export function NumInput({
  value,
  onChange,
  label,
  unit,
  min,
  max,
  step,
  id,
  hideLabel,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
  unit?: string;
  min: number;
  max: number;
  step?: number;
  id: string;
  hideLabel?: boolean;
}) {
  const commit = (raw: string) => {
    const t = raw.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s]/g, '');
    const n = Number(t);
    if (t !== '' && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
  };
  return (
    <div class="num">
      <label for={id} class={hideLabel ? 'sr-only' : undefined}>
        {label}
      </label>
      <span class="num-box">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={String(Math.round(value * 100) / 100)}
          onChange={(e) => commit((e.currentTarget as HTMLInputElement).value)}
          onKeyDown={(e) => {
            const el = e.currentTarget as HTMLInputElement;
            if (e.key === 'Enter') commit(el.value);
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const d = (step ?? 1) * (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1);
              onChange(Math.min(max, Math.max(min, Math.round((value + d) * 100) / 100)));
            }
          }}
        />
        {unit && <span class="unit">{unit}</span>}
      </span>
    </div>
  );
}

/** ラジオボタンを横に並べたもの（ボタン風） */
export function Segmented<T extends string>({ name, value, options, onChange, label }: { name: string; value: T; options: Array<{ id: T; label: string; disabled?: boolean }>; onChange: (v: T) => void; label: string }) {
  return (
    <fieldset class="seg">
      <legend>{label}</legend>
      <div class="seg-row">
        {options.map((o) => (
          <label class={`seg-opt${value === o.id ? ' on' : ''}${o.disabled ? ' disabled' : ''}`} key={o.id}>
            <input type="radio" name={name} value={o.id} checked={value === o.id} disabled={o.disabled} onChange={() => onChange(o.id)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
