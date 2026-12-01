/** 予定・記念日・ゴミの日の入力（繰り返しの規則つき）、家族の色、テンプレート */
import { useState } from 'preact/hooks';
import { TEMPLATES } from '../data/templates.ts';
import { WD, newId, ruleLabel, type CalEvent, type Member, type Rule } from '../lib/events.ts';
import type { Settings } from '../lib/settings.ts';
import { MARKS } from './Sheet.tsx';
import { Check, Field } from './ui.tsx';
import { appsRootFrom } from '../retention/core.ts';

type Kind = Rule['kind'];
const KINDS: { value: Kind; label: string }[] = [
  { value: 'once', label: '1 回だけ' },
  { value: 'yearly', label: '毎年（記念日）' },
  { value: 'weekly', label: '毎週 ○曜' },
  { value: 'nth', label: '毎月 第 n ○曜' },
  { value: 'monthly', label: '毎月 ○日' },
  { value: 'monthEnd', label: '毎月 月末' },
];
const NTHS = [1, 2, 3, 4, 5, -1];

type Draft = { title: string; kind: Kind; date: string; month: number; day: number; weekdays: number[]; nths: number[]; weekday: number; member: number; skipHolidays: boolean };

const emptyDraft = (year: number): Draft => ({ title: '', kind: 'once', date: `${year}-01-01`, month: 1, day: 1, weekdays: [1], nths: [2], weekday: 3, member: 0, skipHolidays: false });

function toRule(d: Draft): Rule {
  switch (d.kind) {
    case 'once':
      return { kind: 'once', date: d.date };
    case 'yearly':
      return { kind: 'yearly', month: d.month, day: d.day };
    case 'weekly':
      return { kind: 'weekly', weekdays: d.weekdays };
    case 'nth':
      return { kind: 'nth', nths: d.nths, weekday: d.weekday };
    case 'monthly':
      return { kind: 'monthly', day: d.day };
    case 'monthEnd':
      return { kind: 'monthEnd' };
  }
}

function fromEvent(e: CalEvent, year: number): Draft {
  const d = { ...emptyDraft(year), title: e.title, kind: e.rule.kind, member: e.member, skipHolidays: !!e.skipHolidays };
  const r = e.rule;
  if (r.kind === 'once') d.date = r.date;
  if (r.kind === 'yearly') Object.assign(d, { month: r.month, day: r.day });
  if (r.kind === 'weekly') d.weekdays = r.weekdays;
  if (r.kind === 'nth') Object.assign(d, { nths: r.nths, weekday: r.weekday });
  if (r.kind === 'monthly') d.day = r.day;
  return d;
}

