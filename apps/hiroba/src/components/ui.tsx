import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

/** 共有 URL の土台（ランディングページで作っても、アプリのトップの URL にそろえる） */
export const appRoot = () => `${location.origin}${import.meta.env.BASE_URL}`;

/** クリップボードへコピー（使えない環境では選択して execCommand） */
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
    document.body.appendChild(ta);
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

export function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let toastFn: ((msg: string) => void) | null = null;
export const toast = (msg: string) => toastFn?.(msg);

/** 画面下のお知らせ（読み上げにも伝わる） */
export function Toaster() {
  const [msg, setMsg] = useState('');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    toastFn = (m) => {
      setMsg('');
      requestAnimationFrame(() => setMsg(m));
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMsg(''), 3200);
    };
    return () => {
      toastFn = null;
    };
  }, []);
  return (
    <div class={`toast${msg ? ' show' : ''}`} role="status" aria-live="polite">
      {msg}
    </div>
  );
}

export function CopyButton({ text, label, done = 'コピーしました', class: cls = 'btn' }: { text: string | (() => string); label: string; done?: string; class?: string }) {
  return (
    <button
      type="button"
      class={cls}
      onClick={async () => {
        const ok = await copyText(typeof text === 'function' ? text() : text);
        toast(ok ? done : 'コピーできませんでした。長押しで選択してコピーしてください');
      }}
    >
      {label}
    </button>
  );
}

/** LINE の共有画面を開くリンク（押したときだけ外部へ。自動では通信しない） */
export function LineButton({ text, label = 'LINE で送る', class: cls = 'btn btn-line' }: { text: string; label?: string; class?: string }) {
  return (
    <a class={cls} href={`https://line.me/R/share?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
      <span class="line-mark" aria-hidden="true">
        LINE
      </span>
      {label}
    </a>
  );
}

export function ShareButton({ title, text, url }: { title: string; text: string; url?: string }) {
  if (typeof navigator === 'undefined' || !('share' in navigator)) return null;
  return (
    <button
      type="button"
      class="btn"
      onClick={() => {
        navigator.share({ title, text, url }).catch(() => {});
      }}
    >
      ほかのアプリで送る
    </button>
  );
}

/** <dialog> を使ったモーダル（Esc で閉じる・フォーカスを閉じこめる） */
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} class={`dialog${wide ? ' wide' : ''}`} aria-labelledby="dialog-h" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {open && (
        <div class="dialog-body">
          <div class="dialog-head">
            <h2 id="dialog-h">{title}</h2>
            <button type="button" class="icon-btn" aria-label="閉じる" onClick={onClose}>
              ×
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label class="switch-row">
      <span class="switch-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" class="switch" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
    </label>
  );
}

export function Empty({ children }: { children: ComponentChildren }) {
  return <p class="empty">{children}</p>;
}
