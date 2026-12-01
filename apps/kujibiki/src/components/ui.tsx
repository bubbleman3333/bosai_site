import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Rec } from '../lib/record.ts';
import type { State } from '../lib/state.ts';

export type RecordInput = Omit<Rec, 'id' | 'at' | 'fingerprint'> & { /** 指紋を計算する入力（名簿の名前など） */ items: string[] };

export type ToolProps = {
  st: State;
  update: <K extends keyof State>(k: K, v: Partial<State[K]>) => void;
  setRoster: (text: string) => void;
  record: (r: RecordInput) => Promise<Rec>;
  /** スペースキー・全画面の「実行」ボタンで呼ぶ処理を登録する */
  bindPrimary: (fn: (() => void) | null) => void;
  toast: (msg: string) => void;
  reduced: boolean;
  projector: boolean;
  /** 直近の記録（このツールのもの）。結果の下に「記録を保存」を出す */
  lastRec: Rec | null;
  /** 抽選の記録のダイアログを開く */
  openRecord: (r: Rec) => void;
};

export const prefersReduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 古いブラウザ・権限なしのとき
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

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 数の入力（空や範囲外は直す） */
export function NumField(p: { id: string; label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; suffix?: string; hint?: string }) {
  return (
    <div class="field field-num">
      <label for={p.id}>{p.label}</label>
      <div class="num-wrap">
        <input
          id={p.id}
          type="number"
          inputMode="numeric"
          min={p.min}
          max={p.max}
          step={p.step ?? 1}
          value={p.value}
          aria-describedby={p.hint ? `${p.id}-hint` : undefined}
          onChange={(e) => {
            const v = Number((e.currentTarget as HTMLInputElement).value);
            const n = Number.isFinite(v) ? Math.min(p.max, Math.max(p.min, v)) : p.min;
            (e.currentTarget as HTMLInputElement).value = String(n);
            p.onChange(n);
          }}
        />
        {p.suffix && <span class="suffix">{p.suffix}</span>}
      </div>
      {p.hint && (
        <p class="hint" id={`${p.id}-hint`}>
          {p.hint}
        </p>
      )}
    </div>
  );
}

export function Check(p: { id: string; label: ComponentChildren; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; hint?: string }) {
  return (
    <div class="check">
      <input id={p.id} type="checkbox" checked={p.checked} disabled={p.disabled} onChange={(e) => p.onChange((e.currentTarget as HTMLInputElement).checked)} aria-describedby={p.hint ? `${p.id}-hint` : undefined} />
      <label for={p.id}>{p.label}</label>
      {p.hint && (
        <p class="hint" id={`${p.id}-hint`}>
          {p.hint}
        </p>
      )}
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

/** 結果の下に出す「コピー」「記録を保存」の並び */
export function ResultBar(p: { text: string; toast: (m: string) => void; rec: Rec | null; openRecord?: (r: Rec) => void; children?: ComponentChildren }) {
  return (
    <div class="result-bar">
      <button
        type="button"
        class="btn"
        onClick={async () => {
          p.toast((await copyText(p.text)) ? '結果をコピーしました' : 'コピーできませんでした');
        }}
      >
        結果をコピー
      </button>
      {p.rec && p.openRecord && (
        <button type="button" class="btn" onClick={() => p.openRecord!(p.rec!)}>
          抽選の記録を保存
        </button>
      )}
      {p.children}
    </div>
  );
}
