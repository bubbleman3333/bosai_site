import { useState } from 'preact/hooks';
import { fmtHours, workHours } from '../lib/calendar.ts';
import { newId, normalizeSheet } from '../lib/sheet.ts';
import { TEMPLATES, templateById } from '../lib/templates.ts';
import type { Pattern, PatternKind, Sheet } from '../lib/types.ts';
import { NumInput, Section, textOn } from './ui.tsx';

const KIND_LABEL: Record<PatternKind, string> = { work: '勤務', night: '夜勤（翌日にまたぐ）', ake: '夜勤明け', off: '休み・有休' };
const COLORS = ['#bfdbfe', '#fed7aa', '#bbf7d0', '#c4b5fd', '#fde68a', '#fbcfe8', '#a5f3fc', '#e5e7eb'];

type Props = { sheet: Sheet; onChange: (s: Sheet) => void; notify: (m: string) => void };

export function Patterns({ sheet: s, onChange, notify }: Props) {
  const [tpl, setTpl] = useState(TEMPLATES[0].id);
  const setP = (id: string, patch: Partial<Pattern>) => onChange(normalizeSheet({ ...s, patterns: s.patterns.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  const add = () => {
    const p: Pattern = { id: newId('p'), name: '新しい勤務', short: '新', color: COLORS[s.patterns.length % COLORS.length], start: '10:00', end: '19:00', breakMin: 60, kind: 'work' };
    onChange(normalizeSheet({ ...s, patterns: [...s.patterns, p] }));
  };
  const remove = (p: Pattern) => {
    const used = s.members.some((m) => s.cells[m.id].includes(p.id));
    if (!confirm(`「${p.name}」を削除しますか？${used ? '（シフト表に入っている分も消えます）' : ''}`)) return;
    onChange(normalizeSheet({ ...s, patterns: s.patterns.filter((x) => x.id !== p.id) }));
  };
  const moveBy = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= s.patterns.length) return;
    const ps = s.patterns.slice();
    [ps[i], ps[j]] = [ps[j], ps[i]];
    onChange({ ...s, patterns: ps });
  };
  const useTemplate = () => {
    const t = templateById(tpl);
    if (!confirm(`勤務パターンと必要人数を「${t.name}」に入れ替えますか？（シフト表に入っている勤務は消えます。メンバーはそのまま）`)) return;
    onChange(normalizeSheet({ ...s, patterns: t.patterns.map((p) => ({ ...p })), requirements: Object.fromEntries(Object.entries(t.req).map(([k, v]) => [k, [...v]])), overrides: {}, rules: { ...s.rules, maxConsecutive: t.maxConsecutive } }));
    notify(`「${t.name}」の勤務パターンにしました`);
  };

  return (
    <>
      <Section title="勤務パターン" id="pattern-list" desc="早番・遅番・夜勤・休み などを自由に作れます。終了が開始より前なら翌日にまたぐ勤務です。実働時間＝終了−開始−休憩。表の数字キー 1〜9 は上から順に割り当てられます。">
        <ol class="pattern-list">
          {s.patterns.map((p, i) => (
            <li key={p.id} class="pattern">
              <div class="pattern-preview" style={{ background: p.color, color: textOn(p.color) }} aria-hidden="true">
                {p.short}
              </div>
              <div class="pattern-fields">
                <label class="field">
                  <span>記号（1〜2 文字）</span>
                  <input value={p.short} maxLength={2} onChange={(e) => setP(p.id, { short: (e.currentTarget as HTMLInputElement).value.trim().slice(0, 2) || p.short })} />
                </label>
                <label class="field grow">
                  <span>名前</span>
                  <input value={p.name} maxLength={20} onChange={(e) => setP(p.id, { name: (e.currentTarget as HTMLInputElement).value.trim() || p.name })} />
                </label>
                <label class="field">
                  <span>種類</span>
                  <select value={p.kind} onChange={(e) => setP(p.id, { kind: (e.currentTarget as HTMLSelectElement).value as PatternKind })}>
                    {(Object.keys(KIND_LABEL) as PatternKind[]).map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </label>
                {(p.kind === 'work' || p.kind === 'night') && (
                  <>
                    <label class="field">
                      <span>開始</span>
                      <input type="time" value={p.start} onChange={(e) => setP(p.id, { start: (e.currentTarget as HTMLInputElement).value })} />
                    </label>
                    <label class="field">
                      <span>終了</span>
                      <input type="time" value={p.end} onChange={(e) => setP(p.id, { end: (e.currentTarget as HTMLInputElement).value })} />
                    </label>
                    <NumInput label="休憩" suffix="分" value={p.breakMin} max={600} step={5} onChange={(v) => setP(p.id, { breakMin: v })} />
                  </>
                )}
                <label class="field">
                  <span>色</span>
                  <input type="color" value={p.color} onChange={(e) => setP(p.id, { color: (e.currentTarget as HTMLInputElement).value })} />
                </label>
                <p class="pattern-hours">
                  {i < 9 && <span class="key-no">キー {i + 1}</span>}
                  {(p.kind === 'work' || p.kind === 'night') && <span>実働 {fmtHours(workHours(p))} 時間</span>}
                </p>
              </div>
              <div class="member-btns">
                <button type="button" class="btn sm icon" aria-label={`${p.name} を上へ`} onClick={() => moveBy(i, -1)} disabled={i === 0}>
                  ↑
                </button>
                <button type="button" class="btn sm icon" aria-label={`${p.name} を下へ`} onClick={() => moveBy(i, 1)} disabled={i === s.patterns.length - 1}>
                  ↓
                </button>
                <button type="button" class="btn sm danger" onClick={() => remove(p)} disabled={s.patterns.length <= 1}>
                  削除
                </button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" class="btn" onClick={add}>
          ＋ 勤務パターンを追加
        </button>
      </Section>
      <Section title="テンプレートから選ぶ" id="pattern-template" desc="業種ごとの勤務パターンと必要人数の例です。選んだあとで時刻や人数は自由に変えられます。">
        <div class="tpl-list" role="radiogroup" aria-label="テンプレート">
          {TEMPLATES.map((t) => (
            <label key={t.id} class={`tpl ${tpl === t.id ? 'on' : ''}`}>
              <input type="radio" name="tpl" value={t.id} checked={tpl === t.id} onChange={() => setTpl(t.id)} />
              <span class="tpl-name">{t.name}</span>
              <span class="tpl-desc">{t.desc}</span>
              <span class="tpl-chips" aria-hidden="true">
                {t.patterns.map((p) => (
                  <span key={p.id} style={{ background: p.color, color: textOn(p.color) }}>
                    {p.short}
                  </span>
                ))}
              </span>
            </label>
          ))}
        </div>
        <button type="button" class="btn primary" onClick={useTemplate}>
          このテンプレートの勤務パターンにする
        </button>
      </Section>
    </>
  );
}
