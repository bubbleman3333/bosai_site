import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { hexToRgb, normHex, parseColor, rgbToHex } from '../lib/color.ts';
import { bestBlackOrWhite } from '../lib/contrast.ts';
import { resolveName } from '../lib/names.ts';
import type { State, Tool } from '../lib/state.ts';

export type Ctx = {
  st: State;
  set: (patch: Partial<State>) => void;
  /** いまの色を変える（最近の色にも残す） */
  setColor: (hex: string) => void;
  toast: (msg: string) => void;
  copy: (text: string, what?: string) => void;
  addToPalette: (hex: string | string[]) => void;
  favorites: string[];
  toggleFav: (hex: string) => void;
  goto: (t: Tool) => void;
};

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

/** 文字を載せるときの文字色（白か黒の読みやすいほう） */
export const inkOn = (hex: string) => bestBlackOrWhite(hexToRgb(hex) ?? { r: 255, g: 255, b: 255 }).hex;

/** いろいろな書き方の色を HEX に。読めなければ null */
export const toHex = (s: string): string | null => {
  const c = parseColor(s, resolveName);
  return c ? rgbToHex(c) : null;
};

/** 色の見本のボタン（押すとその色を選ぶ） */
export function Swatch(p: { hex: string; label?: string; sub?: string; onPick: (hex: string) => void; size?: 'sm' | 'md' | 'lg'; actionLabel?: string; current?: boolean }) {
  const action = p.actionLabel ?? 'をいまの色にする';
  const small = p.size === 'sm';
  return (
    <button
      type="button"
      class={`sw sw-${p.size ?? 'md'}${p.current ? ' is-current' : ''}`}
      style={{ background: p.hex, color: inkOn(p.hex) }}
      onClick={() => p.onPick(p.hex)}
      aria-label={small ? `${p.label ? p.label + ' ' : ''}${p.hex}${action}` : undefined}
      title={p.label ? `${p.label} ${p.hex}` : p.hex}
    >
      {!small && (
        <span class="sw-text">
          {p.label && <span class="sw-label">{p.label} </span>}
          <span class="sw-hex">{p.sub ?? p.hex}</span>
          <span class="sr-only">
            {p.sub ? ` ${p.hex}` : ''}
            {action}
          </span>
        </span>
      )}
    </button>
  );
}

/** カラーピッカーと文字入力の組（コントラストの文字色・背景色などに使う） */
export function ColorField(p: { id: string; label: string; value: string; onChange: (hex: string) => void; hint?: string }) {
  const [text, setText] = useState(p.value);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(p.value);
    setBad(false);
  }, [p.value]);
  const commit = (v: string) => {
    const h = toHex(v);
    if (h) {
      setBad(false);
      p.onChange(h);
    } else setBad(v.trim() !== '');
  };
  return (
    <div class="cfield">
      <label for={p.id}>{p.label}</label>
      <div class="cfield-row">
        <input type="color" value={normHex(p.value) ?? '#000000'} aria-label={`${p.label}（カラーピッカー）`} onInput={(e) => p.onChange((e.currentTarget as HTMLInputElement).value)} />
        <input
          id={p.id}
          type="text"
          spellcheck={false}
          autocomplete="off"
          value={text}
          aria-invalid={bad}
          aria-describedby={bad ? `${p.id}-err` : p.hint ? `${p.id}-hint` : undefined}
          onInput={(e) => {
            const v = (e.currentTarget as HTMLInputElement).value;
            setText(v);
            const h = toHex(v);
            if (h) {
              setBad(false);
              p.onChange(h);
            }
          }}
          onBlur={(e) => commit((e.currentTarget as HTMLInputElement).value)}
          onKeyDown={(e) => e.key === 'Enter' && commit((e.currentTarget as HTMLInputElement).value)}
        />
      </div>
      {bad ? (
        <p class="err" id={`${p.id}-err`}>
          色として読めません（例: #165e83・rgb(22, 94, 131)・藍色）
        </p>
      ) : (
        p.hint && (
          <p class="hint" id={`${p.id}-hint`}>
            {p.hint}
          </p>
        )
      )}
    </div>
  );
}

export function Segmented<T extends string>(p: { name: string; legend: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void; hideLegend?: boolean }) {
  return (
    <fieldset class="seg">
      <legend class={p.hideLegend ? 'sr-only' : undefined}>{p.legend}</legend>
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

export function CopyBtn(p: { text: string; ctx: Ctx; label?: string; what?: string; class?: string }) {
  return (
    <button type="button" class={p.class ?? 'btn btn-sm'} onClick={() => p.ctx.copy(p.text, p.what)} aria-label={p.label ? undefined : `${p.what ?? p.text} をコピー`}>
      {p.label ?? 'コピー'}
    </button>
  );
}

export function Card(p: { id: string; title: string; children: ComponentChildren; lead?: ComponentChildren; actions?: ComponentChildren; class?: string }) {
  return (
    <section class={`card ${p.class ?? ''}`} aria-labelledby={`${p.id}-h`}>
      <div class="card-head">
        <h2 class="card-h" id={`${p.id}-h`}>
          {p.title}
        </h2>
        {p.actions}
      </div>
      {p.lead && <p class="card-lead">{p.lead}</p>}
      {p.children}
    </section>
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
