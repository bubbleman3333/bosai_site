import { useState } from 'preact/hooks';
import type { Resume } from '../core/types.ts';
import { EXAMPLES, KIND_LABEL, SITUATION_LABEL, type Example, type ExampleKind, type Situation } from '../data/examples.ts';

type Target = 'motivation' | 'wish' | 'cv.pr';
const TARGET_LABEL: Record<Target, string> = { motivation: '履歴書の志望動機の欄', wish: '履歴書の本人希望記入欄', 'cv.pr': '職務経歴書の自己 PR' };

/** 文例（志望動機・自己 PR・本人希望）。選んで履歴書・職務経歴書に入れる */
export function Examples(p: { r: Resume; set: (patch: Partial<Resume>) => void; kind: ExampleKind; setKind: (k: ExampleKind) => void; tag: Situation | ''; setTag: (t: Situation | '') => void; notify: (m: string) => void }) {
  const [pending, setPending] = useState<{ ex: Example; target: Target } | null>(null);
  const list = EXAMPLES.filter((e) => e.kind === p.kind && (!p.tag || e.tags.includes(p.tag)));
  const current = (t: Target) => (t === 'cv.pr' ? p.r.cv.pr : p.r[t]);
  const write = (t: Target, text: string) => {
    if (t === 'cv.pr') p.set({ cv: { ...p.r.cv, pr: text } });
    else p.set({ [t]: text } as Partial<Resume>);
  };
  const apply = (ex: Example, target: Target, how: 'replace' | 'append') => {
    const cur = current(target).trim();
    write(target, how === 'append' && cur ? `${cur}\n${ex.text}` : ex.text);
    setPending(null);
    p.notify(`${TARGET_LABEL[target]}に入れました。【　】を自分の言葉に置き換えてください。`);
  };
  const choose = (ex: Example, target: Target) => {
    if (current(target).trim()) setPending({ ex, target });
    else apply(ex, target, 'replace');
  };
  const targets = (k: ExampleKind): Target[] => (k === 'wish' ? ['wish'] : k === 'pr' ? ['motivation', 'cv.pr'] : ['motivation']);
  return (
    <div class="examples" data-testid="examples">
      <div class="ex-kinds" role="group" aria-label="文例の種類">
        {(Object.keys(KIND_LABEL) as ExampleKind[]).map((k) => (
          <button type="button" key={k} class={`chip${p.kind === k ? ' on' : ''}`} aria-pressed={p.kind === k} onClick={() => p.setKind(k)} data-kind={k}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <div class="ex-tags-f" role="group" aria-label="状況でしぼる">
        <button type="button" class={`chip sm${!p.tag ? ' on' : ''}`} aria-pressed={!p.tag} onClick={() => p.setTag('')}>
          すべて
        </button>
        {(Object.keys(SITUATION_LABEL) as Situation[]).map((t) => (
          <button type="button" key={t} class={`chip sm${p.tag === t ? ' on' : ''}`} aria-pressed={p.tag === t} onClick={() => p.setTag(t)} data-tag={t}>
            {SITUATION_LABEL[t]}
          </button>
        ))}
      </div>
      <p class="hint ex-warn">
        文例はすべてこのツールのオリジナルです。そのまま使わず、【　】を自分の事実に置き換え、言い回しも自分の言葉に直してください。経験していないことや大きすぎる数字は書かないこと（面接で詳しく聞かれます）。
      </p>
      <p class="ex-count" aria-live="polite">
        {KIND_LABEL[p.kind]}の文例 {list.length} 件
      </p>
      <div class="ex-list">
        {list.map((e) => (
          <article class="ex-card" key={e.id} data-ex={e.id}>
            <h3>{e.title}</h3>
            <p class="ex-tags">
              {e.tags.map((t) => (
                <span key={t}>{SITUATION_LABEL[t]}</span>
              ))}
            </p>
            <p class="ex-text">{e.text}</p>
            <p class="ex-point">
              <strong>ポイント:</strong> {e.point}
            </p>
            <p class="ex-btns">
              {targets(e.kind).map((t) => (
                <button type="button" class="btn" key={t} onClick={() => choose(e, t)} data-target={t}>
                  {TARGET_LABEL[t]}に入れる
                </button>
              ))}
              <button
                type="button"
                class="btn ghost"
                onClick={() => {
                  navigator.clipboard?.writeText(e.text).then(
                    () => p.notify('コピーしました'),
                    () => p.notify('コピーできませんでした'),
                  );
                }}
              >
                コピー
              </button>
            </p>
            {pending?.ex.id === e.id && (
              <div class="ex-confirm" role="group" aria-label="すでに入力があります">
                <p>{TARGET_LABEL[pending.target]}にはすでに文があります。</p>
                <button type="button" class="btn primary" onClick={() => apply(e, pending.target, 'replace')} data-testid="ex-replace">
                  置き換える
                </button>
                <button type="button" class="btn" onClick={() => apply(e, pending.target, 'append')} data-testid="ex-append">
                  後ろに足す
                </button>
                <button type="button" class="btn ghost" onClick={() => setPending(null)}>
                  やめる
                </button>
              </div>
            )}
          </article>
        ))}
        {list.length === 0 && <p>この条件の文例はありません。「すべて」を選んでください。</p>}
      </div>
    </div>
  );
}
