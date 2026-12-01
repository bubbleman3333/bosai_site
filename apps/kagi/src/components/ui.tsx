import type { ComponentChildren } from 'preact';
import type { Settings } from '../lib/storage.ts';
import { SCORE_LABEL, scoreOf } from '../lib/strength.ts';

export type Ctx = {
  s: Settings;
  set: (patch: Partial<Settings>) => void;
  toast: (msg: string) => void;
  /** コピー（設定によってはあとでクリップボードを消す） */
  copy: (text: string, what?: string) => void;
  /** 生成したものを履歴へ（履歴がオンのときだけ保存） */
  record: (items: string[], kind: string) => void;
  /** Alt+N（もう一度作る）で呼ぶ処理を登録 */
  bindPrimary: (fn: (() => void) | null) => void;
  /** 印刷用カードを開く */
  openCard: (items: string[]) => void;
  /** ランディングからの指定（例: preset=wifi） */
  init: string;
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

export function downloadText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 入力値を範囲に収める */
export const clamp = (v: number, min: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : min);

export function NumField(p: { id: string; label: string; value: number; min: number; max: number; onChange: (v: number) => void; suffix?: string }) {
  return (
    <div class="field num">
      <label for={p.id}>{p.label}</label>
      <span class="num-wrap">
        <input id={p.id} type="number" inputMode="numeric" min={p.min} max={p.max} value={p.value} onChange={(e) => p.onChange(clamp(Number(e.currentTarget.value), p.min, p.max))} />
        {p.suffix && <span class="suffix">{p.suffix}</span>}
      </span>
    </div>
  );
}

export function Check(p: { label: ComponentChildren; checked: boolean; onChange: (v: boolean) => void; id?: string; hint?: string }) {
  return (
    <label class="check">
      <input type="checkbox" id={p.id} checked={p.checked} onChange={(e) => p.onChange(e.currentTarget.checked)} />
      <span>
        {p.label}
        {p.hint && <small class="hint">{p.hint}</small>}
      </span>
    </label>
  );
}

export function Select<T extends string>(p: { id: string; label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div class="field">
      <label for={p.id}>{p.label}</label>
      <select id={p.id} value={p.value} onChange={(e) => p.onChange(e.currentTarget.value as T)}>
        {p.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** 強さのメーター（ビット数から 5 段階） */
export function Meter(p: { bits: number; label?: string; id?: string }) {
  const score = scoreOf(p.bits);
  const pct = Math.max(4, Math.min(100, (p.bits / 128) * 100));
  return (
    <div class={`meter s${score}`} id={p.id}>
      <div class="meter-top">
        <span class="meter-label">{p.label ?? '強さ'}</span>
        <strong class="meter-score">{SCORE_LABEL[score]}</strong>
        <span class="meter-bits">
          約 <b>{Math.floor(p.bits)}</b> ビット
        </span>
      </div>
      <div class="meter-bar" role="meter" aria-label={`${p.label ?? '強さ'}: ${SCORE_LABEL[score]}（約 ${Math.floor(p.bits)} ビット）`} aria-valuemin={0} aria-valuemax={128} aria-valuenow={Math.min(128, Math.floor(p.bits))}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** 生成した値の一覧（1 つずつコピー・伏せ字） */
export function ResultList(p: { items: string[]; ctx: Ctx; what: string; mono?: boolean; maskable?: boolean; rec?: string }) {
  const mask = p.maskable && p.ctx.s.mask;
  return (
    <ol class={`results${p.mono === false ? '' : ' mono'}`} aria-label={`作った${p.what}`}>
      {p.items.map((v, i) => (
        <li key={i + v}>
          <span class="rv" data-testid="result" data-value={v}>
            {mask ? '•'.repeat(Math.min(v.length, 24)) : v}
          </span>
          <button type="button" class="btn-copy" aria-label={`${i + 1} 番目の${p.what}をコピー`} onClick={() => {
              p.ctx.copy(v, p.what);
              if (p.rec) p.ctx.record([v], p.rec);
            }}>
            コピー
          </button>
        </li>
      ))}
    </ol>
  );
}

/** 結果の上に置く操作（もう一度・すべてコピー・保存） */
export function ResultActions(p: { ctx: Ctx; items: string[]; onAgain?: () => void; what: string; file?: string; card?: boolean; rec?: string }) {
  return (
    <div class="actions">
      {p.onAgain && (
        <button type="button" class="btn primary" onClick={p.onAgain} aria-keyshortcuts="Alt+N">
          <span aria-hidden="true">↻ </span>もう一度作る
        </button>
      )}
      <button type="button" class="btn" onClick={() => {
          p.ctx.copy(p.items.join('\n'), `${p.what}（${p.items.length} 件）`);
          if (p.rec) p.ctx.record(p.items, p.rec);
        }} disabled={!p.items.length}>
        すべてコピー
      </button>
      {p.file && (
        <button type="button" class="btn" onClick={() => downloadText(p.items.join('\n') + '\n', p.file!)} disabled={!p.items.length}>
          テキストで保存
        </button>
      )}
      {p.card && (
        <button type="button" class="btn" onClick={() => p.ctx.openCard(p.items)} disabled={!p.items.length}>
          印刷用カード
        </button>
      )}
    </div>
  );
}

export const fmtTime = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
};
