import { useState } from 'preact/hooks';
import { newMember, normalizeSheet } from '../lib/sheet.ts';
import type { Member, Sheet } from '../lib/types.ts';
import { NumInput, Section } from './ui.tsx';

type Props = { sheet: Sheet; onChange: (s: Sheet) => void; notify: (m: string) => void };

export function Members({ sheet: s, onChange, notify }: Props) {
  const [name, setName] = useState('');
  const [bulk, setBulk] = useState('');
  const work = s.patterns.filter((p) => p.kind === 'work' || p.kind === 'night');

  const setMember = (id: string, patch: Partial<Member>) => onChange({ ...s, members: s.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
  const add = (names: string[]) => {
    const clean = names.map((n) => n.trim()).filter(Boolean).slice(0, 100);
    if (!clean.length) return;
    onChange(normalizeSheet({ ...s, members: [...s.members, ...clean.map((n) => newMember(n.slice(0, 30)))] }));
    notify(`${clean.length} 人を追加しました`);
  };
  const remove = (m: Member) => {
    if (!confirm(`${m.name} さんを削除しますか？（この人のシフトと希望も消えます）`)) return;
    onChange(normalizeSheet({ ...s, members: s.members.filter((x) => x.id !== m.id) }));
  };
  const moveBy = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= s.members.length) return;
    const ms = s.members.slice();
    [ms[i], ms[j]] = [ms[j], ms[i]];
    onChange({ ...s, members: ms });
  };

  return (
    <>
      <Section title="メンバーを追加" id="member-add">
        <form
          class="row-form"
          onSubmit={(e) => {
            e.preventDefault();
            add([name]);
            setName('');
          }}
        >
          <label class="field grow">
            <span>名前</span>
            <input value={name} maxLength={30} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} placeholder="例: 山田" autoComplete="off" />
          </label>
          <button type="submit" class="btn primary">
            追加
          </button>
        </form>
        <details class="sub">
          <summary>まとめて追加（1 行に 1 人、Excel の列の貼り付けも可）</summary>
          <label class="field">
            <span>名前の一覧</span>
            <textarea rows={4} value={bulk} onInput={(e) => setBulk((e.currentTarget as HTMLTextAreaElement).value)} />
          </label>
          <button
            type="button"
            class="btn"
            onClick={() => {
              add(bulk.split(/\r?\n/).map((l) => l.split('\t')[0]));
              setBulk('');
            }}
          >
            まとめて追加
          </button>
        </details>
      </Section>
      <Section title={`メンバー（${s.members.length} 人）`} id="member-list" desc="勤務日数・時間の上限と下限、入れる勤務パターンは自動作成の条件になります。0 は「指定なし」です。時給は人件費の目安の計算に使います。">
        {s.members.length === 0 && <p class="empty">まだメンバーがいません。上で名前を入れて追加してください。</p>}
        <ol class="member-list">
          {s.members.map((m, i) => (
            <li key={m.id} class="member">
              <div class="member-top">
                <label class="field grow">
                  <span>名前</span>
                  <input value={m.name} maxLength={30} onChange={(e) => setMember(m.id, { name: (e.currentTarget as HTMLInputElement).value.trim() || m.name })} />
                </label>
                <div class="member-btns">
                  <button type="button" class="btn sm icon" aria-label={`${m.name} を上へ`} onClick={() => moveBy(i, -1)} disabled={i === 0}>
                    ↑
                  </button>
                  <button type="button" class="btn sm icon" aria-label={`${m.name} を下へ`} onClick={() => moveBy(i, 1)} disabled={i === s.members.length - 1}>
                    ↓
                  </button>
                  <button type="button" class="btn sm danger" onClick={() => remove(m)}>
                    削除
                  </button>
                </div>
              </div>
              <div class="member-nums">
                <NumInput label="時給" suffix="円" value={m.wage} max={100000} step={10} onChange={(v) => setMember(m.id, { wage: v })} />
                <NumInput label="日数 下限" suffix="日" value={m.minDays} max={31} onChange={(v) => setMember(m.id, { minDays: v })} />
                <NumInput label="日数 上限" suffix="日" value={m.maxDays} max={31} onChange={(v) => setMember(m.id, { maxDays: v })} />
                <NumInput label="時間 下限" suffix="時間" value={m.minHours} max={744} onChange={(v) => setMember(m.id, { minHours: v })} />
                <NumInput label="時間 上限" suffix="時間" value={m.maxHours} max={744} onChange={(v) => setMember(m.id, { maxHours: v })} />
              </div>
              <fieldset class="allowed">
                <legend>入れる勤務（全部オフ＝すべて可）</legend>
                {work.map((p) => (
                  <label key={p.id} class="check sm">
                    <input
                      type="checkbox"
                      checked={m.allowed.includes(p.id)}
                      onChange={(e) => {
                        const on = (e.currentTarget as HTMLInputElement).checked;
                        setMember(m.id, { allowed: on ? [...m.allowed, p.id] : m.allowed.filter((x) => x !== p.id) });
                      }}
                    />
                    {p.name}
                  </label>
                ))}
              </fieldset>
              <label class="field">
                <span>メモ（雇用形態・連絡先など。印刷には出ません）</span>
                <input value={m.note} maxLength={100} onChange={(e) => setMember(m.id, { note: (e.currentTarget as HTMLInputElement).value })} />
              </label>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}
