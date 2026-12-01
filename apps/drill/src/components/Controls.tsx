/** 設定の画面: 単元・レベル（学年の目安）・細かい設定・紙・問題の作り方 */
import { GRADES, GUIDELINE_SOURCE, TOPICS, matchLevel, topicById, type Control, type Layout, type TopicId } from '../gen/topics.ts';
import { COUNT_CHOICES, MAX_COUNT, type Settings } from '../lib/settings.ts';
import { Check, Segmented } from './ui.tsx';

type Upd = (patch: Partial<Settings>) => void;

export function TopicTabs({ s, onTopic }: { s: Settings; onTopic: (t: TopicId) => void }) {
  const move = (e: KeyboardEvent, i: number) => {
    const k = e.key;
    let j = -1;
    if (k === 'ArrowRight' || k === 'ArrowDown') j = (i + 1) % TOPICS.length;
    else if (k === 'ArrowLeft' || k === 'ArrowUp') j = (i - 1 + TOPICS.length) % TOPICS.length;
    else if (k === 'Home') j = 0;
    else if (k === 'End') j = TOPICS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    onTopic(TOPICS[j].id);
    requestAnimationFrame(() => document.getElementById(`tab-${TOPICS[j].id}`)?.focus());
  };
  return (
    <div class="topics" role="tablist" aria-label="プリントの種類">
      {TOPICS.map((t, i) => (
        <button
          key={t.id}
          id={`tab-${t.id}`}
          type="button"
          role="tab"
          aria-selected={s.topic === t.id}
          aria-controls="panel"
          tabIndex={s.topic === t.id ? 0 : -1}
          class={`topic${s.topic === t.id ? ' on' : ''}`}
          onClick={() => onTopic(t.id)}
          onKeyDown={(e) => move(e as KeyboardEvent, i)}
        >
          {t.short}
        </button>
      ))}
    </div>
  );
}

export function LevelPicker({ s, setOpts, grade, setGrade }: { s: Settings; setOpts: (o: Record<string, unknown>) => void; grade: number; setGrade: (g: number) => void }) {
  const t = topicById(s.topic);
  if (!t.levels.length) return null;
  const cur = matchLevel(t, s.opts[t.id] ?? {});
  const list = grade ? t.levels.filter((l) => l.grade === grade) : t.levels;
  return (
    <section class="card" aria-labelledby="lv-h">
      <div class="card-h-row">
        <h2 class="card-h" id="lv-h">
          レベル<span class="sub">（学年の目安）</span>
        </h2>
        <label class="grade-sel">
          <span class="vh">学年でしぼる</span>
          <select value={grade} onChange={(e) => setGrade(Number((e.currentTarget as HTMLSelectElement).value))} aria-label="学年でしぼる">
            <option value={0}>すべての学年</option>
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {g}年生
              </option>
            ))}
          </select>
        </label>
      </div>
      {list.length ? (
        <div class="levels" role="radiogroup" aria-labelledby="lv-h">
          {list.map((l) => (
            <button key={l.id} type="button" role="radio" aria-checked={cur?.id === l.id} class={`level${cur?.id === l.id ? ' on' : ''}`} data-level={l.id} onClick={() => setOpts(structuredClone(l.opts))}>
              <span class="g-badge">{l.grade}年</span>
              {l.name}
            </button>
          ))}
        </div>
      ) : (
        <p class="muted">この学年の目安にあたるレベルはありません。「すべての学年」から選べます。</p>
      )}
      {!cur ? <p class="muted small">いまは細かい設定で決めた「カスタム」です。</p> : null}
      <p class="source">学年の目安は {GUIDELINE_SOURCE} の学年ごとの内容を参考にしています（教科書や学校によって順番が違うことがあります）。</p>
    </section>
  );
}

