import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Species } from '../core/age.ts';
import type { Pet } from '../core/types.ts';

export function Section(props: { id?: string; title: string; children: ComponentChildren; desc?: string; class?: string; actions?: ComponentChildren; level?: 2 | 3 }) {
  const hid = `${props.id ?? props.title.replace(/[^\w]/g, '')}-h`;
  const H = props.level === 3 ? 'h3' : 'h2';
  return (
    <section class={`card ${props.class ?? ''}`} id={props.id} aria-labelledby={hid}>
      <div class="card-head">
        <H id={hid}>{props.title}</H>
        {props.actions}
      </div>
      {props.desc && <p class="muted">{props.desc}</p>}
      {props.children}
    </section>
  );
}

/** 画面の手前に出す小さな窓。Esc と背景のクリックで閉じ、閉じたら元のボタンにフォーカスを戻す */
export function Modal(props: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    const first = el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('input,select,textarea,button');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        props.onClose();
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
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.classList.remove('modal-open');
      back?.focus?.();
    };
  }, []);
  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-h" ref={ref}>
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

/** 数の入力（小数可）。空は NaN として渡す */
export function NumField(props: { id: string; label: string; value: number | ''; onChange: (v: number) => void; unit?: string; step?: string; min?: number; max?: number; hint?: string; testid?: string; inputMode?: 'decimal' | 'numeric' }) {
  return (
    <div class="field">
      <label for={props.id}>{props.label}</label>
      <div class="with-unit">
        <input
          id={props.id}
          data-testid={props.testid}
          type="number"
          inputMode={props.inputMode ?? 'decimal'}
          step={props.step ?? 'any'}
          min={props.min}
          max={props.max}
          value={props.value === '' || Number.isNaN(props.value) ? '' : props.value}
          onInput={(e) => props.onChange(parseFloat((e.currentTarget as HTMLInputElement).value))}
          aria-describedby={props.hint ? `${props.id}-hint` : undefined}
        />
        {props.unit && <span class="unit">{props.unit}</span>}
      </div>
      {props.hint && (
        <p class="hint" id={`${props.id}-hint`}>
          {props.hint}
        </p>
      )}
    </div>
  );
}

/** 選択肢のボタン（ラジオ）。片手で押しやすい大きさ */
export function Segmented<T extends string>(props: { name: string; label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; testid?: string }) {
  return (
    <fieldset class="seg" data-testid={props.testid}>
      <legend>{props.label}</legend>
      <div class="seg-row">
        {props.options.map((o) => (
          <label class={`seg-opt ${props.value === o.value ? 'on' : ''}`} key={o.value}>
            <input type="radio" name={props.name} value={o.value} checked={props.value === o.value} onChange={() => props.onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** 写真がないときの自作イラスト（犬・猫の顔） */
export function PetFace(props: { species: Species; size?: number; seed?: string }) {
  const s = props.size ?? 56;
  const hues = ['#e8a86b', '#c98b5a', '#f1d3a6', '#9b8577', '#e6c39a', '#b7a08a'];
  const h = [...(props.seed ?? 'x')].reduce((a, c) => a + c.charCodeAt(0), 0) % hues.length;
  const fur = hues[h];
  if (props.species === 'cat') {
    return (
      <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true" class="face">
        <circle cx="32" cy="32" r="31" fill="var(--avatar-bg)" />
        <path d="M14 26 L17 8 L28 19 Z M50 26 L47 8 L36 19 Z" fill={fur} />
        <ellipse cx="32" cy="36" rx="19" ry="17" fill={fur} />
        <ellipse cx="24.5" cy="34" rx="2.6" ry="3.4" fill="#2b2320" />
        <ellipse cx="39.5" cy="34" rx="2.6" ry="3.4" fill="#2b2320" />
        <path d="M30 41 h4 l-2 2.4 z" fill="#d9776b" />
        <path d="M32 43.4 q-2.5 3 -5 1.5 M32 43.4 q2.5 3 5 1.5" stroke="#2b2320" stroke-width="1.4" fill="none" stroke-linecap="round" />
        <path d="M14 39 h8 M14 43 l8 -1.5 M50 39 h-8 M50 43 l-8 -1.5" stroke="#2b2320" stroke-width="1" stroke-linecap="round" opacity=".6" />
      </svg>
    );
  }
  return (
    <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true" class="face">
      <circle cx="32" cy="32" r="31" fill="var(--avatar-bg)" />
      <ellipse cx="13" cy="28" rx="7" ry="13" fill="#8a5a3c" transform="rotate(14 13 28)" />
      <ellipse cx="51" cy="28" rx="7" ry="13" fill="#8a5a3c" transform="rotate(-14 51 28)" />
      <ellipse cx="32" cy="34" rx="18" ry="18" fill={fur} />
      <ellipse cx="32" cy="42" rx="10" ry="7.5" fill="#fbf1e2" />
      <circle cx="25" cy="31" r="2.8" fill="#2b2320" />
      <circle cx="39" cy="31" r="2.8" fill="#2b2320" />
      <ellipse cx="32" cy="39" rx="3.6" ry="2.6" fill="#2b2320" />
      <path d="M32 41.6 v2.4 q-3 2.6 -5.5 0.6 M32 44 q3 2.6 5.5 0.6" stroke="#2b2320" stroke-width="1.4" fill="none" stroke-linecap="round" />
    </svg>
  );
}

export function Avatar(props: { pet: Pick<Pet, 'species' | 'photo' | 'name' | 'id'>; size?: number }) {
  const s = props.size ?? 56;
  if (props.pet.photo) return <img class="avatar" src={props.pet.photo} alt="" width={s} height={s} />;
  return <PetFace species={props.pet.species} size={s} seed={props.pet.id} />;
}

export const fmtNum = (n: number, digits = 1) => n.toLocaleString('ja-JP', { maximumFractionDigits: digits });
export const yen = (n: number) => `${Math.round(n).toLocaleString('ja-JP')}円`;

/** ファイルを保存させる（外部には送らない） */
export function download(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** 写真を端末の中で縮小して data URL に（長い辺 maxPx・JPEG） */
export function shrinkImage(file: File, maxPx = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const r = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * r));
      const h = Math.max(1, Math.round(img.naturalHeight * r));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('画像を読み込めませんでした'));
    };
    img.src = url;
  });
}
