import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';

/** アイコン（線画の SVG。色は文字色） */
const PATHS: Record<string, string> = {
  plus: 'M12 5v14M5 12h14',
  rotl: 'M4 9a8 8 0 1 1 1.5 9M4 4v5h5',
  rotr: 'M20 9a8 8 0 1 0-1.5 9M20 4v5h-5',
  copy: 'M8 8h11v11H8zM5 16V5h11',
  blank: 'M6 3h9l4 4v14H6zM15 3v4h4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  extract: 'M6 3h9l4 4v14H6zM12 10v7M9 14l3 3 3-3',
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  x: 'M6 6l12 12M18 6 6 18',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  cut: 'M6 6a2.5 2.5 0 1 0 0 .01M6 18a2.5 2.5 0 1 0 0 .01M8 7.5 20 17M8 16.5 20 7',
  save: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  help: 'M12 18h.01M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7v.5',
  check: 'M5 12l5 5 9-10',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  sort: 'M7 4v16M4 17l3 3 3-3M13 6h7M13 12h5M13 18h3',
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? ''} />
    </svg>
  );
}

export function Field({ label, hint, children, id }: { label: string; hint?: ComponentChildren; children: (id: string, hintId?: string) => ComponentChildren; id?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  const hid = hint ? `${fid}-hint` : undefined;
  return (
    <div class="field">
      <label for={fid}>{label}</label>
      {children(fid, hid)}
      {hint && (
        <p class="hint" id={hid}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function Radios<T extends string | number>({ legend, value, options, onChange, name, inline = true }: { legend: string; value: T; options: { value: T; label: ComponentChildren; disabled?: boolean }[]; onChange: (v: T) => void; name?: string; inline?: boolean }) {
  const auto = useId();
  return (
    <fieldset class={`radios${inline ? ' inline' : ''}`}>
      <legend>{legend}</legend>
      {options.map((o) => (
        <label class={`radio${o.value === value ? ' on' : ''}${o.disabled ? ' disabled' : ''}`} key={String(o.value)}>
          <input type="radio" name={name ?? auto} checked={o.value === value} disabled={o.disabled} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Toggle({ label, checked, onChange, testid, desc }: { label: string; checked: boolean; onChange: (v: boolean) => void; testid?: string; desc?: string }) {
  return (
    <label class="toggle">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} data-testid={testid} />
      <span class="track" aria-hidden="true" />
      <span class="toggle-text">
        {label}
        {desc && <small>{desc}</small>}
      </span>
    </label>
  );
}

export function Dialog({ open, title, onClose, children, wide }: { open: boolean; title: string; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const hid = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} class={`dialog${wide ? ' wide' : ''}`} aria-labelledby={hid} onClose={onClose} onCancel={(e: Event) => (e.preventDefault(), onClose())}>
      <div class="dialog-head">
        <h2 id={hid}>{title}</h2>
        <button type="button" class="icon-btn" onClick={onClose} aria-label="閉じる">
          <Icon name="x" />
        </button>
      </div>
      {open && children}
    </dialog>
  );
}