const toggle = (list: number[], v: number) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function EventsPanel({ s, set, notify }: { s: Settings; set: (p: Partial<Settings>) => void; notify: (m: string) => void }) {
  const [d, setD] = useState<Draft>(() => emptyDraft(s.year));
  const [editing, setEditing] = useState<string | null>(null);
  const up = (p: Partial<Draft>) => setD({ ...d, ...p });

  const valid = d.title.trim() && (d.kind !== 'weekly' || d.weekdays.length) && (d.kind !== 'nth' || d.nths.length) && (d.kind !== 'once' || /^\d{4}-\d{2}-\d{2}$/.test(d.date));

  const submit = (ev: Event) => {
    ev.preventDefault();
    if (!valid) return;
    const item: CalEvent = { id: editing ?? newId(), title: d.title.trim().slice(0, 40), rule: toRule(d), member: d.member, skipHolidays: d.skipHolidays };
    set({ events: editing ? s.events.map((e) => (e.id === editing ? item : e)) : [...s.events, item] });
    notify(editing ? `「${item.title}」を更新しました` : `「${item.title}」を追加しました（${ruleLabel(item.rule)}）`);
    setEditing(null);
    setD({ ...emptyDraft(s.year), kind: d.kind, member: d.member, date: d.date });
  };

  const addTemplate = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!;
    const members = [...s.members];
    const items = t.items(s.year).map((it) => {
      let idx = members.findIndex((m) => m.name === it.memberName);
      if (idx < 0) idx = 0;
      return { id: newId(), title: it.title, rule: it.rule, member: idx, skipHolidays: it.skipHolidays } as CalEvent;
    });
    set({ events: [...s.events, ...items], members });
    notify(`「${t.name}」のひな形を ${items.length} 件入れました。曜日・日付を直して使ってください`);
  };

  const setMember = (i: number, p: Partial<Member>) => set({ members: s.members.map((m, j) => (j === i ? { ...m, ...p } : m)) });

  return (
    <div class="panel-body">
      <form class="ev-form" onSubmit={submit} aria-label={editing ? '予定を編集' : '予定を追加'}>
        <Field label="予定・記念日の名前" id="ev-title">
          <input id="ev-title" type="text" maxLength={40} value={d.title} onInput={(e) => up({ title: (e.currentTarget as HTMLInputElement).value })} placeholder="例: 燃えるごみ、誕生日、参観日" data-testid="ev-title" />
        </Field>
        <div class="row2">
          <Field label="繰り返し" id="ev-kind">
            <select id="ev-kind" value={d.kind} onChange={(e) => up({ kind: (e.currentTarget as HTMLSelectElement).value as Kind })} data-testid="ev-kind">
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="誰の予定（色）" id="ev-member">
            <select id="ev-member" value={d.member} onChange={(e) => up({ member: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {s.members.map((m, i) => (
                <option key={i} value={i}>
                  {MARKS[i % MARKS.length]} {m.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {d.kind === 'once' ? (
          <Field label="日付" id="ev-date">
            <input id="ev-date" type="date" value={d.date} min="2025-12-01" max="2029-03-31" onInput={(e) => up({ date: (e.currentTarget as HTMLInputElement).value })} data-testid="ev-date" />
          </Field>
        ) : null}
        {d.kind === 'yearly' ? (
          <div class="row2">
            <Field label="月" id="ev-month">
              <select id="ev-month" value={d.month} onChange={(e) => up({ month: Number((e.currentTarget as HTMLSelectElement).value) })}>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1} 月
                  </option>
                ))}
              </select>
            </Field>
            <Field label="日" id="ev-yday">
              <select id="ev-yday" value={d.day} onChange={(e) => up({ day: Number((e.currentTarget as HTMLSelectElement).value) })}>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1} 日
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
        {d.kind === 'monthly' ? (
          <Field label="毎月の日" id="ev-mday" hint="31 日のように無い月がある日は、その月には入りません（月末にしたいときは「毎月 月末」）">
            <select id="ev-mday" value={d.day} onChange={(e) => up({ day: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} 日
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {d.kind === 'weekly' ? (
          <fieldset class="days" data-testid="ev-weekdays">
            <legend>曜日（複数選べます）</legend>
            {[1, 2, 3, 4, 5, 6, 0].map((w) => (
              <label key={w} class={`chip sm${d.weekdays.includes(w) ? ' on' : ''}`}>
                <input type="checkbox" checked={d.weekdays.includes(w)} onChange={() => up({ weekdays: toggle(d.weekdays, w) })} />
                <span class="chip-l">{WD[w]}</span>
              </label>
            ))}
          </fieldset>
        ) : null}
        {d.kind === 'nth' ? (
          <>
            <fieldset class="days" data-testid="ev-nths">
              <legend>第何週（複数選べます）</legend>
              {NTHS.map((n) => (
                <label key={n} class={`chip sm${d.nths.includes(n) ? ' on' : ''}`}>
                  <input type="checkbox" checked={d.nths.includes(n)} onChange={() => up({ nths: toggle(d.nths, n) })} />
                  <span class="chip-l">{n === -1 ? '最終' : `第${n}`}</span>
                </label>
              ))}
            </fieldset>
            <fieldset class="days" data-testid="ev-nthday">
              <legend>曜日</legend>
              {[1, 2, 3, 4, 5, 6, 0].map((w) => (
                <label key={w} class={`chip sm${d.weekday === w ? ' on' : ''}`}>
                  <input type="radio" name="ev-nthday" checked={d.weekday === w} onChange={() => up({ weekday: w })} />
                  <span class="chip-l">{WD[w]}</span>
                </label>
              ))}
            </fieldset>
          </>
        ) : null}
        {d.kind !== 'once' ? <Check label="祝日・休日には入れない" hint="祝日に収集のないゴミの日など" checked={d.skipHolidays} onChange={(v) => up({ skipHolidays: v })} /> : null}
        <p class="actions">
          <button type="submit" class="btn primary" disabled={!valid} data-testid="ev-add">
            {editing ? '更新する' : '追加する'}
          </button>
          {editing ? (
            <button
              type="button"
              class="btn"
              onClick={() => {
                setEditing(null);
                setD(emptyDraft(s.year));
              }}
            >
              編集をやめる
            </button>
          ) : null}
        </p>
      </form>

      <h3 class="sub-h">入れた予定（{s.events.length} 件）</h3>
      {s.events.length ? (
        <ul class="ev-list" data-testid="ev-list">
          {s.events.map((e) => (
            <li key={e.id}>
              <span class="dot" style={{ background: s.members[e.member]?.color }} aria-hidden="true" />
              <span class="ev-t">
                <b>{e.title}</b>
                <small>
                  {ruleLabel(e.rule)}
                  {e.skipHolidays ? '・祝日を除く' : ''}・{s.members[e.member]?.name}
                </small>
              </span>
              <button
                type="button"
                class="btn sm"
                onClick={() => {
                  setEditing(e.id);
                  setD(fromEvent(e, s.year));
                  document.getElementById('ev-title')?.focus();
                }}
                aria-label={`${e.title}を編集`}
              >
                編集
              </button>
              <button type="button" class="btn sm" onClick={() => set({ events: s.events.filter((x) => x.id !== e.id) })} aria-label={`${e.title}を削除`}>
                削除
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p class="muted">まだありません。上で入れるか、下のテンプレートを使ってください。</p>
      )}

      <h3 class="sub-h">テンプレート</h3>
      <ul class="tpl">
        {TEMPLATES.map((t) => (
          <li key={t.id}>
            <button type="button" class="btn" onClick={() => addTemplate(t.id)} data-testid={`tpl-${t.id}`}>
              {t.name}を入れる
            </button>
            <small>{t.desc}</small>
          </li>
        ))}
        <li>
          <a class="btn" href={`${appsRootFrom(import.meta.env.BASE_URL)}kinmu/`}>
            シフト表を作る（Kinmu）
          </a>
          <small>シフト・勤務表は、同じサイトの「シフト表・勤務表の作成」で作って印刷できます。</small>
        </li>
      </ul>

      <details class="members">
        <summary>家族・分類の名前と色</summary>
        <ul>
          {s.members.map((m, i) => (
            <li key={i}>
              <span class="mk" aria-hidden="true">
                {MARKS[i % MARKS.length]}
              </span>
              <label class="vh" for={`mem-${i}`}>
                {i + 1} 番目の名前
              </label>
              <input id={`mem-${i}`} type="text" maxLength={12} value={m.name} onInput={(e) => setMember(i, { name: (e.currentTarget as HTMLInputElement).value })} />
              <label class="vh" for={`memc-${i}`}>
                {m.name}の色
              </label>
              <input id={`memc-${i}`} type="color" value={m.color} onInput={(e) => setMember(i, { color: (e.currentTarget as HTMLInputElement).value })} />
            </li>
          ))}
        </ul>
        <p class="muted">白黒印刷向けにすると、色の代わりに左の記号で区別します。</p>
      </details>
    </div>
  );
}
