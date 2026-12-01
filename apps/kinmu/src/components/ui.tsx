import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export type Tab = 'grid' | 'members' | 'patterns' | 'auto' | 'summary' | 'kibou' | 'output';

export const TABS: { id: Tab; label: string }[] = [
  { id: 'grid', label: 'シフト表' },
  { id: 'members', label: 'メンバー' },
  { id: 'patterns', label: '勤務パターン' },
  { id: 'auto', label: '自動作成' },
  { id: 'summary', label: '集計' },
  { id: 'kibou', label: '希望休' },
  { id: 'output', label: '印刷・出力' },
];

export const isTab = (x: unknown): x is Tab => TABS.some((t) => t.id === x);

/** ファイルを保存する（ブラウザのダウンロード） */
export function download(data: Blob | string, name: string, type = 'text/plain;charset=utf-8') {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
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
    // 古いブラウザ・権限なし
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

export function Section(p: { title: string; id?: string; children: ComponentChildren; desc?: ComponentChildren; actions?: ComponentChildren }) {
  const hid = `${p.id ?? p.title}-h`;
  return (
    <section class="panel" aria-labelledby={hid} id={p.id}>
      <div class="panel-head">
        <h2 id={hid} class="panel-h">
          {p.title}
        </h2>
        {p.actions && <div class="panel-actions">{p.actions}</div>}
      </div>
      {p.desc && <p class="panel-desc">{p.desc}</p>}
      {p.children}
    </section>
  );
}

/** 数値の入力（空や不正は 0、範囲で切る） */
export function NumInput(p: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; id?: string; class?: string; hideLabel?: boolean; suffix?: string }) {
  return (
    <label class={`num ${p.class ?? ''}`}>
      <span class={p.hideLabel ? 'sr' : 'num-l'}>{p.label}</span>
      <input
        id={p.id}
        type="number"
        inputMode="decimal"
        min={p.min ?? 0}
        max={p.max}
        step={p.step ?? 1}
        value={p.value}
        onChange={(e) => {
          let v = Number((e.currentTarget as HTMLInputElement).value);
          if (!Number.isFinite(v)) v = 0;
          if (p.min !== undefined) v = Math.max(p.min, v);
          if (p.max !== undefined) v = Math.min(p.max, v);
          p.onChange(v);
        }}
      />
      {p.suffix && <span class="num-s">{p.suffix}</span>}
    </label>
  );
}

/** モーダルダイアログ（<dialog>） */
export function Dialog(p: { open: boolean; title: string; onClose: () => void; children: ComponentChildren; id?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (p.open && !d.open) d.showModal?.();
    if (!p.open && d.open) d.close();
  }, [p.open]);
  return (
    <dialog ref={ref} class="dlg" aria-labelledby={`${p.id ?? 'dlg'}-h`} onClose={p.onClose} onCancel={p.onClose} id={p.id}>
      <div class="dlg-head">
        <h2 id={`${p.id ?? 'dlg'}-h`}>{p.title}</h2>
        <button type="button" class="btn icon" aria-label="閉じる" onClick={p.onClose}>
          ×
        </button>
      </div>
      {p.open && p.children}
    </dialog>
  );
}

/** 文字の色（背景色に対して読みやすい黒か白） */
export function textOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#111827';
  const n = parseInt(m[1], 16);
  const lum = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lum((n >> 16) & 255) + 0.7152 * lum((n >> 8) & 255) + 0.0722 * lum(n & 255);
  return L > 0.36 ? '#111827' : '#ffffff';
}
