import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { parse, type Node } from '../core/markup.ts';

export function Section(props: { id?: string; title: string; children: ComponentChildren; desc?: string; class?: string; actions?: ComponentChildren }) {
  const hid = `${props.id ?? props.title.replace(/[^\w]/g, '')}-h`;
  return (
    <section class={`card ${props.class ?? ''}`} id={props.id} aria-labelledby={hid}>
      <div class="card-head">
        <h2 id={hid}>{props.title}</h2>
        {props.actions}
      </div>
      {props.desc && <p class="muted">{props.desc}</p>}
      {props.children}
    </section>
  );
}

/** 画面の手前に出す小さな窓。Esc と背景のクリックで閉じ、閉じたら元のボタンにフォーカスを戻す */
export function Modal(props: { title: string; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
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
    return () => {
      document.removeEventListener('keydown', onKey, true);
      back?.focus?.();
    };
  }, []);
  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class={`modal ${props.wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-h" ref={ref}>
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

/**
 * カードの文字を記法どおりに描く。
 * cloze: 'show' はそのまま、'hide' は穴を隠す、'reveal' は revealed に入っている穴だけめくる（ほかは押せるボタン）
 */
export function Rich(props: { text: string; cloze?: 'show' | 'hide' | 'reveal'; revealed?: Set<number>; onReveal?: (i: number) => void; class?: string }) {
  const mode = props.cloze ?? 'show';
  const draw = (nodes: Node[]): ComponentChildren =>
    nodes.map((n, k) => {
      switch (n.t) {
        case 'text':
          return n.s;
        case 'br':
          return <br key={k} />;
        case 'sup':
          return <sup key={k}>{n.s}</sup>;
        case 'sub':
          return <sub key={k}>{n.s}</sub>;
        case 'ruby':
          return (
            <ruby key={k}>
              {n.base}
              <rp>(</rp>
              <rt>{n.rt}</rt>
              <rp>)</rp>
            </ruby>
          );
        case 'cloze': {
          const open = mode === 'show' || (mode === 'reveal' && props.revealed?.has(n.i));
          if (open) return <mark class="cloze open" key={k} data-cloze={n.i}>{draw(n.body)}</mark>;
          if (mode === 'reveal' && props.onReveal)
            return (
              <button type="button" class="cloze hidden" key={k} data-cloze={n.i} aria-label={`隠れている ${n.i + 1} 番目の語をめくる${n.hint ? `（ヒント: ${n.hint}）` : ''}`} onClick={() => props.onReveal!(n.i)}>
                {n.hint ? <span class="cloze-hint">{n.hint}</span> : <span aria-hidden="true">{'　'.repeat(Math.min(6, Math.max(2, n.raw.length)))}</span>}
              </button>
            );
          return (
            <span class="cloze hidden" key={k} data-cloze={n.i} role="img" aria-label={n.hint ? `穴埋め（ヒント: ${n.hint}）` : '穴埋め'}>
              {n.hint ? <span class="cloze-hint">{n.hint}</span> : <span aria-hidden="true">{'　'.repeat(Math.min(6, Math.max(2, n.raw.length)))}</span>}
            </span>
          );
        }
      }
    });
  return <span class={`rich ${props.class ?? ''}`}>{draw(parse(props.text))}</span>;
}

export function download(name: string, text: string | Blob, type: string) {
  const blob = typeof text === 'string' ? new Blob([text], { type }) : text;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** ファイルを文字として読む（UTF-8 で文字化けしたら Shift_JIS で読み直す） */
export async function readTextFile(f: File): Promise<string> {
  const buf = await f.arrayBuffer();
  const utf = new TextDecoder('utf-8').decode(buf);
  if (!utf.includes('�')) return utf;
  try {
    return new TextDecoder('shift_jis').decode(buf);
  } catch {
    return utf;
  }
}

/** 画像を端末の中で縮小して data URL に（長い辺 640px・JPEG） */
export function shrinkImage(f: File, max = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * r));
      c.height = Math.max(1, Math.round(img.height * r));
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('画像を読めませんでした'));
    };
    img.src = url;
  });
}

export function Stat(props: { label: string; value: ComponentChildren; sub?: string; testid?: string }) {
  return (
    <div class="stat" data-testid={props.testid}>
      <span class="stat-label">{props.label}</span>
      <span class="stat-value">{props.value}</span>
      {props.sub && <span class="stat-sub">{props.sub}</span>}
    </div>
  );
}
