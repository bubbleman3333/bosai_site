import { useEffect, useState } from 'preact/hooks';
import { HOUR, MIN, SEC, fromHms, splitHms } from '../core/duration.ts';

/** 時・分・秒の入力欄。値は ms（0 は null） */
export function DurationFields({ id, label, value, onChange, hours = true, allowZero = false }: { id: string; label: string; value: number; onChange: (ms: number) => void; hours?: boolean; allowZero?: boolean }) {
  const v = splitHms(value);
  const [h, setH] = useState(String(v.h));
  const [m, setM] = useState(String(hours ? v.m : v.m + v.h * 60));
  const [s, setS] = useState(String(v.s));
  // 外から値が変わったら（プリセット）合わせる
  useEffect(() => {
    const x = splitHms(value);
    const cur = (Number(h) || 0) * HOUR + (Number(m) || 0) * MIN + (Number(s) || 0) * SEC;
    if (cur !== value) {
      setH(String(x.h));
      setM(String(hours ? x.m : x.m + x.h * 60));
      setS(String(x.s));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const emit = (hh: string, mm: string, ss: string) => {
    const ms = fromHms(Number(hh) || 0, Number(mm) || 0, Number(ss) || 0);
    if (ms !== null) onChange(ms);
    else if (allowZero) onChange(0);
  };
  const field = (suffix: string, val: string, set: (x: string) => void, max: number, unit: string, which: 'h' | 'm' | 's') => (
    <span class="dur-part">
      <input
        id={`${id}-${suffix}`}
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        value={val}
        aria-label={`${label}（${unit}）`}
        onFocus={(e) => (e.currentTarget as HTMLInputElement).select()}
        onInput={(e) => {
          const x = (e.currentTarget as HTMLInputElement).value;
          set(x);
          emit(which === 'h' ? x : h, which === 'm' ? x : m, which === 's' ? x : s);
        }}
      />
      <span class="dur-unit" aria-hidden="true">
        {unit}
      </span>
    </span>
  );
  return (
    <div class="dur" role="group" aria-label={label}>
      {hours && field('h', h, setH, 99, '時間', 'h')}
      {field('m', m, setM, hours ? 59 : 999, '分', 'm')}
      {field('s', s, setS, 59, '秒', 's')}
    </div>
  );
}

/** 進み具合の輪（0〜1） */
export function Ring({ value, size = 64, stroke = 6, cls = '' }: { value: number; size?: number; stroke?: number; cls?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg class={`ring ${cls}`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle class="ring-bg" cx={size / 2} cy={size / 2} r={r} stroke-width={stroke} fill="none" />
      <circle class="ring-fg" cx={size / 2} cy={size / 2} r={r} stroke-width={stroke} fill="none" stroke-dasharray={c} stroke-dashoffset={c * (1 - Math.min(1, Math.max(0, value)))} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function download(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob(['﻿', text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Toggle({ id, label, checked, onChange, hint, disabled }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  return (
    <div class="toggle-row">
      <input id={id} type="checkbox" class="toggle" checked={checked} disabled={disabled} onChange={(e) => onChange((e.currentTarget as HTMLInputElement).checked)} aria-describedby={hint ? `${id}-hint` : undefined} />
      <label for={id}>{label}</label>
      {hint && (
        <p class="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** 全画面の数字を、文字数に合わせて画面の幅いっぱい（約 92%）に。高さでも頭打ち */
export const fitStyle = (text: string, maxVh = 46) => ({ fontSize: `min(${(152 / Math.max(4, text.length)).toFixed(1)}vw, ${maxVh}vh)` });