function ControlView({ c, value, onChange, tid }: { c: Control; value: unknown; onChange: (v: unknown) => void; tid: string }) {
  const id = `opt-${tid}-${c.key}`;
  switch (c.type) {
    case 'select':
      return (
        <div class="field">
          <label for={id}>{c.label}</label>
          <select id={id} value={String(value)} onChange={(e) => {
            const raw = (e.currentTarget as HTMLSelectElement).value;
            const isNum = typeof c.options[0][0] === 'number';
            onChange(isNum ? Number(raw) : raw);
          }}>
            {c.options.map(([v, l]) => (
              <option key={String(v)} value={String(v)}>
                {l}
              </option>
            ))}
          </select>
        </div>
      );
    case 'radio':
      return <Segmented name={id} legend={c.label} value={String(value)} options={c.options} onChange={onChange} />;
    case 'check':
      return <Check id={id} label={c.label} checked={!!value} onChange={onChange} />;
    case 'multi': {
      const arr = (Array.isArray(value) ? value : []).map(String);
      return (
        <fieldset class="seg multi">
          <legend>{c.label}</legend>
          <div class="seg-row">
            {c.options.map(([v, l]) => {
              const on = arr.includes(String(v));
              return (
                <label key={String(v)} class={`seg-opt${on ? ' on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => {
                      const next = c.options.filter(([x]) => (String(x) === String(v) ? !on : arr.includes(String(x)))).map(([x]) => x);
                      if (next.length) onChange(next);
                    }}
                  />
                  <span>{l}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      );
    }
  }
}

export function Options({ s, setOpts, setLayout, appsRoot }: { s: Settings; setOpts: (o: Record<string, unknown>) => void; setLayout: (l: Layout) => void; appsRoot: string }) {
  const t = topicById(s.topic);
  if (t.id === 'masu') return null;
  const o = s.opts[t.id] ?? {};
  return (
    <details class="card details" open>
      <summary class="card-h">細かい設定</summary>
      <div class="opts">
        {t.hissan ? (
          <Segmented name="layout" legend="ならべ方" value={s.layout[t.id] ?? 'expr'} options={[['expr', '横の式'], ['hissan', 'ひっ算']]} onChange={(v) => setLayout(v as Layout)} />
        ) : null}
        {t.controls.map((c) => (
          <ControlView key={c.key} c={c} tid={t.id} value={o[c.key]} onChange={(v) => setOpts({ ...o, [c.key]: v })} />
        ))}
        {t.note ? <p class="muted small">{t.note}</p> : null}
        {t.id === 'unit' ? (
          <p class="muted small">
            単位の換算表や、坪・インチなどの身近な単位は <a href={`${appsRoot}hakaru/`}>Hakaru（単位・サイズの換算）</a> で調べられます。
          </p>
        ) : null}
      </div>
    </details>
  );
}

export function MasuOptions({ s, upd }: { s: Settings; upd: Upd }) {
  const m = s.masu;
  const set = (p: Partial<typeof m>) => upd({ masu: { ...m, ...p } });
  const n = Array.from(m.text.replace(/\s+/g, '')).length;
  return (
    <section class="card" aria-labelledby="masu-h">
      <h2 class="card-h" id="masu-h">
        練習する文字
      </h2>
      <div class="field">
        <label for="masu-text">お手本にする文字（漢字・ひらがな・カタカナ）</label>
        <textarea id="masu-text" rows={3} maxLength={200} value={m.text} onInput={(e) => set({ text: (e.currentTarget as HTMLTextAreaElement).value })} aria-describedby="masu-hint" />
        <p class="hint" id="masu-hint">
          1 文字ずつ、最初のマスにお手本、続くマスに薄い字（なぞり書き）が入ります。いまは {n} 文字です。教科書の字形に合わせたいときは、学校で習った字と見くらべてください。
        </p>
      </div>
      <div class="opts">
        <Segmented name="masu-dir" legend="書く向き" value={m.dir} options={[['tate', '縦書き'], ['yoko', '横書き']]} onChange={(v) => set({ dir: v as 'tate' | 'yoko' })} />
        <div class="field">
          <label for="masu-size">マスの大きさ</label>
          <select id="masu-size" value={String(m.size)} onChange={(e) => set({ size: Number((e.currentTarget as HTMLSelectElement).value) })}>
            {[12, 15, 18, 20, 25, 30].map((v) => (
              <option key={v} value={v}>
                {v}mm{v === 18 ? '（低学年におすすめ）' : v === 12 ? '（高学年）' : ''}
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label for="masu-traces">なぞり書きの数</label>
          <select id="masu-traces" value={String(m.traces)} onChange={(e) => set({ traces: Number((e.currentTarget as HTMLSelectElement).value) })}>
            {[0, 1, 2, 3, 4, 5].map((v) => (
              <option key={v} value={v}>
                {v}マス
              </option>
            ))}
          </select>
        </div>
        <Check id="masu-guide" label="十字の補助線（点線）" checked={m.guide} onChange={(v) => set({ guide: v })} />
      </div>
    </section>
  );
}

export function PrintOptions({ s, upd }: { s: Settings; upd: Upd }) {
  const masu = s.topic === 'masu';
  return (
    <details class="card details" open>
      <summary class="card-h">プリントの設定</summary>
      <div class="opts">
        {!masu ? (
          <div class="field">
            <label for="count">問題数</label>
            <select id="count" value={String(s.count)} onChange={(e) => upd({ count: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {[...new Set([...COUNT_CHOICES, s.count])].sort((a, b) => a - b).map((n) => (
                <option key={n} value={n}>
                  {n}問
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <Segmented name="paper" legend="紙の大きさ" value={s.paper} options={[['A4', 'A4'], ['B5', 'B5']]} onChange={(v) => upd({ paper: v })} />
        <Segmented name="orient" legend="向き" value={s.orient} options={[['portrait', '縦'], ['landscape', '横']]} onChange={(v) => upd({ orient: v })} />
        {!masu ? <Check id="answers" label="答えのページをつける" checked={s.answers} onChange={(v) => upd({ answers: v })} /> : null}
        <Check id="nameDate" label="名前・日付の欄" checked={s.nameDate} onChange={(v) => upd({ nameDate: v })} />
        <div class="field">
          <label for="title">題名（空なら自動）</label>
          <input id="title" type="text" maxLength={40} value={s.title} onInput={(e) => upd({ title: (e.currentTarget as HTMLInputElement).value })} placeholder="例: 夏休みの けいさん" />
        </div>
      </div>
      <p class="muted small">問題数は {MAX_COUNT} 問まで。多いときは自動で次のページに続きます。</p>
    </details>
  );
}

export function SeedBox({ s, upd, onNew, onDaily, daily }: { s: Settings; upd: Upd; onNew: () => void; onDaily: () => void; daily: boolean }) {
  return (
    <section class="card" aria-labelledby="seed-h">
      <h2 class="card-h" id="seed-h">
        問題の作り方
      </h2>
      <div class="seed-row">
        <div class="field">
          <label for="seed">シード（同じシードなら同じ問題）</label>
          <input
            id="seed"
            key={s.seed}
            type="text"
            maxLength={40}
            defaultValue={s.seed}
            spellcheck={false}
            autoComplete="off"
            onChange={(e) => {
              const el = e.currentTarget as HTMLInputElement;
              const v = el.value.replace(/\s+/g, '');
              if (v) upd({ seed: v });
              else el.value = s.seed;
            }}
            aria-describedby="seed-hint"
          />
        </div>
        <button type="button" class="btn" onClick={onNew}>
          新しい問題
        </button>
        <button type="button" class={`btn${daily ? ' on' : ''}`} aria-pressed={daily} onClick={onDaily}>
          今日の問題
        </button>
      </div>
      <p class="hint" id="seed-hint">
        シードをメモしておくと、あとで同じプリントを作り直せます（プリントの下にも小さく印刷されます）。「今日の問題」は日付から作るので、毎日ちがう問題になり、同じ日ならどの端末でも同じです。
      </p>
    </section>
  );
}
